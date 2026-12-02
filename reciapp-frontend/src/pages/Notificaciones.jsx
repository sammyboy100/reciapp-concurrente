// PC4 · HU-27 Historial de notificaciones: lo que pasó mientras no mirabas.
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, GhostButton, PieVecinos } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";
import { useAuth } from "../context/AuthContext";
import { getNotificaciones, leerTodas, marcarLeida } from "../api/pc4";

const ICONO = {
  solicitud_asignada: "user", solicitud_en_camino: "truck", solicitud_reasignando: "alert", evidencia_registrada: "camera",
  eco_creditos_acreditados: "star", canje: "star", nueva_solicitud: "clipboard", recoleccion_completada: "check", sala_meta_alcanzada: "trophy",
};

function cuando(iso) {
  if (!iso) return "";
  const d = new Date(iso), min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  if (min < 60 * 24) return `hace ${Math.round(min / 60)} h`;
  if (min < 60 * 24 * 7) return `hace ${Math.round(min / 1440)} d`;
  return d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
}

export default function Notificaciones() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  const cargar = () => getNotificaciones(100).then(setData).catch(() => setData({ no_leidas: 0, items: [] }));
  useEffect(() => { cargar(); }, []);

  const abrir = async (n) => {
    if (!n.leida) { try { await marcarLeida(n.id); } catch { /* sin red: se marca luego */ } window.dispatchEvent(new Event("reci:notificaciones")); }
    if (n.enlace) navigate(n.enlace); else cargar();
  };
  const todas = async () => { await leerTodas().catch(() => {}); window.dispatchEvent(new Event("reci:notificaciones")); cargar(); };

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={user?.nombre?.split(" ")[0]} role={user?.rol} onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 760, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 24px" }}>
        <PageHead eyebrow="Avisos" title="Notificaciones"
          sub={data ? (data.no_leidas ? `Tienes ${data.no_leidas} sin leer.` : "Estás al día.") : " "}
          right={data?.no_leidas ? <GhostButton onClick={todas}><Icon name="check" size={16} />Marcar todas como leídas</GhostButton> : null} />

        {data && data.items.length === 0 && (
          <div style={{ textAlign: "center", background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "30px 20px" }}>
            <img src={recciPose("pensando")} alt="" style={{ height: 130 }} />
            <p style={{ fontFamily: "var(--serif)", fontSize: 22, margin: "8px 0 4px", color: "var(--ink)" }}>Todavía no hay avisos</p>
            <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "var(--ink-soft)", margin: 0 }}>Aquí verás cuando un reciclador acepte tu recojo, cuando recibas eco-créditos y más.</p>
          </div>
        )}

        {data && data.items.length > 0 && (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, background: "#fff", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "var(--sombra)", overflow: "hidden" }}>
            {data.items.map((n, i) => (
              <li key={n.id} style={{ borderTop: i ? "1px solid var(--line)" : "none" }}>
                <button type="button" onClick={() => abrir(n)} style={{ width: "100%", display: "flex", gap: 13, alignItems: "flex-start", textAlign: "left", cursor: "pointer", border: "none", padding: "14px 18px", background: n.leida ? "#fff" : "#f2f8ee" }}>
                  <span style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0, display: "grid", placeItems: "center", background: n.leida ? "#f2f6ee" : "var(--green)" }}>
                    <Icon name={ICONO[n.tipo] || "bell"} size={19} stroke={n.leida ? "var(--green-deep)" : "#fff"} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontFamily: "var(--sans)", fontWeight: n.leida ? 600 : 800, fontSize: 15, color: "var(--ink)" }}>{n.titulo}</span>
                      <span style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{cuando(n.fecha)}</span>
                    </span>
                    {n.cuerpo && <span style={{ display: "block", fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink-soft)", marginTop: 2 }}>{n.cuerpo}</span>}
                  </span>
                  {!n.leida && <span aria-label="No leída" style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--green)", marginTop: 6, flexShrink: 0 }} />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
      <PieVecinos />
    </div>
  );
}
