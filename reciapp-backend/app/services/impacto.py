"""Impacto ambiental estimado (nivel reflexivo del diseño emocional).

Factores aproximados de emisiones evitadas por kg reciclado (kg CO2e/kg),
redondeados de referencias habituales de la EPA (WARM) y del MINAM.
Se muestran al usuario siempre como "estimado".
"""
from __future__ import annotations

CO2_EVITADO_POR_KG = {
    "plastico": 1.5, "papel": 0.9, "carton": 0.9, "vidrio": 0.3,
    "metal": 4.0, "organico": 0.2, "electronicos": 2.0,
}
CO2_POR_ARBOL_ANIO = 21.0   # kg CO2 que absorbe un árbol adulto en un año

# Cada nivel da un bono sobre los eco-créditos de cada recojo y desbloquea
# beneficios y premios exclusivos en la tienda (nivel_minimo en recompensas.json).
NIVELES = [
    {"kg": 0, "nombre": "Semilla", "mensaje": "Todo gran bosque empezó así.", "bono": 0.0, "color": "#a3763d",
     "beneficios": ["Eco-créditos por cada kilo", "Catálogo básico de premios"]},
    {"kg": 10, "nombre": "Brote", "mensaje": "Ya se nota tu huella verde.", "bono": 0.05, "color": "#7cb342",
     "beneficios": ["+5 % de eco-créditos en cada recojo", "Insignia de Brote en tu perfil"]},
    {"kg": 50, "nombre": "Árbol", "mensaje": "Tu barrio respira mejor gracias a ti.", "bono": 0.10, "color": "#2e7d32",
     "beneficios": ["+10 % de eco-créditos", "Premios exclusivos de nivel Árbol", "Bolsas de recojo gratis cuando las pidas"]},
    {"kg": 150, "nombre": "Bosque", "mensaje": "Eres referente de reciclaje en tu comunidad.", "bono": 0.15, "color": "#1b5e20",
     "beneficios": ["+15 % de eco-créditos", "Recojo con prioridad en tu zona", "Doble boleto en cada sorteo"]},
    {"kg": 300, "nombre": "Guardián verde", "mensaje": "Cuidas el distrito como nadie.", "bono": 0.20, "color": "#00796b",
     "beneficios": ["+20 % de eco-créditos", "Invitación a talleres y eventos ReciApp", "Premios exclusivos de nivel Guardián"]},
    {"kg": 600, "nombre": "Héroe del barrio", "mensaje": "Tu esfuerzo cambia Puente Piedra.", "bono": 0.25, "color": "#1565c0",
     "beneficios": ["+25 % de eco-créditos", "Reconocimiento en la sala de tu barrio", "Premios grandes: bicicleta, electrodomésticos"]},
    {"kg": 1000, "nombre": "Leyenda ReciApp", "mensaje": "Una tonelada que no llegó al relleno. Gracias.", "bono": 0.30, "color": "#6a1b9a",
     "beneficios": ["+30 % de eco-créditos", "Tu nombre en el mural verde del distrito", "Acceso a todos los premios"]},
]


def nivel_indice(nombre: str | None) -> int:
    for i, n in enumerate(NIVELES):
        if n["nombre"] == nombre:
            return i
    return 0


def nivel_para(kg: float) -> dict:
    i_actual = 0
    for i, n in enumerate(NIVELES):
        if kg >= n["kg"]:
            i_actual = i
    actual = NIVELES[i_actual]
    siguiente = NIVELES[i_actual + 1] if i_actual + 1 < len(NIVELES) else None
    progreso = 1.0 if not siguiente else (kg - actual["kg"]) / (siguiente["kg"] - actual["kg"])
    return {
        "nombre": actual["nombre"], "mensaje": actual["mensaje"], "indice": i_actual,
        "bono": actual["bono"], "beneficios": actual["beneficios"],
        "siguiente": siguiente["nombre"] if siguiente else None,
        "kg_para_siguiente": round(siguiente["kg"] - kg, 1) if siguiente else 0,
        "progreso": round(min(max(progreso, 0), 1), 3),
    }


def tabla_niveles(kg: float) -> list[dict]:
    """Todos los niveles con lo que falta para cada uno."""
    actual = nivel_para(kg)["indice"]
    out = []
    for i, n in enumerate(NIVELES):
        out.append({**n, "indice": i, "estado": "logrado" if i < actual else "actual" if i == actual else "bloqueado",
                    "kg_faltan": round(max(n["kg"] - kg, 0), 1)})
    return out


def calcular(solicitudes_completadas: list[dict]) -> dict:
    """solicitudes_completadas: [{tipo_residuo, cantidad_kg, fecha}]"""
    kg_total = sum(s["cantidad_kg"] for s in solicitudes_completadas)
    por_material: dict[str, float] = {}
    for s in solicitudes_completadas:
        por_material[s["tipo_residuo"]] = por_material.get(s["tipo_residuo"], 0) + s["cantidad_kg"]
    co2 = sum(CO2_EVITADO_POR_KG.get(m, 0.5) * kg for m, kg in por_material.items())
    return {
        "kg_total": round(kg_total, 1),
        "recolecciones": len(solicitudes_completadas),
        "co2_evitado_kg": round(co2, 1),
        "arboles_equivalentes": round(co2 / CO2_POR_ARBOL_ANIO, 1),
        "por_material": {k: round(v, 1) for k, v in sorted(por_material.items(), key=lambda kv: -kv[1])},
        "nivel": nivel_para(kg_total),
    }
