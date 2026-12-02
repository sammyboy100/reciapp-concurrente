"""Experimento 2: clúster Raft de 3 nodos.

Levanta 3 nodos Raft (raft/dog_node.py) en esta máquina, mide rendimiento y
latencia con clientes concurrentes, apaga al líder varias veces y mide cuánto
tarda el clúster en volver a confirmar comandos. Al final apaga todo.

Uso:  python experimento_raft.py            (5 caídas del líder)
      python experimento_raft.py --caidas 3
"""
import argparse, json, os, shutil, signal, socket, statistics, subprocess, sys, threading, time

AQUI = os.path.dirname(os.path.abspath(__file__))
NODO = os.path.join(AQUI, "..", "raft", "dog_node.py")
DATOS = os.path.join(AQUI, "datos_raft")
PUERTO = {1: 8001, 2: 8002, 3: 8003}


def pedir(puerto, req, timeout=1.5):
    s = socket.create_connection(("127.0.0.1", puerto), timeout=timeout)
    f = s.makefile("rw", encoding="utf-8")
    f.write(json.dumps(req) + "\n"); f.flush()
    while True:
        r = json.loads(f.readline())
        if r.get("rid") == req["rid"]:
            s.close(); return r


def arrancar(i):
    return subprocess.Popen([sys.executable, NODO, "--id", str(i), "--local", "3", "--data", os.path.join(DATOS, f"n{i}")],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def lider():
    for i in PUERTO:
        try:
            if pedir(PUERTO[i], {"op": "status", "rid": 1})["role"] == "lider":
                return i
        except OSError:
            pass


def esperar_lider(max_s=10):
    t = time.time()
    while time.time() - t < max_s:
        l = lider()
        if l: return l
        time.sleep(0.2)
    raise SystemExit("No se eligió líder: ¿están libres los puertos 7001-7003 y 8001-8003?")


def cliente(puerto, n, lat, errores):
    s = socket.create_connection(("127.0.0.1", puerto), timeout=5)
    f = s.makefile("rw", encoding="utf-8")
    for i in range(n):
        t = time.perf_counter()
        f.write(json.dumps({"op": "bench", "rid": i, "id": f"b{puerto}-{threading.get_ident()}-{i}", "pad": "x" * 64}) + "\n"); f.flush()
        while True:
            r = json.loads(f.readline())
            if r.get("rid") == i: break
        (lat.append((time.perf_counter() - t) * 1000) if r.get("ok") else errores.append(r))
    s.close()


def rendimiento(puerto, clientes=10, n=100):
    lat, errores = [], []
    t0 = time.perf_counter()
    hilos = [threading.Thread(target=cliente, args=(puerto, n, lat, errores)) for _ in range(clientes)]
    [h.start() for h in hilos]; [h.join() for h in hilos]
    dur = time.perf_counter() - t0
    lat.sort()
    return {"comandos": len(lat), "errores": len(errores), "comandos_por_s": round(len(lat) / dur),
            "p50_ms": round(statistics.median(lat), 1), "p95_ms": round(lat[int(len(lat) * .95)], 1)}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--caidas", type=int, default=5); a = ap.parse_args()
    shutil.rmtree(DATOS, ignore_errors=True)
    procs = {i: arrancar(i) for i in PUERTO}
    try:
        L = esperar_lider()
        seguidor = next(i for i in PUERTO if i != L)
        print("Líder inicial: nodo", L)
        print("Rendimiento vía líder:   ", rendimiento(PUERTO[L]))
        print("Rendimiento vía seguidor:", rendimiento(PUERTO[seguidor]))
        tiempos = []
        for k in range(a.caidas):
            L = esperar_lider()
            procs[L].send_signal(signal.SIGKILL if hasattr(signal, "SIGKILL") else signal.SIGTERM)
            t0 = time.perf_counter()
            otro = next(i for i in PUERTO if i != L); n = 0
            while True:
                n += 1
                try:
                    if pedir(PUERTO[otro], {"op": "bench", "rid": n, "id": f"f{k}-{n}", "pad": "x"}, timeout=0.3).get("ok"):
                        break
                except OSError:
                    pass
            ms = round((time.perf_counter() - t0) * 1000)
            tiempos.append(ms)
            print(f"Caída {k + 1}: se apagó el nodo {L}; nuevo líder: nodo {esperar_lider()}; servicio de vuelta en {ms} ms")
            procs[L] = arrancar(L); time.sleep(3)
        print("Recuperación (ms):", tiempos, "| mediana:", statistics.median(tiempos))
    finally:
        for p in procs.values():
            p.terminate()


if __name__ == "__main__":
    main()
