// ============================================================
// src/components/ui/Primitivos.jsx
// Átomos visuales compartidos de ReciApp (sin dependencias de UI kits).
// Estilos inline; las variables de color y @keyframes viven en styles/reciapp.css.
// Personajes: Recci y los vecinos del pack de marca viven en /public/reciapp.
// ============================================================
import React, { useState } from "react";
import { ESTADOS } from "../../lib/datos";
import { MarcaRecci, recciPose, npc } from "../Reci/ReciMascota";
import {
  Activity, Apple, ArrowRight, FileText, Footprints, Gauge, Hand, MessageCircle, Smile, Waves, Bell, CalendarDays, Camera, Check, ChevronLeft, ChevronRight, ClipboardList, Clock, Contrast, Cylinder,
  Eye, House, Leaf, LocateFixed, LogOut, Map as MapIcon, MapPin, Mic, Milk, Minus, Newspaper, Package, Pencil, Phone, Plus,
  Power, Recycle, Search, Settings, ShieldCheck, Smartphone, Sparkles, Star, TriangleAlert, Trophy, Truck, Type, Upload, User,
  Volume2, Wallet, Weight, Wine, X, Lock, Mail, ImagePlus, ShoppingBag, Award, Navigation, Crown, Gift, Info, Bike, Quote, ThumbsUp, WifiOff, CloudUpload, Languages,
} from "lucide-react";

/* ---------- Sistema de iconos ----------
   Íconos de Lucide (lucide.dev, licencia ISC): trazo fino y uniforme.
   Se mantiene la API <Icon name size stroke sw /> para no tocar cada pantalla. */
const ICONOS = {
  user: User, truck: Truck, clipboard: ClipboardList, pin: MapPin, leaf: Leaf, recycle: Recycle, camera: Camera,
  upload: Upload, clock: Clock, check: Check, x: X, arrowRight: ArrowRight, chevronLeft: ChevronLeft,
  chevronRight: ChevronRight, calendar: CalendarDays, edit: Pencil, logout: LogOut, bell: Bell, star: Star,
  alert: TriangleAlert, map: MapIcon, shield: ShieldCheck, weight: Weight, phone: Phone, gps: LocateFixed,
  plus: Plus, minus: Minus, power: Power, settings: Settings, trophy: Trophy, search: Search, home: House,
  mic: Mic, volume: Volume2, eye: Eye, type: Type, contrast: Contrast, sparkles: Sparkles, wallet: Wallet,
  gauge: Gauge, chat: MessageCircle, smile: Smile, hand: Hand, activity: Activity, footprints: Footprints, file: FileText, motion: Waves,
  lock: Lock, mail: Mail, image: ImagePlus, bag: ShoppingBag, award: Award, navigation: Navigation, crown: Crown, gift: Gift,
  info: Info, bike: Bike, quote: Quote, thumbsUp: ThumbsUp, wifiOff: WifiOff, cloudUp: CloudUpload, idiomas: Languages,
  // materiales
  plastico: Milk, papel: Newspaper, carton: Package, vidrio: Wine, metal: Cylinder, organico: Apple, electronicos: Smartphone,
};
export const ICONS = ICONOS;

export function Icon({ name, size = 20, stroke = "currentColor", sw = 2, style }) {
  const Comp = ICONOS[name];
  if (!Comp) return <svg width={size} height={size} aria-hidden="true" style={style} />;
  return <Comp size={size} color={stroke} strokeWidth={Math.min(sw, 2.4) * 0.85} absoluteStrokeWidth={false} style={style} aria-hidden="true" />;
}

/* ---------- Estrella de muchas puntas ---------- */
export function Starburst({ points = 18, color, size = 100, inner = 0.56, style }) {
  const cx = 50, cy = 50, outer = 50, ir = outer * inner, total = points * 2;
  let d = "";
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outer : ir;
    const ang = (Math.PI / points) * i - Math.PI / 2;
    d += (i === 0 ? "M" : "L") + (cx + r * Math.cos(ang)).toFixed(2) + " " + (cy + r * Math.sin(ang)).toFixed(2) + " ";
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ display: "block", ...style }}>
      <path d={d + "Z"} fill={color} />
    </svg>
  );
}

export function ReciLogo({ size = 30, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <g fill={color}>
        <path d="M24 7.5l5.2 9-3.3 1.9-1.9-3.3-4.4 7.6-3.9-2.2 6-10.4a1.6 1.6 0 012.8 0z" />
        <path d="M37.6 31.5l-10.4 0 0-3.8 3.8 0-4.4-7.6 3.9-2.3 6 10.4a1.6 1.6 0 01-1.4 2.4z" transform="rotate(120 24 24)" />
        <path d="M37.6 31.5l-10.4 0 0-3.8 3.8 0-4.4-7.6 3.9-2.3 6 10.4a1.6 1.6 0 01-1.4 2.4z" transform="rotate(240 24 24)" />
      </g>
    </svg>
  );
}

/* ---------- Campo de formulario ---------- */
export function Field({ label, type = "text", value, onChange, placeholder, error, trailing, hint, autoComplete, name, inputMode, maxLength, disabled }) {
  const [focus, setFocus] = useState(false);
  return (
    <label className="field" style={{ display: "block" }}>
      {label && <span style={{ display: "block", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13.5, color: "var(--ink)", marginBottom: 7, letterSpacing: 0.2 }}>{label}</span>}
      <div style={{
        display: "flex", alignItems: "center", background: disabled ? "var(--cream)" : "#fff",
        border: "1.5px solid " + (error ? "var(--pink)" : focus ? "var(--green)" : "var(--line)"),
        borderRadius: 13, boxShadow: focus ? "0 0 0 4px oklch(0.66 0.15 142 / 0.16)" : "none",
        transition: "border-color .15s, box-shadow .15s", padding: "0 6px 0 15px", opacity: disabled ? 0.7 : 1,
      }}>
        <input name={name} type={type} value={value} autoComplete={autoComplete} inputMode={inputMode} maxLength={maxLength} disabled={disabled}
          onChange={(e) => onChange && onChange(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} placeholder={placeholder}
          style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", padding: "12px 0", fontSize: 15.5, color: "var(--ink)" }} />
        {trailing}
      </div>
      {error ? <span style={{ display: "block", color: "var(--pink)", fontSize: 12, marginTop: 5, fontWeight: 500 }}>{error}</span>
        : hint ? <span style={{ display: "block", color: "var(--ink-soft)", fontSize: 12, marginTop: 5 }}>{hint}</span> : null}
    </label>
  );
}

export function EyeToggle({ show, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label="Mostrar contraseña" tabIndex={-1}
      style={{ border: "none", background: "transparent", cursor: "pointer", padding: 8, color: "var(--ink-soft)", display: "grid", placeItems: "center" }}>
      {show
        ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 002.8 2.8" /><path d="M9.4 5.2A9.5 9.5 0 0112 5c5 0 9 4.5 9 7-.4 1-1.3 2.3-2.6 3.4M6.1 6.1C3.9 7.5 2.4 9.6 2 12c.7 1.7 4 7 10 7a9 9 0 003.9-.9" /></svg>
        : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>}
    </button>
  );
}

/* ---------- Botones ---------- */
export function PrimaryButton({ children, loading, type = "submit", onClick, full, color = "var(--green)", deep = "var(--green-deep)", size = "lg" }) {
  // Mismo botón que el hero de inicio: sans 700, esquinas 14px, sombra suave teñida
  const pad = size === "sm" ? "0 18px" : "0 24px";
  const h = size === "sm" ? 44 : 52;
  const sombra = "inset 0 1px 0 rgba(255,255,255,.28), 0 10px 24px -10px color-mix(in oklch, " + color + " 75%, transparent)";
  return (
    <button type={type} disabled={loading} onClick={onClick} className="rk-btn" style={{
      border: "none", cursor: loading ? "wait" : "pointer", background: color, color: "#fff",
      fontFamily: "var(--sans)", fontWeight: 700, fontSize: size === "sm" ? 15 : 16.5, padding: pad, minHeight: h, borderRadius: 14, width: full ? "100%" : "auto",
      boxShadow: sombra, "--rk-hover": deep,
      display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 10, whiteSpace: "nowrap",
    }}>
      {loading ? <span style={{ width: 20, height: 20, border: "2.5px solid oklch(1 0 0 / 0.4)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin .7s linear infinite" }} /> : children}
    </button>
  );
}

export function GhostButton({ children, onClick, color = "var(--ink)", type = "button" }) {
  return (
    <button type={type} onClick={onClick} className="rk-ghost"
      style={{ border: "1px solid rgba(34,48,31,.12)", color, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15, minHeight: 46, padding: "0 20px", borderRadius: 14, cursor: "pointer",
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
      {children}
    </button>
  );
}

/* ---------- Caja de éxito ---------- */
export function SuccessBox({ title, msg, color = "var(--green)" }) {
  return (
    <div className="pop" style={{ background: "var(--cream)", border: "1.5px solid var(--green-soft)", borderRadius: 18, padding: "30px 26px", textAlign: "center" }}>
      <div style={{ width: 58, height: 58, borderRadius: "50%", background: color, display: "grid", placeItems: "center", margin: "0 auto 14px" }}>
        <Icon name="check" size={30} stroke="#fff" sw={2.6} />
      </div>
      <h3 style={{ fontFamily: "var(--serif)", fontSize: 24, margin: "0 0 6px", color: "var(--ink)" }}>{title}</h3>
      <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", margin: 0, fontSize: 15 }}>{msg}</p>
    </div>
  );
}

/* ---------- Badge de estado de solicitud ---------- */
export function StatusBadge({ estado, size = "md" }) {
  const e = ESTADOS[estado] || ESTADOS.pendiente;
  const sm = size === "sm";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: e.color, color: e.fg,
      fontFamily: "var(--sans)", fontWeight: 700, fontSize: sm ? 11 : 12.5, letterSpacing: 0.3,
      padding: sm ? "4px 10px" : "6px 13px", borderRadius: 999, whiteSpace: "nowrap" }}>
      <Icon name={e.icon} size={sm ? 12 : 14} stroke={e.fg} sw={2.4} />
      {e.label}
    </span>
  );
}

/* ---------- Tarjeta de material (seleccionable) ---------- */
export function MaterialCard({ mat, selected, onClick, compact }) {
  const [hover, setHover] = useState(false);
  const active = selected;
  return (
    <button type="button" onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: 10, width: "100%",
        background: active ? "color-mix(in oklch, " + mat.color + " 14%, var(--cream-card))" : "var(--cream-card)",
        border: "1.5px solid " + (active ? mat.color : hover ? "color-mix(in oklch, " + mat.color + " 45%, var(--line))" : "var(--line)"),
        borderRadius: 18, padding: compact ? "14px 10px 12px" : "18px 12px 16px", cursor: "pointer", minWidth: 0, position: "relative",
        boxShadow: hover || active ? "0 10px 22px -14px oklch(0.3 0.04 130 / 0.5)" : "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)",
        transform: hover && !active ? "translateY(-3px)" : "none", transition: "transform .15s, box-shadow .15s, border-color .15s, background .15s",
      }}>
      {active && <span style={{ position: "absolute", top: 8, right: 8, width: 20, height: 20, borderRadius: "50%", background: mat.color, display: "grid", placeItems: "center" }}><Icon name="check" size={13} stroke="#fff" sw={3} /></span>}
      <span style={{ width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", flexShrink: 0,
        background: active ? mat.color : "color-mix(in oklch, " + mat.color + " 13%, #fff)", transition: "background .15s" }}>
        <Icon name={mat.icon} size={26} stroke={active ? "#fff" : "color-mix(in oklch, " + mat.color + " 72%, #1d2a1a)"} />
      </span>
      <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>{mat.label}</span>
    </button>
  );
}

/* ---------- Tarjeta contenedora ---------- */
export function Card({ children, style, pad = 22 }) {
  return <div style={{ background: "var(--cream-card)", border: "1px solid var(--line)", borderRadius: 20, padding: pad, boxShadow: "var(--sombra)", ...style }}>{children}</div>;
}

/* ---------- Avatar con inicial ---------- */
export function Avatar({ name, size = 44, bg = "var(--green)", color = "#fff" }) {
  return <span style={{ width: size, height: size, borderRadius: "50%", background: bg, color, display: "grid", placeItems: "center", fontFamily: "var(--serif)", fontSize: size * 0.42, flexShrink: 0 }}>{(name || "U").charAt(0).toUpperCase()}</span>;
}

/* ---------- Encabezado de página interna ---------- */
export function PageHead({ eyebrow, title, sub, right }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end", justifyContent: "space-between", marginBottom: 24 }}>
      <div style={{ flex: "1 1 320px", minWidth: 0 }}>
        {eyebrow && <span className="rk-kick"><i />{eyebrow}</span>}
        <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(34px, 4.6vw, 52px)", color: "var(--ink)", margin: "12px 0 0", lineHeight: 1.08, letterSpacing: -1, paddingBottom: 4 }}>{title}</h1>
        {sub && <p style={{ fontFamily: "var(--sans)", fontSize: 16.5, color: "var(--ink-soft)", margin: "10px 0 0" }}>{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/* ---------- Mapa estilizado (placeholder de react-leaflet) ----------
   Reemplázalo por tu <MapContainer> de react-leaflet cuando integres;
   conserva las props (height, label, moving, originLabel, destLabel). */
export const MAP_ROUTE = "M40 250 C 120 220, 150 120, 250 130 S 400 200, 470 90";
export function MapaPlaceholder({ height = 260, label = "Mapa en vivo", moving = false, originLabel, destLabel, radius = 22 }) {
  const blocks = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) {
    if (rnd() > 0.42) blocks.push({ x: 10 + x * 56 + rnd() * 6, y: 10 + y * 48 + rnd() * 6, w: 30 + rnd() * 20, h: 24 + rnd() * 16, t: rnd() });
  }
  return (
    <div style={{ position: "relative", width: "100%", height, borderRadius: radius, overflow: "hidden", border: "1.5px solid var(--line)", background: "oklch(0.93 0.02 150)", boxShadow: "inset 0 2px 12px oklch(0.3 0.04 130 / 0.08)" }}>
      <svg viewBox="0 0 520 300" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <rect x="0" y="0" width="520" height="300" fill="oklch(0.94 0.018 150)" />
        <rect x="300" y="180" width="120" height="90" rx="14" fill="oklch(0.86 0.07 145)" />
        <rect x="20" y="20" width="90" height="70" rx="12" fill="oklch(0.87 0.06 145)" />
        <path d="M-10 120 C 120 150, 180 60, 320 80 S 540 60, 560 90 L560 130 C 420 120, 320 140, 200 130 S 60 180, -10 160 Z" fill="oklch(0.83 0.07 230)" opacity="0.7" />
        {blocks.map((b, i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="4" fill={b.t > 0.7 ? "oklch(0.9 0.02 100)" : "oklch(0.97 0.015 110)"} stroke="oklch(0.86 0.02 120)" strokeWidth="1" />)}
        {[60, 150, 250, 350, 450].map((x) => <line key={"v" + x} x1={x} y1="0" x2={x} y2="300" stroke="oklch(0.97 0.01 110)" strokeWidth="7" />)}
        {[70, 150, 230].map((y) => <line key={"h" + y} x1="0" y1={y} x2="520" y2={y} stroke="oklch(0.97 0.01 110)" strokeWidth="7" />)}
        <path d={MAP_ROUTE} fill="none" stroke="oklch(0.55 0.14 143)" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 11" style={{ animation: moving ? "dash 4s linear infinite" : "none" }} />
        <g><circle cx="40" cy="250" r="13" fill="var(--green-deep)" /><circle cx="40" cy="250" r="5" fill="#fff" /></g>
        <g transform="translate(470 90)"><circle r="16" fill="var(--orange)" opacity="0.3" style={{ transformOrigin: "center", animation: "pulse 2s ease-out infinite" }} /><path d="M0 -16 C 9 -16 16 -9 16 0 C 16 9 0 18 0 18 C 0 18 -16 9 -16 0 C -16 -9 -9 -16 0 -16Z" fill="var(--orange)" /><circle cy="-1" r="5" fill="#fff" /></g>
      </svg>
      {moving && (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }}>
            <div style={{ width: 34, height: 34, borderRadius: "50%", background: "#fff", border: "3px solid var(--green)", display: "grid", placeItems: "center", boxShadow: "0 4px 10px oklch(0.3 0.04 130 / 0.35)", offsetPath: "path('" + MAP_ROUTE + "')", offsetRotate: "0deg", animation: "routeMove 8s linear infinite" }}>
              <Icon name="truck" size={18} stroke="var(--green-deep)" />
            </div>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", top: 12, left: 12, display: "inline-flex", alignItems: "center", gap: 7, background: "oklch(1 0 0 / 0.92)", borderRadius: 999, padding: "6px 13px", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 12, color: "var(--ink)", boxShadow: "0 2px 8px oklch(0.3 0.04 130 / 0.15)" }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green)", boxShadow: "0 0 0 3px oklch(0.66 0.15 142 / 0.3)" }} />{label}
      </div>
      <div style={{ position: "absolute", bottom: 12, right: 12, display: "flex", gap: 6 }}>
        <span style={{ width: 30, height: 30, borderRadius: 9, background: "oklch(1 0 0 / 0.92)", display: "grid", placeItems: "center", boxShadow: "0 2px 8px oklch(0.3 0.04 130 / 0.15)" }}><Icon name="plus" size={15} stroke="var(--ink)" /></span>
        <span style={{ width: 30, height: 30, borderRadius: 9, background: "oklch(1 0 0 / 0.92)", display: "grid", placeItems: "center", boxShadow: "0 2px 8px oklch(0.3 0.04 130 / 0.15)" }}><Icon name="minus" size={15} stroke="var(--ink)" /></span>
      </div>
      {(originLabel || destLabel) && (
        <div style={{ position: "absolute", left: 12, bottom: 12, display: "flex", flexDirection: "column", gap: 5 }}>
          {originLabel && <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "oklch(1 0 0 / 0.92)", borderRadius: 999, padding: "5px 11px", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 11.5, color: "var(--ink)" }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--green-deep)" }} />{originLabel}</span>}
          {destLabel && <span style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "oklch(1 0 0 / 0.92)", borderRadius: 999, padding: "5px 11px", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 11.5, color: "var(--ink)" }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--orange)" }} />{destLabel}</span>}
        </div>
      )}
    </div>
  );
}

/* ---------- Borde de papel rasgado ---------- */
export function TornEdge({ fill, flip }) {
  return (
    <svg viewBox="0 0 40 1000" preserveAspectRatio="none"
      style={{ position: "absolute", top: 0, [flip ? "left" : "right"]: -1, height: "100%", width: 42, zIndex: 2, transform: flip ? "scaleX(-1)" : "none" }}>
      <path fill={fill} d="M40 0 L18 0 C30 60 8 110 22 165 C34 215 6 255 20 315 C33 372 9 410 23 470 C36 528 8 568 21 628 C34 686 7 726 22 786 C35 842 9 884 21 944 C30 982 24 1000 30 1000 L40 1000 Z" />
    </svg>
  );
}

/* ---------- Panel de marca (mismo fondo que el hero de inicio) ----------
   Recci saluda en el centro y los vecinos del pack forman la fila de abajo,
   con profundidad (los de atrás más pequeños y desenfocados). */
const FILA = [
  { id: "adulto-mayor", x: 2, h: 150, z: 1 }, { id: "recicladora", x: 17, h: 196, z: 3 }, { id: "estudiante", x: 33, h: 132, z: 0 },
  { id: "madre", x: 46, h: 176, z: 2 }, { id: "reciclador", x: 63, h: 206, z: 3 }, { id: "nina", x: 79, h: 128, z: 1 }, { id: "vecino-joven", x: 88, h: 166, z: 2 },
];
export function BrandPanel({ brandRight }) {
  return (
    <div className="rk-fondo" style={{ position: "relative", height: "100%", minHeight: 280, overflow: "hidden", display: "flex", flexDirection: "column", padding: "clamp(24px, 3.4vw, 44px)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 11, position: "relative", zIndex: 3 }}>
        <MarcaRecci size={48} />
        <span style={{ fontFamily: "var(--serif)", fontSize: 30, color: "var(--ink)", letterSpacing: -0.3 }}>ReciApp</span>
      </div>

      <div className="brand-copy" style={{ position: "relative", zIndex: 3, marginTop: "clamp(28px, 6vh, 64px)", maxWidth: 470 }}>
        <span className="rk-kick"><i />Reciclaje con voz, en comunidad</span>
        <h1 style={{ fontFamily: "var(--serif)", fontWeight: 400, color: "var(--ink)", margin: "14px 0 0", lineHeight: 1.04, fontSize: "clamp(36px, 4.4vw, 58px)", letterSpacing: -1 }}>Recicla desde casa <em style={{ color: "var(--green)" }}>con tu voz.</em></h1>
        <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", fontSize: 16.5, lineHeight: 1.6, marginTop: 16, maxWidth: 400 }}>Dile a Reci qué tienes y un reciclador formal de tu barrio pasa por tu puerta.</p>
      </div>

      <div className="brand-gente" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "46%", zIndex: 2, pointerEvents: "none" }}>
        <img src={recciPose("saludando")} alt="" className="rk-flota" style={{ position: "absolute", right: brandRight ? "auto" : "6%", left: brandRight ? "6%" : "auto", bottom: "62%", height: "min(190px, 46%)", zIndex: 5, filter: "drop-shadow(0 16px 22px rgba(34,48,31,.22))" }} />
        {FILA.map((n) => (
          <img key={n.id} src={npc(n.id)} alt="" style={{ position: "absolute", bottom: -14 + (3 - n.z) * 8, left: n.x + "%", height: `min(${n.h}px, ${n.h / 2.6}%)`, zIndex: n.z, filter: n.z < 2 ? `blur(${(2 - n.z) * 0.9}px) saturate(.85) brightness(1.06)` : "none", opacity: n.z < 2 ? 0.88 : 1 }} />
        ))}
      </div>
    </div>
  );
}

/* ---------- Layout de autenticación (split brand + formulario) ---------- */
export function AuthLayout({ brandSide = "left", children }) {
  return (
    <div className="stage rk-fondo">
      <div className="card" data-brand={brandSide === "right" ? "right" : "left"}>
        <div className="panel panel-brand"><BrandPanel brandRight={brandSide === "right"} /></div>
        <div className="panel panel-form no-bar">
          <div className="form-inner">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Pie con vecinos (cierre común de las páginas internas) ----------
   La misma multitud del hero en versión quieta: los de atrás más chicos y
   desenfocados, los de adelante nítidos. Decorativo (aria-hidden). */
const PIE = [
  ["comerciante", 3, 0], ["madre", 10, 2], ["estudiante", 19, 1], ["recicladora", 27, 3], ["adulto-mayor", 37, 1], ["nina", 45, 2],
  ["profesional", 53, 0], ["reciclador", 61, 3], ["ambientalista", 71, 1], ["vecino-joven", 79, 2], ["madre", 88, 0], ["estudiante", 94, 2],
];
export function PieVecinos({ children }) {
  return (
    <footer style={{ position: "relative", marginTop: 40, paddingTop: 26, overflow: "hidden" }}>
      {children && <p style={{ position: "relative", zIndex: 5, textAlign: "center", margin: "0 auto", padding: "0 20px", fontFamily: "var(--serif)", fontSize: "clamp(20px, 2.4vw, 26px)", color: "var(--ink)" }}>{children}</p>}
      <div aria-hidden="true" style={{ position: "relative", height: 150, marginTop: 10 }}>
        {PIE.map(([id, x, z], i) => (
          <img key={i} src={npc(id)} alt="" loading="lazy" style={{ position: "absolute", bottom: -18 + (3 - z) * 7, left: x + "%", height: 92 + z * 20, zIndex: z, transform: "translateX(-50%)",
            filter: z < 2 ? `blur(${(2 - z) * 0.9}px) saturate(.85) brightness(1.05)` : "none", opacity: z < 2 ? 0.85 : 1 }} />
        ))}
      </div>
    </footer>
  );
}
