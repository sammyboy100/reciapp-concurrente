// Reci sin conexión: cuando el servidor no responde por falta de red, Reci sigue
// pudiendo programar recojos con un entendimiento básico en el propio teléfono.
// El pedido se guarda y se envía solo al volver la red (lib/colaOffline.js).
// No menciona la conexión: para el usuario, Reci simplemente responde.

const MATERIALES = {
  plastico: ["plastico", "plasticos", "botella", "botellas", "pet", "taper", "tapers", "envases", "bolsas plasticas"],
  papel: ["papel", "papeles", "periodico", "periodicos", "cuaderno", "cuadernos", "hojas", "revistas"],
  carton: ["carton", "cartones", "caja", "cajas"],
  vidrio: ["vidrio", "vidrios", "frasco", "frascos", "botellas de vidrio"],
  metal: ["metal", "metales", "lata", "latas", "fierro", "aluminio", "chatarra"],
  organico: ["organico", "organicos", "cascaras", "restos de comida", "compost"],
  electronicos: ["electronico", "electronicos", "celular", "celulares", "pilas", "baterias", "cables", "laptop", "computadora"],
};
const ETIQUETA = { plastico: "plástico", papel: "papel", carton: "cartón", vidrio: "vidrio", metal: "metal", organico: "orgánico", electronicos: "electrónicos" };
const NUMEROS = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20 };
const FRANJA_TXT = { manana: "en la mañana", tarde: "en la tarde", noche: "en la noche" };

export const normalizar = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!.,;]/g, " ").replace(/\s+/g, " ").trim();

export function materiales(t) {
  const out = [];
  // frases largas primero («botellas de vidrio» antes que «botellas»)
  const pares = Object.entries(MATERIALES).flatMap(([m, ps]) => ps.map((p) => [m, p])).sort((a, b) => b[1].length - a[1].length);
  let resto = ` ${t} `;
  for (const [m, p] of pares) {
    if (resto.includes(` ${p} `)) { if (!out.includes(m)) out.push(m); resto = resto.replace(` ${p} `, " "); }
  }
  return out;
}

export function kilos(t) {
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?|k)\b/);
  if (m) return parseFloat(m[1].replace(",", "."));
  const w = t.match(/\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte)\s+(?:kg|kilos?)\b/);
  return w ? NUMEROS[w[1]] : null;
}

export function dia(t) {
  if (/\bpasado manana\b/.test(t)) return 2;
  if (/\bhoy\b/.test(t)) return 0;
  if (/\bmanana\b/.test(t.replace(/\b(en|por) la manana\b/g, ""))) return 1;
  return null;
}

export function franja(t) {
  if (/\b(en|por) la manana\b|\btemprano\b/.test(t)) return "manana";
  if (/\btarde\b/.test(t)) return "tarde";
  if (/\bnoche\b/.test(t)) return "noche";
  return null;
}

const SI = /^(si|sip|dale|ok|okey|confirmo|claro|listo|perfecto|de acuerdo|hazlo|si hazlo|si confirmo|correcto)\b/;
const NO = /^(no|nop|cancela|cancelar|mejor no|olvidalo)$/;

/**
 * Responde un mensaje sin servidor. Devuelve { respuesta, borrador, accion, sugerencias }.
 * perfil: { derivado } para usar la dirección y el horario de siempre.
 */
export function responderSinConexion(mensaje, borrador, perfil) {
  const t = normalizar(mensaje);
  const der = perfil?.derivado || {};
  const b = { ...(borrador || {}) };

  if (borrador && SI.test(t)) {
    if (b.tipos?.length && b.cantidad_kg) return { respuesta: "", borrador: b, accion: { tipo: "crear_solicitud", borrador: b }, sugerencias: [] };
  }
  if (NO.test(t)) {
    return { respuesta: "Listo, no programé nada. Cuando quieras, dime qué material tienes.", borrador: null, accion: { tipo: "cancelar_borrador" }, sugerencias: ["Reciclar plástico mañana"] };
  }

  const mats = materiales(t);
  const kg = kilos(t);
  const d = dia(t);
  const f = franja(t);
  const quiereReciclar = /\b(recicl|recog|recoj|llev|programa|pedir|tengo)/.test(t);

  if (!mats.length && kg == null && d == null && f == null && !quiereReciclar && !borrador) {
    return {
      respuesta: "Ahora puedo ayudarte a programar un recojo. Dime qué material tienes y cuántos kilos, por ejemplo «3 kilos de plástico mañana».",
      borrador: null, accion: { tipo: "ninguna" }, sugerencias: ["Reciclar plástico mañana", "5 kilos de cartón"],
    };
  }

  if (mats.length) b.tipos = mats;
  if (kg != null) b.cantidad_kg = kg;
  if (d != null) b.dia_offset = d;
  if (f) b.franja_horaria = f;
  b.dia_offset ??= 1;
  b.franja_horaria ??= der.franja_preferida || "manana";
  if (!b.direccion && der.direccion_habitual && der.coords_habituales) {
    b.direccion = der.direccion_habitual;
    [b.latitud, b.longitud] = der.coords_habituales;
  }

  if (!b.tipos?.length) {
    return { respuesta: "¿Qué material quieres reciclar? Por ejemplo plástico, papel, cartón o vidrio.", borrador: b, accion: { tipo: "preguntar" }, sugerencias: ["Plástico", "Cartón", "Papel"] };
  }
  if (!b.cantidad_kg) {
    return { respuesta: `¿Cuántos kilos de ${ETIQUETA[b.tipos[0]]} tienes, más o menos?`, borrador: b, accion: { tipo: "preguntar" }, sugerencias: ["2 kilos", "5 kilos", "10 kilos"] };
  }
  const cuando = ["hoy", "mañana", "pasado mañana"][b.dia_offset] || "mañana";
  const donde = b.direccion ? " en tu dirección de siempre" : "";
  return {
    respuesta: `Preparé el recojo de ${b.cantidad_kg} kg de ${ETIQUETA[b.tipos[0]]} ${cuando} ${FRANJA_TXT[b.franja_horaria]}${donde}. ¿Confirmas?`,
    borrador: b, accion: { tipo: "confirmar_solicitud", borrador: b }, sugerencias: ["Sí, confirmo", "Mejor en la tarde", "No"],
  };
}
