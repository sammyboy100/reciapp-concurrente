"""Carrera de recicladores: N hilos intentan tomar M pedidos a la vez.
Ingenuo: lee el estado y luego escribe (con 2 ms de latencia de red entre ambos).
Atómico: UPDATE ... WHERE estado='pendiente' (lo que usa ReciApp)."""
import sqlite3, threading, time, random, sys, os, statistics
def preparar(db, m):
    if os.path.exists(db): os.remove(db)
    c = sqlite3.connect(db); c.execute("PRAGMA journal_mode=WAL")
    c.execute("create table s(id integer primary key, estado text, reciclador int)")
    c.execute("create table toma(sol int, rec int)")
    c.executemany("insert into s values(?, 'pendiente', null)", [(i,) for i in range(m)]); c.commit(); c.close()
def correr(modo, n=200, m=50, db="carrera.db"):
    preparar(db, m); barrera = threading.Barrier(n); lat = []
    def rec(r):
        c = sqlite3.connect(db, timeout=30, isolation_level=None); barrera.wait()
        for sid in random.sample(range(m), m):
            t = time.perf_counter()
            if modo == "ingenuo":
                est = c.execute("select estado from s where id=?", (sid,)).fetchone()[0]
                time.sleep(0.002)
                ok = est == "pendiente"
                if ok: c.execute("update s set estado='en_camino', reciclador=? where id=?", (r, sid))
            else:
                ok = c.execute("update s set estado='en_camino', reciclador=? where id=? and estado='pendiente'", (r, sid)).rowcount == 1
            if ok: c.execute("insert into toma values(?,?)", (sid, r)); lat.append(time.perf_counter() - t)
        c.close()
    t0 = time.perf_counter(); hs = [threading.Thread(target=rec, args=(r,)) for r in range(n)]
    [h.start() for h in hs]; [h.join() for h in hs]; dur = time.perf_counter() - t0
    c = sqlite3.connect(db)
    exitos = c.execute("select count(*) from toma").fetchone()[0]
    dup = c.execute("select count(*) from (select sol from toma group by sol having count(*)>1)").fetchone()[0]
    return exitos, dup, dur
if __name__ == "__main__":
    for modo in ("ingenuo", "atomico"):
        rs = [correr(modo) for _ in range(5)]
        print(modo, "tomas exitosas:", [r[0] for r in rs], "pedidos duplicados:", [r[1] for r in rs], "dur s:", [round(r[2],2) for r in rs])
