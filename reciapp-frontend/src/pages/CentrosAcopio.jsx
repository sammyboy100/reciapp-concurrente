// PC4 · HU-25 Centros de acopio: para quien prefiere llevar su material sin esperar el recojo.
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Navbar from "../components/Navbar";
import { Icon, PageHead, PieVecinos } from "../components/ui/Primitivos";
import { useAuth } from "../context/AuthContext";
import { usePerfil } from "../context/PerfilContext";
import { MAT, MATERIALES } from "../lib/datos";
import { getCentros } from "../api/pc4";

const PUENTE_PIEDRA = [-11.866, -77.074];
const pin = (activo) => L.divIcon({
  className: "",
  html: `<div style="width:${activo ? 34 : 28}px;height:${activo ? 34 : 28}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${activo ? "#24691f" : "rgb(51,134,44)"};border:3px solid #fff;box-shadow:0 6px 14px rgba(34,48,31,.35)"></div>`,
  iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -30],
});
const casa = L.divIcon({ className: "", html: '<div style="font-size:26px;line-height:1;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35))">🏠</div>', iconSize: [28, 28], iconAnchor: [14, 24] });

function distanciaKm([a, b], [c, d]) {
  const r = Math.PI / 180, R = 6371;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function Enfocar({ punto }) {
  const map = useMap();
  useEffect(() => { if (punto) map.flyTo(punto, 15, { duration: 0.6 }); }, [punto, map]);
  return null;
}

export default function CentrosAcopio() {
  const { user, logout } = useAuth();
  const { perfil } = usePerfil();
  const navigate = useNavigate();
  const [centros, setCentros] = useState([]);
  const [material, setMaterial] = useState("");
  const [activo, setActivo] = useState(null);
  const [error, setError] = useState(false);

  const origen = perfil?.aprendido?.coords_habituales || PUENTE_PIEDRA;
  const desdeCasa = Boolean(perfil?.aprendido?.coords_habituales);

  useEffect(() => { getCentros().then(setCentros).catch(() => setError(true)); }, []);

  const lista = useMemo(() => centros
    .filter((c) => !material || c.materiales.includes(material))
    .map((c) => ({ ...c, km: distanciaKm(origen, [c.latitud, c.longitud]) }))
    .sort((a, b) => a.km - b.km), [centros, material, origen]);
  const sel = lista.find((c) => c.id === activo);

  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <Navbar user={user?.nombre?.split(" ")[0]} role={user?.rol} onLogout={() => { logout(); navigate("/login"); }} />
      <main className="screen" style={{ maxWidth: 1120, margin: "0 auto", padding: "clamp(26px, 4vw, 44px) clamp(16px, 4vw, 36px) 24px" }}>
        <PageHead eyebrow="Llévalo tú mismo" title="Centros de acopio cerca de ti"
          sub={desdeCasa ? "Ordenados por distancia desde tu dirección habitual." : "Ordenados por distancia desde el centro de Puente Piedra."} />

        <div className="no-bar" role="radiogroup" aria-label="Filtrar por material" style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 16 }}>
          {[{ id: "", label: "Todos" }, ...MATERIALES].map((m) => (
            <button key={m.id || "todos"} type="button" role="radio" aria-checked={material === m.id} onClick={() => { setMaterial(m.id); setActivo(null); }} style={{
              display: "inline-flex", alignItems: "center", gap: 7, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", cursor: "pointer", borderRadius: 12, padding: "8px 13px",
              border: material === m.id ? "1px solid #cfe6c6" : "1px solid var(--line)", background: material === m.id ? "var(--green-tint)" : "#fff", color: material === m.id ? "var(--green-deep)" : "var(--ink)",
            }}>{m.icon && <span style={{ width: 18, height: 18, borderRadius: 6, background: m.color, display: "grid", placeItems: "center" }}><Icon name={m.icon} size={11} stroke="#fff" /></span>}{m.label}</button>
          ))}
        </div>

        <div className="dos-col" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.25fr)", gap: 18, alignItems: "start" }}>
          <ol aria-label="Centros de acopio" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10, maxHeight: 520, overflowY: "auto" }} className="no-bar">
            {error && <li style={{ fontFamily: "var(--sans)", color: "var(--pink)", padding: 12 }}>No pudimos cargar los centros. Revisa tu conexión e intenta de nuevo.</li>}
            {!error && lista.length === 0 && centros.length > 0 && <li style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", padding: 12 }}>Ningún centro recibe {MAT[material]?.label.toLowerCase()}. Pide un recojo a domicilio desde el inicio.</li>}
            {lista.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setActivo(c.id)} aria-pressed={activo === c.id} style={{
                  width: "100%", textAlign: "left", cursor: "pointer", background: "#fff", borderRadius: 18, padding: "14px 16px",
                  border: activo === c.id ? "1.5px solid var(--green)" : "1px solid var(--line)", boxShadow: "var(--sombra)",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <span style={{ fontFamily: "var(--serif)", fontSize: 19, color: "var(--ink)", lineHeight: 1.2 }}>{c.nombre}</span>
                    <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13, color: "var(--green-deep)", whiteSpace: "nowrap" }}>{c.km < 1 ? `${Math.round(c.km * 1000)} m` : `${c.km.toFixed(1)} km`}</span>
                  </div>
                  <div style={{ fontFamily: "var(--sans)", fontSize: 13.5, color: "var(--ink-soft)", marginTop: 3 }}>{c.direccion}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", marginTop: 5 }}><Icon name="clock" size={14} stroke="var(--ink-soft)" />{c.horario} · {c.tipo}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 9 }}>
                    {c.materiales.map((m) => <span key={m} style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 11.5, color: "var(--ink)", background: "#f2f6ee", border: "1px solid var(--line)", borderRadius: 999, padding: "3px 9px" }}>{MAT[m]?.label || m}</span>)}
                  </div>
                </button>
              </li>
            ))}
          </ol>

          <div style={{ position: "sticky", top: 84 }}>
            <div style={{ height: 460, borderRadius: 22, overflow: "hidden", border: "1px solid var(--line)", boxShadow: "var(--sombra)" }}>
              <MapContainer center={origen} zoom={14} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Marker position={origen} icon={casa} title="Tu dirección" />
                {lista.map((c) => (
                  <Marker key={c.id} position={[c.latitud, c.longitud]} icon={pin(c.id === activo)} title={c.nombre} eventHandlers={{ click: () => setActivo(c.id) }}>
                    <Popup><strong>{c.nombre}</strong><br />{c.horario}</Popup>
                  </Marker>
                ))}
                <Enfocar punto={sel ? [sel.latitud, sel.longitud] : null} />
              </MapContainer>
            </div>
            {sel && (
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${sel.latitud},${sel.longitud}`} target="_blank" rel="noreferrer"
                className="rk-btn" style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, color: "#fff", background: "var(--green)", borderRadius: 14, padding: "13px 20px", boxShadow: "0 10px 24px -10px rgba(51,134,44,.7)" }}>
                <Icon name="map" size={18} stroke="#fff" />Cómo llegar a {sel.nombre}
              </a>
            )}
            <p style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", margin: "10px 2px 0" }}>Centros de demostración para el prototipo. Revisa el horario antes de ir.</p>
          </div>
        </div>
      </main>
      <PieVecinos>Cada punto de acopio es un vecino que ayuda</PieVecinos>
    </div>
  );
}
