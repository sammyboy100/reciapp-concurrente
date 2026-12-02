import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";
import NuevaSolicitudModal from "../components/NuevaSolicitud/NuevaSolicitudModal";
import { Icon, MapaPlaceholder, MaterialCard, PieVecinos } from "../components/ui/Primitivos";
import { MATERIALES, MAT, FRANJAS } from "../lib/datos";
import { usePerfil } from "../context/PerfilContext";
import CheckInEmocional from "../components/Emocion/CheckInEmocional";
import TarjetaImpacto from "../components/Emocion/TarjetaImpacto";
import ReciMascota, { recciPose } from "../components/Reci/ReciMascota";

function DashCard({ badgeBg, icon, title, sub, accent, onClick }) {
  const [hover, setHover] = useState(false);
  return (
    <button type="button" onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ position: "relative", textAlign: "left", cursor: "pointer", width: "100%", background: "var(--cream-card)", border: "1.5px solid " + (hover ? (accent || "var(--green)") : "var(--line)"), borderRadius: 20, padding: "20px 20px 22px", display: "flex", flexDirection: "column", gap: 14, minHeight: 150, boxShadow: hover ? "0 12px 26px -16px oklch(0.3 0.04 130 / 0.55)" : "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)", transform: hover ? "translateY(-3px)" : "none", transition: "transform .15s, box-shadow .15s, border-color .15s" }}>
      <span style={{ width: 46, height: 46, borderRadius: 13, background: badgeBg, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={icon} size={22} stroke="#fff" /></span>
      <div style={{ marginTop: "auto" }}>
        <span style={{ fontFamily: "var(--serif)", fontSize: 21, color: "var(--ink)", lineHeight: 1.1, whiteSpace: "nowrap" }}>{title}</span>
        <p style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)", margin: "5px 0 0" }}>{sub}</p>
      </div>
      <span style={{ position: "absolute", top: 22, right: 20, color: hover ? (accent || "var(--green)") : "var(--line)", transition: "color .15s, transform .15s", transform: hover ? "translateX(2px)" : "none" }}><Icon name="arrowRight" size={18} sw={2.2} /></span>
    </button>
  );
}

export default function CitizenHome() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [modal, setModal] = useState(false);
  const [inicial, setInicial] = useState(null);
  const { perfil } = usePerfil();
  const der = perfil.derivado || {};

  const nombre = user?.nombre?.split(" ")[0] || "ciudadano";

  const handleLogout = () => { logout(); navigate("/login", { replace: true }); };

  // El modal ya crea la solicitud; aquí solo navegamos (antes se duplicaba la creación)
  const handleCrearSolicitud = () => navigate("/ciudadano/solicitudes");
  const abrirModal = (ini = null) => { setInicial(ini); setModal(true); };

  // Saludo con tono adaptado a la emoción declarada o inferida (diseño emocional)
  const subtitulo = {
    frustracion: "Vamos con calma, hoy te lo hacemos más fácil.",
    cansancio: "Día largo, ¿no? Díselo a Reci y él se encarga.",
    tristeza: "Cada pequeño gesto cuenta. Gracias por estar aquí.",
    ansiedad: "Vamos directo: un toque y listo.",
    alegria: "¡Qué buena energía! ¿Qué reciclamos hoy?",
  }[der.emocion_actual] || "¿Qué deseas reciclar hoy?";
  const franjaPref = FRANJAS.find((f) => f.id === der.franja_preferida);

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <Navbar user={nombre} role="ciudadano" onLogout={handleLogout} />
      <main className="screen" style={{ maxWidth: 1120, width: "100%", margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 40px", position: "relative", flex: 1 }}>

        {/* hero */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start", justifyContent: "space-between", position: "relative", zIndex: 2 }}>
          <div style={{ flex: "1 1 380px", minWidth: 280 }}>
            <span className="rk-kick"><i />Puente Piedra · Reciclaje activo</span>
            <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(40px, 5.4vw, 64px)", color: "var(--ink)", margin: "14px 0 0", lineHeight: 1.03, letterSpacing: -1.2 }}>Hola, <span style={{ color: "var(--green)", fontStyle: "italic" }}>{nombre}</span>.</h1>
            <p style={{ fontFamily: "var(--sans)", fontSize: 18, color: "var(--ink-soft)", margin: "10px 0 0" }}>{subtitulo}</p>
            <button type="button" className="cta-voz" onClick={() => window.dispatchEvent(new CustomEvent("reci:abrir"))}
              style={{ marginTop: 18, display: "inline-flex", alignItems: "center", gap: 12, background: "var(--cream-card)", border: "1px solid var(--line)", borderRadius: 18, padding: "6px 20px 6px 6px", cursor: "pointer", boxShadow: "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)", textAlign: "left" }}>
              <ReciMascota estado={der.emocion_actual === "frustracion" ? "empatico" : "feliz"} size={46} />
              <span>
                <span style={{ display: "block", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--ink)" }}>Díselo a Reci con tu voz</span>
                <span style={{ display: "block", fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", fontStyle: "italic" }}>«Quiero reciclar 3 kilos de {MAT[der.material_frecuente || "plastico"]?.label.toLowerCase()} mañana»</span>
              </span>
            </button>
          </div>
          <div style={{ flex: "0 1 400px", minWidth: 270 }}>
            <CheckInEmocional />
          </div>
        </div>

        {/* personalización continua: lo de siempre en un toque */}
        {der.material_frecuente && der.direccion_habitual && (
          <div className="pop" style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", background: "#fff", border: "1px solid var(--line)", boxShadow: "var(--sombra)", borderRadius: 20, padding: "14px 18px" }}>
            <span style={{ width: 46, height: 46, borderRadius: 13, background: MAT[der.material_frecuente]?.color, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={MAT[der.material_frecuente]?.icon} size={22} stroke="#fff" /></span>
            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <span className="rk-kick"><i />Lo de siempre</span>
              <p style={{ margin: "2px 0 0", fontFamily: "var(--serif)", fontSize: 20, color: "var(--ink)" }}>{der.kg_sugerido || 5} kg de {MAT[der.material_frecuente]?.label.toLowerCase()} · mañana {franjaPref ? "en la " + franjaPref.label.toLowerCase() : ""}</p>
              <p style={{ margin: 0, fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{der.direccion_habitual}</p>
            </div>
            <button type="button" onClick={() => abrirModal({ paso: 3, data: { tipos: [der.material_frecuente], kg: der.kg_sugerido || 5, dia: 1, franja: der.franja_preferida || "manana" } })}
              style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15.5, color: "#fff", background: "var(--green)", border: "none", borderRadius: 14, padding: "13px 22px", cursor: "pointer", boxShadow: "0 10px 22px -12px rgba(51,134,44,.55)" }}>Repetir en 1 toque</button>
          </div>
        )}

        {/* Una sola acción para pedir un recojo: tarjeta con el mapa de recicladores cercanos */}
        <section aria-labelledby="pedir-t" className="pedir-card" style={{ position: "relative", overflow: "hidden", marginTop: 22, background: "var(--green)", borderRadius: 24, boxShadow: "0 14px 30px -16px rgba(51,134,44,.6)", display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.35fr)" }}>
          <div style={{ position: "relative", padding: "26px 26px 24px", display: "flex", flexDirection: "column", minHeight: 280 }}>
            <img src={recciPose("mostrando-app")} alt="" className="rk-recci" style={{ position: "absolute", right: 0, bottom: -8, height: 160, zIndex: 1 }} />
            <div style={{ position: "relative", zIndex: 2, maxWidth: "72%" }}>
              <span style={{ width: 46, height: 46, borderRadius: 13, background: "var(--green-deep)", display: "grid", placeItems: "center" }}><Icon name="truck" size={24} stroke="#fff" /></span>
              <h2 id="pedir-t" style={{ fontFamily: "var(--serif)", fontSize: 30, color: "#fff", margin: "14px 0 0", lineHeight: 1.06 }}>Solicitar recolección</h2>
              <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "#fff", margin: "8px 0 0", lineHeight: 1.5 }}>Elige el material y la hora. Un reciclador de tu barrio pasa por tu puerta.</p>
            </div>
            <button type="button" data-tour="nueva-solicitud" onClick={() => abrirModal()} className="rk-btn" style={{ "--rk-hover": "#eef7ea", position: "relative", zIndex: 2, marginTop: "auto", alignSelf: "flex-start", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 16, color: "var(--green-deep)", background: "#fff", border: "none", borderRadius: 14, padding: "14px 22px", cursor: "pointer", boxShadow: "0 10px 22px -14px rgba(0,0,0,.45)", display: "inline-flex", alignItems: "center", gap: 9 }}>
              <Icon name="plus" size={19} stroke="var(--green-deep)" sw={2.4} />Nueva solicitud
            </button>
          </div>
          <div className="pedir-mapa" aria-hidden="true" style={{ position: "relative", margin: 10, marginLeft: 0, borderRadius: 18, overflow: "hidden", minHeight: 260 }}>
            <MapaPlaceholder height="100%" label="Recicladores cerca de ti · Puente Piedra" radius={0} />
          </div>
        </section>

        {/* impacto (reflexivo) + accesos */}
        <div style={{ marginTop: 18 }}>
          <TarjetaImpacto creditos={user?.eco_creditos ?? 0} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 16 }}>
            <DashCard accent="var(--orange)" badgeBg="var(--orange)" icon="clipboard" title="Mis solicitudes" sub="Rastrea tus recolecciones" onClick={() => navigate("/ciudadano/solicitudes")} />
            <DashCard accent="var(--blue)" badgeBg="var(--blue)" icon="user" title="Mis salas" sub="Metas con tus vecinos" onClick={() => navigate("/salas")} />
            <DashCard accent="var(--pink)" badgeBg="var(--pink)" icon="settings" title="Voz y accesibilidad" sub="Ajusta cómo te habla Reci" onClick={() => navigate("/perfil")} />
            <DashCard accent="var(--green)" badgeBg="var(--green)" icon="star" title="Canjear créditos" sub={`Tienes ${Math.round(user?.eco_creditos ?? 0)} eco-créditos`} onClick={() => navigate("/ciudadano/canje")} />
            <DashCard accent="var(--green-deep)" badgeBg="var(--green-deep)" icon="map" title="Centros de acopio" sub="Llévalo tú mismo, cerca de casa" onClick={() => navigate("/ciudadano/centros")} />
          </div>
        </div>

        {/* materiales */}
        <div style={{ marginTop: 34 }}>
          <h3 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(24px, 2.8vw, 30px)", color: "var(--ink)", margin: "0 0 4px" }}>¿Qué puedes reciclar?</h3>
          <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", margin: "0 0 16px" }}>Separa por tipo y suma eco-créditos por cada entrega.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(116px, 1fr))", gap: 12 }}>
            {MATERIALES.map((m) => <MaterialCard key={m.id} mat={m} onClick={() => abrirModal({ paso: 1, data: { tipos: [m.id] } })} />)}
          </div>
        </div>
      </main>

      <PieVecinos>Juntos por una Lima más limpia</PieVecinos>

      <NuevaSolicitudModal open={modal} inicial={inicial} onClose={() => setModal(false)} onSubmit={handleCrearSolicitud} />
    </div>
  );
}
