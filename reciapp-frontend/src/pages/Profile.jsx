import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, Avatar, Field, PrimaryButton } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";
import { useAuth } from "../context/AuthContext";
import { updateMe } from "../api/users";
import PanelAccesibilidad, { LoAprendido } from "../components/Perfil/PanelAccesibilidad";
import TarjetaImpacto from "../components/Emocion/TarjetaImpacto";
import CheckInEmocional from "../components/Emocion/CheckInEmocional";

export default function Profile() {
  const { user, logout, login: setUser } = useAuth();
  const navigate = useNavigate();
  const role = user?.rol || "ciudadano";
  const esReciclador = role === "reciclador";

  const [f, setF] = useState({
    nombre: "",
    celular: "",
    zona: "",
    disp: "",
  });
  const [saved, setSaved] = useState(false);
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setSaved(false); };

  useEffect(() => {
    if (user) {
      setF({
        nombre: user.nombre || user.name || "",
        celular: user.celular || "",
        zona: user.zona_cobertura || "",
        disp: user.disponibilidad_horaria || "",
      });
    }
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { nombre: f.nombre, celular: f.celular };
      if (esReciclador) {
        payload.zona_cobertura = f.zona;
        payload.disponibilidad_horaria = f.disp;
      }
      const updated = await updateMe(payload);
      setUser(updated);
      setSaved(true);
    } catch {}
  };

  const userName = f.nombre || user?.nombre || "usuario";
  const accent = esReciclador ? "var(--orange)" : "var(--green)";

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={userName} role={role} onLogout={logout} />
      <main className="screen" style={{ maxWidth: 1180, width: "100%", margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 110px" }}>
        <PageHead eyebrow="Tu cuenta" title="Mi perfil" sub="Tus datos, tu impacto y cómo prefieres que ReciApp te hable." />

        {/* Panel: columna izquierda = quién eres; derecha = impacto y ajustes en mosaicos */}
        <div className="perfil-grid">
          <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
            <div style={{ position: "relative", overflow: "hidden", background: "var(--green)", borderRadius: 22, padding: "22px 22px", boxShadow: "0 10px 22px -12px rgba(51,134,44,.55)", minHeight: 150, display: "flex", alignItems: "center", gap: 16 }}>
              <img src={recciPose("pulgar-arriba")} alt="" className="rk-recci" style={{ position: "absolute", right: 4, bottom: -14, height: 128 }} />
              <Avatar name={userName} size={62} bg="var(--cream)" color="var(--green-deep)" />
              <div style={{ position: "relative", zIndex: 2, minWidth: 0, paddingRight: 70 }}>
                <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 26, color: "#fff", margin: 0, lineHeight: 1.15 }}>{userName}</h2>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7, marginTop: 8, background: "var(--green-deep)", color: "#fff", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12.5, padding: "5px 12px", borderRadius: 999 }}><Icon name={esReciclador ? "truck" : "user"} size={14} stroke="#fff" />{esReciclador ? "Reciclador" : "Vecino"}</span>
              </div>
            </div>

            <form onSubmit={save} style={{ display: "flex", flexDirection: "column", gap: 13, background: "#fff", border: "1px solid var(--line)", borderRadius: 22, padding: "18px 18px 20px", boxShadow: "var(--sombra)" }}>
              <h2 style={{ fontFamily: "var(--serif)", fontSize: 22, color: "var(--ink)", margin: 0 }}>Tus datos</h2>
              <Field label="Nombre completo" value={f.nombre} onChange={(v) => set("nombre", v)} />
              <Field label="Correo electrónico" value={user?.correo || user?.email || ""} disabled hint="No editable" />
              <Field label="Celular" inputMode="numeric" maxLength={9} value={f.celular} onChange={(v) => set("celular", v.replace(/\D/g, ""))} />
              {esReciclador && (
                <>
                  <Field label="Zona de cobertura" value={f.zona} onChange={(v) => set("zona", v)} />
                  <Field label="Disponibilidad horaria" value={f.disp} onChange={(v) => set("disp", v)} />
                </>
              )}
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <PrimaryButton type="submit" size="sm" color={accent} deep={esReciclador ? "oklch(0.6 0.15 50)" : "var(--green-deep)"}><Icon name="check" size={17} stroke="#fff" />Guardar cambios</PrimaryButton>
                {saved && <span role="status" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14, color: "var(--green-deep)" }}><Icon name="check" size={16} stroke="var(--green-deep)" />Guardado</span>}
              </div>
            </form>

            <nav aria-label="Accesos rápidos" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                ["sparkles", "Ver el tutorial", () => window.dispatchEvent(new Event("reci:tutorial"))],
                ["bell", "Notificaciones", () => navigate("/notificaciones")],
                ...(user?.rol !== "admin" ? [["file", "Encuesta SUS", () => navigate("/encuesta")]] : []),
                ["shield", "Privacidad", () => navigate("/privacidad")],
              ].map(([icon, label, fn]) => (
                <button key={label} type="button" onClick={fn} className="mosaico" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, background: "#fff", border: "1px solid var(--line)", borderRadius: 18, padding: "14px", cursor: "pointer", textAlign: "left", boxShadow: "var(--sombra)" }}>
                  <span style={{ width: 36, height: 36, borderRadius: 11, background: "var(--green-tint)", display: "grid", placeItems: "center" }}><Icon name={icon} size={19} stroke="var(--green-deep)" /></span>
                  <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>{label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div style={{ display: "grid", gap: 16, alignContent: "start", minWidth: 0 }}>
            <TarjetaImpacto creditos={user?.eco_creditos ?? 0} canje={user?.rol === "ciudadano"} />
            <PanelAccesibilidad />
            <div className="perfil-fila">
              <CheckInEmocional compacto />
              <LoAprendido />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
