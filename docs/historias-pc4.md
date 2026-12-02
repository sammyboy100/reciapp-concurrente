# Historias de usuario nuevas · PC4

Cierran el ciclo de cada actor del modelo de negocio (ver stakeholders del Informe PC2).

## HU-24 · Canjear mis eco-créditos
**Como** ciudadana (Lucía), **quiero** cambiar mis eco-créditos por descuentos, productos o donaciones, **para** sentir que reciclar me trae un beneficio concreto. *(Must · RF-32)*

- **CA1.** Dado que tengo saldo suficiente, cuando canjeo una recompensa y confirmo, entonces se descuentan los créditos y recibo un código `RC-XXXX-XXXX`.
- **CA2.** Dado que no tengo saldo suficiente, cuando veo la recompensa, entonces la app me dice cuántos créditos me faltan y no me deja canjear.
- **CA3.** Dado que canjeé algo, cuando entro a «Mis canjes», entonces veo el código y si ya lo usé.

Código: `reciapp-backend/app/api/v1/pc4.py` (canjear), `reciapp-frontend/src/pages/Canje.jsx`. Pruebas: `test_canje_descuenta_y_entrega_codigo`, `test_canje_sin_saldo_suficiente`, `test_reciclador_no_canjea`.

## HU-25 · Encontrar un centro de acopio cerca
**Como** ciudadano (Carlos), **quiero** ver en un mapa los centros de acopio cercanos que aceptan mi material, **para** llevarlo yo mismo sin esperar el recojo. *(Should · RF-33)*

- **CA1.** Dado que filtro por un material, cuando veo la lista, entonces solo aparecen centros que lo reciben, ordenados por distancia a mi dirección habitual.
- **CA2.** Dado que elijo un centro, cuando toco «Cómo llegar», entonces se abre la ruta en el mapa.

Código: `pc4.py` (centros_acopio), `src/pages/CentrosAcopio.jsx`. Prueba: `test_centros_filtrados_por_material`.

## HU-26 · Ver mis ganancias como reciclador
**Como** reciclador (Juan), **quiero** ver cuánto gané por cada recojo, por semana y por mes, **para** saber si mi trabajo es rentable y planificar mi ruta. *(Must · RF-34)*

- **CA1.** Dado que el vecino confirmó la entrega, cuando abro Ganancias, entonces veo el recojo con el monto por material y el bono.
- **CA2.** Dado que trabajé varias semanas, cuando veo el gráfico, entonces aparecen las últimas 8 semanas.

Código: `pc4.py` (ganancias), `app/core/precios.py`, `src/pages/Ganancias.jsx`. Prueba: `test_ganancias_del_reciclador`.

## HU-27 · Revisar mis notificaciones
**Como** usuaria (Rosa), **quiero** ver la lista de avisos que recibí, **para** enterarme de lo que pasó aunque no tuviera la app abierta. *(Should · RF-27 complemento)*

- **CA1.** Dado que hay avisos sin leer, cuando veo la barra de navegación, entonces la campana muestra cuántos son.
- **CA2.** Dado que toco un aviso, cuando se abre, entonces queda como leído y voy a la pantalla relacionada.

Código: `app/services/notificaciones.py`, `app/websockets/manager.py`, `src/pages/Notificaciones.jsx`, campana en `src/components/Navbar.jsx`. Prueba: `test_notificaciones_marcar_leidas`.

## HU-28 · Reportar a la municipalidad
**Como** administradora (Valeria), **quiero** ver indicadores reales y descargar los kilos recolectados por material y por zona, **para** reportar a la Municipalidad de Puente Piedra el avance del programa de segregación. *(Should · RF-35)*

- **CA1.** Dado que entro al panel, cuando carga, entonces los indicadores se calculan con los datos reales.
- **CA2.** Dado que elijo un rango de fechas, cuando descargo el reporte, entonces obtengo un CSV que abre en Excel, sin datos personales.

Código: `pc4.py` (resumen, reporte, reporte_csv), `src/pages/AdminHome.jsx`. Prueba: `test_resumen_y_reporte_admin`.

## HU-29 · Pedirle a Reci que haga las cosas por mí
**Como** reciclador (Juan), **quiero** decirle a Reci «¿qué pedidos tengo?» o «acepta el primero», **para** trabajar con las manos ocupadas sin buscar botones. **Como** vecina (Lucía), **quiero** decirle «ya me recogieron», «cancela mi solicitud» o «canjea el boleto del sorteo», **para** resolverlo sin salir del chat. *(Must · RF-36)*

- **CA1.** Dado que pido mis pedidos, cuando Reci responde, entonces me los lee y los muestra como tarjetas con botones (Tomar, Aceptar, Rechazar, Cancelar, Ya me recogieron).
- **CA2.** Dado que digo «acepta ese», «el primero», «el #14» o «el de cartón», cuando Reci ejecuta la orden, entonces usa el pedido correcto; si hay duda, pregunta cuál y **nunca adivina otro material**.
- **CA3.** Dado que la orden gasta créditos o cancela un recojo, cuando la pido, entonces Reci pide confirmación y solo la ejecuta si digo «sí».
- **CA4.** Dado que Reci ejecutó una orden, cuando vuelvo a la pantalla, entonces la lista ya está actualizada y el otro actor recibe el aviso.

Código: `app/services/asistente_ordenes.py`, `app/services/operaciones.py` (las mismas reglas que los botones), `app/llm/nlu.py` (intenciones y referencias), `src/components/Reci/AsistenteReci.jsx`. Pruebas: `tests/test_asistente_ordenes.py` (20).

## HU-30 · Aprender la app con Recci
**Como** vecino nuevo, **quiero** que Recci me lleve a cada botón importante y me lo muestre, **para** aprender usando la app de verdad y no leyendo un manual. *(Should · RF-37)*

- **CA1.** Dado que entro por primera vez, cuando empieza el tutorial, entonces Recci camina hasta cada botón, lo señala y lo ilumina.
- **CA2.** Dado que toco el botón iluminado (por ejemplo «Nueva solicitud»), cuando lo toco, entonces se abre de verdad y el tutorial termina.
- **CA3.** Dado que tengo activado «reducir movimiento», cuando veo el tutorial, entonces Recci aparece en su sitio sin caminar.

Código: `src/components/Tutorial/TutorialRecci.jsx` y las marcas `data-tour` en cada página.

## HU-31 · Ver mi recojo en vivo y a qué hora llega
**Como** ciudadana (Lucía), **quiero** tocar mi solicitud y ver dónde está el reciclador, cuánto falta y a qué hora llegaría, **para** organizarme sin estar pendiente de la puerta. *(Must · RF-38)*

- **CA1.** Dado que mi recojo está pendiente o asignado, cuando abro el detalle, entonces veo una ventana de una hora («Llegaría entre 14:00 y 15:00 aprox.») dentro de la franja que elegí.
- **CA2.** Dado que el reciclador va en camino, cuando abro el detalle, entonces veo el mapa con su foto avanzando, los minutos que faltan y la hora de llegada; si no comparte su GPS, la pantalla dice «Ubicación aproximada».
- **CA3.** Dado que el estado cambia, cuando tengo el detalle abierto, entonces la línea de tiempo se actualiza sola (WebSocket).

Código: `app/services/detalle_solicitud.py` (estimar_llegada, linea_tiempo), `app/api/v1/pc5.py`, `src/pages/DetalleSolicitud.jsx`. Pruebas: `test_solicitud_con_extras_y_fotos`, `test_en_camino_tiene_hora_estimada`.

## HU-32 · Conocer a mi reciclador y calificarlo
**Como** ciudadana (Rosa), **quiero** ver la foto, las estrellas, las reseñas y el vehículo de quien viene a mi casa, y calificarlo al terminar, **para** sentirme segura y ayudar a otros vecinos a elegir. *(Should · RF-39)*

- **CA1.** Dado que mi recojo tiene reciclador, cuando veo el detalle, entonces aparece su foto, calificación, número de recojos, años reciclando, vehículo y los botones Llamar y Mensaje.
- **CA2.** Dado que toco «Ver perfil», cuando se abre su ficha, entonces veo la distribución de estrellas, lo que más destacan los vecinos y sus reseñas.
- **CA3.** Dado que confirmé la entrega, cuando lo califico con 1 a 5 estrellas, etiquetas y un comentario, entonces queda guardado una sola vez y el reciclador recibe el aviso.

Código: `detalle_solicitud.perfil_reciclador`, `pc5.py` (calificar, perfil), `src/components/Detalle/PerfilReciclador.jsx`. Pruebas: `test_perfil_reciclador_con_resenas`, `test_calificar_una_sola_vez`.

## HU-33 · Contarle al reciclador qué necesito
**Como** ciudadano (Miguel, usuario de silla de ruedas), **quiero** subir fotos de lo que voy a reciclar e indicar si necesito ayuda para cargar, si debe traer bolsas o si está en un piso alto, **para** que venga preparado. *(Must · RF-40)*

- **CA1.** Dado que estoy en el último paso de la solicitud, cuando abro «Agregar fotos y detalles», entonces puedo subir hasta 4 fotos, marcar opciones y escribir observaciones y una referencia.
- **CA2.** Dado que envié la solicitud, cuando un reciclador ve las disponibles, entonces ve mis opciones, observaciones y fotos.
- **CA3.** Dado que mi recojo sigue activo, cuando agrego más fotos desde el detalle, entonces se guardan y el reciclador asignado recibe un aviso.

Código: `detalle_solicitud.guardar_extras/agregar_fotos`, `src/components/NuevaSolicitud/Paso4Confirmacion.jsx`, `src/components/PanelReciclador/ExtrasRecojo.jsx`. Prueba: `test_solicitud_con_extras_y_fotos`.

## HU-34 · Recibir el comprobante de mi canje por correo
**Como** ciudadana (Lucía), **quiero** que el código de lo que canjeé me llegue al correo, **para** tenerlo a mano al ir donde el aliado, sin depender del reciclador. *(Should · RF-41)*

- **CA1.** Dado que canjeo una recompensa, cuando termina, entonces la app me dice a qué correo (enmascarado) envió el comprobante y me deja verlo.
- **CA2.** Dado que entro a «Mis correos», cuando abro uno, entonces veo el comprobante con el código, cómo usarlo y mi saldo restante.
- **CA3.** Dado que otra persona intenta abrir mi correo, cuando lo pide, entonces no lo encuentra.

Código: `app/services/correo.py`, `pc4.py` (canjear, correos), `src/components/Detalle/VisorCorreo.jsx`, `src/pages/Correos.jsx`. Prueba: `test_canje_envia_correo_y_respeta_nivel`.

## HU-35 · Saber cuánto me falta para el siguiente nivel y qué premios desbloqueo
**Como** ciudadano (Carlos), **quiero** ver todos los niveles, cuánto me falta para cada uno y qué premios exclusivos da, **para** tener una meta clara y seguir reciclando. *(Should · RF-42)*

- **CA1.** Dado que entro a Niveles, cuando carga, entonces veo los 7 niveles con su bono de eco-créditos, beneficios, premios exclusivos y los kilos que me faltan.
- **CA2.** Dado que un premio es de un nivel mayor al mío, cuando lo veo en la tienda, entonces aparece con candado y la app no me deja canjearlo.
- **CA3.** Dado que subí de nivel, cuando un reciclador confirma mi siguiente recojo, entonces recibo el bono de mi nivel en eco-créditos.

Código: `app/services/impacto.py` (NIVELES, tabla_niveles), `pc4.py` (niveles, canjear), `operaciones.confirmar_entrega` (bono), `src/pages/Niveles.jsx`, `src/pages/Canje.jsx`. Pruebas: `test_niveles_crecen_con_bono`, `test_canje_envia_correo_y_respeta_nivel`, `test_ciudadano_confirma_entrega`.

## Cambio sobre HU-20 · Saber que estoy sin conexión
Tras la revisión del equipo, el modo sin conexión **sí avisa**: una barra discreta («Sin conexión. Puedes seguir usando ReciApp: lo guardamos y lo enviamos solo al volver»), la etiqueta «Se enviará al volver la conexión» en el pedido guardado y «Volvió la conexión · enviando…» al reconectar. Todo sigue funcionando igual (RF-28).

## Complementos (sin historia propia)
- **Recuperar contraseña** (`/recuperar`): completa HU-01. Prueba `test_recuperar_y_restablecer`.
- **Tutorial de primer uso con Recci**: apoya HU-05 y HU-10 (aprendizaje de la app).
- **Términos y privacidad** (`/privacidad`): RNF de privacidad, Ley N.° 29733.
