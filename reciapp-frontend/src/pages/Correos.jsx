// Bandeja con los correos que ReciApp envió al usuario (comprobantes de canje).
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, PieVecinos } from "../components/ui/Primitivos";
import VisorCorreo from "../components/Detalle/VisorCorreo";
import { useAuth } from "../context/AuthContext";
import { getCorreos } from "../api/detalle";

export default function Correos() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [lista, setLista] = useState(null);
  const [abierto, setAbierto] = useState(null);
  useEffect(() => { getCorreos().then(setLista).catch(() => setLista([])); }, []);
  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={user?.nombre?.split(" ")[0]} role={user?.rol} onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 820, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 30px" }}>
        <PageHead eyebrow="Tu correo" title="Mis correos" sub={`Lo que ReciApp te envió a ${user?.correo || "tu correo"}.`} />
        {!lista ? <div style={{ height: 160, borderRadius: 20, background: "var(--cream-card)", border: "1.5px solid var(--line)" }} />
          : lista.length === 0 ? <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "var(--ink-soft)", background: "#fff", border: "1px solid var(--line)", borderRadius: 16, padding: "16px 18px" }}>Todavía no tienes correos. Cuando canjees un premio, el comprobante llegará aquí y a tu bandeja.</p>
          : (
            <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "var(--sombra)", overflow: "hidden" }}>
              {lista.map((c, i) => (
                <button key={c.id} type="button" onClick={() => setAbierto(c.id)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", border: "none", borderTop: i ? "1px solid var(--line)" : "none", background: "transparent", cursor: "pointer", textAlign: "left" }}>
                  <span style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--green-tint)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="mail" size={18} stroke="var(--green-deep)" /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.asunto}</span>
                    <span style={{ display: "block", fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)" }}>ReciApp · {new Date(c.fecha).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  </span>
                  <Icon name="chevronRight" size={18} stroke="var(--ink-soft)" />
                </button>
              ))}
            </div>
          )}
      </main>
      <PieVecinos>Tus comprobantes, siempre a mano</PieVecinos>
      {abierto && <VisorCorreo id={abierto} onCerrar={() => setAbierto(null)} />}
    </div>
  );
}
