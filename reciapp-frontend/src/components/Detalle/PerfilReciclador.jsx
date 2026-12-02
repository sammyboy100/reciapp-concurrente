// Tarjeta y ficha del reciclador al estilo de las apps de transporte:
// foto, estrellas, cuántos recojos lleva, vehículo, lo que más destacan los vecinos y sus reseñas.
import React, { useEffect, useState } from "react";
import { Icon } from "../ui/Primitivos";
import { getPerfilReciclador } from "../../api/detalle";

export function Estrellas({ valor = 0, size = 15, color = "var(--yellow)" }) {
  return (
    <span role="img" aria-label={`${valor} de 5 estrellas`} style={{ display: "inline-flex", gap: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <defs><linearGradient id={`e${i}-${valor}`}><stop offset={`${Math.max(0, Math.min(1, valor - i + 1)) * 100}%`} stopColor={color} /><stop offset="0" stopColor="var(--line)" /></linearGradient></defs>
          <path d="M12 2.8l2.8 5.7 6.3.9-4.6 4.5 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.4l6.3-.9z" fill={`url(#e${i}-${valor})`} />
        </svg>
      ))}
    </span>
  );
}

export function FotoReciclador({ src, size = 64, verificado }) {
  return (
    <span style={{ position: "relative", display: "inline-block", width: size, height: size, flexShrink: 0 }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "linear-gradient(160deg, color-mix(in oklch, var(--green) 22%, #fff), var(--cream))", border: "2.5px solid var(--green)", overflow: "hidden" }}>
        <img src={src} alt="" style={{ width: "100%", height: "128%", objectFit: "cover", objectPosition: "top" }} />
      </span>
      {verificado && <span title="Reciclador verificado" style={{ position: "absolute", right: -2, bottom: -2, width: size * 0.34, height: size * 0.34, borderRadius: "50%", background: "var(--green)", border: "2px solid var(--cream-card)", display: "grid", placeItems: "center" }}><Icon name="check" size={size * 0.2} stroke="#fff" sw={3} /></span>}
    </span>
  );
}

const chip = { display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 12.5, color: "var(--ink)", background: "var(--cream)", border: "1px solid var(--line)", borderRadius: 999, padding: "5px 11px" };

export function TarjetaReciclador({ r, onVerPerfil, compacta }) {
  if (!r) return null;
  const tel = (r.celular || "").replace(/\D/g, "");
  return (
    <div style={{ background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 22, padding: 20, boxShadow: "var(--sombra)" }}>
      <span className="rk-kick"><i />Tu reciclador</span>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14 }}>
        <FotoReciclador src={r.foto} size={compacta ? 56 : 70} verificado={r.verificado} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: "var(--serif)", fontSize: 22, color: "var(--ink)", lineHeight: 1.1 }}>{r.nombre_corto}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 5, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)", flexWrap: "wrap" }}>
            {r.estrellas ? <><strong style={{ color: "var(--ink)", fontSize: 15 }}>{r.estrellas.toFixed(1)}</strong><Estrellas valor={r.estrellas} size={14} /><span>({r.total_resenas})</span></> : <span>Nuevo en ReciApp</span>}
          </div>
          <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", marginTop: 3 }}>{r.recojos} recojos · {r.anios ? `${r.anios} ${r.anios === 1 ? "año" : "años"} reciclando` : "este año"}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 14 }}>
        <span style={chip}><Icon name="bike" size={14} stroke="var(--green-deep)" />{r.vehiculo}{r.color_vehiculo ? ` ${r.color_vehiculo}` : ""}</span>
        {r.verificado && <span style={chip}><Icon name="shield" size={14} stroke="var(--green-deep)" />Verificado</span>}
        {!compacta && r.etiquetas?.slice(0, 2).map((e) => <span key={e.texto} style={chip}><Icon name="thumbsUp" size={13} stroke="var(--green-deep)" />{e.texto}</span>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: onVerPerfil ? "1fr 1fr 1.2fr" : "1fr 1fr", gap: 8, marginTop: 16 }}>
        <a href={tel ? `tel:${tel}` : undefined} aria-disabled={!tel} className="rk-btn" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "#fff", background: "var(--green)", borderRadius: 13, padding: "11px 10px" }}><Icon name="phone" size={16} stroke="#fff" />Llamar</a>
        <a href={tel ? `https://wa.me/51${tel}` : undefined} target="_blank" rel="noreferrer" className="rk-btn" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--green-deep)", background: "#fff", border: "1.5px solid var(--line)", borderRadius: 13, padding: "10px" }}><Icon name="chat" size={16} stroke="var(--green-deep)" />Mensaje</a>
        {onVerPerfil && <button type="button" onClick={onVerPerfil} className="rk-btn" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--ink)", background: "var(--cream)", border: "1.5px solid var(--line)", borderRadius: 13, padding: "10px", cursor: "pointer" }}>Ver perfil<Icon name="chevronRight" size={15} stroke="var(--ink)" /></button>}
      </div>
    </div>
  );
}

function fechaCorta(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
}

export function FichaReciclador({ id, abierto, onCerrar }) {
  const [p, setP] = useState(null);
  useEffect(() => { if (abierto && id) getPerfilReciclador(id).then(setP).catch(() => setP(null)); }, [abierto, id]);
  useEffect(() => {
    if (!abierto) return undefined;
    const k = (e) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  const total = p?.total_resenas || 0;
  return (
    <div onClick={onCerrar} className="ov-anim" style={{ position: "fixed", inset: 0, zIndex: 120, background: "oklch(0.2 0.02 140 / 0.5)", backdropFilter: "blur(3px)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-modal="true" aria-label="Perfil del reciclador" onClick={(e) => e.stopPropagation()} className="sheet-anim" style={{ width: "min(560px, 100%)", maxHeight: "90vh", overflowY: "auto", background: "var(--cream-card)", borderRadius: "26px 26px 0 0", padding: "12px 22px 28px", boxShadow: "0 -20px 60px -20px oklch(0.2 0.04 130 / 0.5)" }}>
        <div style={{ width: 44, height: 5, borderRadius: 9, background: "var(--line)", margin: "0 auto 14px" }} />
        {!p ? <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", textAlign: "center", padding: 30 }}>Cargando perfil…</p> : (
          <>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" aria-label="Cerrar" onClick={onCerrar} style={{ width: 36, height: 36, borderRadius: "50%", border: "1.5px solid var(--line)", background: "var(--cream)", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="x" size={17} stroke="var(--ink-soft)" /></button>
            </div>
            <div style={{ textAlign: "center", marginTop: -20 }}>
              <div style={{ display: "inline-block" }}><FotoReciclador src={p.foto} size={104} verificado={p.verificado} /></div>
              <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 28, color: "var(--ink)", margin: "10px 0 2px" }}>{p.nombre}</h2>
              <p style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)", margin: 0 }}>{p.asociacion}</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "18px 0" }}>
              {[[p.estrellas ? p.estrellas.toFixed(1) : "—", "calificación", "star"], [p.recojos, "recojos", "truck"], [p.anios || "<1", p.anios === 1 ? "año" : "años", "award"]].map(([v, l, ic]) => (
                <div key={l} style={{ background: "var(--cream)", border: "1px solid var(--line)", borderRadius: 16, padding: "12px 6px", textAlign: "center" }}>
                  <Icon name={ic} size={17} stroke="var(--green-deep)" />
                  <div style={{ fontFamily: "var(--serif)", fontSize: 26, color: "var(--ink)", lineHeight: 1.1 }}>{v}</div>
                  <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}>{l}</div>
                </div>
              ))}
            </div>
            {p.bio && <p style={{ display: "flex", gap: 10, fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink)", background: "color-mix(in oklch, var(--green) 8%, var(--cream-card))", borderRadius: 16, padding: "12px 14px", margin: "0 0 16px" }}><Icon name="quote" size={18} stroke="var(--green-deep)" style={{ flexShrink: 0 }} />{p.bio}</p>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 18 }}>
              <span style={chip}><Icon name="bike" size={14} stroke="var(--green-deep)" />{p.vehiculo}{p.color_vehiculo ? ` ${p.color_vehiculo}` : ""}</span>
              <span style={chip}><Icon name="pin" size={14} stroke="var(--green-deep)" />{p.zona}</span>
              <span style={chip}><Icon name="clock" size={14} stroke="var(--green-deep)" />{p.horario}</span>
              <span style={chip}><Icon name="idiomas" size={14} stroke="var(--green-deep)" />{p.idiomas?.join(", ")}</span>
              <span style={chip}><Icon name="weight" size={14} stroke="var(--green-deep)" />{p.kg_total} kg recogidos</span>
            </div>

            {total > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 18, alignItems: "center", marginBottom: 18 }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontFamily: "var(--serif)", fontSize: 44, color: "var(--ink)", lineHeight: 1 }}>{p.estrellas.toFixed(1)}</div>
                  <Estrellas valor={p.estrellas} size={15} />
                  <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)", marginTop: 3 }}>{total} reseñas</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {Object.entries(p.distribucion).map(([n, c]) => (
                    <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)" }}>
                      <span style={{ width: 8 }}>{n}</span>
                      <span style={{ flex: 1, height: 7, borderRadius: 9, background: "var(--cream)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(c / total) * 100}%`, background: "var(--yellow)", borderRadius: 9 }} /></span>
                      <span style={{ width: 18, textAlign: "right" }}>{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {p.etiquetas?.length > 0 && (
              <>
                <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "var(--ink-soft)", margin: "0 0 8px" }}>Lo que más destacan</h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 18 }}>
                  {p.etiquetas.map((e) => <span key={e.texto} style={{ ...chip, background: "color-mix(in oklch, var(--green) 10%, #fff)", borderColor: "var(--green-soft)" }}><Icon name="thumbsUp" size={13} stroke="var(--green-deep)" />{e.texto} · {e.veces}</span>)}
                </div>
              </>
            )}
            <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "var(--ink-soft)", margin: "0 0 8px" }}>Reseñas de vecinos</h3>
            {p.resenas.length === 0 ? <p style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink-soft)" }}>Todavía no tiene reseñas.</p> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {p.resenas.map((r, i) => (
                  <div key={i} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 16, padding: "12px 14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                      <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>{r.autor}</span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Estrellas valor={r.estrellas} size={13} /><span style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)" }}>{fechaCorta(r.fecha)}</span></span>
                    </div>
                    {r.comentario && <p style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink)", margin: "6px 0 0" }}>{r.comentario}</p>}
                    {r.etiquetas?.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 7 }}>{r.etiquetas.map((t) => <span key={t} style={{ ...chip, fontSize: 11.5, padding: "3px 9px" }}>{t}</span>)}</div>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
