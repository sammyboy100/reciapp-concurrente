#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dog Messenger - nodo servidor en PYTHON (LP2).
Solo biblioteca estandar: socket + threading. Implementa desde cero RAFT y el
consenso BASADO EN DAG, con el mismo protocolo de red (JSON por linea sobre TCP)
que los nodos Java, Go y Node.js, por lo que puede formar cluster con ellos.

Uso:
  python3 dog_node.py --id 2 --conf cluster.conf --algo raft --data datos/n2

Hilos: 1 hilo de consenso (unico dueño del log), 1 emisor por vecino, 1 lector
por conexion entrante y 2 por cliente. Se comunican con colas (queue.Queue).
"""
import argparse
import hashlib
import json
import os
import queue
import random
import re
import socket
import threading
import time


def dumps(o):
    return json.dumps(o, separators=(",", ":"), ensure_ascii=False)


def now_ms():
    return int(time.time() * 1000)


def sha256hex(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


# ------------------------------------------------------------------ configuracion
class Config:
    def __init__(self, nodes):
        self.nodes = sorted(nodes, key=lambda n: n["id"])
        self.ids = [n["id"] for n in self.nodes]
        self.n = len(self.nodes)
        self.quorum = self.n // 2 + 1

    @staticmethod
    def load(path):
        nodes = []
        with open(path, encoding="utf-8") as f:
            for line in f:
                p = line.split()
                if not p or p[0].startswith("#"):
                    continue
                nodes.append({"id": int(p[0]), "host": p[1], "peer": int(p[2]), "client": int(p[3]),
                              "http": int(p[4]) if len(p) > 4 else 0})
        return Config(nodes)

    @staticmethod
    def local(n):
        return Config([{"id": i, "host": "127.0.0.1", "peer": 7000 + i, "client": 8000 + i, "http": 9000 + i}
                       for i in range(1, n + 1)])

    def get(self, i):
        return next(x for x in self.nodes if x["id"] == i)


# ------------------------------------------------------------------ maquina de estados
class AppState:
    """Misma logica determinista que AppState.java (ver comentarios alli)."""

    def __init__(self):
        self.log, self.ids = [], set()
        self.users, self.chats, self.blobs, self.clones = {}, {}, {}, {}
        self.digest = "0"

    def apply(self, cmd):
        cid = cmd.get("id")
        if not isinstance(cid, str) or cid in self.ids:
            return False
        self.ids.add(cid)
        self.log.append(cmd)
        seq = len(self.log)
        self.digest = sha256hex(self.digest + "|" + cid)
        t = cmd.get("t")
        if t == "user":
            if cmd.get("name") is not None:
                self.users.setdefault(cmd["name"], cmd)
        elif t == "chat":
            if cmd.get("chat") is not None and cmd["chat"] not in self.chats:
                self.chats[cmd["chat"]] = set(str(m) for m in cmd.get("members", []))
        elif t == "member":
            ms = self.chats.get(cmd.get("chat"))
            if ms is not None and cmd.get("user") is not None:
                ms.add(cmd["user"])
        elif t == "blob":
            if cmd.get("blob") is not None:
                self.blobs.setdefault(cmd["blob"], seq)
        elif t == "clone":
            if cmd.get("token") is not None:
                self.clones[cmd["token"]] = seq
        elif t == "cloned":
            self.clones.pop(cmd.get("token"), None)
        return True

    def is_member(self, chat, user):
        return user in self.chats.get(chat, ())

    def visible(self, cmd, user):
        t = cmd.get("t")
        if t == "user":
            return True
        if t in ("chat", "member", "msg", "blob"):
            return self.is_member(cmd.get("chat"), user)
        return False

    @staticmethod
    def view(cmd):
        if cmd.get("t") in ("user", "blob"):
            return {k: v for k, v in cmd.items() if k not in ("ver", "ek", "data")}
        return cmd


# ------------------------------------------------------------------ red entre nodos
class Peer(threading.Thread):
    def __init__(self, node, info):
        super().__init__(daemon=True)
        self.node, self.info = node, info
        self.q = queue.Queue(maxsize=20000)
        self.up = False

    def offer(self, line):
        if not self.up:
            return
        try:
            self.q.put_nowait(line)
            self.node.msgs += 1
            self.node.bytes += len(line) + 1
        except queue.Full:
            pass

    def run(self):
        while self.node.running:
            try:
                s = socket.create_connection((self.info["host"], self.info["peer"]), timeout=1)
                s.settimeout(None)
                s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
                while not self.q.empty():
                    self.q.get_nowait()
                self.up = True
                while self.node.running:
                    buf = [self.q.get()]
                    while len(buf) < 64 and not self.q.empty():
                        buf.append(self.q.get_nowait())
                    s.sendall(("\n".join(buf) + "\n").encode("utf-8"))
            except OSError:
                pass
            self.up = False
            time.sleep(0.15)


def read_lines(sock):
    """Generador de lineas JSON de un socket TCP."""
    f = sock.makefile("rb", buffering=1 << 16)
    for raw in f:
        if raw.strip():
            yield json.loads(raw)


# ------------------------------------------------------------------ RAFT
class Raft:
    FOLLOWER, CANDIDATE, LEADER = "seguidor", "candidato", "lider"

    def __init__(self, node):
        self.node, self.me = node, node.id
        self.peers = [i for i in node.cfg.ids if i != node.id]
        self.term, self.voted = 0, 0
        self.log = []                      # [{"term":t,"cmd":c}]  log[i-1] = indice i
        self.commit = self.applied = 0
        self.role, self.leader = Raft.FOLLOWER, 0
        self.votes = set()
        self.next, self.match, self.inflight, self.last_sent, self.sent_lc = {}, {}, {}, {}, {}
        self.flying, self.loaded = {}, {}  # AppendEntries sin respuesta / de ellos, los que llevan entradas
        self.in_log, self.pending = set(), {}
        self.last_fwd = 0
        self.elections = 0
        self.log_path = os.path.join(node.data, "raft.log")
        self.meta_path = os.path.join(node.data, "raft.meta")

    def start(self):
        if os.path.exists(self.meta_path):
            with open(self.meta_path, encoding="utf-8") as f:
                m = json.load(f)
                self.term, self.voted = m["term"], m["voted"]
        if os.path.exists(self.log_path):
            with open(self.log_path, encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        self._add(json.loads(line))
        self.out = open(self.log_path, "a", encoding="utf-8")
        self._reset_timer()

    def _reset_timer(self):
        e = self.node.election_ms
        self.deadline = now_ms() + e + random.randint(0, e)

    def _save_meta(self):
        tmp = self.meta_path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(dumps({"term": self.term, "voted": self.voted}))
        os.replace(tmp, self.meta_path)

    def _add(self, e):
        self.log.append(e)
        if e["cmd"] is not None:
            self.in_log.add(e["cmd"]["id"])

    def _append(self, e):
        self._add(e)
        self.out.write(dumps(e) + "\n")

    def _truncate_from(self, idx):
        while len(self.log) >= idx:
            e = self.log.pop()
            if e["cmd"] is not None:
                self.in_log.discard(e["cmd"]["id"])
        self.out.close()
        with open(self.log_path, "w", encoding="utf-8") as f:
            for e in self.log:
                f.write(dumps(e) + "\n")
        self.out = open(self.log_path, "a", encoding="utf-8")

    def _term_at(self, i):
        return 0 if i == 0 else self.log[i - 1]["term"]

    def _become_follower(self, t):
        if t > self.term:
            self.term, self.voted = t, 0
            self._save_meta()
        if self.role != Raft.FOLLOWER:
            self.node.info("paso a SEGUIDOR (termino %d)" % self.term)
        self.role = Raft.FOLLOWER

    def _start_election(self):
        self.role, self.leader = Raft.CANDIDATE, 0
        self.term += 1
        self.voted = self.me
        self._save_meta()
        self.votes = {self.me}
        self.elections += 1
        self._reset_timer()
        self.node.info("timeout de eleccion -> CANDIDATO (termino %d)" % self.term)
        self.node.broadcast({"m": "rv", "term": self.term, "lli": len(self.log), "llt": self._term_at(len(self.log))})
        if len(self.votes) >= self.node.cfg.quorum:
            self._become_leader()

    def _become_leader(self):
        self.role, self.leader = Raft.LEADER, self.me
        self.node.info("*** elegido LIDER del termino %d con %d votos ***" % (self.term, len(self.votes)))
        for p in self.peers:
            self.next[p], self.match[p], self.inflight[p], self.last_sent[p] = len(self.log) + 1, 0, 0, 0
            self.sent_lc[p] = self.flying[p] = self.loaded[p] = 0
        self._append({"term": self.term, "cmd": None})
        for c in list(self.pending.values()):
            if c["id"] not in self.in_log:
                self._append({"term": self.term, "cmd": c})
        self.out.flush()
        self._replicate()
        self._advance_commit()

    def _replicate(self):
        for p in self.peers:
            self._send_append(p, False)

    def _send_append(self, p, force):
        now = now_ms()
        if not force and self.loaded[p] > 0 and now - self.inflight[p] < 250:
            return  # ya viajan entradas sin confirmar: las nuevas saldran juntas, en lote
        # Si lo unico en vuelo es un latido o un aviso de commit no se espera su
        # respuesta ("pipelining"): next[p] es optimista y avanza al enviar.
        ni = self.next[p]
        es, size, i = [], 0, ni
        while i <= len(self.log) and len(es) < 512 and size < 2000000:
            e = self.log[i - 1]
            es.append(e)
            d = e["cmd"].get("data") if e["cmd"] else None
            size += 200 + (len(d) if isinstance(d, str) else 0)
            i += 1
        self.node.send(p, {"m": "ae", "term": self.term, "pli": ni - 1, "plt": self._term_at(ni - 1),
                           "entries": es, "lc": self.commit})
        self.next[p] = ni + len(es)
        self.flying[p] += 1
        if es:
            self.loaded[p] += 1
        if not self.inflight[p]:
            self.inflight[p] = now
        self.last_sent[p] = now
        self.sent_lc[p] = self.commit

    def _rewind(self, p, next_index):
        """Deja al vecino p sin envios pendientes y fija desde que indice se le seguira enviando."""
        self.next[p], self.inflight[p], self.flying[p], self.loaded[p] = next_index, 0, 0, 0

    def _advance_commit(self):
        m = sorted([self.match[p] for p in self.peers] + [len(self.log)])
        n = m[len(m) - self.node.cfg.quorum]
        if n > self.commit and self._term_at(n) == self.term:
            self.commit = n
            self._apply()
            for p in self.peers:
                if not self.inflight[p]:
                    self._send_append(p, False)

    def _apply(self):
        while self.applied < self.commit:
            self.applied += 1
            c = self.log[self.applied - 1]["cmd"]
            if c is not None:
                self.pending.pop(c["id"], None)
                self.node.apply_cmd(c)

    def propose(self, cmd):
        self.pending[cmd["id"]] = cmd
        if self.role == Raft.LEADER:
            if cmd["id"] not in self.in_log:
                self._append({"term": self.term, "cmd": cmd})
                self.out.flush()
                self._replicate()
                if not self.peers:
                    self._advance_commit()
        elif self.leader:
            self.node.send(self.leader, {"m": "fwd", "cmds": [cmd]})

    def tick(self, now):
        if self.role == Raft.LEADER:
            hb = max(40, self.node.election_ms // 5)
            for p in self.peers:
                stuck = self.inflight[p] and now - self.inflight[p] >= 250
                if stuck:  # sin respuesta: se retransmite desde lo ultimo confirmado
                    self._rewind(p, self.match[p] + 1)
                    self._send_append(p, True)
                elif now - self.last_sent[p] >= hb:
                    self._send_append(p, True)
        elif now >= self.deadline:
            self._start_election()
        if self.role != Raft.LEADER and self.leader and self.pending and now - self.last_fwd > 300:
            self.last_fwd = now
            self.node.send(self.leader, {"m": "fwd", "cmds": list(self.pending.values())[:200]})
        if len(self.pending) > 50000:
            self.pending.clear()

    def on_message(self, m):
        frm, t, kind = m["from"], m.get("term", 0), m["m"]
        if kind == "rv":
            if t > self.term:
                self._become_follower(t)
            last = len(self.log)
            up = m["llt"] > self._term_at(last) or (m["llt"] == self._term_at(last) and m["lli"] >= last)
            grant = t == self.term and self.voted in (0, frm) and up
            if grant:
                self.voted = frm
                self._save_meta()
                self._reset_timer()
            self.node.send(frm, {"m": "rvr", "term": self.term, "granted": grant})
        elif kind == "rvr":
            if t > self.term:
                self._become_follower(t)
            elif self.role == Raft.CANDIDATE and t == self.term and m.get("granted"):
                self.votes.add(frm)
                if len(self.votes) >= self.node.cfg.quorum:
                    self._become_leader()
        elif kind == "ae":
            if t < self.term:
                self.node.send(frm, {"m": "aer", "term": self.term, "ok": False, "hint": len(self.log) + 1})
                return
            self._become_follower(t)
            if self.leader != frm:
                self.node.info("reconozco como lider al nodo %d (termino %d)" % (frm, self.term))
            self.leader = frm
            self._reset_timer()
            pli = m["pli"]
            if pli > len(self.log):
                self.node.send(frm, {"m": "aer", "term": self.term, "ok": False, "hint": len(self.log) + 1})
                return
            if self._term_at(pli) != m["plt"]:
                h = pli
                while h > 1 and self._term_at(h - 1) == self._term_at(pli):
                    h -= 1
                self.node.send(frm, {"m": "aer", "term": self.term, "ok": False, "hint": h})
                return
            idx = pli
            for e in m["entries"]:
                idx += 1
                if idx <= len(self.log):
                    if self._term_at(idx) == e["term"]:
                        continue
                    self._truncate_from(idx)
                self._append({"term": e["term"], "cmd": e.get("cmd")})
            self.out.flush()
            if m["lc"] > self.commit:
                self.commit = min(m["lc"], pli + len(m["entries"]))
                self._apply()
            self.node.send(frm, {"m": "aer", "term": self.term, "ok": True, "mi": pli + len(m["entries"])})
        elif kind == "aer":
            if t > self.term:
                self._become_follower(t)
                return
            if self.role != Raft.LEADER or t != self.term:
                return
            if m.get("ok"):
                self.match[frm] = max(self.match[frm], m["mi"])
                left = max(0, self.flying[frm] - 1)
                self.flying[frm] = left
                if left == 0 or self.match[frm] + 1 >= self.next[frm]:  # todo lo enviado esta confirmado
                    self._rewind(frm, max(self.next[frm], self.match[frm] + 1))
                else:
                    self.inflight[frm] = now_ms()
                self._advance_commit()
                if self.next[frm] <= len(self.log) or self.sent_lc[frm] < self.commit:
                    self._send_append(frm, False)
            else:
                self._rewind(frm, max(1, min(self.next[frm] - 1, max(1, m.get("hint", 1)))))
                self._send_append(frm, False)
        elif kind == "fwd":
            if self.role == Raft.LEADER:
                new = False
                for c in m["cmds"]:
                    if c["id"] not in self.in_log:
                        self._append({"term": self.term, "cmd": c})
                        new = True
                if new:
                    self.out.flush()
                    self._replicate()

    def status(self):
        return {"role": self.role, "term": self.term, "leader": self.leader, "logLen": len(self.log),
                "commit": self.commit, "elections": self.elections}


# ------------------------------------------------------------------ DAG
class Dag:
    """Consenso basado en DAG (rondas tipo Narwhal + anclas tipo Bullshark, variante CFT).
    Ver la explicacion completa en Dag.java: esta clase sigue las mismas reglas."""

    def __init__(self, node):
        self.node, self.me = node, node.id
        self.ids, self.n, self.q = node.cfg.ids, node.cfg.n, node.cfg.quorum
        self.dag, self.by_round, self.quorum_at = {}, {}, {}
        self.have = {i: 0 for i in self.ids}
        self.waiting, self.tips = {}, {}
        self.blocked_on = {}  # padre faltante -> vertices que lo esperan
        self.txq, self.queued = [], set()
        self.my_round = self.quorum_round = self.max_round = self.last_anchor = self.undelivered = 0
        self.last_status = self.commits = 0
        self.loading = False
        self.path = os.path.join(node.data, "dag.log")

    def start(self):
        if os.path.exists(self.path):
            self.loading = True
            with open(self.path, encoding="utf-8") as f:
                for line in f:
                    if line.strip():
                        self._receive(json.loads(line))
            self.loading = False
        self.my_round = self.have[self.me]
        self.out = open(self.path, "a", encoding="utf-8")

    def _anchor_of(self, r):
        return self.ids[(r // 2) % self.n]

    def _receive(self, w):
        vid = "%d:%d" % (w["r"], w["a"])
        if vid in self.dag or vid in self.waiting or w["r"] < 1:
            return
        v = {"r": w["r"], "a": w["a"], "id": vid, "p": [str(x) for x in w.get("p", [])],
             "tx": w.get("tx", []), "delivered": False, "wire": w}
        miss = self._missing(v)
        if miss is not None:
            self.waiting[vid] = v
            self.blocked_on.setdefault(miss, []).append(v)
            return
        ready = [v]
        while ready:  # insertar y destrabar a los que esperaban justo este vertice
            x = ready.pop(0)
            self._insert(x)
            for y in self.blocked_on.pop(x["id"], []):
                m = self._missing(y)
                if m is None:
                    del self.waiting[y["id"]]
                    ready.append(y)
                else:
                    self.blocked_on.setdefault(m, []).append(y)

    def _missing(self, v):
        """Primer padre que aun no esta en el grafo (None si estan todos)."""
        for p in v["p"]:
            if p not in self.dag:
                return p
        return None

    def _insert(self, v):
        v["at"] = 0 if self.loading else now_ms()
        self.dag[v["id"]] = v
        row = self.by_round.setdefault(v["r"], {})
        row[v["a"]] = v
        self.have[v["a"]] = max(self.have[v["a"]], v["r"])
        self.max_round = max(self.max_round, v["r"])
        if len(row) == self.q:
            self.quorum_at[v["r"]] = v["at"]
            self.quorum_round = max(self.quorum_round, v["r"])
        for p in v["p"]:
            self.tips.pop(p, None)
        self.tips[v["id"]] = True
        if v["tx"]:
            self.undelivered += 1
        if not self.loading:
            self.out.write(dumps(v["wire"]) + "\n")
            self.out.flush()
        self._try_commit()

    def _try_advance(self, now):
        t = self.quorum_round + 1
        if t <= self.my_round:
            return
        if not (self.txq or self.undelivered > 0 or self.max_round >= t):
            return
        R = self.quorum_round
        if R > 0 and R % 2 == 0 and self._anchor_of(R) not in self.by_round[R] \
                and self.node.peers[self._anchor_of(R)].up \
                and self.have[self._anchor_of(R)] >= R - 6 \
                and now < self.quorum_at[R] + max(60, self.node.election_ms // 3):
            return
        ps = {}
        if R > 0:
            for p in self.by_round[R].values():
                ps[p["id"]] = True
        for tip in self.tips:
            if self.dag[tip]["r"] < t:
                ps[tip] = True
        if self.have[self.me] > 0:
            ps["%d:%d" % (self.have[self.me], self.me)] = True
        tx, size = [], 0
        while self.txq and len(tx) < 512 and size < 2000000:
            c = self.txq.pop(0)
            self.queued.discard(c["id"])
            tx.append(c)
            d = c.get("data")
            size += 200 + (len(d) if isinstance(d, str) else 0)
        w = {"r": t, "a": self.me, "p": list(ps), "tx": tx}
        self.my_round = t
        self._insert({"r": t, "a": self.me, "id": "%d:%d" % (t, self.me), "p": list(ps), "tx": tx,
                      "delivered": False, "wire": w})
        self.node.broadcast({"m": "vx", "v": w})

    def _try_commit(self):
        a = self.last_anchor + 2
        while a + 1 <= self.max_round:
            if a > self.last_anchor:
                anchor = self.by_round.get(a, {}).get(self._anchor_of(a))
                nxt = self.by_round.get(a + 1)
                if anchor is not None and nxt is not None:
                    votes = sum(1 for v in nxt.values() if anchor["id"] in v["p"])
                    if votes >= self.q:
                        self._commit_chain(anchor)
            a += 2

    def _commit_chain(self, anchor):
        chain, cur = [anchor], anchor
        r = anchor["r"] - 2
        while r > self.last_anchor:
            b = self.by_round.get(r, {}).get(self._anchor_of(r))
            if b is not None and self._path(cur, b):
                chain.append(b)
                cur = b
            r -= 2
        self.last_anchor = anchor["r"]
        for b in reversed(chain):
            self._deliver(b)

    def _path(self, frm, to):
        st, seen = [frm], set()
        while st:
            v = st.pop()
            if v is to:
                return True
            for p in v["p"]:
                x = self.dag[p]
                if x["r"] >= to["r"] and not x["delivered"] and p not in seen:
                    seen.add(p)
                    st.append(x)
        return False

    def _deliver(self, anchor):
        hist, st, seen = [], [anchor], {anchor["id"]}
        while st:
            v = st.pop()
            hist.append(v)
            for p in v["p"]:
                x = self.dag[p]
                if not x["delivered"] and p not in seen:
                    seen.add(p)
                    st.append(x)
        hist.sort(key=lambda v: (v["r"], v["a"]))
        self.commits += 1
        for v in hist:
            v["delivered"] = True
            if v["tx"]:
                self.undelivered -= 1
            for c in v["tx"]:
                self.node.apply_cmd(c)

    def propose(self, cmd):
        if cmd["id"] not in self.queued:
            self.queued.add(cmd["id"])
            self.txq.append(cmd)
        self._try_advance(now_ms())

    def tick(self, now):
        self._try_advance(now)
        if now - self.last_status >= 200:
            self.last_status = now
            self.node.broadcast({"m": "st", "have": [self.have[i] for i in self.ids]})

    def on_message(self, m):
        if m["m"] == "vx":
            self._receive(m["v"])
            self._try_advance(now_ms())
        elif m["m"] == "st":
            if m.get("ask") not in (None, 0, self.me):
                return  # el nodo atrasado le pidio el lote a otro vecino
            h, now, sent = m["have"], now_ms(), 0
            idx = {i: k for k, i in enumerate(self.ids)}
            for r in sorted(x for x in self.by_round if x > min(h)):
                for v in self.by_round[r].values():
                    if v["r"] > h[idx[v["a"]]] and now - v["at"] > 300 and sent < 400:
                        self.node.send(m["from"], {"m": "vx", "v": v["wire"]})
                        sent += 1
                if sent >= 400:
                    break

    def status(self):
        return {"role": "par (sin lider)", "term": self.my_round, "leader": 0, "logLen": len(self.dag),
                "commit": self.last_anchor, "elections": 0, "anchors": self.commits, "waiting": len(self.waiting)}


# ------------------------------------------------------------------ nodo
class Session:
    def __init__(self, sock):
        self.sock, self.user, self.cursor, self.subscribed, self.closed = sock, None, 0, False, False
        self.out = queue.Queue()

    def push(self, obj):
        if not self.closed:
            self.out.put(dumps(obj))


class Node:
    def __init__(self, nid, cfg, algo, data, election_ms=500):
        self.id, self.cfg, self.algo, self.data, self.election_ms = nid, cfg, algo, data, election_ms
        self.app = AppState()
        self.q = queue.Queue()
        self.running = True
        self.peers, self.sessions, self.waiters = {}, set(), {}
        self.msgs = self.bytes = 0
        self.dirty = False
        self.cons_ns = self.cons_count = 0
        os.makedirs(data, exist_ok=True)
        self.cons = Raft(self) if algo == "raft" else Dag(self)

    def info(self, s):
        print("[n%d %s py] %s" % (self.id, self.algo, s), flush=True)

    # --- red entre nodos
    def send(self, to, msg):
        msg["from"] = self.id
        self.peers[to].offer(dumps(msg))

    def broadcast(self, msg):
        msg["from"] = self.id
        line = dumps(msg)
        for p in self.peers.values():
            p.offer(line)

    def _accept(self, srv, handler):
        while self.running:
            try:
                s, _ = srv.accept()
                s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
                threading.Thread(target=handler, args=(s,), daemon=True).start()
            except OSError:
                return

    def _peer_reader(self, s):
        try:
            for m in read_lines(s):
                self.q.put(lambda m=m: self.cons.on_message(m))
        except (OSError, ValueError):
            pass
        finally:
            s.close()

    # --- clientes
    def _client_reader(self, s):
        ses = Session(s)
        threading.Thread(target=self._client_writer, args=(ses,), daemon=True).start()
        try:
            for req in read_lines(s):
                self.q.put(lambda req=req: self.handle(ses, req))
        except (OSError, ValueError):
            pass
        finally:
            ses.closed = True
            ses.out.put(None)
            s.close()

    @staticmethod
    def _client_writer(ses):
        try:
            while True:
                line = ses.out.get()
                if line is None:
                    return
                ses.sock.sendall((line + "\n").encode("utf-8"))
        except OSError:
            ses.closed = True

    @staticmethod
    def _listen(port):
        srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        srv.bind(("0.0.0.0", port))
        srv.listen(128)
        return srv

    def start(self):
        self.cons.start()
        me = self.cfg.get(self.id)
        threading.Thread(target=self._accept, args=(self._listen(me["peer"]), self._peer_reader), daemon=True).start()
        threading.Thread(target=self._accept, args=(self._listen(me["client"]), self._client_reader), daemon=True).start()
        for n in self.cfg.nodes:
            if n["id"] != self.id:
                self.peers[n["id"]] = Peer(self, n)
                self.peers[n["id"]].start()
        self.info("iniciado: peers=%d clientes=%d | historial recuperado=%d" % (me["peer"], me["client"], len(self.app.log)))
        self.loop()

    def loop(self):
        last_tick = last_scan = 0
        while self.running:
            try:
                job = self.q.get(timeout=0.005)
                n = 0
                while job is not None:
                    job()
                    n += 1
                    job = None if (n >= 200 or self.q.empty()) else self.q.get_nowait()
            except queue.Empty:
                pass
            now = now_ms()
            if now - last_tick >= 5:
                last_tick = now
                self.cons.tick(now)
                if now - last_scan > 500:
                    last_scan = now
                    self._expire_waiters()
            if self.dirty:
                self.dirty = False
                for s in list(self.sessions):
                    if s.closed:
                        self.sessions.discard(s)
                    elif s.subscribed:
                        self._pump(s)

    # --- consenso -> aplicacion
    def apply_cmd(self, cmd):
        if self.app.apply(cmd):
            self.dirty = True
        for t0, reply in self.waiters.pop(cmd.get("id"), []):
            self.cons_ns += time.monotonic_ns() - t0
            self.cons_count += 1
            reply({"ok": True, "seq": len(self.app.log)})

    def propose(self, cmd, reply):
        cid = cmd.get("id")
        if not isinstance(cid, str) or not cid:
            return reply({"ok": False, "err": "comando sin id"})
        if cid in self.app.ids:
            return reply({"ok": True, "seq": len(self.app.log)})
        self.waiters.setdefault(cid, []).append((time.monotonic_ns(), reply))
        self.cons.propose(cmd)

    def _expire_waiters(self):
        now = time.monotonic_ns()
        for cid in [c for c, ws in self.waiters.items() if ws and now - ws[0][0] > 8e9]:
            for _, reply in self.waiters.pop(cid):
                reply({"ok": False, "err": "timeout: no hubo consenso (sin lider o sin quorum)"})

    def _pump(self, s):
        app = self.app
        while s.cursor < len(app.log):
            cmd = app.log[s.cursor]
            s.cursor += 1
            if s.user is not None and app.visible(cmd, s.user):
                s.push({"ev": "e", "seq": s.cursor, "cmd": app.view(cmd)})

    def status(self):
        st = self.cons.status()
        st.update({"ok": True, "id": self.id, "algo": self.algo, "lang": "python", "applied": len(self.app.log),
                   "digest": self.app.digest, "users": len(self.app.users), "msgs": self.msgs, "bytes": self.bytes,
                   "up": [i for i, p in self.peers.items() if p.up],
                   "avgMs": (self.cons_ns / 1e6 / self.cons_count) if self.cons_count else 0.0})
        return st

    def _validate(self, s, cmd):
        if s.user is None:
            return "inicie sesion"
        if not isinstance(cmd, dict) or not isinstance(cmd.get("id"), str):
            return "comando invalido"
        t, chat, app = cmd.get("t"), cmd.get("chat"), self.app
        if t == "chat":
            if cmd.get("by") != s.user or chat is None or s.user not in cmd.get("members", []):
                return "chat invalido"
            return "el chat ya existe" if chat in app.chats else None
        if t == "member":
            if cmd.get("by") != s.user or not app.is_member(chat, s.user):
                return "no pertenece al grupo"
            return None if cmd.get("user") in app.users else "usuario no existe"
        if t in ("msg", "blob"):
            return None if cmd.get("from") == s.user and app.is_member(chat, s.user) else "no pertenece a ese chat"
        if t == "clone":
            return None if cmd.get("user") == s.user else "clonacion invalida"
        if t == "cloned":
            return None
        return "tipo de comando no permitido"

    def handle(self, s, req):
        self.sessions.add(s)
        rid, op, app = req.get("rid"), req.get("op"), self.app

        def reply(r):
            r = dict(r)
            r["rid"] = rid
            s.push(r)

        def err(msg):
            reply({"ok": False, "err": msg})

        if op == "hello":
            reply({"ok": True, "node": self.id, "algo": self.algo, "lan": [],
                   "nodes": [{"id": n["id"], "host": n["host"], "client": n["client"], "http": n["http"]}
                             for n in self.cfg.nodes]})
        elif op == "status":
            reply(self.status())
        elif op == "salt":
            u = app.users.get(req.get("name"))
            reply({"ok": True, "salt": u.get("salt")}) if u else err("usuario no existe")
        elif op == "login":
            u = app.users.get(req.get("name"))
            if u is None or not isinstance(req.get("proof"), str) or sha256hex(req["proof"]) != u.get("ver"):
                err("usuario o clave incorrectos")
            else:
                s.user = req["name"]
                reply({"ok": True, "user": s.user, "pub": u.get("pub"), "ek": u.get("ek")})
        elif op == "register":
            name, pub = req.get("name"), req.get("pub")
            if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9_]{2,20}", name) or pub is None:
                return err("nombre invalido (2-20 letras, numeros o _)")
            if name in app.users:
                return err("ese nombre ya esta registrado")
            cmd = {"t": "user", "id": "user:" + name, "name": name, "pub": pub, "salt": req.get("salt"),
                   "ver": req.get("ver"), "ek": req.get("ek"), "ts": now_ms()}

            def done(r):
                u = app.users.get(name)
                if r.get("ok") and u is not None and u.get("pub") == pub:
                    s.user = name
                    reply({"ok": True, "user": name})
                else:
                    reply(r if not r.get("ok") else {"ok": False, "err": "ese nombre ya esta registrado"})
            self.propose(cmd, done)
        elif op == "send":
            cmd = req.get("cmd")
            why = self._validate(s, cmd)
            err(why) if why else self.propose(cmd, reply)
        elif op == "bench":
            self.propose({"t": "bench", "id": req.get("id"), "pad": req.get("pad")}, reply)
        elif op == "sync":
            if s.user is None:
                return err("inicie sesion")
            s.cursor = max(0, int(req.get("from", 0)))
            s.subscribed = True
            reply({"ok": True, "last": len(app.log)})
            self._pump(s)
            s.push({"ev": "synced", "seq": len(app.log), "digest": app.digest})
        elif op == "getblob":
            seq = app.blobs.get(req.get("blob"))
            b = app.log[seq - 1] if seq else None
            if b is None or s.user is None or not app.is_member(b.get("chat"), s.user):
                err("archivo no disponible")
            else:
                reply({"ok": True, "iv": b.get("iv"), "data": b.get("data")})
        elif op == "getclone":
            seq = app.clones.get(req.get("token"))
            if not seq:
                err("codigo de clonacion invalido o ya usado")
            else:
                c = app.log[seq - 1]
                reply({"ok": True, "user": c.get("user"), "iv": c.get("iv"), "bundle": c.get("bundle")})
        else:
            err("operacion desconocida: %s" % op)


def main():
    ap = argparse.ArgumentParser(description="Dog Messenger - nodo Python")
    ap.add_argument("--id", type=int, required=True)
    ap.add_argument("--conf")
    ap.add_argument("--local", type=int, default=3)
    ap.add_argument("--algo", default="raft", choices=["raft", "dag"])
    ap.add_argument("--data")
    ap.add_argument("--et", type=int, default=500)
    a = ap.parse_args()
    cfg = Config.load(a.conf) if a.conf else Config.local(a.local)
    Node(a.id, cfg, a.algo, a.data or "datos/%s-n%d" % (a.algo, a.id), a.et).start()


if __name__ == "__main__":
    main()
