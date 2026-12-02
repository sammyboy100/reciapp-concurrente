"""Precios referenciales para estimar las ganancias del reciclador (PC4).

El reciclador gana por la venta del material a la empresa comercializadora
más un bono fijo de ReciApp por recojo confirmado. Los precios son valores
referenciales de demostración (soles por kg) y se ajustan aquí sin tocar el
resto del código; la interfaz siempre los muestra como «estimado».
"""
PRECIO_SOLES_POR_KG: dict[str, float] = {
    "plastico": 1.00,
    "papel": 0.50,
    "carton": 0.40,
    "vidrio": 0.15,
    "metal": 0.90,
    "electronicos": 1.50,
    "organico": 0.00,
}
BONO_POR_RECOJO_SOLES = 2.00


def ganancia(tipo_residuo: str, peso_kg: float) -> dict:
    material = round(PRECIO_SOLES_POR_KG.get(tipo_residuo, 0.3) * peso_kg, 2)
    return {"material": material, "bono": BONO_POR_RECOJO_SOLES, "total": round(material + BONO_POR_RECOJO_SOLES, 2)}
