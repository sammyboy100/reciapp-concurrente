import React from "react";
import { useNavigate } from "react-router-dom";
import { Icon, PrimaryButton } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="rk-pagina" style={{ position: "relative", minHeight: "100vh", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24 }}>

      <div className="screen" style={{ position: "relative", zIndex: 2, maxWidth: 460 }}>
        <div style={{ position: "relative", display: "inline-block", marginBottom: 8 }}>
          <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(110px, 22vw, 200px)", color: "var(--green)", margin: 0, lineHeight: 0.9, letterSpacing: -4 }}>404</h1>
          <img src={recciPose("pensando")} alt="" className="rk-recci rk-flota" style={{ position: "absolute", top: "-6%", right: "-38%", height: 170 }} />
        </div>
        <h2 style={{ fontFamily: "var(--serif)", fontSize: "clamp(26px, 4vw, 34px)", color: "var(--ink)", margin: "10px 0 8px" }}>
          Esta página se fue al contenedor equivocado
        </h2>
        <p style={{ fontFamily: "var(--sans)", fontSize: 16, color: "var(--ink-soft)", margin: "0 0 26px", lineHeight: 1.55 }}>
          No encontramos lo que buscabas. Reciclemos esta ruta y volvamos al inicio.
        </p>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <PrimaryButton type="button" onClick={() => navigate(-1)}>
            <Icon name="home" size={19} stroke="#fff" />Volver al inicio
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
