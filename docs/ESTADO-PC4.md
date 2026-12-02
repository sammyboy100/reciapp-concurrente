# Estado del prototipo · PC4 (01/12/2026)

**Resumen:** 25 de 25 pantallas planificadas en la PC2 programadas (100 %) y 6 pantallas más que pidió la revisión del equipo, 35 historias de usuario, 42 requerimientos funcionales y 16 no funcionales, **112 pruebas automáticas que pasan** y las 6 capacidades obligatorias funcionando. Evidencia: [`docs/evidencias-pc4/`](evidencias-pc4/) · historias nuevas: [`historias-pc4.md`](historias-pc4.md).

## Pantallas (31, todas completas)

| # | Pantalla | Rol | Ruta |
|---|---|---|---|
| 1–19 | Las 19 pantallas completas de la PC3 (login, registro, inicio, nueva solicitud, Reci, mis solicitudes, seguimiento, salas, jornadas, perfil, SUS, panel del reciclador, métricas…) | Todos | ver `ESTADO-PC3.md` |
| 20 | Panel admin con indicadores **reales** y reporte para la municipalidad (CSV) | Admin | `/admin` |
| 21 | Centros de acopio (mapa, filtro por material, distancia, «Cómo llegar») | Ciudadano | `/ciudadano/centros` |
| 22 | Canje de eco-créditos con **premios exclusivos por nivel** | Ciudadano | `/ciudadano/canje` |
| 23 | Historial de notificaciones (campana con no leídas) | Todos | `/notificaciones` |
| 24 | Tutorial interactivo: Recci camina hasta cada botón y lo señala | Todos | primer ingreso |
| 25 | Ganancias del reciclador | Reciclador | `/reciclador/ganancias` |
| 26 | **Detalle del recojo**: estado en vivo, hora de llegada, fotos, reciclador, calificación | Ciudadano | `/ciudadano/solicitudes/:id` |
| 27 | **Niveles** (tarjetas y tabla: cuánto falta, bono, premios) | Ciudadano | `/ciudadano/niveles` |
| 28 | **Mis correos** (comprobantes de canje) | Todos | `/correos` |
| 29 | Página de inicio pública con Recci y los vecinos | Público | `/` |
| 30 | Recuperar contraseña (código de 6 dígitos) | Público | `/recuperar` |
| 31 | Términos y privacidad (Ley N.° 29733) | Público | `/privacidad` |

## Lo nuevo de la PC4

1. **Identidad con Recci** (mascota de marca, 10 vecinos del pack) y estilo único en todas las pantallas.
2. **Reci ejecuta órdenes** (HU-29): «¿qué pedidos tengo?», «acepta el primero», «cancela el de 7 kg de plástico», «ya me recogieron». Usa las mismas reglas que los botones (`app/services/operaciones.py`), pide confirmación antes de cancelar o gastar créditos y nunca adivina otro material. Reconoce cosas que no se reciclan («una bomba atómica») y responde con humor sin crear pedidos.
3. **Tutorial interactivo** (HU-30).
4. **Detalle del recojo tipo app de transporte** (HU-31, HU-32): mapa con la foto del reciclador, minutos y hora de llegada, línea de tiempo, ficha del reciclador con estrellas, reseñas y vehículo, y calificación al terminar.
5. **Extras al pedir** (HU-33): fotos, ayuda para cargar, traer bolsas, piso alto, observaciones y referencia; el reciclador los ve en su tarjeta. Si se eligen varios materiales, se crea un recojo por material.
6. **Canje con comprobante por correo** (HU-34) y **7 niveles** con bono de eco-créditos (+5 % a +30 %) y **premios exclusivos** (HU-35).
7. **Sin conexión** (RF-28): pedir por formulario o por Reci, cancelar, confirmar y escribir en salas funciona sin red; una barra discreta avisa que se enviará solo y al volver la red se envía.
8. Centros de acopio, ganancias, historial de avisos, reporte municipal y recuperar contraseña.

## Módulos

| Módulo | PC3 | PC4 |
|---|---|---|
| Autenticación y roles (+ recuperar contraseña) | 100 % | 100 % |
| Solicitudes, asignación y ruteo (+ extras y fotos) | 100 % | 100 % |
| Seguimiento en vivo y detalle del recojo | 100 % | 100 % |
| Evidencias, eco-créditos, canje y niveles | 90 % | 100 % |
| Centros de acopio · Ganancias · Reporte municipal | 0 % | 100 % |
| Asistente Reci (voz + capa LLM + órdenes) | 90 % | 100 % funcional · NLU 80 % en prueba |
| Perfil adaptativo · Salas y jornadas · Accesibilidad | 100 % | 100 % |
| PWA (offline, cola, instalación) | 90 % | 100 % |
| Notificaciones | 70 % | 90 % (falta Web Push con la app cerrada) |
| Evaluación de usabilidad (SUS + métricas) | 80 % | 80 % (faltan usuarios reales) |

### Lo que queda fuera, dicho con claridad

1. **Web Push con servidor (HU-19):** el aviso llega con la app abierta o en segundo plano y queda en el historial; con la app cerrada requiere claves VAPID y un servicio de envío.
2. **Precisión del NLU (RNF-16):** 80 % en el conjunto de prueba (meta 85 %). No ajustamos reglas con frases de prueba para no invalidar la medición.
3. **Pruebas con usuarios reales (RNF-15):** el protocolo y el panel de métricas están listos; las respuestas SUS del panel son simuladas y así se indica.
4. **Correo real:** sin `SMTP_HOST` el comprobante queda en «Mis correos» (estado «simulado»), porque las cuentas de demostración usan correos inventados.

## Pruebas automáticas

`cd reciapp-backend && pytest -q` → **112 passed**. Las nuevas de la PC4 están en `tests/test_pc4.py` (canje, centros, ganancias, notificaciones, reporte, recuperar contraseña), `tests/test_asistente_ordenes.py` (órdenes por chat) y `tests/test_detalle_recojo.py` (extras y fotos, perfil del reciclador, hora estimada, calificación, niveles, correo).

## Endpoints nuevos

| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/recompensas` · `/api/niveles` | Todos |
| GET / POST | `/api/canjes` | Ciudadano |
| GET | `/api/correos` · `/api/correos/{id}` | Dueño del correo |
| GET | `/api/centros-acopio?material=` | Público |
| GET | `/api/reciclador/ganancias` | Reciclador |
| GET / PUT | `/api/notificaciones` · `/leer-todas` · `/{id}/leida` | Todos |
| GET | `/api/admin/resumen` · `/reporte` · `/reporte.csv` | Admin |
| PUT | `/api/solicitudes/{id}/cancelar` | Ciudadano |
| GET | `/api/solicitudes/{id}/detalle` | Vecino, reciclador asignado o admin |
| POST | `/api/solicitudes/{id}/fotos` · `/calificar` | Ciudadano |
| GET | `/api/recicladores/{id}/perfil` | Usuarios con sesión |
| POST | `/auth/recuperar` · `/auth/restablecer` | Público |

Las tablas nuevas (`canjes`, `notificaciones`, `codigos_recuperacion`, `solicitud_extras`, `calificaciones`, `correos`) se crean solas al iniciar, también en bases que ya tenían datos.
