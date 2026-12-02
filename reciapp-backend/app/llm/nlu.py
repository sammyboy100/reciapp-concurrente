"""NLU local basado en reglas (español peruano).

Se usa de dos formas:
  1. Como proveedor "mock" completamente offline (no requiere API key).
  2. Como red de seguridad de cualquier LLM remoto: si el modelo no devuelve
     JSON válido o omite un slot, estos extractores deterministas completan
     el borrador de solicitud.

Todas las funciones son puras -> fáciles de testear.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import date, timedelta

# ── Normalización ─────────────────────────────────────────────────────────────

def normalizar(texto: str) -> str:
    """minúsculas + sin tildes + espacios simples."""
    t = unicodedata.normalize("NFD", texto or "")
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", t.lower()).strip()


# ── Materiales ────────────────────────────────────────────────────────────────

SINONIMOS_MATERIAL: dict[str, list[str]] = {
    "plastico": ["plastico", "plasticos", "botella de plastico", "botellas de plastico", "botellas pet",
                 "pet", "tapers", "taper", "bolsas plasticas", "envases plasticos", "botellas"],
    "papel": ["papel", "papeles", "periodico", "periodicos", "hojas", "cuadernos", "revistas", "libros viejos"],
    "carton": ["carton", "cartones", "cajas", "caja", "cajas de carton"],
    "vidrio": ["vidrio", "vidrios", "frascos", "frasco", "botellas de vidrio", "botella de vidrio"],
    "metal": ["metal", "metales", "latas", "lata", "chatarra", "aluminio", "fierro"],
    "organico": ["organico", "organicos", "restos de comida", "cascaras", "compost", "residuos de cocina"],
    "electronicos": ["electronico", "electronicos", "celular", "celulares", "pilas", "baterias", "cables",
                     "laptop", "computadora", "raee", "televisor", "cargadores"],
}

ETIQUETA_MATERIAL = {
    "plastico": "plástico", "papel": "papel", "carton": "cartón", "vidrio": "vidrio",
    "metal": "metal", "organico": "orgánico", "electronicos": "electrónicos",
}


def extraer_materiales(texto_norm: str) -> list[str]:
    """Devuelve materiales en orden de aparición, sin repetir.
    Prioriza frases largas ("botellas de vidrio" antes que "botellas")."""
    encontrados: list[tuple[int, str]] = []
    ocupado: list[tuple[int, int]] = []
    pares = sorted(
        ((sin, mat) for mat, sins in SINONIMOS_MATERIAL.items() for sin in sins),
        key=lambda p: -len(p[0]),
    )
    for sin, mat in pares:
        for m in re.finditer(r"\b" + re.escape(sin) + r"\b", texto_norm):
            ini, fin = m.span()
            if any(not (fin <= a or ini >= b) for a, b in ocupado):
                continue
            ocupado.append((ini, fin))
            encontrados.append((ini, mat))
    vistos: list[str] = []
    for _, mat in sorted(encontrados):
        if mat not in vistos:
            vistos.append(mat)
    return vistos


# ── Cantidad ──────────────────────────────────────────────────────────────────

NUMEROS = {
    "medio": 0.5, "un": 1, "uno": 1, "una": 1, "dos": 2, "tres": 3, "cuatro": 4, "cinco": 5,
    "seis": 6, "siete": 7, "ocho": 8, "nueve": 9, "diez": 10, "once": 11, "doce": 12,
    "quince": 15, "veinte": 20, "treinta": 30, "cuarenta": 40, "cincuenta": 50,
}
_UNIDAD = r"(?:kg|kilo|kilos|kilogramo|kilogramos|k)\b"


def extraer_cantidad_kg(texto_norm: str) -> float | None:
    m = re.search(r"(\d+(?:[.,]\d+)?)\s*" + _UNIDAD, texto_norm)
    if m:
        return float(m.group(1).replace(",", "."))
    m = re.search(r"\b(" + "|".join(NUMEROS) + r")\s+(?:y\s+medio\s+)?" + _UNIDAD, texto_norm)
    if m:
        base = NUMEROS[m.group(1)]
        return base + (0.5 if "y medio" in m.group(0) else 0)
    if re.search(r"\bmedio\s+kilo", texto_norm):
        return 0.5
    # "una bolsa" ≈ 3 kg, "un saco" ≈ 10 kg (estimación declarada al usuario)
    m = re.search(r"\b(\d+|" + "|".join(NUMEROS) + r")\s+(bolsas?|sacos?|cajas?)\b", texto_norm)
    if m:
        n = float(m.group(1)) if m.group(1).isdigit() else NUMEROS[m.group(1)]
        factor = 10 if m.group(2).startswith("saco") else 3
        return n * factor
    return None


# ── Fecha y franja ────────────────────────────────────────────────────────────

DIAS_SEMANA = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]


def extraer_franja(texto_norm: str) -> str | None:
    if re.search(r"\b(en|por|de|a)\s+la\s+manana\b|\btemprano\b", texto_norm):
        return "manana"
    if re.search(r"\b(en|por|de|a)\s+la\s+tarde\b|\btarde\b", texto_norm):
        return "tarde"
    if re.search(r"\b(en|por|de|a)\s+la\s+noche\b|\bnoche\b", texto_norm):
        return "noche"
    return None


def extraer_dia_offset(texto_norm: str, hoy: date | None = None) -> int | None:
    """Días a sumar a hoy. 'mañana' cuenta como día solo si no es 'la mañana'."""
    hoy = hoy or date.today()
    if re.search(r"\bpasado\s+manana\b", texto_norm):
        return 2
    if re.search(r"\bhoy\b|\bahorita\b|\bahora\b", texto_norm):
        return 0
    if re.search(r"(?<!la )\bmanana\b", texto_norm):
        return 1
    for i, d in enumerate(DIAS_SEMANA):
        if re.search(r"\b" + d + r"\b", texto_norm):
            return (i - hoy.weekday()) % 7 or 7
    return None


def fecha_desde_offset(offset: int, hoy: date | None = None) -> str:
    return ((hoy or date.today()) + timedelta(days=offset)).isoformat()


# ── Emoción declarada / inferida por texto ────────────────────────────────────

LEXICO_EMOCION: dict[str, list[str]] = {
    "frustracion": ["no funciona", "harto", "harta", "molesto", "molesta", "otra vez", "no entiendo",
                    "complicado", "dificil", "fastidio", "no sirve", "error", "cansado de", "pesimo", "aburrido"],
    "ansiedad": ["urgente", "rapido", "apurado", "apurada", "ya mismo", "preocupado", "preocupada", "nervioso"],
    "tristeza": ["triste", "desanimado", "desanimada", "mal dia", "deprimido", "sola", "solo"],
    "alegria": ["genial", "excelente", "gracias", "feliz", "contento", "contenta", "chevere", "bacan",
                "buenazo", "me encanta", "super", "increible", "bravazo"],
}


def detectar_emocion(texto_norm: str) -> str | None:
    puntajes = {e: sum(1 for p in pals if re.search(r"\b" + re.escape(p) + r"\b", texto_norm))
                for e, pals in LEXICO_EMOCION.items()}
    emocion, pts = max(puntajes.items(), key=lambda kv: kv[1])
    return emocion if pts > 0 else None


# ── Intención ─────────────────────────────────────────────────────────────────

PATRONES_INTENCION: list[tuple[str, str]] = [
    ("confirmar", r"^(si|sip|ya|dale|ok|okey|listo|claro|correcto|de acuerdo|perfecto)\b(?!\s+(viene|llega|llego))|\bconfirm"),
    ("cancelar", r"^(no|nop|cancela|cancelar|mejor no|olvidalo)$|^cancela"),
    ("seguimiento", r"donde (esta|viene)|seguimiento|rastrear|ya viene|cuanto falta|llega"),
    ("ver_solicitudes", r"mis (solicitudes|pedidos|recojos)|ver solicitudes|historial|estado de mi|(que|cuales|cuantos) (pedidos|solicitudes) tengo|tengo (pedidos|solicitudes)|pedidos (tengo|asignados)"),
    ("salas", r"\bsala|\bsalas|comunidad|vecinos|grupo|campana|unirme"),
    ("impacto", r"eco.?creditos|puntos|impacto|cuanto he reciclado|\bnivel\b|co2|arboles"),
    ("disponibles", r"disponibles?|que hay para recoger|pedidos nuevos|hay (pedidos|solicitudes)|pedidos"),
    ("perfil", r"\bperfil\b|configuracion|accesibilidad|letra|voz mas lenta|despacio|mas lento|contraste|ajustes"),
    ("como_reciclar", r"(se|puedo) recicla|como (separo|reciclo|lavo)|va en|se bota|que hago con"),
    ("crear_solicitud", r"recicl|recoj|recog|program|solicit|vengan|pasen por|llevar|tengo .*(kg|kilo|bolsa|saco|caja)"),
    ("saludo", r"^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)\b"),
    ("despedida", r"\b(chau|adios|hasta luego|nos vemos)\b"),
    ("ayuda", r"ayuda|que puedes hacer|como funciona|no se como"),
]


# Órdenes que Reci EJECUTA (no solo responde). Se revisan antes que el resto
# porque frases como «ya me recogieron el plástico» también mencionan material.
PATRONES_COMANDO: list[tuple[str, str]] = [
    ("confirmar_entrega", r"ya (me )?(lo |la |los |las )?(recogieron|recogio|llevaron|llevo|vinieron|vino|paso|pasaron)\b"
                          r"|ya entregue|confirma(r)? (mi |el |la )?(recojo|entrega|recoleccion)|ya recibio (mi|el) material"),
    # «cancela el de plástico», «anula ese», «borra el segundo», «elimina mi pedido de vidrio»:
    # un verbo de cancelar seguido de algo más. «cancela» o «no» a secas siguen siendo `cancelar`.
    ("cancelar_solicitud", r"\b(cancela\w*|anula\w*|elimina\w*|borra\w*)\b\s+\S+"
                           r"|ya no (quiero|necesito) (el recojo|que vengan|que pasen)"),
    ("rechazar_pedido", r"\b(rechaza|rechazar|rechazo|rechazalo|rechazala)\b|no (puedo|voy a poder) (ir|recogerlo|recogerla)"
                        r"|(suelta|libera) (ese|el|este) pedido"),
    ("aceptar_pedido", r"\b(acepta|aceptar|acepto|toma|tomar|tomo|agarra|agarro)\b.*\b(pedido|solicitud|recojo|ese|esa|este|esta"
                       r"|primer[oa]?|segund[oa]|tercer[oa]?|ultim[oa]|numero)\b|#\s*\d+"
                       r"|\b(acepta|toma|agarra)\s+(el|la|los|las)\s+de\b"
                       r"|\b(aceptalo|aceptala|tomalo|tomala|lo tomo|la tomo|lo acepto|la acepto)\b|^(acepta|aceptar|acepto)$"),
    ("ganancias", r"cuanto (he |llevo |voy )?gan|mis ganancias|\bganancia|cuanta plata|cuanto dinero|cuanto me (toca|pagan)"),
    ("canje", r"\bcanje|\bcanjea|\bcanjear|recompensa|\bpremio|cuantos (eco.?)?creditos tengo|mi saldo|cuanto saldo"),
]
COMANDOS = {c for c, _ in PATRONES_COMANDO}

_PATRON = dict(PATRONES_INTENCION)
_VERBO_PEDIDO = r"recicl|recoj|recog|program|solicit|vengan|pasen|tengo|quiero|necesito|llevar|botar"


def detectar_intencion(texto_norm: str, materiales: list[str], kg: float | None) -> str:
    for intent, patron in PATRONES_COMANDO:
        if re.search(patron, texto_norm):
            return intent
    # "¿se recicla el vidrio?" es una consulta, no un pedido de recojo
    if re.search(_PATRON["como_reciclar"], texto_norm):
        return "como_reciclar"
    if (materiales or kg) and re.search(_VERBO_PEDIDO, texto_norm):
        return "crear_solicitud"
    for intent, patron in PATRONES_INTENCION:
        if re.search(patron, texto_norm):
            return intent
    if materiales or kg:
        return "crear_solicitud"
    if detectar_emocion(texto_norm):
        return "emocion"
    return "desconocido"


# ── Cosas que no se reciclan con ReciApp ─────────────────────────────────────
# Para responder con sentido a «quiero reciclar una bomba atómica» o «unas jeringas»
# en vez de seguir pidiendo el material como si fuera un pedido normal.

NO_RECICLABLE = {
    "peligro": ["bomba", "bombas", "explosivo", "explosivos", "granada", "granadas", "dinamita", "arma", "armas",
                "pistola", "revolver", "bala", "balas", "municion", "municiones", "radiactivo", "radioactivo",
                "nuclear", "atomica", "atomico", "uranio", "misil", "polvora"],
    "seres": ["persona", "personas", "mi hermano", "mi hermana", "mi suegra", "mi suegro", "mi ex", "mi esposo", "mi esposa",
              "perro", "perros", "gato", "gatos", "mascota", "mascotas", "bebe"],
    "peligroso_domestico": ["medicina", "medicinas", "medicamento", "medicamentos", "pastillas", "jeringa", "jeringas",
                            "aguja", "agujas", "aceite", "pintura", "pinturas", "solvente", "thinner", "quimico", "quimicos",
                            "veneno", "insecticida", "fluorescente", "fluorescentes", "termometro", "panales", "panal"],
    "voluminoso": ["desmonte", "escombros", "llanta", "llantas", "neumatico", "neumaticos", "colchon", "colchones",
                   "mueble", "muebles", "sofa", "ropero", "inodoro"],
}
_GENERICOS = {"algo", "cosas", "cosa", "basura", "residuos", "material", "materiales", "eso", "esto", "lo de siempre",
              "lo mismo", "reciclables", "todo", "un poco", "bastante"}
_VERBO_OBJETO = re.compile(r"\b(?:reciclar|recicle|reciclen|recojan|recoger|botar|bote|desechar|deshacerme de|llevar|lleven)\s+(.+)")
_DETERMINANTES = re.compile(r"^(?:(?:un|una|unos|unas|el|la|los|las|mi|mis|este|esta|estos|estas|mucho|mucha|muchos|muchas|"
                            r"\d+(?:[.,]\d+)?\s*(?:kg|kilos?|bolsas?)?\s*de)\s+)+")
_FIN_OBJETO = re.compile(r"\s+\b(?:manana|hoy|pasado|el lunes|el martes|el miercoles|el jueves|el viernes|el sabado|el domingo|"
                         r"en la|por la|a las|en mi|de mi casa|porfa|por favor)\b.*$")


def no_reciclable(texto_norm: str) -> dict | None:
    """Si el usuario quiere reciclar algo que ReciApp no recoge, dice qué es y de qué tipo."""
    if extraer_materiales(texto_norm):
        return None
    for tipo, palabras in NO_RECICLABLE.items():
        for p in palabras:
            if re.search(r"\b" + re.escape(p) + r"\b", texto_norm):
                return {"tipo": tipo, "objeto": p}
    m = _VERBO_OBJETO.search(texto_norm)
    if not m:
        return None
    obj = _FIN_OBJETO.sub("", _DETERMINANTES.sub("", m.group(1).strip(" .,!?"))).strip(" .,!?")
    if len(obj) < 3 or obj in _GENERICOS or obj.split()[0] in _GENERICOS:
        return None
    return {"tipo": "desconocido", "objeto": obj}


# ── Referencias: «el primero», «el #14», «ese», «el de plástico» ───────────────

ORDINALES = {"primer": 0, "primero": 0, "primera": 0, "segundo": 1, "segunda": 1, "tercer": 2, "tercero": 2,
             "tercera": 2, "cuarto": 3, "cuarta": 3, "quinto": 4, "quinta": 4}


def extraer_referencia(texto_norm: str) -> dict:
    """A qué pedido se refiere una orden. Todo es opcional; el asistente decide."""
    ref: dict = {"id": None, "indice": None, "ultimo": False, "deictico": False,
                 "materiales": extraer_materiales(texto_norm)}
    m = re.search(r"#\s*(\d{1,6})|\b(?:numero|nro|pedido|solicitud)\s*#?\s*(\d{1,6})\b", texto_norm)
    if m:
        ref["id"] = int(m.group(1) or m.group(2))
    for pal, i in ORDINALES.items():
        if re.search(r"\b" + pal + r"\b", texto_norm):
            ref["indice"] = i
            break
    # «el dos», «la tres» (dicho en voz) — sin confundir con «dos kilos»
    m = re.search(r"\b(?:el|la|numero)\s+(uno|dos|tres|cuatro|cinco)\b(?!\s*" + _UNIDAD + ")", texto_norm)
    if m and ref["indice"] is None:
        ref["indice"] = ["uno", "dos", "tres", "cuatro", "cinco"].index(m.group(1))
    m = re.search(r"\b(?:el|la)\s+(\d)\b(?!\s*" + _UNIDAD + ")", texto_norm)
    if ref["indice"] is None and ref["id"] is None and m:
        ref["indice"] = int(m.group(1)) - 1
    # «1. 7 kg de plástico» copiado de la lista del chat (a veces queda «1.7 kg»)
    m = re.search(r"\b([1-9])\s*[.)]\s*(\d+(?:[.,]\d+)?)\s*" + _UNIDAD, texto_norm)
    ref["copia"] = (int(m.group(1)) - 1, float(m.group(2).replace(",", "."))) if m else None
    ref["kg"] = extraer_cantidad_kg(texto_norm)
    ref["ultimo"] = bool(re.search(r"\bultim[oa]\b", texto_norm))
    ref["deictico"] = bool(re.search(r"\b(ese|esa|este|esta|eso|lo|la)\b", texto_norm))
    return ref


CONSEJOS = {
    "plastico": "Enjuaga las botellas, quítales la tapa y aplástalas para que ocupen menos espacio.",
    "papel": "Debe estar seco y limpio; el papel con grasa (como cajas de pizza) va a orgánico.",
    "carton": "Desarma las cajas y mantenlas secas. Si se mojaron, sepáralas.",
    "vidrio": "Enjuaga los frascos y no los mezcles con focos ni espejos. Envuélvelos si están rotos.",
    "metal": "Enjuaga las latas y aplástalas. Las latas de pintura van aparte.",
    "organico": "Usa una bolsa o tacho con tapa; ideal para compostaje del barrio.",
    "electronicos": "No los botes con la basura común: tienen metales pesados. Retira las pilas y guárdalas aparte.",
}


def analizar(texto: str, hoy: date | None = None) -> dict:
    """Análisis completo del enunciado -> dict serializable."""
    t = normalizar(texto)
    materiales = extraer_materiales(t)
    kg = extraer_cantidad_kg(t)
    intencion = detectar_intencion(t, materiales, kg)
    dia = extraer_dia_offset(t, hoy)
    return {
        "texto_normalizado": t,
        "intencion": intencion,
        "slots": {
            "tipos": materiales,
            "cantidad_kg": kg,
            "dia_offset": dia,
            "fecha_recoleccion": fecha_desde_offset(dia, hoy) if dia is not None else None,
            "franja_horaria": extraer_franja(t),
        },
        "emocion": detectar_emocion(t),
    }
