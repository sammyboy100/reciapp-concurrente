// Detalle de un recojo: estado en vivo con mapa, hora estimada de llegada,
// el reciclador (estrellas, reseñas, vehículo), lo que el vecino va a
// reciclar (fotos y observaciones), línea de tiempo y calificación al terminar.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Navbar from "../components/Navbar";
import { Icon, StatusBadge, PrimaryButton, PieVecinos } from "../components/ui/Primitivos";
import { recciPose } from "../components/Reci/ReciMascota";
import { TarjetaReciclador, FichaReciclador, Estrellas } from "../components/Detalle/PerfilReciclador";
import { MAT, FRANJAS } from "../lib/datos";
import { OPCION, comprimirImagen } from "../lib/fotos";
import { useAuth } from "../context/AuthContext";
import { useWebSocket } from "../hooks/useWebSocket";
import { getDetalle, subirFotos, calificar, cancelarSolicitud } from "../api/detalle";
import { confirmarSolicitud } from "../api/solicitudes";
import { solicitudesGuardadas } from "../lib/colaOffline";

const caja = { background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 22, padding: 20, boxShadow: "var(--sombra)" };
const titulo = { fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "var(--ink-soft)", margin: 0 };

const pinCasa = L.divIcon({ className: "", iconSize: [38, 38], iconAnchor: [19, 36],
  html: '<div style="width:38px;height:38px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#1f7a1f;display:grid;place-items:center;box-shadow:0 6px 14px -6px rgba(0,0,0,.5)"><svg style="transform:rotate(45deg)" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></div>' });
const pinReciclador = (foto) => L.divIcon({ className: "", iconSize: [50, 50], iconAnchor: [25, 25],
  html: `<div style="width:50px;height:50px;border-radius:50%;border:3px solid #fff;background:#e7f3e2;overflow:hidden;box-shadow:0 0 0 4px rgba(51,134,44,.35),0 8px 18px -6px rgba(0,0,0,.5)"><img src="${foto}" alt="Tu reciclador" style="width:100%;height:130%;object-fit:cover;object-position:top"/></div>` });

function Seguir({ punto }) {
  const map = useMap();
  useEffect(() => { if (punto) map.panTo(punto, { animate: true, duration: 0.8 }); }, [punto, map]);
  return null;
}

const hora = (iso) => iso ? new Date(iso).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) : "";
const fechaLarga = (ymd) => {
  if (!ymd) return "";
  const d = new Date(ymd + "T12:00:00");
  const t = d.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/* ---------- Panel de estado en vivo ---------- */
function EstadoEnVivo({ d, posVivo, etaVivo, onConfirmar, confirmando }) {
  const navigate = useNavigate();
  const ll = d.llegada || {};
  const destino = d.latitud ? [d.latitud, d.longitud] : null;
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 5000); return () => clearInterval(t); }, []);

  // Sin GPS del reciclador, se muestra una posición aproximada sobre el trayecto (se indica en pantalla)
  const posEstimada = useMemo(() => {
    if (d.estado !== "en_camino" || !ll.origen || !destino || !ll.salida) return null;
    const f = Math.min(Math.max((ahora - new Date(ll.salida).getTime()) / 60000 / (ll.duracion_min || 20), 0.05), 0.95);
    return [ll.origen[0] + (destino[0] - ll.origen[0]) * f, ll.origen[1] + (destino[1] - ll.origen[1]) * f];
  }, [d.estado, ll.origen, ll.salida, ll.duracion_min, destino?.[0], destino?.[1], ahora]);  // eslint-disable-line react-hooks/exhaustive-deps

  const pos = posVivo || posEstimada;
  const eta = etaVivo ?? ll.eta_min;
  const llegaA = eta != null ? new Date(Date.now() + eta * 60000).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) : ll.hora;
  const progreso = ll.duracion_min && eta != null ? Math.min(Math.max(1 - eta / ll.duracion_min, 0.05), 0.97) : 0.4;

  if (d.estado === "en_camino") {
    return (
      <div style={{ ...caja, padding: 0, overflow: "hidden", borderColor: "var(--green-soft)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "14px 18px", background: "color-mix(in oklch, var(--green) 10%, var(--cream-card))" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 9, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--green-deep)" }}>
            <span className="rk-pulso" style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--green)" }} />
            {posVivo ? "En vivo · ubicación del reciclador" : "Ubicación aproximada en el trayecto"}
          </span>
          <button type="button" onClick={() => navigate(`/ciudadano/solicitudes/${d.id}/seguimiento`)} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13.5, color: "var(--green-deep)" }}><Icon name="map" size={15} stroke="var(--green-deep)" />Pantalla completa</button>
        </div>
        <div style={{ height: 300 }}>
          <MapContainer center={pos || destino || [-11.87, -77.07]} zoom={15} style={{ height: "100%", width: "100%" }} zoomControl={false} attributionControl={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {destino && <Marker position={destino} icon={pinCasa} title="Tu casa" interactive={false} keyboard={false} />}
            {pos && <Marker position={pos} icon={pinReciclador(d.reciclador?.foto || "/reciapp/npcs/npc-reciclador.webp")} title="Tu reciclador" interactive={false} keyboard={false} />}
            {pos && destino && <Polyline positions={[pos, destino]} pathOptions={{ color: "#1f7a1f", weight: 4, dashArray: "2 9", lineCap: "round" }} />}
            {pos && <Seguir punto={pos} />}
          </MapContainer>
        </div>
        <div style={{ padding: "16px 20px 20px" }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 14, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontFamily: "var(--serif)", fontSize: 44, color: "var(--green-deep)", lineHeight: 1 }}>{eta != null ? `${eta} min` : "En camino"}</div>
              <div style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", marginTop: 4 }}>Llega aprox. a las <strong style={{ color: "var(--ink)" }}>{llegaA}</strong></div>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13, color: "var(--ink)", background: "var(--cream)", border: "1px solid var(--line)", borderRadius: 999, padding: "6px 12px" }}><Icon name="bike" size={15} stroke="var(--green-deep)" />{d.reciclador?.vehiculo || "Triciclo"}</span>
          </div>
          <div aria-hidden="true" style={{ position: "relative", height: 8, borderRadius: 9, background: "var(--cream)", marginTop: 16 }}>
            <div style={{ height: "100%", width: `${progreso * 100}%`, borderRadius: 9, background: "linear-gradient(90deg, var(--green-soft), var(--green))", transition: "width 1s" }} />
            <span style={{ position: "absolute", top: "50%", left: `calc(${progreso * 100}% - 9px)`, transform: "translateY(-50%)", width: 18, height: 18, borderRadius: "50%", background: "#fff", border: "3px solid var(--green)", transition: "left 1s" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)", marginTop: 6 }}><span>Salió</span><span>Tu casa</span></div>
        </div>
      </div>
    );
  }

  if (d.estado === "pendiente_confirmacion") {
    return (
      <div style={{ ...caja, borderColor: "var(--orange)" }}>
        <p style={{ ...titulo, color: "var(--orange)" }}>Falta tu confirmación</p>
        <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 27, color: "var(--ink)", margin: "8px 0 14px" }}>¿Recogió todo bien?</h2>
        {d.evidencia && (
          <div style={{ display: "flex", gap: 14, alignItems: "center", background: "var(--cream)", borderRadius: 16, padding: 12, marginBottom: 16 }}>
            <img src={d.evidencia.foto_url} alt="Foto que tomó el reciclador" style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 12, background: "var(--line)" }} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
            <div style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink)" }}>
              <div>Pesó <strong>{d.evidencia.peso_kg} kg</strong></div>
              <div style={{ color: "var(--green-deep)", fontWeight: 700, marginTop: 4 }}>+{d.evidencia.eco_creditos} eco-créditos para ti</div>
            </div>
          </div>
        )}
        <PrimaryButton type="button" full loading={confirmando} onClick={onConfirmar}><Icon name="check" size={18} stroke="#fff" />Sí, confirmar recepción</PrimaryButton>
      </div>
    );
  }

  if (d.estado === "completada") {
    return (
      <div style={{ ...caja, display: "flex", alignItems: "center", gap: 16, background: "color-mix(in oklch, var(--green) 9%, var(--cream-card))", borderColor: "var(--green-soft)" }}>
        <img src={recciPose("celebrando")} alt="" style={{ height: 110, flexShrink: 0 }} />
        <div>
          <p style={{ ...titulo, color: "var(--green-deep)" }}>Recojo completado</p>
          <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 26, color: "var(--ink)", margin: "6px 0" }}>¡Gracias por reciclar!</h2>
          <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", margin: 0 }}>{d.evidencia ? <>Se pesaron {d.evidencia.peso_kg} kg y sumaste <strong style={{ color: "var(--green-deep)" }}>{d.evidencia.eco_creditos} eco-créditos</strong>.</> : "Ya sumaste tus eco-créditos."}</p>
        </div>
      </div>
    );
  }

  if (d.estado === "cancelada") {
    return (
      <div style={{ ...caja, display: "flex", alignItems: "center", gap: 16 }}>
        <img src={recciPose("pensando")} alt="" style={{ height: 100, flexShrink: 0 }} />
        <div>
          <p style={{ ...titulo, color: "var(--pink)" }}>Cancelada</p>
          <p style={{ fontFamily: "var(--sans)", fontSize: 15, color: "var(--ink)", margin: "6px 0 0" }}>Este recojo se canceló. Puedes pedir otro cuando quieras.</p>
        </div>
      </div>
    );
  }

  // pendiente | asignada
  const franja = FRANJAS.find((f) => f.id === d.franja_horaria);
  return (
    <div style={{ ...caja, display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
      <img src={recciPose(d.estado === "asignada" ? "pulgar-arriba" : "pensando")} alt="" className="rk-flota" style={{ height: 120, flexShrink: 0 }} />
      <div style={{ flex: "1 1 240px" }}>
        <p style={{ ...titulo, color: d.estado === "asignada" ? "var(--blue)" : "var(--ink-soft)" }}>{d.estado === "asignada" ? "Reciclador asignado" : d._local ? "Guardada en tu celular" : "Buscando reciclador"}</p>
        <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 26, color: "var(--ink)", margin: "6px 0 8px", lineHeight: 1.15 }}>
          {d._local ? "Se enviará apenas vuelva la conexión" : d.estado === "asignada" ? `${d.reciclador?.nombre_corto || "Tu reciclador"} pasará por tu casa` : "Estamos avisando a los recicladores de tu zona"}
        </h2>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, background: "var(--cream)", border: "1px solid var(--line)", borderRadius: 14, padding: "10px 14px" }}>
          <Icon name="clock" size={20} stroke="var(--green-deep)" />
          <div style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink)" }}>
            <div>{fechaLarga(d.fecha_recoleccion)}</div>
            <div>{ll.desde ? <>Llegaría entre <strong>{ll.desde} y {ll.hasta}</strong> aprox.</> : <>{franja?.label} · {franja?.rango}</>}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Línea de tiempo ---------- */
function LineaTiempo({ pasos }) {
  return (
    <div style={caja}>
      <p style={titulo}>Seguimiento</p>
      <ol style={{ listStyle: "none", margin: "16px 0 0", padding: 0 }}>
        {pasos.map((p, i) => {
          const sig = pasos[i + 1];
          const actual = p.hecho && (!sig || !sig.hecho);
          const cancel = p.clave === "cancelada";
          return (
            <li key={p.clave} style={{ display: "flex", gap: 13 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <span className={actual && !cancel ? "rk-pulso" : ""} style={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", background: cancel ? "var(--pink)" : p.hecho ? "var(--green)" : "var(--cream)", border: "2px solid " + (cancel ? "var(--pink)" : p.hecho ? "var(--green)" : "var(--line)") }}>
                  <Icon name={cancel ? "x" : p.hecho ? "check" : "clock"} size={15} stroke={p.hecho ? "#fff" : "var(--ink-soft)"} sw={2.6} />
                </span>
                {i < pasos.length - 1 && <span style={{ width: 2.5, flex: 1, minHeight: 20, background: sig?.hecho ? "var(--green)" : "var(--line)" }} />}
              </div>
              <div style={{ paddingBottom: 16, paddingTop: 4, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                  <span style={{ fontFamily: "var(--sans)", fontWeight: actual ? 800 : 600, fontSize: 15, color: p.hecho ? "var(--ink)" : "var(--ink-soft)" }}>{p.titulo}</span>
                  {p.fecha && <span style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)" }}>{hora(p.fecha)}</span>}
                </div>
                <div style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)" }}>{p.texto}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------- Lo que vas a reciclar: fotos y observaciones ---------- */
function LoQueReciclas({ d, onFotos, subiendo }) {
  const input = useRef(null);
  const [ver, setVer] = useState(null);
  const activo = !["completada", "cancelada"].includes(d.estado) && !d._local;
  return (
    <div style={caja}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <p style={titulo}>Lo que vas a reciclar</p>
        {activo && d.fotos.length < 6 && (
          <button type="button" onClick={() => input.current?.click()} disabled={subiendo} className="rk-btn" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13.5, color: "var(--green-deep)", background: "#fff", border: "1.5px solid var(--line)", borderRadius: 12, padding: "8px 12px", cursor: "pointer" }}>
            <Icon name="camera" size={16} stroke="var(--green-deep)" />{subiendo ? "Subiendo…" : "Agregar fotos"}
          </button>
        )}
        <input ref={input} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { onFotos([...e.target.files]); e.target.value = ""; }} />
      </div>
      <p style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink-soft)", margin: "10px 0 0" }}>{d.cantidad_kg} kg aprox. en total</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 10 }}>
        {[...new Set([d.tipo_residuo, ...(d.materiales || [])])].map((t) => (
          <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>
            <span style={{ width: 34, height: 34, borderRadius: 11, background: MAT[t]?.color, display: "grid", placeItems: "center" }}><Icon name={MAT[t]?.icon} size={18} stroke="#fff" /></span>
            {MAT[t]?.label}
          </span>
        ))}
      </div>
      {d.fotos.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 8, marginTop: 14 }}>
          {d.fotos.map((f) => <button key={f} type="button" onClick={() => setVer(f)} style={{ padding: 0, border: "none", borderRadius: 14, overflow: "hidden", aspectRatio: "1", cursor: "zoom-in", background: "var(--cream)" }}><img src={f} alt="Foto del material" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></button>)}
        </div>
      ) : activo && (
        <button type="button" onClick={() => input.current?.click()} style={{ width: "100%", marginTop: 14, display: "flex", alignItems: "center", gap: 12, background: "var(--cream)", border: "1.5px dashed var(--line)", borderRadius: 16, padding: 14, cursor: "pointer", textAlign: "left" }}>
          <Icon name="image" size={24} stroke="var(--green-deep)" />
          <span style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink-soft)" }}>Sube una foto para que el reciclador sepa qué llevar y cuánto espacio necesita.</span>
        </button>
      )}
      {d.opciones?.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 14 }}>
          {d.opciones.map((o) => <span key={o} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13, color: "var(--green-deep)", background: "color-mix(in oklch, var(--green) 10%, #fff)", border: "1px solid var(--green-soft)", borderRadius: 999, padding: "5px 11px" }}><Icon name={OPCION[o]?.icon || "check"} size={14} stroke="var(--green-deep)" />{OPCION[o]?.label || o}</span>)}
        </div>
      )}
      {(d.observaciones || d.referencia) && (
        <div style={{ marginTop: 14, fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink)", background: "var(--cream)", borderRadius: 14, padding: "10px 14px" }}>
          {d.observaciones && <p style={{ margin: 0 }}>“{d.observaciones}”</p>}
          {d.referencia && <p style={{ margin: d.observaciones ? "6px 0 0" : 0, color: "var(--ink-soft)", fontSize: 13.5 }}><strong>Referencia:</strong> {d.referencia}</p>}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 7, marginTop: 14, fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)" }}>
        <Icon name="pin" size={16} stroke="var(--ink-soft)" style={{ flexShrink: 0, marginTop: 1 }} />{d.direccion}
      </div>
      {ver && (
        <div onClick={() => setVer(null)} className="ov-anim" style={{ position: "fixed", inset: 0, zIndex: 130, background: "rgba(0,0,0,.82)", display: "grid", placeItems: "center", padding: 16, cursor: "zoom-out" }}>
          <img src={ver} alt="Foto ampliada" style={{ maxWidth: "100%", maxHeight: "90vh", borderRadius: 14 }} />
        </div>
      )}
    </div>
  );
}

/* ---------- Calificar al reciclador ---------- */
function Calificar({ d, onEnviar, enviando }) {
  const [est, setEst] = useState(0);
  const [tags, setTags] = useState([]);
  const [com, setCom] = useState("");
  const [hover, setHover] = useState(0);
  if (d.calificacion) {
    return (
      <div style={caja}>
        <p style={titulo}>Tu calificación</p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}><Estrellas valor={d.calificacion.estrellas} size={22} /><strong style={{ fontFamily: "var(--sans)" }}>{d.calificacion.estrellas}/5</strong></div>
        {d.calificacion.comentario && <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink)", margin: "8px 0 0" }}>“{d.calificacion.comentario}”</p>}
      </div>
    );
  }
  if (!d.puede_calificar) return null;
  const textos = ["", "Muy mal", "Mal", "Regular", "Bien", "¡Excelente!"];
  return (
    <div id="calificar" style={{ ...caja, borderColor: "var(--yellow)" }}>
      <p style={titulo}>Califica a {d.reciclador?.nombre_corto}</p>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 12 }} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" aria-label={`${i} estrellas`} onClick={() => setEst(i)} onMouseEnter={() => setHover(i)} style={{ background: "none", border: "none", padding: 2, cursor: "pointer" }}>
            <svg width="38" height="38" viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.7 6.3.9-4.6 4.5 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.4l6.3-.9z" fill={i <= (hover || est) ? "var(--yellow)" : "var(--line)"} style={{ transition: "fill .12s" }} /></svg>
          </button>
        ))}
        <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "var(--ink)", marginLeft: 6 }}>{textos[hover || est]}</span>
      </div>
      {est > 0 && (
        <div className="screen">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 12 }}>
            {d.etiquetas_disponibles.map((t) => {
              const on = tags.includes(t);
              return <button key={t} type="button" onClick={() => setTags((x) => on ? x.filter((y) => y !== t) : [...x, t])} style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13, padding: "7px 12px", borderRadius: 999, cursor: "pointer", border: "1.5px solid " + (on ? "var(--green)" : "var(--line)"), background: on ? "var(--green)" : "#fff", color: on ? "#fff" : "var(--ink)" }}>{t}</button>;
            })}
          </div>
          <textarea value={com} onChange={(e) => setCom(e.target.value)} maxLength={400} rows={2} placeholder="Cuéntale a otros vecinos cómo te fue (opcional)" style={{ width: "100%", boxSizing: "border-box", marginTop: 12, fontFamily: "var(--sans)", fontSize: 15, border: "1.5px solid var(--line)", borderRadius: 13, padding: "10px 13px", resize: "vertical", background: "#fff", color: "var(--ink)" }} />
          <div style={{ marginTop: 12 }}><PrimaryButton type="button" full loading={enviando} onClick={() => onEnviar({ estrellas: est, etiquetas: tags, comentario: com })}>Enviar calificación</PrimaryButton></div>
        </div>
      )}
    </div>
  );
}

export default function DetalleSolicitud() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [ficha, setFicha] = useState(false);
  const [posVivo, setPosVivo] = useState(null);
  const [etaVivo, setEtaVivo] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState("");

  const local = String(id).startsWith("local-");
  const cargar = useCallback(() => {
    if (local) {
      const s = solicitudesGuardadas().find((x) => x.id === id);
      if (!s) { navigate("/ciudadano/solicitudes", { replace: true }); return; }
      setD({ ...s, opciones: s.opciones || [], fotos: s.fotos || [], linea_tiempo: [{ clave: "creada", titulo: "Guardada en tu celular", texto: "Se enviará sola cuando vuelva la conexión.", hecho: true, fecha: s.fecha_creacion }], llegada: {}, _local: true });
      return;
    }
    getDetalle(id).then((x) => { setD(x); setError(""); }).catch((e) => setError(e?.response?.status === 404 ? "No encontramos este recojo." : "No pudimos cargar el recojo. Revisa tu conexión."));
  }, [id, local, navigate]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { const h = () => cargar(); window.addEventListener("reci:solicitudes", h); return () => window.removeEventListener("reci:solicitudes", h); }, [cargar]);
  useEffect(() => { if (d && params.get("calificar") && d.puede_calificar) document.getElementById("calificar")?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [d, params]);
  useEffect(() => { if (!aviso) return undefined; const t = setTimeout(() => setAviso(""), 3500); return () => clearTimeout(t); }, [aviso]);

  const onWs = useCallback((msg) => {
    if (String(msg.solicitud_id) !== String(id)) return;
    if (msg.tipo === "ubicacion_reciclador") { setPosVivo([msg.lat, msg.lon]); if (msg.eta_min != null) setEtaVivo(Math.max(1, Math.round(msg.eta_min))); return; }
    if (msg.tipo === "ruta_actualizada") { if (msg.eta_min != null) setEtaVivo(Math.max(1, Math.round(msg.eta_min))); return; }
    cargar();   // cualquier cambio de estado: se vuelve a pedir el detalle
  }, [id, cargar]);
  const onOpen = useCallback((ws) => { if (!local) ws.send(JSON.stringify({ tipo: "seguir_solicitud", solicitud_id: Number(id) })); }, [id, local]);
  useWebSocket(onWs, !!d && !local, onOpen);

  const fotos = async (files) => {
    setOcupado("fotos");
    try {
      const datos = await Promise.all(files.slice(0, 6 - d.fotos.length).map((f) => comprimirImagen(f)));
      const r = await subirFotos(d.id, datos);
      setD((x) => ({ ...x, fotos: r.fotos }));
      setAviso(d.reciclador ? "Fotos enviadas. Le avisamos a tu reciclador." : "Fotos agregadas.");
    } catch { setAviso("No pudimos subir la foto. Intenta otra vez."); }
    setOcupado("");
  };
  const confirmar = async () => {
    setOcupado("confirmar");
    try { await confirmarSolicitud(d.id); await cargar(); setAviso("¡Listo! Ya sumaste tus eco-créditos."); } catch (e) { setAviso(e?.response?.data?.detail || "No se pudo confirmar."); }
    setOcupado("");
  };
  const enviarCalif = async (data) => {
    setOcupado("calificar");
    try { await calificar(d.id, data); await cargar(); setAviso("¡Gracias! Tu calificación ayuda a otros vecinos."); } catch (e) { setAviso(e?.response?.data?.detail || "No se pudo enviar."); }
    setOcupado("");
  };
  const cancelar = async () => {
    if (!window.confirm("¿Seguro que quieres cancelar este recojo?")) return;
    setOcupado("cancelar");
    try { await cancelarSolicitud(d.id); await cargar(); setAviso("Recojo cancelado."); } catch (e) { setAviso(e?.response?.data?.detail || "No se pudo cancelar."); }
    setOcupado("");
  };

  const nombre = user?.nombre?.split(" ")[0] || "ciudadano";
  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={nombre} role="ciudadano" onLogout={() => { logout(); navigate("/login", { replace: true }); }} />
      <main className="screen" style={{ maxWidth: 1080, width: "100%", margin: "0 auto", padding: "clamp(18px, 3vw, 30px) clamp(16px, 4vw, 36px) 60px" }}>
        <button type="button" onClick={() => navigate("/ciudadano/solicitudes")} style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "none", border: "none", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14.5, color: "var(--ink-soft)", padding: "6px 0", marginBottom: 10 }}>
          <Icon name="chevronLeft" size={18} stroke="var(--ink-soft)" />Mis solicitudes
        </button>
        {error ? <p style={{ fontFamily: "var(--sans)", fontSize: 16, color: "var(--ink-soft)", textAlign: "center", padding: 50 }}>{error}</p> : !d ? (
          <div style={{ display: "grid", gap: 16 }}>{[260, 160, 200].map((h) => <div key={h} style={{ height: h, borderRadius: 22, background: "var(--cream-card)", border: "1.5px solid var(--line)" }} />)}</div>
        ) : (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ width: 54, height: 54, borderRadius: 16, background: MAT[d.tipo_residuo]?.color, display: "grid", placeItems: "center" }}><Icon name={MAT[d.tipo_residuo]?.icon} size={27} stroke="#fff" /></span>
                <div>
                  <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(28px, 4vw, 40px)", color: "var(--ink)", margin: 0, lineHeight: 1.05 }}>{[...new Set([d.tipo_residuo, ...(d.materiales || [])])].map((t) => MAT[t]?.label).join(" + ")} · {d.cantidad_kg} kg</h1>
                  <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", margin: "4px 0 0" }}>{fechaLarga(d.fecha_recoleccion)} · {FRANJAS.find((f) => f.id === d.franja_horaria)?.label}</p>
                </div>
              </div>
              <StatusBadge estado={d.estado} />
            </div>

            <div className="det-grid">
              <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
                <EstadoEnVivo d={d} posVivo={posVivo} etaVivo={etaVivo} onConfirmar={confirmar} confirmando={ocupado === "confirmar"} />
                <Calificar d={d} onEnviar={enviarCalif} enviando={ocupado === "calificar"} />
                <LoQueReciclas d={d} onFotos={fotos} subiendo={ocupado === "fotos"} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
                {d.reciclador ? <TarjetaReciclador r={d.reciclador} onVerPerfil={() => setFicha(true)} /> : (
                  <div style={{ ...caja, display: "flex", alignItems: "center", gap: 14 }}>
                    <span style={{ width: 56, height: 56, borderRadius: "50%", background: "var(--cream)", border: "2px dashed var(--line)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="user" size={24} stroke="var(--ink-soft)" /></span>
                    <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", margin: 0 }}>{d.estado === "cancelada" ? "No se asignó reciclador." : "Cuando un reciclador tome tu pedido verás aquí su foto, calificación y vehículo."}</p>
                  </div>
                )}
                <LineaTiempo pasos={d.linea_tiempo} />
                {d.puede_cancelar && !d._local && (
                  <button type="button" onClick={cancelar} disabled={ocupado === "cancelar"} style={{ alignSelf: "center", display: "inline-flex", alignItems: "center", gap: 7, background: "none", border: "none", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--pink)", padding: 8 }}>
                    <Icon name="x" size={16} stroke="var(--pink)" />{ocupado === "cancelar" ? "Cancelando…" : "Cancelar recojo"}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </main>
      <PieVecinos>Cada recojo suma para tu barrio</PieVecinos>
      {d?.reciclador && <FichaReciclador id={d.reciclador.id} abierto={ficha} onCerrar={() => setFicha(false)} />}
      {aviso && <div style={{ position: "fixed", left: 0, right: 0, bottom: 24, zIndex: 140, display: "flex", justifyContent: "center", padding: "0 16px", pointerEvents: "none" }}><div role="status" className="pop" style={{ background: "var(--ink)", color: "#fff", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14.5, padding: "12px 18px", borderRadius: 14, boxShadow: "0 14px 30px -14px rgba(0,0,0,.6)" }}>{aviso}</div></div>}
    </div>
  );
}
