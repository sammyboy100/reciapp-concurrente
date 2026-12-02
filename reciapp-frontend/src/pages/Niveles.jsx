// Tabla de niveles: en qué nivel estás, cuánto te falta para el siguiente y qué
// beneficios y premios exclusivos desbloquea cada uno.
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, PieVecinos } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";
import { useAuth } from "../context/AuthContext";
import { getNiveles } from "../api/detalle";

const PLANTA = ["🌰", "🌱", "🌳", "🌲", "🛡️", "🦸", "👑"];
const fmt = (n) => Number(n || 0).toLocaleString("es-PE", { maximumFractionDigits: 1 });

export default function Niveles() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [vista, setVista] = useState("tarjetas");
  useEffect(() => { getNiveles().then(setD).catch(() => setD({ error: true })); }, []);
  const n = d?.nivel;

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={user?.nombre?.split(" ")[0]} role="ciudadano" onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 1120, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 30px" }}>
        <PageHead eyebrow="Niveles ReciApp" title="Mientras más reciclas, mejores premios" sub="Cada nivel suma un bono a los eco-créditos de cada recojo y desbloquea premios exclusivos en la tienda." />
        {!d ? <div style={{ height: 220, borderRadius: 24, background: "var(--cream-card)", border: "1.5px solid var(--line)" }} />
          : d.error ? <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)" }}>No pudimos cargar los niveles. Revisa tu conexión.</p> : (
          <>
            {/* Dónde estás */}
            <section style={{ position: "relative", overflow: "hidden", background: "var(--green)", color: "#fff", borderRadius: 24, padding: "22px 24px", boxShadow: "0 10px 22px -12px rgba(51,134,44,.55)", marginBottom: 22 }}>
              <img src={recciPose("apuntando")} alt="" className="rk-flota" style={{ position: "absolute", right: 12, bottom: -8, height: 150 }} />
              <span className="rk-kick claro"><i />Estás aquí</span>
              <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "8px 0 6px" }}>
                <span style={{ fontSize: 40 }} aria-hidden="true">{PLANTA[n.indice]}</span>
                <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 38, margin: 0 }}>{n.nombre}</h2>
              </div>
              <p style={{ fontFamily: "var(--sans)", fontSize: 15, margin: "0 0 12px", paddingRight: 140 }}>Llevas <strong>{fmt(d.kg_total)} kg</strong> reciclados · bono actual <strong>+{Math.round(n.bono * 100)} %</strong> en eco-créditos.</p>
              {n.siguiente && <>
                <div role="progressbar" aria-valuenow={Math.round(n.progreso * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progreso hacia ${n.siguiente}`} style={{ height: 12, borderRadius: 999, background: "var(--green-deep)", marginRight: 140, overflow: "hidden" }}>
                  <div className="barra-crece" style={{ width: `${Math.max(4, n.progreso * 100)}%`, height: "100%", background: "var(--yellow)", borderRadius: 999 }} />
                </div>
                <p style={{ fontFamily: "var(--sans)", fontSize: 14, margin: "8px 0 0" }}>Te faltan <strong>{fmt(n.kg_para_siguiente)} kg</strong> para ser <strong>{n.siguiente}</strong>.</p>
              </>}
            </section>

            <div role="tablist" aria-label="Vista" style={{ display: "inline-flex", gap: 4, background: "#fff", border: "1px solid var(--line)", borderRadius: 14, padding: 4, marginBottom: 16 }}>
              {[["tarjetas", "Tarjetas"], ["tabla", "Tabla"]].map(([id, l]) => (
                <button key={id} type="button" role="tab" aria-selected={vista === id} onClick={() => setVista(id)} style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, border: "none", borderRadius: 10, padding: "8px 16px", cursor: "pointer", background: vista === id ? "var(--green)" : "transparent", color: vista === id ? "#fff" : "var(--ink)" }}>{l}</button>
              ))}
            </div>

            {vista === "tabla" ? (
              <div style={{ overflowX: "auto", background: "#fff", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "var(--sombra)" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--sans)", fontSize: 14.5, minWidth: 640 }}>
                  <thead>
                    <tr style={{ background: "var(--cream)", textAlign: "left" }}>
                      {["Nivel", "Desde", "Te falta", "Bono", "Premios exclusivos"].map((h) => <th key={h} scope="col" style={{ padding: "12px 16px", fontSize: 12, letterSpacing: 0.8, textTransform: "uppercase", color: "var(--ink-soft)" }}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {d.niveles.map((x) => (
                      <tr key={x.nombre} style={{ borderTop: "1px solid var(--line)", background: x.estado === "actual" ? "color-mix(in oklch, var(--green) 9%, #fff)" : "transparent" }}>
                        <th scope="row" style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700, color: "var(--ink)", whiteSpace: "nowrap" }}><span aria-hidden="true" style={{ marginRight: 8 }}>{PLANTA[x.indice]}</span>{x.nombre}{x.estado === "actual" && <span style={{ marginLeft: 8, fontSize: 11, background: "var(--green)", color: "#fff", borderRadius: 999, padding: "2px 8px" }}>Tú</span>}</th>
                        <td style={{ padding: "12px 16px" }}>{fmt(x.kg)} kg</td>
                        <td style={{ padding: "12px 16px", fontWeight: 700, color: x.kg_faltan ? "var(--ink)" : "var(--green-deep)" }}>{x.kg_faltan ? `${fmt(x.kg_faltan)} kg` : "Logrado ✓"}</td>
                        <td style={{ padding: "12px 16px" }}>+{Math.round(x.bono * 100)} %</td>
                        <td style={{ padding: "12px 16px", color: "var(--ink-soft)" }}>{x.premios.map((p) => p.nombre).join(" · ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ol className="niv-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {d.niveles.map((x) => {
                  const actual = x.estado === "actual", logrado = x.estado === "logrado", bloq = x.estado === "bloqueado";
                  const avance = bloq ? Math.min(d.kg_total / x.kg, 1) : 1;
                  return (
                    <li key={x.nombre} style={{ position: "relative", background: "#fff", border: actual ? "2px solid var(--green)" : "1px solid var(--line)", borderRadius: 20, padding: 18, boxShadow: actual ? "0 14px 30px -18px rgba(51,134,44,.7)" : "var(--sombra)", opacity: bloq ? 0.92 : 1 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ width: 50, height: 50, borderRadius: 16, background: `color-mix(in oklch, ${x.color} 16%, #fff)`, display: "grid", placeItems: "center", fontSize: 26, filter: bloq ? "grayscale(.7)" : "none" }} aria-hidden="true">{PLANTA[x.indice]}</span>
                        <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, borderRadius: 999, padding: "4px 10px", display: "inline-flex", alignItems: "center", gap: 5, background: actual ? "var(--green)" : logrado ? "var(--green-tint)" : "var(--cream)", color: actual ? "#fff" : logrado ? "var(--green-deep)" : "var(--ink-soft)" }}>
                          <Icon name={actual ? "star" : logrado ? "check" : "lock"} size={12} stroke={actual ? "#fff" : logrado ? "var(--green-deep)" : "var(--ink-soft)"} />{actual ? "Tu nivel" : logrado ? "Logrado" : `Faltan ${fmt(x.kg_faltan)} kg`}
                        </span>
                      </div>
                      <h3 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 25, color: "var(--ink)", margin: "12px 0 2px" }}>{x.nombre}</h3>
                      <p style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", margin: 0 }}>Desde {fmt(x.kg)} kg · bono <strong style={{ color: "var(--green-deep)" }}>+{Math.round(x.bono * 100)} %</strong></p>
                      {bloq && <div aria-hidden="true" style={{ height: 6, borderRadius: 9, background: "var(--cream)", marginTop: 10, overflow: "hidden" }}><div style={{ height: "100%", width: `${avance * 100}%`, background: x.color, borderRadius: 9 }} /></div>}
                      <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "flex", flexDirection: "column", gap: 6 }}>
                        {x.beneficios.map((b) => <li key={b} style={{ display: "flex", gap: 7, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink)" }}><Icon name="check" size={15} stroke="var(--green-deep)" style={{ flexShrink: 0, marginTop: 2 }} />{b}</li>)}
                      </ul>
                      {x.premios.length > 0 && (
                        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px dashed var(--line)" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase", color: "#7a5600" }}><Icon name="crown" size={14} stroke="#b07d00" />Premios exclusivos</div>
                          {x.premios.map((p) => <div key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink)", marginTop: 6 }}><span>{p.nombre}</span><span style={{ color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{fmt(p.creditos)} cr.</span></div>)}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
            <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
              <button type="button" onClick={() => navigate("/ciudadano/canje")} className="rk-btn" style={{ display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "#fff", background: "var(--green)", border: "none", borderRadius: 14, padding: "13px 20px", cursor: "pointer" }}><Icon name="gift" size={18} stroke="#fff" />Ir a la tienda de premios</button>
            </div>
          </>
        )}
      </main>
      <PieVecinos>Cada kilo te acerca al siguiente nivel</PieVecinos>
    </div>
  );
}
