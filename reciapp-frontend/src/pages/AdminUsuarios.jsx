// Usuarios (admin): todos los vecinos, recicladores y administradores con su
// actividad; ficha de cada uno, aprobar recicladores pendientes y suspender cuentas.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { Icon, PageHead, PieVecinos, StatusBadge } from "../components/ui/Primitivos";
import { Estrellas } from "../components/Detalle/PerfilReciclador";
import { useAuth } from "../context/AuthContext";
import { getAdminUsuarios, getAdminUsuario, setUsuarioActivo } from "../api/detalle";
import { validarReciclador } from "../api/users";
import { MAT } from "../lib/datos";

const ROL = {
  ciudadano: { label: "Vecino", color: "var(--green)", icon: "user" },
  reciclador: { label: "Reciclador", color: "var(--orange)", icon: "truck" },
  admin: { label: "Administrador", color: "var(--blue)", icon: "shield" },
};
const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" }) : "—");
const hace = (iso) => {
  if (!iso) return "Sin actividad";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "Hoy" : d === 1 ? "Ayer" : d < 30 ? `Hace ${d} días` : fecha(iso);
};

function Estado({ u }) {
  let t = "Activo", c = "var(--green-deep)", bg = "var(--green-tint)";
  if (u.rol === "reciclador" && u.estado_validacion === "pendiente") { t = "Por validar"; c = "#7a4a00"; bg = "#fff1d6"; }
  else if (u.rol === "reciclador" && u.estado_validacion === "rechazado") { t = "Rechazado"; c = "oklch(0.45 0.15 8)"; bg = "#fde8ec"; }
  else if (!u.activo) { t = "Suspendido"; c = "oklch(0.45 0.15 8)"; bg = "#fde8ec"; }
  return <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, color: c, background: bg, borderRadius: 999, padding: "4px 10px", whiteSpace: "nowrap" }}>{t}</span>;
}

function Avatar({ u, size = 40 }) {
  const r = ROL[u.rol] || ROL.ciudadano;
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: "50%", background: r.color, color: "#fff", display: "grid", placeItems: "center", fontFamily: "var(--serif)", fontSize: size * 0.45, flexShrink: 0 }}>{(u.nombre || "?").charAt(0)}</span>;
}

function Ficha({ id, onCerrar, onCambio, miId }) {
  const [u, setU] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cargar = useCallback(() => getAdminUsuario(id).then(setU).catch(() => setError("No se pudo cargar la ficha.")), [id]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onCerrar(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onCerrar]);
  const accion = async (fn) => { setOcupado(true); setError(""); try { await fn(); await cargar(); onCambio(); } catch (e) { setError(e?.response?.data?.detail || "No se pudo completar."); } setOcupado(false); };
  const r = u ? ROL[u.rol] || ROL.ciudadano : null;
  const dato = (icon, texto) => texto ? <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink)" }}><Icon name={icon} size={16} stroke="var(--ink-soft)" />{texto}</div> : null;

  return (
    <div onClick={onCerrar} className="ov-anim" style={{ position: "fixed", inset: 0, zIndex: 120, background: "oklch(0.2 0.02 140 / 0.45)", display: "flex", justifyContent: "flex-end" }}>
      <aside role="dialog" aria-modal="true" aria-label="Ficha del usuario" onClick={(e) => e.stopPropagation()} style={{ width: "min(480px, 100%)", height: "100%", overflowY: "auto", background: "var(--cream-card)", boxShadow: "-20px 0 60px -30px rgba(0,0,0,.5)", padding: "20px 22px 30px" }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="button" aria-label="Cerrar" onClick={onCerrar} style={{ width: 36, height: 36, borderRadius: "50%", border: "1.5px solid var(--line)", background: "#fff", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="x" size={17} stroke="var(--ink-soft)" /></button>
        </div>
        {!u ? <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)" }}>{error || "Cargando…"}</p> : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: -6 }}>
              {u.perfil_publico ? <img src={u.perfil_publico.foto} alt="" style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", objectPosition: "top", border: "2.5px solid var(--orange)", background: "var(--cream)" }} /> : <Avatar u={u} size={60} />}
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 25, color: "var(--ink)", margin: 0, lineHeight: 1.1 }}>{u.nombre}</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                  <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, color: "#fff", background: r.color, borderRadius: 999, padding: "4px 10px" }}>{r.label}</span>
                  <Estado u={u} />
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "18px 0" }}>
              {(u.rol === "reciclador"
                ? [[u.completadas, "recojos"], [`${u.kg} kg`, "recogidos"], [u.estrellas ? u.estrellas.toFixed(1) : "—", `${u.resenas || 0} reseñas`]]
                : u.rol === "ciudadano"
                  ? [[u.completadas, "recojos"], [`${u.kg} kg`, "reciclados"], [u.eco_creditos, "eco-créditos"]]
                  : [["—", ""], ["—", ""], ["—", ""]]
              ).map(([v, l], i) => (
                <div key={i} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 14, padding: "10px 6px", textAlign: "center" }}>
                  <div style={{ fontFamily: "var(--serif)", fontSize: 22, color: "var(--ink)" }}>{v}</div>
                  <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}>{l}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, background: "#fff", border: "1px solid var(--line)", borderRadius: 16, padding: "14px 16px" }}>
              {dato("mail", u.correo)}
              {dato("phone", u.celular)}
              {dato("shield", u.dni ? `DNI ${u.dni}` : null)}
              {dato("pin", u.zona)}
              {dato("clock", u.horario)}
              {dato("calendar", `Registrado el ${fecha(u.fecha_registro)}`)}
              {u.rol === "ciudadano" && dato("award", `Nivel ${u.nivel}`)}
              {dato("clock", `Última actividad: ${hace(u.ultima_actividad)}`)}
            </div>

            {u.ultimos_recojos?.length > 0 && (
              <>
                <h3 style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "var(--ink-soft)", margin: "20px 0 8px" }}>Últimos recojos</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {u.ultimos_recojos.map((s) => (
                    <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, background: "#fff", border: "1px solid var(--line)", borderRadius: 12, padding: "8px 10px" }}>
                      <span style={{ width: 30, height: 30, borderRadius: 9, background: MAT[s.material]?.color, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={MAT[s.material]?.icon} size={15} stroke="#fff" /></span>
                      <span style={{ flex: 1, minWidth: 0, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink)" }}>
                        <strong>{MAT[s.material]?.label}</strong> · {s.kg} kg · {s.fecha}
                        {s.con && <span style={{ display: "block", fontSize: 12, color: "var(--ink-soft)" }}>{u.rol === "reciclador" ? "Vecino" : "Reciclador"}: {s.con}</span>}
                      </span>
                      <StatusBadge estado={s.estado} size="sm" />
                    </div>
                  ))}
                </div>
              </>
            )}

            {error && <p role="alert" style={{ fontFamily: "var(--sans)", fontSize: 14, color: "oklch(0.45 0.15 8)", margin: "14px 0 0" }}>{error}</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 20, flexWrap: "wrap" }}>
              {u.rol === "reciclador" && u.estado_validacion === "pendiente" && <>
                <button type="button" disabled={ocupado} onClick={() => accion(() => validarReciclador(u.id, "aprobado"))} className="rk-btn" style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "#fff", background: "var(--green)", border: "none", borderRadius: 13, padding: "12px", cursor: "pointer" }}><Icon name="check" size={17} stroke="#fff" />Aprobar</button>
                <button type="button" disabled={ocupado} onClick={() => accion(() => validarReciclador(u.id, "rechazado"))} className="rk-btn" style={{ flex: 1, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "oklch(0.45 0.15 8)", background: "#fff", border: "1.5px solid var(--line)", borderRadius: 13, padding: "12px", cursor: "pointer" }}>Rechazar</button>
              </>}
              {u.id !== miId && !(u.rol === "reciclador" && u.estado_validacion !== "aprobado") && (
                <button type="button" disabled={ocupado} onClick={() => { if (u.activo && !window.confirm(`¿Suspender la cuenta de ${u.nombre}? No podrá iniciar sesión hasta que la reactives.`)) return; accion(() => setUsuarioActivo(u.id, !u.activo)); }}
                  className="rk-btn" style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, borderRadius: 13, padding: "12px", cursor: "pointer",
                    color: u.activo ? "oklch(0.45 0.15 8)" : "#fff", background: u.activo ? "#fff" : "var(--green)", border: u.activo ? "1.5px solid var(--line)" : "none" }}>
                  <Icon name={u.activo ? "lock" : "check"} size={16} stroke={u.activo ? "oklch(0.45 0.15 8)" : "#fff"} />{u.activo ? "Suspender cuenta" : "Reactivar cuenta"}
                </button>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export default function AdminUsuarios() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rol, setRol] = useState("todos");
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [abierto, setAbierto] = useState(null);

  const cargar = useCallback(() => getAdminUsuarios({ q: q || undefined }).then(setData).catch(() => setData({ error: true })), [q]);
  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t); }, [cargar]);

  const lista = useMemo(() => (data?.usuarios || []).filter((u) => rol === "todos" || (rol === "pendientes" ? u.rol === "reciclador" && u.estado_validacion === "pendiente" : u.rol === rol)), [data, rol]);
  const c = data?.conteo || {};
  const tabs = [["todos", "Todos", (c.ciudadanos || 0) + (c.recicladores || 0) + (c.administradores || 0)], ["ciudadano", "Vecinos", c.ciudadanos], ["reciclador", "Recicladores", c.recicladores], ["pendientes", "Por validar", c.pendientes], ["admin", "Administradores", c.administradores]];

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={user?.nombre} role="admin" onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 1160, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 30px" }}>
        <PageHead eyebrow="Panel administrador" title="Usuarios" sub="Todos los vecinos y recicladores, con su actividad. Toca una fila para ver la ficha completa." />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 20 }}>
          {[["user", "Vecinos", c.ciudadanos, "var(--green)"], ["truck", "Recicladores aprobados", c.recicladores_aprobados, "var(--orange)"], ["clock", "Por validar", c.pendientes, "#b07d00"], ["lock", "Cuentas suspendidas", c.suspendidos, "oklch(0.5 0.16 8)"]].map(([ic, l, v, col]) => (
            <div key={l} style={{ display: "flex", alignItems: "center", gap: 12, background: "#fff", border: "1px solid var(--line)", borderRadius: 18, padding: "14px 16px", boxShadow: "var(--sombra)" }}>
              <span style={{ width: 40, height: 40, borderRadius: 12, background: col, display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name={ic} size={19} stroke="#fff" /></span>
              <div><div style={{ fontFamily: "var(--serif)", fontSize: 26, color: "var(--ink)", lineHeight: 1 }}>{data ? v ?? 0 : "…"}</div><div style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", fontWeight: 600 }}>{l}</div></div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <div role="tablist" aria-label="Filtrar por rol" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {tabs.map(([id, l, n]) => (
              <button key={id} type="button" role="tab" aria-selected={rol === id} onClick={() => setRol(id)} style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, padding: "8px 14px", borderRadius: 999, cursor: "pointer", border: "1.5px solid " + (rol === id ? "var(--green)" : "var(--line)"), background: rol === id ? "var(--green)" : "#fff", color: rol === id ? "#fff" : "var(--ink)" }}>
                {l}<span style={{ fontSize: 12, background: rol === id ? "oklch(1 0 0 / .22)" : "var(--cream)", borderRadius: 999, padding: "1px 7px" }}>{n ?? 0}</span>
              </button>
            ))}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, background: "#fff", border: "1.5px solid var(--line)", borderRadius: 12, padding: "8px 12px", minWidth: 260 }}>
            <Icon name="search" size={17} stroke="var(--ink-soft)" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, correo o DNI" aria-label="Buscar usuarios" style={{ border: "none", outline: "none", flex: 1, fontFamily: "var(--sans)", fontSize: 14.5, background: "transparent", color: "var(--ink)" }} />
          </label>
        </div>

        <div style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, boxShadow: "var(--sombra)", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--sans)", fontSize: 14, minWidth: 820 }}>
            <thead>
              <tr style={{ background: "var(--cream)", textAlign: "left" }}>
                {["Usuario", "Rol", "Estado", "Recojos", "Kg", "Desempeño", "Última actividad"].map((h) => <th key={h} scope="col" style={{ padding: "11px 14px", fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--ink-soft)" }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {!data ? <tr><td colSpan={7} style={{ padding: 24, color: "var(--ink-soft)" }}>Cargando…</td></tr>
                : data.error ? <tr><td colSpan={7} style={{ padding: 24, color: "var(--ink-soft)" }}>No se pudo cargar la lista.</td></tr>
                : lista.length === 0 ? <tr><td colSpan={7} style={{ padding: 24, color: "var(--ink-soft)" }}>No hay usuarios con ese filtro.</td></tr>
                : lista.map((u) => {
                  const r = ROL[u.rol] || ROL.ciudadano;
                  return (
                    <tr key={u.id} tabIndex={0} onClick={() => setAbierto(u.id)} onKeyDown={(e) => { if (e.key === "Enter") setAbierto(u.id); }} style={{ borderTop: "1px solid var(--line)", cursor: "pointer" }} className="fila-usuario">
                      <td style={{ padding: "11px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <Avatar u={u} size={36} />
                          <div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, color: "var(--ink)" }}>{u.nombre}</div><div style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>{u.correo}</div></div>
                        </div>
                      </td>
                      <td style={{ padding: "11px 14px" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 600, color: "var(--ink)" }}><Icon name={r.icon} size={15} stroke={r.color} />{r.label}</span></td>
                      <td style={{ padding: "11px 14px" }}><Estado u={u} /></td>
                      <td style={{ padding: "11px 14px", color: "var(--ink)" }}>{u.rol === "admin" ? "—" : <>{u.completadas}{u.en_curso ? <span style={{ color: "var(--ink-soft)", fontSize: 12.5 }}> · {u.en_curso} en curso</span> : null}</>}</td>
                      <td style={{ padding: "11px 14px", color: "var(--ink)" }}>{u.rol === "admin" ? "—" : u.kg}</td>
                      <td style={{ padding: "11px 14px" }}>
                        {u.rol === "reciclador" ? (u.estrellas ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><strong>{u.estrellas.toFixed(1)}</strong><Estrellas valor={u.estrellas} size={12} /></span> : <span style={{ color: "var(--ink-soft)" }}>Sin reseñas</span>)
                          : u.rol === "ciudadano" ? <span><strong>{u.nivel}</strong> <span style={{ color: "var(--ink-soft)", fontSize: 12.5 }}>· {u.eco_creditos} créditos</span></span> : "—"}
                      </td>
                      <td style={{ padding: "11px 14px", color: "var(--ink-soft)" }}>{hace(u.ultima_actividad)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </main>
      <PieVecinos>Cada cuenta, un vecino que recicla</PieVecinos>
      {abierto && <Ficha id={abierto} miId={user?.id} onCerrar={() => setAbierto(null)} onCambio={cargar} />}
    </div>
  );
}
