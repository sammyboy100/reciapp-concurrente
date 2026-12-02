// Cola sin conexión (RF-28). Si no hay red, la acción se guarda en el dispositivo
// y se envía sola cuando vuelve. El usuario no tiene que hacer nada ni enterarse:
// lo guardado se muestra como cualquier otro pedido y se sincroniza en segundo plano.
import { crearSolicitud, confirmarSolicitud } from "../api/solicitudes";
import { enviarMensaje } from "../api/salas";
import client from "../api/client";

const CLAVE = "reciapp_cola_offline";
const EJECUTORES = {
  solicitud: (p) => crearSolicitud(p),
  mensaje_sala: (p) => enviarMensaje(p.sala_id, p.contenido, p.tipo || "texto"),
  cancelar_solicitud: (p) => client.put(`/api/solicitudes/${p.id}/cancelar`).then((r) => r.data),
  confirmar_entrega: (p) => confirmarSolicitud(p.id),
};

export function leerCola() {
  try { return JSON.parse(localStorage.getItem(CLAVE) || "[]"); } catch { return []; }
}
function guardar(cola) {
  try { localStorage.setItem(CLAVE, JSON.stringify(cola)); } catch { /* sin almacenamiento: vive solo en memoria */ }
  window.dispatchEvent(new CustomEvent("reciapp:cola", { detail: { pendientes: cola.length } }));
}

/** Error de red (sin respuesta del servidor), no un error de datos. */
export const esErrorDeRed = (err) => !navigator.onLine || (err && !err.response);

/** Ejecuta la acción; si no hay red la guarda. Devuelve { ok, encolada, data }. */
export async function enviarOEncolar(tipo, payload, descripcion) {
  if (navigator.onLine) {
    try {
      return { ok: true, encolada: false, data: await EJECUTORES[tipo](payload) };
    } catch (err) {
      if (!esErrorDeRed(err)) throw err;
    }
  }
  const cola = leerCola();
  const item = { id: "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), tipo, payload, descripcion, creada: new Date().toISOString() };
  cola.push(item);
  guardar(cola);
  if (tipo === "solicitud") window.dispatchEvent(new CustomEvent("reci:solicitudes"));
  return { ok: true, encolada: true, data: item };
}

/** Solicitudes guardadas que aún no llegan al servidor, con la forma de una solicitud normal. */
export function solicitudesGuardadas() {
  return leerCola().filter((a) => a.tipo === "solicitud").map((a) => ({
    ...a.payload, id: a.id, estado: "pendiente", fecha_creacion: a.creada, _local: true,
  }));
}

let sincronizando = false;
/** Envía en orden lo pendiente. Devuelve { enviadas, solicitudes, descartadas, pendientes }. */
export async function sincronizar() {
  if (sincronizando || !leerCola().length) return { enviadas: 0, solicitudes: 0, descartadas: 0, pendientes: leerCola().length };
  sincronizando = true;
  let enviadas = 0, solicitudes = 0, descartadas = 0;
  try {
    let cola = leerCola();
    while (cola.length) {
      const [accion, ...resto] = cola;
      try {
        await EJECUTORES[accion.tipo](accion.payload);
        enviadas++;
        if (accion.tipo === "solicitud") solicitudes++;
      } catch (err) {
        if (esErrorDeRed(err)) break;           // todavía sin red: se reintenta luego
        descartadas++;                           // 4xx: datos inválidos, no se reintenta
      }
      cola = resto;
      guardar(cola);
    }
    if (enviadas) window.dispatchEvent(new CustomEvent("reci:solicitudes"));
    return { enviadas, solicitudes, descartadas, pendientes: cola.length };
  } finally {
    sincronizando = false;
  }
}
