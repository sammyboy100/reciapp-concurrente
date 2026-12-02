// PC4 · HU-24 Canjear eco-créditos por recompensas (cierra el ciclo del ciudadano).
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, PrimaryButton, GhostButton, PieVecinos } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";
import { useAuth } from "../context/AuthContext";
import { useFeedback } from "../context/FeedbackContext";
import { getRecompensas, getCanjes, canjear } from "../api/pc4";
import { getMe } from "../api/users";
import { useConfetti } from "../components/ui/useConfetti";
import VisorCorreo from "../components/Detalle/VisorCorreo";

const CATEGORIAS = { todas: "Todas", exclusivo: "Exclusivos por nivel", descuento: "Descuentos", producto: "Productos", donacion: "Donaciones", sorteo: "Sorteos" };
const fmt = (n) => Number(n || 0).toLocaleString("es-PE", { maximumFractionDigits: 1 });

function Recompensa({ r, saldo, onCanjear }) {
  const falta = Math.max(0, r.creditos - saldo);
  const alcanza = falta === 0;
  const bloq = r.bloqueada;
  return (
    <article style={{ position: "relative", display: "flex", flexDirection: "column", background: "#fff", border: "1px solid " + (r.exclusiva && !bloq ? "var(--yellow)" : "var(--line)"), borderRadius: 20, boxShadow: "var(--sombra)", overflow: "hidden" }}>
      <div style={{ position: "relative", height: 132, background: r.exclusiva ? "linear-gradient(180deg, #fff4d6, #f8f5ea)" : "linear-gradient(180deg, #e9f4e4, #f6f8f1)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
        <img src={recciPose(r.pose || "saludando")} alt="" className="rk-recci" style={{ height: 124, marginBottom: -6, filter: bloq ? "grayscale(1) opacity(.45)" : "none" }} />
        <span style={{ position: "absolute", top: 12, left: 12, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, color: r.exclusiva ? "#7a5600" : "var(--green-deep)", background: "#fff", border: "1px solid " + (r.exclusiva ? "#f0d58a" : "#cfe6c6"), borderRadius: 999, padding: "4px 10px", display: "inline-flex", alignItems: "center", gap: 5 }}>
          {r.exclusiva && <Icon name="crown" size={13} stroke="#b07d00" />}{r.exclusiva ? `Exclusivo · ${r.nivel_minimo}` : CATEGORIAS[r.categoria] || r.categoria}
        </span>
        {bloq && <span style={{ position: "absolute", top: 12, right: 12, width: 34, height: 34, borderRadius: "50%", background: "var(--ink)", display: "grid", placeItems: "center" }}><Icon name="lock" size={16} stroke="#fff" /></span>}
      </div>
      <div style={{ padding: "16px 18px 18px", display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
        <h3 style={{ fontFamily: "var(--serif)", fontSize: 21, lineHeight: 1.15, color: "var(--ink)", margin: 0 }}>{r.nombre}</h3>
        <p style={{ fontFamily: "var(--sans)", fontSize: 14, lineHeight: 1.5, color: "var(--ink-soft)", margin: 0 }}>{r.descripcion}</p>
        <p style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", margin: 0 }}>{r.aliado}</p>
        <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <span style={{ fontFamily: "var(--serif)", fontSize: 24, whiteSpace: "nowrap", flexShrink: 0, color: bloq ? "var(--ink-soft)" : "var(--green-deep)" }}>{fmt(r.creditos)} <span style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)" }}>créditos</span></span>
          {bloq
            ? <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12.5, color: "var(--ink)", textAlign: "right" }}><Icon name="lock" size={13} stroke="var(--ink)" style={{ flexShrink: 0 }} />{r.nivel_minimo}</span>
            : alcanza
              ? <PrimaryButton type="button" size="sm" onClick={() => onCanjear(r)}>Canjear</PrimaryButton>
              : <span style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13, color: "var(--ink-soft)", textAlign: "right" }}>Te faltan {fmt(falta)}</span>}
        </div>
      </div>
    </article>
  );
}

function Confirmar({ r, saldo, onCancel, onOk, cargando }) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="cj-t" onClick={onCancel} style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(34,48,31,.35)", backdropFilter: "blur(2px)", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="sheet-anim" onClick={(e) => e.stopPropagation()} style={{ width: "min(420px, 100%)", background: "#fff", borderRadius: 24, padding: 24, boxShadow: "0 40px 80px -30px rgba(34,48,31,.5)", textAlign: "center" }}>
        <img src={recciPose("pensando")} alt="" style={{ height: 120 }} />
        <h2 id="cj-t" style={{ fontFamily: "var(--serif)", fontSize: 26, margin: "8px 0 6px", color: "var(--ink)" }}>¿Canjear {r.nombre.toLowerCase()}?</h2>
        <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "var(--ink-soft)", margin: "0 0 20px" }}>Se descuentan {fmt(r.creditos)} eco-créditos. Te quedarán {fmt(saldo - r.creditos)}. Te enviaremos el código a tu correo.</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <GhostButton onClick={onCancel}>Cancelar</GhostButton>
          <PrimaryButton type="button" size="sm" loading={cargando} onClick={onOk}>Sí, canjear</PrimaryButton>
        </div>
      </div>
    </div>
  );
}

export default function Canje() {
  const { user, logout, login } = useAuth();
  const navigate = useNavigate();
  const { avisar } = useFeedback();
  const confetti = useConfetti();
  const [data, setData] = useState(null);
  const [canjes, setCanjes] = useState([]);
  const [cat, setCat] = useState("todas");
  const [elegida, setElegida] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [nuevo, setNuevo] = useState(null);
  const [correo, setCorreo] = useState(null);

  const cargar = () => {
    getRecompensas().then(setData).catch(() => setData({ saldo: 0, recompensas: [] }));
    getCanjes().then(setCanjes).catch(() => setCanjes([]));
  };
  useEffect(cargar, []);

  const confirmar = async () => {
    setCargando(true);
    try {
      const c = await canjear(elegida.id);
      setNuevo(c);
      setElegida(null);
      try { confetti.burst(); } catch { /* opcional */ }
      cargar();
      getMe().then(login).catch(() => {});  // el saldo del inicio también se actualiza
    } catch (e) {
      avisar(e.response?.data?.detail || "No se pudo canjear. Intenta de nuevo.", "error", 4500);
    } finally { setCargando(false); }
  };

  const saldo = data?.saldo ?? 0;
  const lista = (data?.recompensas || []).filter((r) => cat === "todas" || r.categoria === cat)
    .sort((a, b) => (a.bloqueada - b.bloqueada) || (a.creditos - b.creditos));
  const nivel = data?.nivel;
  const nombre = user?.nombre?.split(" ")[0];

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={nombre} role="ciudadano" onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 1120, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 24px" }}>
        <PageHead eyebrow="Tus eco-créditos" title="Canjea lo que reciclaste" sub="Cada kilo que entregas suma créditos. Cámbialos por descuentos con aliados del barrio, productos o donaciones."
          right={
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {nivel && <button type="button" onClick={() => navigate("/ciudadano/niveles")} className="rk-btn" style={{ display: "flex", alignItems: "center", gap: 12, background: "#fff", border: "1.5px solid var(--line)", borderRadius: 20, padding: "12px 16px", cursor: "pointer", textAlign: "left" }}>
              <Icon name="award" size={24} stroke="var(--green-deep)" />
              <div>
                <div style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 12.5, color: "var(--ink-soft)" }}>Tu nivel</div>
                <div style={{ fontFamily: "var(--serif)", fontSize: 22, lineHeight: 1.1, color: "var(--ink)" }}>{nivel.nombre}</div>
                <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--green-deep)", fontWeight: 700 }}>Ver todos los niveles →</div>
              </div>
            </button>}
            <div style={{ display: "flex", alignItems: "center", gap: 14, background: "var(--green)", color: "#fff", borderRadius: 20, padding: "14px 20px", boxShadow: "0 10px 24px -12px rgba(51,134,44,.6)" }}>
              <Icon name="star" size={26} stroke="#fff" />
              <div>
                <div style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13 }}>Tu saldo</div>
                <div aria-live="polite" style={{ fontFamily: "var(--serif)", fontSize: 32, lineHeight: 1 }}>{data ? fmt(saldo) : "…"}</div>
              </div>
            </div>
            </div>
          } />

        {nuevo && (
          <div className="pop" role="status" style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", background: "var(--green-tint)", border: "1px solid #cfe6c6", borderRadius: 20, padding: "14px 18px", marginBottom: 22 }}>
            <img src={recciPose("celebrando")} alt="" style={{ height: 70 }} />
            <div style={{ flex: "1 1 240px" }}>
              <p style={{ margin: 0, fontFamily: "var(--serif)", fontSize: 21, color: "var(--ink)" }}>¡Listo! Canjeaste {nuevo.recompensa.toLowerCase()}.</p>
              <p style={{ margin: "2px 0 0", fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)" }}>Te enviamos el comprobante a <strong style={{ color: "var(--ink)" }}>{nuevo.correo?.para || "tu correo"}</strong>. Tu código: <strong style={{ fontFamily: "ui-monospace, monospace", fontSize: 16, color: "var(--green-deep)", letterSpacing: 1 }}>{nuevo.codigo}</strong></p>
            </div>
            {nuevo.correo && <button type="button" onClick={() => setCorreo(nuevo.correo.id)} className="rk-btn" style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--green-deep)", background: "#fff", border: "1.5px solid #cfe6c6", borderRadius: 12, padding: "9px 14px", cursor: "pointer" }}><Icon name="mail" size={16} stroke="var(--green-deep)" />Ver correo</button>}
            <button type="button" aria-label="Cerrar aviso" onClick={() => setNuevo(null)} style={{ border: "none", background: "transparent", cursor: "pointer", padding: 8 }}><Icon name="x" size={18} stroke="var(--ink-soft)" /></button>
          </div>
        )}

        {nivel?.siguiente && (
          <button type="button" onClick={() => navigate("/ciudadano/niveles")} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: "#fff8e3", border: "1px solid #f0d58a", borderRadius: 16, padding: "11px 16px", marginBottom: 16, cursor: "pointer", textAlign: "left" }}>
            <Icon name="crown" size={20} stroke="#b07d00" />
            <span style={{ flex: 1, fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink)" }}>Recicla <strong>{nivel.kg_para_siguiente} kg</strong> más para llegar a <strong>{nivel.siguiente}</strong> y desbloquear nuevos premios exclusivos.</span>
            <Icon name="chevronRight" size={18} stroke="var(--ink)" />
          </button>
        )}

        <div role="tablist" aria-label="Categorías" className="no-bar" style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 18 }}>
          {Object.entries(CATEGORIAS).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={cat === id} onClick={() => setCat(id)} style={{
              fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", cursor: "pointer", borderRadius: 12, padding: "9px 15px",
              border: cat === id ? "1px solid #cfe6c6" : "1px solid var(--line)", background: cat === id ? "var(--green-tint)" : "#fff", color: cat === id ? "var(--green-deep)" : "var(--ink)",
            }}>{label}</button>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>
          {lista.map((r) => <Recompensa key={r.id} r={r} saldo={saldo} onCanjear={setElegida} />)}
        </div>

        <section aria-labelledby="mis-canjes" style={{ marginTop: 34 }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "0 0 12px" }}>
            <h2 id="mis-canjes" style={{ fontFamily: "var(--serif)", fontSize: 26, color: "var(--ink)", margin: 0 }}>Mis canjes</h2>
            <button type="button" onClick={() => navigate("/correos")} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--green-deep)" }}><Icon name="mail" size={16} stroke="var(--green-deep)" />Ver mis correos</button>
          </div>
          {canjes.length === 0 ? (
            <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "var(--ink-soft)", background: "#fff", border: "1px solid var(--line)", borderRadius: 16, padding: "16px 18px", margin: 0 }}>Aún no canjeas nada. Cuando lo hagas, tu código aparecerá aquí.</p>
          ) : (
            <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "var(--sombra)", overflow: "hidden" }}>
              {canjes.map((c, i) => (
                <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", padding: "14px 18px", borderTop: i ? "1px solid var(--line)" : "none" }}>
                  <span style={{ width: 40, height: 40, borderRadius: 12, background: "var(--green-tint)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="star" size={19} stroke="var(--green-deep)" /></span>
                  <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <div style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>{c.recompensa}</div>
                    <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)" }}>{c.fecha ? new Date(c.fecha).toLocaleDateString("es-PE", { day: "numeric", month: "long" }) : ""} · {fmt(c.creditos)} créditos</div>
                  </div>
                  <span style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, fontSize: 15, color: "var(--ink)", letterSpacing: 1 }}>{c.codigo}</span>
                  <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, borderRadius: 999, padding: "4px 10px", background: c.estado === "usado" ? "#ecece8" : "var(--green-tint)", color: c.estado === "usado" ? "#45443f" : "var(--green-deep)" }}>{c.estado === "usado" ? "Usado" : "Por usar"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      <PieVecinos>Reciclar también se nota en tu bolsillo</PieVecinos>
      {correo && <VisorCorreo id={correo} onCerrar={() => setCorreo(null)} />}
      {elegida && <Confirmar r={elegida} saldo={saldo} cargando={cargando} onCancel={() => setElegida(null)} onOk={confirmar} />}
    </div>
  );
}
