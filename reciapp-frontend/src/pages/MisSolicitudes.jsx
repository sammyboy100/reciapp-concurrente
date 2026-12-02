import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";
import { Icon, PageHead, StatusBadge, Avatar, PrimaryButton, GhostButton, PieVecinos } from "../components/ui/Primitivos";
import { MAT } from "../lib/datos";
import { solicitudesGuardadas } from "../lib/colaOffline";
import { listarSolicitudes } from "../api/solicitudes";
import { useWebSocket } from "../hooks/useWebSocket";

const FILTROS = [
  { id: "todas", label: "Todas" },
  { id: "activas", label: "Activas" },
  { id: "pendiente_confirmacion", label: "Por confirmar" },
  { id: "completada", label: "Completadas" },
  { id: "cancelada", label: "Canceladas" },
];
const ACTIVOS = ["pendiente", "asignada", "en_camino"];

function SolicitudCard({ s, onConfirm, onTrack, onAbrir }) {
  const [hover, setHover] = useState(false);
  const parar = (fn) => (e) => { e.stopPropagation(); fn(); };
  return (
    <div className="sol-card" role="link" tabIndex={0} aria-label={`Ver detalle: ${s.tipos.map((t) => MAT[t]?.label).join(", ")}, ${s.kg} kg`}
      onClick={onAbrir} onKeyDown={(e) => { if (e.key === "Enter") onAbrir(); }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} style={{ background: "var(--cream-card)", border: "1.5px solid " + (hover ? "var(--green-soft)" : "var(--line)"), borderRadius: 20, padding: "18px 20px", boxShadow: hover ? "0 12px 26px -16px oklch(0.3 0.04 130 / 0.5)" : "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)", transition: "border-color .15s, box-shadow .15s" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: 14, minWidth: 0, flex: "1 1 auto" }}>
          <div style={{ display: "flex", flexShrink: 0 }}>
            {s.tipos.slice(0, 3).map((t, i) => (
              <span key={t} style={{ width: 44, height: 44, borderRadius: 13, background: MAT[t]?.color, display: "grid", placeItems: "center", marginLeft: i ? -12 : 0, border: "2.5px solid var(--cream-card)", color: "#fff" }}><Icon name={MAT[t]?.icon} size={20} stroke="#fff" /></span>
            ))}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
              <span style={{ fontFamily: "var(--serif)", fontSize: 19, color: "var(--ink)" }}>{s.tipos.map((t) => MAT[t]?.label).join(", ")}</span>
              {s.local && <span title="Se enviará sola cuando vuelva la conexión" style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 11.5, color: "var(--ink)", background: "var(--cream)", border: "1px dashed var(--ink-soft)", borderRadius: 999, padding: "3px 9px" }}><Icon name="wifiOff" size={12} stroke="var(--ink)" />Se enviará al volver la conexión</span>}
              {s.fotos > 0 && <span title={`${s.fotos} foto(s)`} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)" }}><Icon name="camera" size={14} stroke="var(--ink-soft)" />{s.fotos}</span>}

            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 7, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Icon name="weight" size={15} stroke="var(--ink-soft)" />{s.kg} kg</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Icon name="calendar" size={15} stroke="var(--ink-soft)" />{s.fecha} · {s.franja}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5, minWidth: 0 }}><Icon name="pin" size={15} stroke="var(--ink-soft)" /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 200 }}>{s.direccion}</span></span>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <StatusBadge estado={s.estado} />
          <Icon name="chevronRight" size={18} stroke={hover ? "var(--green-deep)" : "var(--ink-soft)"} />
        </div>
      </div>

      {(s.reciclador && s.reciclador !== "—") || s.estado === "pendiente_confirmacion" || s.estado === "en_camino" ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            {s.reciclador && s.reciclador !== "—" && <>
              <Avatar name={s.reciclador} size={32} bg="var(--green-soft)" />
              <span style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink)" }}><strong>{s.reciclador}</strong>{s.estado === "en_camino" && s.eta ? <span style={{ color: "var(--ink-soft)" }}> · llega en {s.eta}</span> : ""}</span>
            </>}
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            {s.estado === "en_camino" && <GhostButton onClick={parar(onTrack)}><Icon name="gps" size={16} stroke="var(--green-deep)" />Seguir en vivo</GhostButton>}
            {s.estado === "pendiente_confirmacion" && <PrimaryButton type="button" size="sm" onClick={parar(onConfirm)}><Icon name="check" size={17} stroke="#fff" />Confirmar recepción</PrimaryButton>}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function MisSolicitudes() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState("todas");
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(true);
  const notifRef = useRef([]);

  const nombre = user?.nombre?.split(" ")[0] || "ciudadano";
  const handleLogout = () => { logout(); navigate("/login", { replace: true }); };

  // Si Reci acepta, rechaza, cancela o confirma por chat, la lista se recarga
  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    const h = () => setRecarga((n) => n + 1);
    window.addEventListener("reci:solicitudes", h);
    return () => window.removeEventListener("reci:solicitudes", h);
  }, []);

  useEffect(() => {
    // normaliza shape de la API al shape del diseño
    const normalizar = (s) => ({
      id: s.numero_seguimiento || s.id,
      tipos: [...new Set([s.tipo_residuo, ...(s.materiales || [])])].filter(Boolean),
      kg: s.cantidad_kg,
      fecha: s.fecha_recoleccion,
      franja: s.franja_horaria,
      direccion: s.direccion,
      estado: s.estado,
      reciclador: s.reciclador_nombre || "—",
      fotos: (s.fotos || []).length,
      local: !!s._local,
      _raw: s,
    });
    // Lo que se pidió sin red aparece igual que el resto, como «pendiente», hasta que se envía solo
    const guardadas = () => solicitudesGuardadas().map(normalizar);
    listarSolicitudes()
      .then((data) => setLista([...guardadas(), ...data.map(normalizar)]))
      .catch(() => setLista(guardadas()))
      .finally(() => setLoading(false));
  }, [recarga]);

  const handleWsMessage = useCallback((msg) => {
    setLista((prev) => prev.map((s) => {
      if (s._raw?.id !== msg.solicitud_id) return s;
      if (msg.tipo === "solicitud_asignada") return { ...s, estado: "asignada" };
      if (msg.tipo === "solicitud_en_camino") return { ...s, estado: "en_camino" };
      if (msg.tipo === "evidencia_registrada") return { ...s, estado: "pendiente_confirmacion" };
      if (msg.tipo === "eco_creditos_acreditados") return { ...s, estado: "completada" };
      return s;
    }));
  }, []);

  useWebSocket(handleWsMessage, !loading);

  const filtered = lista.filter((s) =>
    filtro === "todas" ? true : filtro === "activas" ? ACTIVOS.includes(s.estado) : s.estado === filtro);

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={nombre} role="ciudadano" onLogout={handleLogout} />
      <main className="screen" style={{ maxWidth: 920, width: "100%", margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 60px" }}>
        <PageHead eyebrow="Tus recolecciones" title="Mis solicitudes" sub="Sigue el estado de cada recojo en tiempo real."
          right={<PrimaryButton type="button" size="sm" onClick={() => navigate("/ciudadano")}><Icon name="plus" size={18} stroke="#fff" />Nueva</PrimaryButton>} />

        {/* filtros */}
        <div style={{ display: "flex", gap: 9, overflowX: "auto", paddingBottom: 4, marginBottom: 20 }} className="no-bar">
          {FILTROS.map((f) => {
            const on = filtro === f.id;
            const count = f.id === "todas" ? lista.length : f.id === "activas" ? lista.filter((s) => ACTIVOS.includes(s.estado)).length : lista.filter((s) => s.estado === f.id).length;
            return (
              <button key={f.id} type="button" onClick={() => setFiltro(f.id)} style={{ flexShrink: 0, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, padding: "9px 16px", borderRadius: 999, cursor: "pointer", border: "1.5px solid " + (on ? "var(--green)" : "var(--line)"), background: on ? "var(--green)" : "var(--cream-card)", color: on ? "#fff" : "var(--ink)", display: "inline-flex", alignItems: "center", gap: 7 }}>
                {f.label}<span style={{ fontSize: 12, opacity: 0.8, background: on ? "oklch(1 0 0 / 0.22)" : "var(--cream)", borderRadius: 999, padding: "1px 7px" }}>{count}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--ink-soft)" }}>
            <div style={{ width: 32, height: 32, border: "3px solid var(--line)", borderTopColor: "var(--green)", borderRadius: "50%", animation: "spin .7s linear infinite", margin: "0 auto 14px" }} />
            <p style={{ fontFamily: "var(--sans)", fontSize: 15.5 }}>Cargando solicitudes…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--ink-soft)" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--cream-card)", border: "1.5px solid var(--line)", display: "grid", placeItems: "center", margin: "0 auto 14px" }}><Icon name="clipboard" size={28} stroke="var(--ink-soft)" /></div>
            <p style={{ fontFamily: "var(--sans)", fontSize: 15.5 }}>No tienes solicitudes en esta categoría.</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {filtered.map((s) => (
              <SolicitudCard key={s.id} s={s} onConfirm={() => navigate(`/ciudadano/solicitudes/${s._raw?.id || s.id}`)}
                onAbrir={() => navigate(`/ciudadano/solicitudes/${s._raw?.id || s.id}`)}
                onTrack={() => navigate(`/ciudadano/solicitudes/${s._raw?.id || s.id}/seguimiento`)} />
            ))}
          </div>
        )}
      </main>
      <PieVecinos>Cada recojo suma para tu barrio</PieVecinos>

    </div>
  );
}
