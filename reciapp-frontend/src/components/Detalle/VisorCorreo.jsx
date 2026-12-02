// Muestra un correo que ReciApp envió (comprobante de canje) tal como llega a la bandeja.
import React, { useEffect, useState } from "react";
import { Icon } from "../ui/Primitivos";
import { getCorreo } from "../../api/detalle";

export default function VisorCorreo({ id, onCerrar }) {
  const [c, setC] = useState(null);
  useEffect(() => { if (id) getCorreo(id).then(setC).catch(() => setC({ error: true })); }, [id]);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCerrar]);
  if (!id) return null;
  return (
    <div onClick={onCerrar} className="ov-anim" style={{ position: "fixed", inset: 0, zIndex: 130, background: "oklch(0.2 0.02 140 / 0.5)", backdropFilter: "blur(3px)", display: "grid", placeItems: "center", padding: 14 }}>
      <div role="dialog" aria-modal="true" aria-label="Correo" onClick={(e) => e.stopPropagation()} className="sheet-anim" style={{ width: "min(640px, 100%)", maxHeight: "92vh", display: "flex", flexDirection: "column", background: "#fff", borderRadius: 20, overflow: "hidden", boxShadow: "0 40px 80px -30px rgba(34,48,31,.5)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 16px", borderBottom: "1px solid var(--line)", background: "var(--cream)" }}>
          <span style={{ width: 38, height: 38, borderRadius: "50%", background: "var(--green)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="mail" size={18} stroke="#fff" /></span>
          <div style={{ flex: 1, minWidth: 0, fontFamily: "var(--sans)" }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>{c?.asunto || "Cargando…"}</div>
            {c && !c.error && <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 2 }}>De: ReciApp &lt;no-responder@reciapp.pe&gt; · Para: {c.para} · {new Date(c.fecha).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>}
          </div>
          <button type="button" aria-label="Cerrar" onClick={onCerrar} style={{ width: 34, height: 34, borderRadius: "50%", border: "1.5px solid var(--line)", background: "#fff", cursor: "pointer", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="x" size={16} stroke="var(--ink-soft)" /></button>
        </div>
        {c?.error ? <p style={{ fontFamily: "var(--sans)", padding: 24, color: "var(--ink-soft)" }}>No se pudo abrir el correo.</p>
          : c ? <iframe title="Contenido del correo" sandbox="" srcDoc={c.html} style={{ border: "none", width: "100%", height: "min(560px, 70vh)" }} />
          : <div style={{ height: 300 }} />}
      </div>
    </div>
  );
}
