import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIconPng from "leaflet/dist/images/marker-icon.png";
import markerShadow  from "leaflet/dist/images/marker-shadow.png";
import { Icon, Field } from "../ui/Primitivos";
import { MAT, FRANJAS } from "../../lib/datos";
import { OPCIONES_RECOJO, comprimirImagen } from "../../lib/fotos";

if (!L.Icon.Default.prototype._iconFixed) {
  delete L.Icon.Default.prototype._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: markerIcon2x,
    iconUrl:       markerIconPng,
    shadowUrl:     markerShadow,
  });
  L.Icon.Default.prototype._iconFixed = true;
}

const ICONO_RECOJO = L.divIcon({
  className: "",
  html: '<div style="font-size:28px;line-height:1;filter:drop-shadow(0 2px 5px rgba(0,0,0,.4))">📍</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 28],
});

// Centro por defecto: Puente Piedra, Lima
const PUENTE_PIEDRA = [-11.87, -77.07];

function MapCenterUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.panTo(center, { animate: true, duration: 0.6 });
  }, [center, map]);
  return null;
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({ click: (e) => onMapClick(e.latlng) });
  return null;
}

function ResumenRow({ icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
      <span style={{ width: 32, height: 32, borderRadius: 10, background: "var(--cream-card)", border: "1.5px solid var(--line)", display: "grid", placeItems: "center", flexShrink: 0 }}>
        <Icon name={icon} size={16} stroke="var(--green-deep)" />
      </span>
      <span style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)", width: 86, flexShrink: 0 }}>{label}</span>
      <span style={{ fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14.5, color: "var(--ink)", textAlign: "right", flex: 1 }}>{value}</span>
    </div>
  );
}

// Lo que el reciclador necesita saber antes de salir: fotos, si hay que ayudar a
// cargar, si debe traer bolsas, observaciones y una referencia para encontrar la casa.
function DetallesExtra({ data, set }) {
  const input = useRef(null);
  const [procesando, setProcesando] = useState(false);
  const [abierto, setAbierto] = useState(Boolean(data.fotos?.length || data.opciones?.length || data.observaciones));
  const fotos = data.fotos || [];
  const opciones = data.opciones || [];
  const agregar = async (files) => {
    setProcesando(true);
    try {
      const nuevas = await Promise.all(files.slice(0, 4 - fotos.length).map((f) => comprimirImagen(f, 900, 0.7)));
      set({ fotos: [...fotos, ...nuevas] });
    } catch { /* archivo no válido: se ignora */ }
    setProcesando(false);
  };
  const toggle = (id) => set({ opciones: opciones.includes(id) ? opciones.filter((o) => o !== id) : [...opciones, id] });
  const etiqueta = { fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13.5, color: "var(--ink)", margin: "0 0 8px", display: "block" };

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: "#fff", border: "1.5px dashed var(--green-soft)", borderRadius: 16, padding: "13px 15px", marginBottom: 14, cursor: "pointer", textAlign: "left" }}>
        <span style={{ width: 38, height: 38, borderRadius: 12, background: "var(--green-tint)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="camera" size={19} stroke="var(--green-deep)" /></span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--ink)" }}>Agregar fotos y detalles (opcional)</span>
          <span style={{ display: "block", fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)" }}>Ayuda para cargar, bolsas, observaciones…</span>
        </span>
        <Icon name="plus" size={18} stroke="var(--green-deep)" />
      </button>
    );
  }
  return (
    <div className="screen" style={{ background: "#fff", border: "1.5px solid var(--line)", borderRadius: 16, padding: "14px 15px", marginBottom: 14 }}>
      <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "var(--ink-soft)" }}>Detalles para el reciclador</span>

      <span style={{ ...etiqueta, marginTop: 12 }}>Fotos de lo que vas a reciclar <span style={{ fontWeight: 400, color: "var(--ink-soft)" }}>(hasta 4)</span></span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {fotos.map((f, i) => (
          <span key={i} style={{ position: "relative", width: 72, height: 72 }}>
            <img src={f} alt={`Foto ${i + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }} />
            <button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => set({ fotos: fotos.filter((_, j) => j !== i) })} style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: "50%", background: "var(--ink)", border: "2px solid #fff", display: "grid", placeItems: "center", cursor: "pointer", padding: 0 }}><Icon name="x" size={11} stroke="#fff" sw={3} /></button>
          </span>
        ))}
        {fotos.length < 4 && (
          <button type="button" onClick={() => input.current?.click()} disabled={procesando} style={{ width: 72, height: 72, borderRadius: 12, border: "1.5px dashed var(--line)", background: "var(--cream)", display: "grid", placeItems: "center", cursor: "pointer" }} aria-label="Agregar foto">
            {procesando ? <span style={{ width: 20, height: 20, border: "2.5px solid var(--line)", borderTopColor: "var(--green)", borderRadius: "50%", animation: "spin .7s linear infinite" }} /> : <Icon name="camera" size={22} stroke="var(--green-deep)" />}
          </button>
        )}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { agregar([...e.target.files]); e.target.value = ""; }} />
      </div>

      <span style={{ ...etiqueta, marginTop: 14 }}>¿Qué necesitas?</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
        {OPCIONES_RECOJO.map((o) => {
          const on = opciones.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => toggle(o.id)} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13, padding: "8px 12px", borderRadius: 999, cursor: "pointer", border: "1.5px solid " + (on ? "var(--green)" : "var(--line)"), background: on ? "var(--green)" : "#fff", color: on ? "#fff" : "var(--ink)", transition: "background .12s, border-color .12s" }}>
              <Icon name={on ? "check" : o.icon} size={14} stroke={on ? "#fff" : "var(--green-deep)"} />{o.label}
            </button>
          );
        })}
      </div>

      <label style={{ display: "block", marginTop: 14 }}>
        <span style={etiqueta}>Observaciones</span>
        <textarea value={data.observaciones || ""} onChange={(e) => set({ observaciones: e.target.value })} maxLength={500} rows={2} placeholder="Ej.: las cajas están en la cochera, toque el timbre del 2.º piso" style={{ width: "100%", boxSizing: "border-box", fontFamily: "var(--sans)", fontSize: 15, border: "1.5px solid var(--line)", borderRadius: 13, padding: "10px 13px", resize: "vertical", color: "var(--ink)", background: "#fff" }} />
      </label>
      <div style={{ marginTop: 10 }}>
        <Field label="Referencia para encontrar tu casa" name="ref" value={data.referencia || ""} onChange={(v) => set({ referencia: v })} placeholder="Ej.: puerta verde, frente al parque" maxLength={200} />
      </div>
    </div>
  );
}

export default function Paso4Confirmacion({ data, set }) {
  // Si el perfil ya conoce el punto habitual, el mapa arranca ahí
  const [mapCenter, setMapCenter] = useState(data.lat && data.lon ? [data.lat, data.lon] : PUENTE_PIEDRA);

  const tiposLabels = (data.tipos || []).map((t) => MAT[t]?.label).filter(Boolean);
  const franja = FRANJAS.find((f) => f.id === data.franja);
  const pos = data.lat && data.lon ? [data.lat, data.lon] : null;

  const onAddrChange = (v) => {
    set({ direccion: v, lat: null, lon: null });
  };

  const onMapClick = ({ lat, lng }) => {
    set({ lat, lon: lng });
    setMapCenter([lat, lng]);
  };

  return (
    <div className="screen">
      <h3 style={{ fontFamily: "var(--serif)", fontSize: 25, color: "var(--ink)", margin: "0 0 4px" }}>Confirma la recolección</h3>
      <p style={{ fontFamily: "var(--sans)", fontSize: 14.5, color: "var(--ink-soft)", margin: "0 0 14px" }}>
        Busca tu dirección o toca el mapa para marcar el punto.
      </p>

      {/* Campo de dirección */}
      <div style={{ marginBottom: 12 }}>
        <Field
          label="Dirección de recojo"
          name="dir"
          value={data.direccion}
          onChange={onAddrChange}
          placeholder="Escribe tu calle o sector…"
        />
      </div>

      {/* Mapa Leaflet real */}
      <div style={{ borderRadius: 16, overflow: "hidden", border: "1.5px solid " + (pos ? "var(--green-soft)" : "var(--line)"), marginBottom: 10, transition: "border-color .2s" }}>
        <MapContainer
          center={mapCenter}
          zoom={15}
          style={{ height: 200, width: "100%" }}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapCenterUpdater center={mapCenter} />
          <MapClickHandler onMapClick={onMapClick} />
          {pos && <Marker position={pos} icon={ICONO_RECOJO} title="Punto de recojo" />}
        </MapContainer>
      </div>

      <p style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: pos ? "var(--green-deep)" : "var(--ink-soft)", margin: "0 0 14px", display: "flex", alignItems: "center", gap: 5 }}>
        {pos
          ? <><Icon name="check" size={14} stroke="var(--green-deep)" />Punto confirmado · toca el mapa para ajustar</>
          : <><Icon name="pin" size={14} stroke="var(--ink-soft)" />Toca el mapa para fijar el punto de recojo</>
        }
      </p>

      <DetallesExtra data={data} set={set} />

      {/* Resumen */}
      <div style={{ background: "var(--cream)", border: "1.5px solid var(--line)", borderRadius: 16, padding: "16px 18px" }}>
        <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: "var(--ink-soft)" }}>Resumen</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
          <ResumenRow icon="recycle" label="Materiales" value={tiposLabels.length ? tiposLabels.join(", ") : "—"} />
          <ResumenRow icon="weight" label="Cantidad" value={data.kg + " kg aprox."} />
          <ResumenRow icon="calendar" label="Horario" value={franja ? franja.label + " · " + franja.rango : "—"} />
          {(data.fotos?.length > 0 || data.opciones?.length > 0) && <ResumenRow icon="info" label="Extras" value={[data.fotos?.length ? `${data.fotos.length} foto${data.fotos.length > 1 ? "s" : ""}` : "", data.opciones?.length ? `${data.opciones.length} pedido${data.opciones.length > 1 ? "s" : ""} especial${data.opciones.length > 1 ? "es" : ""}` : ""].filter(Boolean).join(" · ")} />}
        </div>
      </div>
    </div>
  );
}
