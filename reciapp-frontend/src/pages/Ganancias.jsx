// PC4 · HU-26 Ganancias del reciclador: ver cuánto ganó por recojo, semana y mes («pago justo»).
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, PieVecinos } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";
import { useAuth } from "../context/AuthContext";
import { MAT } from "../lib/datos";
import { getGanancias } from "../api/pc4";

const sol = (n) => "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const diaMes = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("es-PE", { day: "numeric", month: "short" });

function Total({ label, valor, destacado }) {
  return (
    <div style={{ background: destacado ? "var(--green)" : "#fff", color: destacado ? "#fff" : "var(--ink)", border: destacado ? "none" : "1px solid var(--line)", borderRadius: 20, padding: "18px 20px", boxShadow: destacado ? "0 10px 24px -12px rgba(51,134,44,.6)" : "var(--sombra)" }}>
      <div style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14, color: destacado ? "#fff" : "var(--ink-soft)" }}>{label}</div>
      <div style={{ fontFamily: "var(--serif)", fontSize: 34, lineHeight: 1.1, marginTop: 6 }}>{sol(valor)}</div>
    </div>
  );
}

export default function Ganancias() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [g, setG] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => { getGanancias().then(setG).catch(() => setError(true)); }, []);

  const max = Math.max(1, ...(g?.por_semana || []).map((s) => s.soles));

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={user?.nombre?.split(" ")[0]} role="reciclador" onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 1120, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 24px" }}>
        <PageHead eyebrow="Tu trabajo" title="Mis ganancias" sub="Lo que ganaste por el material de cada recojo confirmado, más el bono de ReciApp." />
        {error && <p style={{ fontFamily: "var(--sans)", color: "var(--pink)" }}>No pudimos cargar tus ganancias. Revisa tu conexión e intenta de nuevo.</p>}
        {!g && !error && <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)" }}>Cargando…</p>}
        {g && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
              <Total label="Este mes" valor={g.totales.mes} destacado />
              <Total label="Esta semana" valor={g.totales.semana} />
              <Total label="Hoy" valor={g.totales.hoy} />
              <Total label={`Total · ${g.recojos_completados} recojos, ${g.kg_total} kg`} valor={g.totales.total} />
            </div>

            <div className="dos-col" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 18, marginTop: 18, alignItems: "start" }}>
              <section aria-labelledby="g-sem" style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "18px 20px", boxShadow: "var(--sombra)" }}>
                <h2 id="g-sem" style={{ fontFamily: "var(--serif)", fontSize: 23, margin: "0 0 14px", color: "var(--ink)" }}>Últimas 8 semanas</h2>
                <div role="img" aria-label={"Ganancias por semana: " + g.por_semana.map((s) => `${diaMes(s.semana)} ${sol(s.soles)}`).join(", ")}
                  style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 190 }}>
                  {g.por_semana.map((s, i) => (
                    <div key={s.semana} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
                      <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 11.5, color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{s.soles ? Math.round(s.soles) : ""}</span>
                      <span className="barra-alta" style={{ width: "100%", maxWidth: 44, height: `${Math.max(3, (s.soles / max) * 140)}px`, borderRadius: "8px 8px 3px 3px", background: i === g.por_semana.length - 1 ? "var(--green)" : "#b9dcae" }} />
                      <span style={{ fontFamily: "var(--sans)", fontSize: 11.5, color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{diaMes(s.semana)}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section aria-labelledby="g-mat" style={{ position: "relative", background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "18px 20px", boxShadow: "var(--sombra)", overflow: "hidden" }}>
                <h2 id="g-mat" style={{ fontFamily: "var(--serif)", fontSize: 23, margin: "0 0 12px", color: "var(--ink)" }}>Por material</h2>
                {g.por_material.length === 0 && <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", margin: 0 }}>Aún no tienes recojos confirmados.</p>}
                {g.por_material.map((m) => (
                  <div key={m.tipo_residuo} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: "1px solid var(--line)" }}>
                    <span style={{ width: 30, height: 30, borderRadius: 9, background: MAT[m.tipo_residuo]?.color || "var(--green)", display: "grid", placeItems: "center" }}><Icon name={MAT[m.tipo_residuo]?.icon || "recycle"} size={16} stroke="#fff" /></span>
                    <span style={{ flex: 1, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14.5, color: "var(--ink)" }}>{MAT[m.tipo_residuo]?.label || m.tipo_residuo}</span>
                    <span style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)" }}>{m.kg} kg</span>
                    <span style={{ width: 80, textAlign: "right", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--green-deep)" }}>{sol(m.soles)}</span>
                  </div>
                ))}
                <p style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", margin: "10px 0 0" }}>Montos estimados con precios referenciales por kg, más un bono de {sol(g.tarifas.bono_por_recojo)} por recojo confirmado.</p>
              </section>
            </div>

            <section aria-labelledby="g-rec" style={{ marginTop: 22 }}>
              <h2 id="g-rec" style={{ fontFamily: "var(--serif)", fontSize: 26, margin: "0 0 12px", color: "var(--ink)" }}>Recojos confirmados</h2>
              {g.recojos.length === 0 ? (
                <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#fff", border: "1px solid var(--line)", borderRadius: 18, padding: 16 }}>
                  <img src={recciPose("corriendo")} alt="" style={{ height: 80 }} />
                  <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "var(--ink-soft)", margin: 0 }}>Cuando un vecino confirme la entrega, el recojo aparecerá aquí con lo que ganaste.</p>
                </div>
              ) : (
                <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "var(--sombra)", overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--sans)", fontSize: 14, minWidth: 560 }}>
                    <thead>
                      <tr style={{ textAlign: "left", color: "var(--ink-soft)" }}>
                        {["Fecha", "Material", "Dirección", "Material (S/)", "Bono", "Total"].map((h, i) => <th key={h} scope="col" style={{ padding: "12px 16px", fontWeight: 600, fontSize: 13, textAlign: i > 2 ? "right" : "left" }}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {g.recojos.map((r) => (
                        <tr key={r.solicitud_id} style={{ borderTop: "1px solid var(--line)" }}>
                          <td style={{ padding: "11px 16px", whiteSpace: "nowrap" }}>{diaMes(r.fecha)}</td>
                          <td style={{ padding: "11px 16px" }}>{r.kg} kg de {(MAT[r.tipo_residuo]?.label || r.tipo_residuo).toLowerCase()}</td>
                          <td style={{ padding: "11px 16px", color: "var(--ink-soft)" }}>{r.direccion}</td>
                          <td style={{ padding: "11px 16px", textAlign: "right" }}>{sol(r.material)}</td>
                          <td style={{ padding: "11px 16px", textAlign: "right" }}>{sol(r.bono)}</td>
                          <td style={{ padding: "11px 16px", textAlign: "right", fontWeight: 700, color: "var(--green-deep)" }}>{sol(r.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <PieVecinos>Tu trabajo mantiene limpio Puente Piedra</PieVecinos>
    </div>
  );
}
