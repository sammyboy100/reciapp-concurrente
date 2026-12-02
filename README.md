# ReciApp: asignación distribuida de recojos con consenso Raft

Proyecto para la **Feria de Experimentos y Concurso de Proyectos 2026-2** (Facultad de Ciencias, UNI).
Curso: Programación Concurrente y Distribuida · Docente: Yuri Núñez Medrano.

**Equipo:** Erick D. Ortega Moran, Arturo M. Osorio Miranda, Sergio S. Ninasivincha Ore, Darcy Ortega Sullcaccori.

---

## Qué hay en este repositorio

Es **ReciApp completa** (la app que ya funciona: frontend, backend y base de datos) **más** el trabajo del curso de Concurrente y Distribuida: el algoritmo de consenso Raft y los experimentos.

```
reciapp-frontend/   app web (React + Vite, PWA): vecino, reciclador y administrador
reciapp-backend/    API (Python, FastAPI, WebSocket) y base de datos (PostgreSQL)
docker-compose.yml  levanta la app completa con un solo comando
raft/               nodo Raft implementado desde cero (Python: socket, threading, queue)
experimentos/       carrera de recicladores y pruebas del clúster Raft
banner/             banner de la feria (plantilla oficial + scripts que lo llenan)
docs/               arquitectura, instalación, historias de usuario y capturas de ReciApp
RECIAPP.md          descripción completa de la app ReciApp
```

### Levantar la app ReciApp

```bash
docker compose up -d --build
```

Luego abre http://localhost:4180. Cuentas de prueba (contraseña `Reciapp2026!`): `lucia@reciapp.pe` (vecina), `juan.reciclador@reciapp.pe` (reciclador), `admin@reciapp.pe` (administrador). Más detalles en [RECIAPP.md](RECIAPP.md) y [docs/INSTALACION.md](docs/INSTALACION.md).

La asignación de pedidos de la app ya usa la operación atómica (`reciapp-backend/app/crud/crud_solicitud.py`, función `tomar`).

## La idea en una frase

En ReciApp, un vecino de Puente Piedra pide un recojo y los recicladores cercanos lo «toman» desde su celular. Este proyecto garantiza que **cada pedido tenga un solo dueño**, aunque cientos de recicladores lo intenten al mismo tiempo y aunque se caiga un servidor.

## El problema

### 1. Condición de carrera
Si el servidor asigna un pedido en dos pasos, primero **lee** («¿sigue pendiente?») y después **escribe** («ahora es de Juan»), queda un hueco entre ambos. Si en ese hueco Rosa también lee, los dos ven «pendiente» y los dos se lo llevan.

| Momento | Juan | Rosa |
|---|---|---|
| 1 | lee: «pendiente» | |
| 2 | | lee: «pendiente» (Juan aún no escribe) |
| 3 | escribe: «es de Juan» | |
| 4 | | escribe: «es de Rosa» |

Resultado: dos recicladores van a la misma casa.

### 2. Punto único de falla
Si solo hay un servidor y se cae, nadie puede tomar pedidos.

## La solución

### Operación atómica
Se juntan los dos pasos en **una sola orden** que la base de datos ejecuta sin que nadie pueda meterse a la mitad:

```sql
UPDATE solicitudes SET estado = 'en_camino', reciclador_id = :juan
WHERE id = :pedido AND estado = 'pendiente'
```

«Asígnamelo **solo si** sigue pendiente». Si llegan dos a la vez, la base atiende a uno primero; para el segundo la condición ya no se cumple y la app le dice «alguien más lo tomó primero».

### Consenso con Raft
La operación atómica protege a **un** servidor. Para tener **varios** (y que uno pueda caerse) usamos Raft:

- Los nodos eligen un **líder** por votación.
- Cada «Tomar» se envía al líder, que lo agrega a un **registro (log)** y lo copia a los demás.
- El comando queda **confirmado cuando lo guarda la mayoría** (2 de 3). Todos aplican los comandos en el mismo orden, así que el segundo intento siempre pierde, en cualquier nodo.
- Si el líder deja de responder, cuando vence el **temporizador de elección** de los seguidores (base de 500 ms con variación aleatoria) se vota uno nuevo y el servicio continúa.
- Con 2f + 1 nodos se toleran f caídas: con 3 nodos, 1; con 5, 2.

**Concurrencia dentro de cada nodo:** un único hilo de consenso es el dueño del log; los hilos de red (un emisor por vecino, un lector por conexión) le pasan el trabajo por colas (`queue.Queue`). Como solo un hilo modifica el log, no hay condiciones de carrera internas.

El nodo Raft (`raft/dog_node.py`) es nuestra implementación desde cero en Python (solo biblioteca estándar: `socket`, `threading`, `queue`), tomada de nuestro proyecto anterior DogMessenger.

## Experimentos

### Experimento 1: carrera de recicladores (`experimentos/carrera.py`)
- 200 hilos (recicladores) intentan tomar los mismos 50 pedidos en orden aleatorio; arrancan todos juntos con una barrera (`threading.Barrier`).
- **Versión ingenua:** lee, espera 2 ms (latencia de red simulada) y escribe.
- **Versión atómica:** un solo `UPDATE … WHERE estado = 'pendiente'`.
- Se cuentan las tomas exitosas y los pedidos con más de un dueño. 5 corridas por versión. Usa SQLite en modo WAL.

### Experimento 2: clúster Raft (`experimentos/experimento_raft.py`)
- Levanta 3 nodos en la misma máquina.
- 10 clientes concurrentes envían 1 000 comandos al líder y 1 000 a un seguidor (que los reenvía al líder).
- Apaga al líder varias veces y mide cuánto tarda el clúster en volver a confirmar comandos.

## Resultados (los del banner)

| Medición | Resultado |
|---|---|
| Pedidos duplicados, versión ingenua | 44 – 49 de 50 por corrida |
| Pedidos duplicados, versión atómica | **0** en las 5 corridas |
| Comandos/s vía líder | 4 977 |
| Comandos/s vía seguidor | 4 682 |
| Latencia p50 / p95 | 1,8 / 3,0 ms |
| Vuelta del servicio al apagar al líder | 0,6 – 2,0 s (mediana 1,3 s) |

Las cifras cambian un poco en cada ejecución y según la computadora; lo que se mantiene es el patrón: casi todo duplicado sin coordinación, 0 con la operación atómica, y recuperación en uno a dos tiempos de elección.

## Cómo correrlo

Requisito: Python 3.10 o superior. No necesita instalar nada.

```bash
python experimentos/carrera.py          # experimento 1 (~15 s)
python experimentos/experimento_raft.py # experimento 2 (~30 s)
```

El experimento 2 usa los puertos 7001-7003 y 8001-8003 en `127.0.0.1`.

Para levantar los nodos a mano (por ejemplo, en la demo, en tres terminales) y apagar uno con Ctrl+C:

```bash
python raft/dog_node.py --id 1 --local 3
python raft/dog_node.py --id 2 --local 3
python raft/dog_node.py --id 3 --local 3
```

## Siguiente paso
Conectar el botón «Tomar» de la app ReciApp (FastAPI) al clúster Raft, para que la asignación real pase por el consenso, y repetir las pruebas con 5 nodos.

## Referencias
1. Ongaro, D. y Ousterhout, J. (2014). *In Search of an Understandable Consensus Algorithm*. USENIX ATC.
2. Lamport, L. (1978). *Time, Clocks, and the Ordering of Events in a Distributed System*. Communications of the ACM, 21(7).
