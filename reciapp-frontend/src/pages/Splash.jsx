import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { MarcaRecci, recciPose, npc } from "../components/Reci/ReciMascota";

// Pantalla de bienvenida: mismo fondo que el hero, Recci saluda y los vecinos esperan abajo.
const FILA = [["madre", 8, 1], ["reciclador", 22, 3], ["estudiante", 36, 0], ["adulto-mayor", 64, 1], ["recicladora", 78, 3], ["nina", 91, 2]];

export default function Splash({ onDone, onContinue }) {
  const navigate = useNavigate();
  useEffect(() => {
    const t = setTimeout(() => {
      const cb = onDone || onContinue;
      if (cb) cb();
      else navigate("/login");
    }, 2600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div className="rk-fondo"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{ position: "fixed", inset: 0, zIndex: 9999, overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24 }}>
      <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "34%", pointerEvents: "none" }}>
        {FILA.map(([id, x, z]) => (
          <img key={id} src={npc(id)} alt="" style={{ position: "absolute", left: x + "%", bottom: -20 + (3 - z) * 8, height: `${62 + z * 12}%`, transform: "translateX(-50%)", zIndex: z,
            filter: z < 2 ? `blur(${(2 - z) * 0.9}px) saturate(.85) brightness(1.05)` : "none", opacity: z < 2 ? 0.85 : 1 }} />
        ))}
      </div>

      <div className="screen" style={{ position: "relative", zIndex: 3, marginTop: "-14vh" }}>
        <img src={recciPose("saludando")} alt="" className="rk-recci rk-flota" style={{ height: "min(190px, 26vh)", display: "block", margin: "0 auto 10px" }} />
        <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
          <MarcaRecci size={52} />
          <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(48px, 8vw, 76px)", color: "var(--ink)", margin: 0, lineHeight: 1, letterSpacing: -1.5 }}>ReciApp</h1>
        </div>
        <p style={{ display: "flex", justifyContent: "center", margin: "16px 0 0" }}><span className="rk-kick"><i />Recicla desde casa con tu voz</span></p>
        <div style={{ width: 28, height: 28, border: "3px solid rgba(51,134,44,.25)", borderTopColor: "var(--green)", borderRadius: "50%", margin: "22px auto 0", animation: "spin .8s linear infinite" }} />
      </div>
    </motion.div>
  );
}
