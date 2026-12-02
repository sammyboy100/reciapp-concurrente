# Arquitectura: modelo C4

Los diagramas renderizados están en [`docs/arquitectura/`](arquitectura/) (PNG/SVG, generados con Graphviz desde los `.dot`). Abajo va la versión en Mermaid, que GitHub muestra directamente.

## Nivel 1: Contexto
![C4 contexto](arquitectura/c4-1-contexto.png)

```mermaid
C4Context
  title ReciApp: diagrama de contexto
  Person(ciu, "Ciudadano", "Programa recojos por voz o toque; incluye adultos mayores y personas con discapacidad")
  Person(rec, "Reciclador", "Toma solicitudes y registra evidencias")
  Person(adm, "Administrador", "Valida recicladores")
  System(app, "ReciApp", "PWA con asistente de voz, perfil adaptativo y salas")
  System_Ext(llm, "Proveedor LLM", "OpenAI, Groq, Anthropic, Gemini u Ollama local")
  System_Ext(osm, "OpenStreetMap", "Teselas y grafo vial")
  System_Ext(speech, "Web Speech API", "STT/TTS del navegador")
  System_Ext(smtp, "Servidor de correo (opcional)", "Comprobantes de canje por SMTP")
  Rel(ciu, app, "Usa", "HTTPS/WSS")
  Rel(rec, app, "Usa", "HTTPS/WSS")
  Rel(adm, app, "Administra", "HTTPS")
  Rel(app, llm, "Interpreta y redacta", "HTTPS/JSON")
  Rel(app, osm, "Mapas y rutas", "HTTPS")
  Rel(app, speech, "Voz es-PE")
  Rel(app, smtp, "Comprobante de canje", "SMTP")
```

## Nivel 2: Contenedores
![C4 contenedores](arquitectura/c4-2-contenedores.png)

```mermaid
C4Container
  title ReciApp: contenedores
  Person(u, "Ciudadano / Reciclador")
  System_Boundary(b, "ReciApp") {
    Container(pwa, "PWA", "React 18 + Vite", "UI, Reci, voz, perfil, salas")
    Container(sw, "Service Worker", "JS", "Caché y modo offline")
    Container(api, "API REST + WebSocket", "FastAPI", "Negocio, asistente, perfil, salas")
    Container(llm, "Capa LLM", "Python", "Fábrica de proveedores + NLU local")
    ContainerDb(db, "Base de datos", "PostgreSQL / SQLite", "Usuarios, solicitudes, perfiles JSON, salas")
  }
  System_Ext(ext, "Proveedor LLM")
  Rel(u, pwa, "Usa")
  Rel(pwa, sw, "Registra")
  Rel(pwa, api, "REST + WebSocket")
  Rel(api, llm, "completar()")
  Rel(llm, ext, "HTTPS")
  Rel(api, db, "SQLAlchemy")
```

## Nivel 3: Componentes de la API
![C4 componentes](arquitectura/c4-3-componentes.png)

Componentes agregados en la PC4:

| Componente | Archivo | Responsabilidad |
|---|---|---|
| Operaciones | `app/services/operaciones.py` | Reglas únicas para tomar, aceptar, rechazar, cancelar y confirmar un recojo. Las usan los botones y el asistente, así nunca se comportan distinto. Aplica el bono del nivel al acreditar. |
| Órdenes de Reci | `app/services/asistente_ordenes.py` | Convierte «acepta el primero», «cancela el de 7 kg de plástico» o «ya me recogieron» en operaciones; pide confirmación antes de gastar créditos o cancelar, y pregunta cuál cuando hay duda. |
| Canje, niveles y reportes | `app/api/v1/pc4.py` | Catálogo con premios exclusivos por nivel, canje con código, tabla de niveles, centros de acopio, ganancias del reciclador, historial de avisos y reporte para la municipalidad (CSV). |
| Detalle del recojo | `app/api/v1/pc5.py`, `app/services/detalle_solicitud.py` | Hora estimada de llegada, línea de tiempo, fotos y observaciones del vecino, perfil público del reciclador (estrellas, reseñas, vehículo) y calificación. |
| Correo | `app/services/correo.py` | Guarda cada comprobante en la bandeja de la app y, si hay SMTP configurado, también lo envía. |
| Notificaciones | `app/services/notificaciones.py` | Guarda los avisos que llegan por WebSocket para el historial de la campana. |

En el cliente, la **cola sin conexión** (`src/lib/colaOffline.js`) y **Reci sin servidor** (`src/lib/reciSinConexion.js`) permiten pedir un recojo sin internet; al volver la red, `SincronizadorGlobal` lo envía solo.

## Decisiones de diseño
| Decisión | Motivo |
|---|---|
| **El NLU local siempre corre**, aunque haya un LLM remoto | Respuesta determinista para los *slots* (material, kg, día, franja), el sistema sigue funcionando sin internet o sin cuota, y no hay costo en la demo. |
| **El LLM debe devolver JSON** con `intencion`, `slots`, `emocion` y `respuesta` | Lo validamos y lo fusionamos con el NLU. Si el JSON es inválido, se usa el NLU sin romper el flujo. |
| **Perfil como documento JSON** + función pura `aplicar_evento` | Esquema evolutivo (se completan las claves nuevas) y comportamiento adaptativo 100 % testeable. |
| **STT/TTS en el navegador** | Sin costo ni latencia de servidor y con privacidad (el audio no sale del dispositivo en Chrome con reconocimiento local). Si no hay soporte, hay alternativa por texto. |
| **WebSocket único por usuario** reutilizado para tracking y salas | Menos conexiones; el gestor ya soporta varias pestañas. |
| **SQLite opcional** | La app corre en cualquier laptop sin instalar PostgreSQL (Nota 2 del enunciado). |
| **Una sola capa de operaciones** para botones y asistente (PC4) | Una orden por voz y un toque aplican exactamente las mismas reglas y permisos; las pruebas cubren ambos caminos. |
| **Tablas nuevas en lugar de columnas nuevas** (PC4) | `create_all()` crea `canjes`, `calificaciones`, `solicitud_extras`, `correos`… en bases que ya tienen datos (volumen de Docker), sin migraciones. |
| **Correo con bandeja interna y SMTP opcional** (PC4) | La demo funciona sin internet ni credenciales; con `SMTP_HOST` el mismo comprobante también sale por correo real. |
| **Ubicación estimada cuando no hay GPS** (PC4) | Si el reciclador no comparte su ubicación, el detalle muestra una posición aproximada sobre el trayecto y lo dice en pantalla («Ubicación aproximada»). |
