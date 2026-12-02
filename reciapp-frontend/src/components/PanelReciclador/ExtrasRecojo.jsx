// Lo que el vecino pidió para su recojo (ayuda para cargar, bolsas…), sus observaciones y fotos.
import React, { useState } from "react";
import { Icon } from "../ui/Primitivos";
import { OPCION } from "../../lib/fotos";
import { MAT } from "../../lib/datos";

export default function ExtrasRecojo({ s }) {
  const [ver, setVer] = useState(null);
  const opciones = s?.opciones || [], fotos = s?.fotos || [];
  const otros = (s?.materiales || []).slice(1);
  if (!opciones.length && !fotos.length && !otros.length && !s?.observaciones && !s?.referencia) return null;
  return (
    <div style={{ marginTop: 12, background: "color-mix(in oklch, var(--yellow) 12%, #fff)", border: "1px solid color-mix(in oklch, var(--yellow) 45%, var(--line))", borderRadius: 14, padding: "10px 12px" }}>
      {otros.length > 0 && (
        <p style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13.5, color: "var(--ink)", margin: "0 0 8px" }}>También: {otros.map((m) => MAT[m]?.label || m).join(", ")}</p>
      )}
      {opciones.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {opciones.map((o) => <span key={o} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12.5, color: "var(--ink)", background: "#fff", border: "1px solid var(--line)", borderRadius: 999, padding: "4px 10px" }}><Icon name={OPCION[o]?.icon || "info"} size={13} stroke="var(--green-deep)" />{OPCION[o]?.label || o}</span>)}
        </div>
      )}
      {s.observaciones && <p style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink)", margin: opciones.length ? "8px 0 0" : 0 }}>“{s.observaciones}”</p>}
      {s.referencia && <p style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", margin: "4px 0 0" }}><strong>Ref.:</strong> {s.referencia}</p>}
      {fotos.length > 0 && (
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          {fotos.slice(0, 4).map((f) => <button key={f} type="button" onClick={() => setVer(f)} style={{ padding: 0, border: "none", borderRadius: 9, overflow: "hidden", width: 52, height: 52, cursor: "zoom-in" }}><img src={f} alt="Foto del material" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></button>)}
        </div>
      )}
      {ver && <div onClick={() => setVer(null)} style={{ position: "fixed", inset: 0, zIndex: 130, background: "rgba(0,0,0,.82)", display: "grid", placeItems: "center", padding: 16, cursor: "zoom-out" }}><img src={ver} alt="Foto ampliada" style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 14 }} /></div>}
    </div>
  );
}
