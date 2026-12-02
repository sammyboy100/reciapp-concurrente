// ============================================================
// Recci — mascota de ReciApp (nivel visceral del diseño emocional).
// Su expresión refleja el estado de la conversación y el tono adaptado al
// usuario. Usa los sprites del pack de marca (public/reciapp/expresiones).
// Se mantiene la misma API que la versión SVG: estado, size, nivel, style.
// ============================================================
import React from "react";

export const EXPRESIONES = {
  feliz: "feliz",
  escuchando: "sorprendido",
  pensando: "pensativo",
  hablando: "muy-feliz",
  empatico: "preocupado",
  celebrando: "emocionado",
  calido: "guinando",
  triste: "triste",
  confundido: "confundido",
  enojado: "enojado",
};

export const recciExpresion = (estado = "feliz") => `/reciapp/expresiones/recci-${EXPRESIONES[estado] || "feliz"}.webp`;
export const recciPose = (pose = "saludando") => `/reciapp/poses/recci-${pose}.webp`;
export const npc = (id) => `/reciapp/npcs/npc-${id}.webp`;
export const NPCS = ["adulto-mayor", "ambientalista", "comerciante", "estudiante", "madre", "nina", "profesional", "reciclador", "recicladora", "vecino-joven"];

export default function ReciMascota({ estado = "feliz", size = 96, nivel = 0, style }) {
  // nivel (0–1): volumen de la voz mientras escucha; Recci "respira" con él
  const escala = 1 + Math.min(1, Math.max(0, nivel)) * 0.08;
  return (
    <span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: size, height: size, flexShrink: 0, ...style }}>
      <img src={recciExpresion(estado)} alt="" draggable="false" width={size} height={size}
        style={{ width: "100%", height: "100%", objectFit: "contain", transform: `scale(${escala})`, transition: "transform .12s ease-out" }} />
    </span>
  );
}

/** Recci de cuerpo entero (poses del pack). */
export function RecciPose({ pose = "saludando", height = 220, style, alt = "" }) {
  return <img src={recciPose(pose)} alt={alt} draggable="false" style={{ height, width: "auto", display: "block", ...style }} />;
}

/** Marca de ReciApp: rostro de Recci en una insignia circular. */
export function MarcaRecci({ size = 40, style }) {
  return (
    <span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: size, height: size, borderRadius: "50%", background: "#e4f1df", boxShadow: "inset 0 0 0 1.5px rgba(51,134,44,.25)", overflow: "hidden", flexShrink: 0, ...style }}>
      <img src={recciExpresion("feliz")} alt="" draggable="false" style={{ width: "92%", height: "92%", objectFit: "contain", marginTop: "10%" }} />
    </span>
  );
}

/** Decide la expresión de Recci según el estado de la conversación y el tono. */
export function expresionPara({ escuchando, hablando, pensando, tono, celebrar }) {
  if (celebrar) return "celebrando";
  if (escuchando) return "escuchando";
  if (pensando) return "pensando";
  if (hablando) return "hablando";
  if (tono === "empatico") return "empatico";
  if (tono === "calido") return "calido";
  if (tono === "celebratorio") return "celebrando";
  return "feliz";
}
