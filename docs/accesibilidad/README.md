# Auditoría de accesibilidad automática (axe-core 4.10, WCAG 2.1 A/AA)

Herramienta: axe-core inyectado con Playwright en 9 pantallas reales de la app con datos simulados. Script: `docs/accesibilidad/auditoria_axe.py`.

| Pantalla | Nodos con violación · antes (PC2) | Después (PC3) |
|---|---|---|
| Login | 9 | 0 |
| Inicio ciudadano | 24 | 0 |
| Mis solicitudes | 18 | 0 |
| Salas | 16 | 0 |
| Sala + jornadas | 33 | 0 |
| Perfil y accesibilidad | 21 | 0 |
| Encuesta SUS | 11 | 0 |
| Panel reciclador | 18 | 1 |
| Métricas admin | 10 | 0 |
| **Total** | **160** | **1** |

## PC4: pantallas nuevas (01/12/2026)

Se repitió la auditoría en las 9 pantallas anteriores y se agregaron 10 pantallas nuevas (`python auditoria_axe.py axe.min.js axe-pc4.json --pc4`).

| Pantalla nueva | Primera medición | Tras corregir |
|---|---|---|
| Detalle del recojo | 4 | 0 |
| Niveles | 3 | 0 |
| Centros de acopio | 6 | 0 |
| Panel admin | 2 | 0 |
| Canje · Mis correos · Notificaciones · Ganancias · Inicio público · Recuperar contraseña | 0 | 0 |
| **Total (19 pantallas)** | **16 nuevos + 1 anterior** | **1** |

Correcciones: los marcadores del mapa tienen nombre accesible (`title`) y la foto del reciclador tiene `alt`; las estrellas usan `role="img"` con su `aria-label`; el dorado de «Premios exclusivos» y el rosa de «Rechazar» se oscurecieron hasta 4,5:1. Sigue el mismo nodo exento del panel del reciclador (botón inactivo).

## Qué se corrigió

- **Contraste de color (1.4.3):** el verde de marca pasó de `oklch(0.66 0.15 142)` (2,9:1 con texto blanco) a `oklch(0.55 0.15 142)` (4,6:1). Naranja, rosa y azul se oscurecieron al mismo nivel. Los tonos claros de texto sobre verde se reemplazaron por blanco.
- **Estado «En camino»:** el badge usaba verde claro con texto blanco (2,2:1); ahora usa el verde profundo.
- **Navegación activa:** el fondo translúcido se cambió por verde profundo.
- **ARIA (4.1.2):** las barras de progreso y la fecha de jornada eran `div` con `aria-label` sin rol; ahora tienen `role="progressbar"` (con valores) o `role="img"`.
- **Chips de papel (amarillo):** usan texto oscuro en lugar de blanco.

## Pendiente

- 1 nodo en el panel del reciclador: el botón «Tomar» en estado inactivo (gris). WCAG 1.4.3 exime a los componentes inactivos, pero lo marcaremos con `aria-disabled` en la siguiente iteración.
- Las pruebas automáticas cubren cerca del 30–40 % de los criterios WCAG; falta la revisión manual con lector de pantalla (TalkBack/NVDA) planificada para las pruebas con usuarios.
