import React, { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import { Icon, PageHead, Avatar, PrimaryButton } from "../components/ui/Primitivos";
import { MAT } from "../lib/datos";
import { useAuth } from "../context/AuthContext";
import { getPendingRecicladores, validarReciclador } from "../api/users";
import { getResumenAdmin, getReporte, descargarReporteCSV } from "../api/pc4";

const num = (n, d = 0) => Number(n ?? 0).toLocaleString("es-PE", { maximumFractionDigits: d });
const toneladas = (kg) => (kg >= 1000 ? `${num(kg / 1000, 1)} t` : `${num(kg, 0)} kg`);

function Kpi({ icon, color, value, label, delta }) {
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 20, padding: "20px 22px", boxShadow: "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ width: 44, height: 44, borderRadius: 13, background: color, display: "grid", placeItems: "center" }}><Icon name={icon} size={22} stroke="#fff" /></span>
      </div>
      <div style={{ fontFamily: "var(--serif)", fontSize: 38, color: "var(--ink)", lineHeight: 1, marginTop: 14 }}>{value}</div>
      <div style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14, color: "var(--ink-soft)", marginTop: 4 }}>{label}</div>
      {delta && <div style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 10, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, color: "var(--green-deep)" }}><Icon name="arrowRight" size={13} stroke="var(--green-deep)" style={{ transform: "rotate(-45deg)" }} />{delta}</div>}
    </div>
  );
}

function RecicladorPendiente({ r, onResolve }) {
  const [estado, setEstado] = useState("idle");
  const nombre = r.nombre || r.name || r.correo || "Reciclador";
  return (
    <div style={{ background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 20, padding: "18px 20px", boxShadow: "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", gap: 13, minWidth: 0 }}>
          <Avatar name={nombre} size={48} bg="var(--orange)" />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
              <span style={{ fontFamily: "var(--serif)", fontSize: 20, color: "var(--ink)" }}>{nombre}</span>

            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "5px 16px", marginTop: 8, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)" }}>
              {r.correo && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Icon name="shield" size={14} stroke="var(--ink-soft)" />{r.correo}</span>}
              {r.celular && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Icon name="phone" size={14} stroke="var(--ink-soft)" />{r.celular}</span>}
              {r.zona_cobertura && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Icon name="pin" size={14} stroke="var(--ink-soft)" />{r.zona_cobertura}</span>}
              {r.disponibilidad_horaria && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Icon name="clock" size={14} stroke="var(--ink-soft)" />{r.disponibilidad_horaria}</span>}
            </div>
          </div>
        </div>
      </div>

      {estado === "idle" ? (
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button type="button" onClick={() => { setEstado("aprobado"); setTimeout(() => onResolve(r.id, "aprobado"), 700); }}
            style={{ flex: 1, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "#fff", background: "var(--green)", border: "none", borderRadius: 14, padding: 11, cursor: "pointer", boxShadow: "0 10px 22px -12px rgba(51,134,44,.55)", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            onMouseDown={(e) => { e.currentTarget.style.transform = "translateY(2px)"; e.currentTarget.style.boxShadow = "0 10px 22px -12px rgba(51,134,44,.55)"; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 10px 22px -12px rgba(51,134,44,.55)"; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 10px 22px -12px rgba(51,134,44,.55)"; }}>
            <Icon name="check" size={19} stroke="#fff" />Aprobar
          </button>
          <button type="button" onClick={() => { setEstado("rechazado"); setTimeout(() => onResolve(r.id, "rechazado"), 700); }}
            style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "oklch(0.5 0.16 8)", background: "var(--cream)", border: "1.5px solid var(--line)", borderRadius: 999, padding: "11px 22px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Icon name="x" size={17} stroke="oklch(0.5 0.16 8)" />Rechazar
          </button>
        </div>
      ) : (
        <div className="screen" style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14, color: estado === "aprobado" ? "var(--green-deep)" : "var(--pink)" }}>
          <Icon name={estado === "aprobado" ? "check" : "x"} size={17} stroke={estado === "aprobado" ? "var(--green-deep)" : "var(--pink)"} />
          {estado === "aprobado" ? "Reciclador aprobado." : "Solicitud rechazada."}
        </div>
      )}
    </div>
  );
}

function Barras({ filas, etiqueta, color }) {
  const max = Math.max(1, ...filas.map((f) => f.kg));
  const total = filas.reduce((a, f) => a + f.kg, 0) || 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
      {filas.map((f) => (
        <div key={etiqueta(f)} style={{ display: "grid", gridTemplateColumns: "minmax(80px, 140px) 1fr auto", alignItems: "center", gap: 12 }}>
          <span style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13.5, color: "var(--ink)" }}>{etiqueta(f)}</span>
          <span style={{ height: 10, borderRadius: 999, background: "#eef2ea", overflow: "hidden" }}><span className="barra-crece" style={{ display: "block", width: `${(f.kg / max) * 100}%`, height: "100%", borderRadius: 999, background: color(f) }} /></span>
          <span style={{ textAlign: "right", whiteSpace: "nowrap", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13, color: "var(--ink-soft)" }}>{num(f.kg, 1)} kg <span style={{ fontWeight: 500 }}>· {Math.round((f.kg / total) * 100)}%</span></span>
        </div>
      ))}
      {filas.length === 0 && <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", margin: 0 }}>Sin recolecciones completadas en este periodo.</p>}
    </div>
  );
}

const hoyISO = () => new Date().toISOString().slice(0, 10);
const haceDias = (d) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);

export default function AdminHome() {
  const { user, logout } = useAuth();
  const userName = user?.nombre || user?.name || "admin";

  const [pend, setPend] = useState([]);
  const [res, setRes] = useState(null);
  const [desde, setDesde] = useState(haceDias(90));
  const [hasta, setHasta] = useState(hoyISO());
  const [rep, setRep] = useState(null);
  const [bajando, setBajando] = useState(false);

  useEffect(() => { getResumenAdmin().then(setRes).catch(() => setRes(null)); }, []);
  useEffect(() => { getReporte({ desde, hasta }).then(setRep).catch(() => setRep(null)); }, [desde, hasta]);
  const bajar = async () => { setBajando(true); try { await descargarReporteCSV({ desde, hasta }); } finally { setBajando(false); } };

  useEffect(() => {
    getPendingRecicladores()
      .then((data) => setPend(data || []))
      .catch(() => setPend([]));
  }, []);

  const resolver = async (id, accion) => {
    try { await validarReciclador(id, accion); } catch {}
    setPend((p) => p.filter((x) => x.id !== id));
  };

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={userName} role="admin" onLogout={logout} />
      <main className="screen" style={{ maxWidth: 1120, width: "100%", margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 60px" }}>
        <PageHead eyebrow="Panel administrador" title={<span>Centro de <em style={{ color: "var(--green)" }}>control</em></span>} sub="Indicadores reales, validación de recicladores y reporte para la municipalidad." />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 16, marginBottom: 26 }}>
          <Kpi icon="user" color="var(--green)" value={res ? num(res.ciudadanos) : "…"} label="Ciudadanos" delta={res && `+${res.ciudadanos_nuevos_7d} esta semana`} />
          <Kpi icon="truck" color="var(--orange)" value={res ? num(res.recicladores_activos) : "…"} label="Recicladores activos" delta={res && `+${res.recicladores_nuevos_7d} esta semana`} />
          <Kpi icon="recycle" color="var(--blue)" value={res ? num(res.recolecciones_completadas) : "…"} label="Recolecciones completadas" delta={res && `+${res.recolecciones_mes} este mes`} />
          <Kpi icon="weight" color="var(--green-deep)" value={res ? toneladas(res.kg_reciclado) : "…"} label="Material reciclado" delta={res && `+${toneladas(res.kg_mes)} este mes`} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)", gap: 22, alignItems: "start" }} className="admin-grid">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <h2 data-tour="validar" style={{ fontFamily: "var(--serif)", fontSize: 24, color: "var(--ink)", margin: 0 }}>Recicladores por validar</h2>
              <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13, color: "#fff", background: "var(--orange)", borderRadius: 999, padding: "2px 11px" }}>{pend.length}</span>
            </div>
            {pend.length === 0 ? (
              <div style={{ textAlign: "center", padding: "50px 20px", background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 20, color: "var(--ink-soft)" }}>
                <div style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--cream)", border: "1.5px solid var(--line)", display: "grid", placeItems: "center", margin: "0 auto 12px" }}><Icon name="check" size={26} stroke="var(--green)" /></div>
                <p style={{ fontFamily: "var(--sans)", fontSize: 15 }}>No hay solicitudes de validación pendientes.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {pend.map((r) => <RecicladorPendiente key={r.id} r={r} onResolve={resolver} />)}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div>
              <h2 style={{ fontFamily: "var(--serif)", fontSize: 24, color: "var(--ink)", margin: "0 0 14px" }}>Material por tipo</h2>
              <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "18px 20px", boxShadow: "var(--sombra)" }}>
                <Barras filas={rep?.por_material || []} etiqueta={(f) => MAT[f.tipo_residuo]?.label || f.tipo_residuo} color={(f) => MAT[f.tipo_residuo]?.color || "var(--green)"} />
              </div>
            </div>
          </div>
        </div>

        <section aria-labelledby="rep-t" style={{ marginTop: 30, background: "#fff", border: "1px solid var(--line)", borderRadius: 24, padding: "22px 24px", boxShadow: "var(--sombra)" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
            <div>
              <span className="rk-kick"><i />Para la municipalidad</span>
              <h2 id="rep-t" style={{ fontFamily: "var(--serif)", fontSize: 28, color: "var(--ink)", margin: "8px 0 0" }}>Reporte de reciclaje por zona</h2>
              <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", margin: "4px 0 0" }}>Kilos recolectados y confirmados, sin datos personales. Se abre en Excel.</p>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
              {[["Desde", desde, setDesde], ["Hasta", hasta, setHasta]].map(([l, v, f]) => (
                <label key={l} style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13, color: "var(--ink)" }}>{l}
                  <input type="date" value={v} max={hoyISO()} onChange={(e) => f(e.target.value)} style={{ display: "block", marginTop: 5, fontFamily: "var(--sans)", fontSize: 14.5, padding: "9px 10px", borderRadius: 12, border: "1px solid var(--line)", background: "#fff", color: "var(--ink)" }} />
                </label>
              ))}
              <span data-tour="reporte"><PrimaryButton type="button" size="sm" loading={bajando} onClick={bajar}><Icon name="upload" size={17} stroke="#fff" style={{ transform: "rotate(180deg)" }} />Descargar CSV</PrimaryButton></span>
            </div>
          </div>
          {rep && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, margin: "20px 0" }}>
                {[["Kg reciclados", `${num(rep.kg_total, 1)} kg`], ["Recolecciones", num(rep.recolecciones)], ["Hogares", num(rep.hogares)], ["CO₂ evitado*", `${num(rep.co2_evitado_kg, 1)} kg`]].map(([l, v]) => (
                  <div key={l} style={{ background: "#f6f8f1", borderRadius: 16, padding: "12px 14px" }}>
                    <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", fontWeight: 600 }}>{l}</div>
                    <div style={{ fontFamily: "var(--serif)", fontSize: 26, color: "var(--ink)" }}>{v}</div>
                  </div>
                ))}
              </div>
              <h3 style={{ fontFamily: "var(--serif)", fontSize: 21, color: "var(--ink)", margin: "0 0 12px" }}>Por zona</h3>
              <Barras filas={rep.por_zona} etiqueta={(f) => f.zona} color={() => "var(--green)"} />
              <p style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)", margin: "14px 0 0" }}>*Estimado con factores promedio de emisiones evitadas por material.</p>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
