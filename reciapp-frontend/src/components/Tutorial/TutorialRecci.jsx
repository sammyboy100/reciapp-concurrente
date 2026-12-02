// ============================================================
// Tutorial de primer uso: Recci CAMINA hasta cada botón que explica,
// lo señala y lo ilumina. El botón iluminado se puede tocar de verdad
// (por ejemplo «Nueva solicitud» abre tu primer envío) y eso termina el tour.
//
// - Distinto por rol (ciudadano, reciclador, admin).
// - Aparece una sola vez por usuario en este dispositivo; se repite desde
//   Perfil con el evento "reci:tutorial".
// - Si un botón no está en pantalla (p. ej. en el celular), Recci explica
//   el paso en el centro.
// - Respeta «reducir movimiento»: sin caminata ni transiciones.
// Los botones se marcan con data-tour="..." en cada página.
// ============================================================
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { recciPose } from "../Reci/ReciMascota";
import { PrimaryButton } from "../ui/Primitivos";

const PASOS = {
  ciudadano: [
    { pose: "saludando", titulo: "¡Hola! Soy Reci", texto: "Te muestro la app en medio minuto. Sígueme." },
    { target: '[data-tour="nueva-solicitud"]', pose: "apuntando", titulo: "Haz tu primer envío", texto: "Toca aquí, elige el material, cuánto tienes y a qué hora. Un reciclador formal pasa por tu puerta.", probar: "Hacer mi primer envío" },
    { target: ".reci-fab", pose: "megafono", titulo: "O pídemelo con tu voz", texto: "Tócame y di «3 kilos de plástico mañana». También puedo cancelar un recojo, confirmar una entrega o canjear tus créditos.", probar: "Hablar con Reci" },
    { target: '[data-tour="/ciudadano/solicitudes"]', pose: "apuntando", titulo: "Síguelo en vivo", texto: "Aquí están tus recojos. Cuando el reciclador sale, lo ves llegar en el mapa." },
    { target: '[data-tour="/ciudadano/canje"]', pose: "apuntando", titulo: "Canjea tus eco-créditos", texto: "Cada kilo que entregas suma créditos que cambias por descuentos, productos o donaciones." },
    { target: '[data-tour="campana"]', pose: "apuntando", titulo: "Te aviso de todo", texto: "En la campana quedan tus avisos: cuando aceptan tu recojo, cuando recibes créditos y más." },
  ],
  reciclador: [
    { pose: "saludando", titulo: "¡Bienvenido! Soy Reci", texto: "Te muestro dónde está todo. Sígueme." },
    { target: '[data-tour="disponible"]', pose: "apuntando", titulo: "Actívate", texto: "Con «Disponible» encendido recibes pedidos de vecinos cerca de tu zona." },
    { target: '[data-tour="tomar"]', pose: "apuntando", titulo: "Toma un pedido", texto: "Elige el que te convenga y tócalo. La app te muestra la ruta hasta la casa." },
    { target: ".reci-fab", pose: "megafono", titulo: "O pídemelo a mí", texto: "Dime «¿qué pedidos tengo?», «acepta el primero» o «rechaza ese pedido», y lo hago por ti.", probar: "Hablar con Reci" },
    { target: '[data-tour="/reciclador/ganancias"]', pose: "apuntando", titulo: "Mira tus ganancias", texto: "Aquí ves lo que ganaste por recojo, por semana y por mes." },
  ],
  admin: [
    { pose: "saludando", titulo: "Hola, soy Reci", texto: "Este es el panel de administración. Te muestro lo principal." },
    { target: '[data-tour="validar"]', pose: "apuntando", titulo: "Valida a los recicladores", texto: "Revisa los registros nuevos y aprueba solo a recicladores formales." },
    { target: '[data-tour="reporte"]', pose: "apuntando", titulo: "Reporta a la municipalidad", texto: "Descarga los kilos por material y por zona en un archivo que abre en Excel." },
  ],
};
const clave = (id) => `reciapp_tutorial_visto_${id}`;
const RUTAS_INICIO = ["/ciudadano", "/reciclador", "/admin"];
const CAMINATA_MS = 780;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduceMov = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function visible(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

/** Dónde se para Recci y hacia dónde mira, según el botón y la pantalla. */
function ubicar(rect, vw, vh) {
  const RH = vw < 640 ? 120 : 165;
  const RW = Math.round(RH * 0.6);
  if (!rect) return { x: vw / 2 - RW / 2, y: clamp(vh / 2 - RH - 70, 12, vh), RW, RH, mira: "der" };
  const gap = 6;
  const mano = RH * 0.3; // la mano que señala está a ~30 % de la altura
  let x, y, mira;
  if (rect.x >= RW + gap + 8) { x = rect.x - RW - gap; mira = "der"; }                       // a la izquierda, señalando →
  else if (vw - (rect.x + rect.w) >= RW + gap + 8) { x = rect.x + rect.w + gap; mira = "izq"; } // a la derecha, señalando ←
  else { x = clamp(rect.x + rect.w / 2 - RW / 2, 8, vw - RW - 8); mira = "der"; }
  y = rect.y + rect.h / 2 - mano;
  if (mira === "der" && rect.x < RW + gap + 8 && vw - (rect.x + rect.w) < RW + gap + 8) {
    // botón muy ancho: Recci se pone debajo (o encima) del botón
    y = rect.y + rect.h + RH + 8 < vh ? rect.y + rect.h + 6 : rect.y - RH - 6;
  }
  return { x, y: clamp(y, 8, vh - RH - 8), RW, RH, mira };
}

/** El globo de diálogo: cerca de Recci, sin tapar el botón ni salirse de la pantalla. */
function ubicarGlobo(pos, rect, vw, vh, alto) {
  const BW = Math.min(340, vw - 24);
  const BH = alto || 210;
  const cx = pos.x + pos.RW / 2;
  let left = clamp(cx - BW / 2, 12, vw - BW - 12);
  const choca = (top) => rect && !(top + BH < rect.y - 6 || top > rect.y + rect.h + 6 || left + BW < rect.x - 6 || left > rect.x + rect.w + 6);
  const opciones = [pos.y + pos.RH + 10, pos.y - BH - 10, vh - BH - 16, 16];
  let top = opciones.find((t) => t >= 12 && t + BH <= vh - 12 && !choca(t));
  if (top === undefined) {
    // en pantallas angostas: globo en la mitad opuesta al botón
    top = rect && rect.y + rect.h / 2 > vh / 2 ? 16 : vh - BH - 16;
  }
  if (!rect) { left = (vw - BW) / 2; top = clamp(pos.y + pos.RH + 4, 12, vh - BH - 12); }
  return { left, top, width: BW };
}

export default function TutorialRecci() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const [vista, setVista] = useState({ vw: window.innerWidth, vh: window.innerHeight });
  const [pos, setPos] = useState(null);
  const [caminando, setCaminando] = useState(false);
  const [haciaIzq, setHaciaIzq] = useState(false);
  const [altoGlobo, setAltoGlobo] = useState(0);
  const elRef = useRef(null);
  const globoRef = useRef(null);
  const btnRef = useRef(null);

  const pasos = PASOS[user?.rol] || PASOS.ciudadano;
  const paso = pasos[Math.min(i, pasos.length - 1)];
  const ultimo = i === pasos.length - 1;

  // Primera vez en la pantalla de inicio de su rol
  useEffect(() => {
    if (!user || !RUTAS_INICIO.includes(pathname)) return;
    let visto = true;
    try { visto = localStorage.getItem(clave(user.id)) === "1"; } catch { /* sin almacenamiento: no insistir */ }
    if (!visto) { setI(0); setPos(null); setAbierto(true); }
  }, [user, pathname]);

  // «Ver el tutorial otra vez» desde Perfil
  useEffect(() => {
    const abrir = () => { setI(0); setPos(null); setAbierto(true); };
    window.addEventListener("reci:tutorial", abrir);
    return () => window.removeEventListener("reci:tutorial", abrir);
  }, []);

  const cerrar = useCallback(() => {
    try { localStorage.setItem(clave(user.id), "1"); } catch { /* ok */ }
    setAbierto(false);
    setRect(null);
  }, [user]);

  // Buscar el botón del paso (puede tardar en aparecer mientras carga la página)
  useEffect(() => {
    if (!abierto) return undefined;
    let vivo = true, intentos = 0, t;
    elRef.current = null;
    const medir = () => {
      const el = elRef.current;
      if (!vivo || !el || !visible(el)) return;
      const r = el.getBoundingClientRect();
      setRect({ x: r.left, y: r.top, w: r.width, h: r.height });
    };
    const buscar = () => {
      if (!vivo) return;
      if (!paso.target) { setRect(null); return; }
      const el = document.querySelector(paso.target);
      if (visible(el)) {
        elRef.current = el;
        el.scrollIntoView({ block: "center", inline: "center", behavior: reduceMov() ? "auto" : "smooth" });
        t = setTimeout(medir, reduceMov() ? 0 : 420);
      } else if (intentos++ < 14) {
        t = setTimeout(buscar, 120);
      } else {
        setRect(null); // no está en pantalla: se explica en el centro
      }
    };
    buscar();
    let raf = 0;
    const onMover = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { setVista({ vw: window.innerWidth, vh: window.innerHeight }); medir(); }); };
    window.addEventListener("resize", onMover);
    window.addEventListener("scroll", onMover, true);
    return () => { vivo = false; clearTimeout(t); cancelAnimationFrame(raf); window.removeEventListener("resize", onMover); window.removeEventListener("scroll", onMover, true); };
  }, [abierto, i, paso.target]);

  // Recci camina hasta su nuevo sitio
  useLayoutEffect(() => {
    if (!abierto) return undefined;
    const destino = ubicar(rect, vista.vw, vista.vh);
    if (!pos) {
      // entra caminando desde la esquina inferior izquierda
      setPos({ ...destino, x: -destino.RW - 10, y: vista.vh - destino.RH - 10 });
      const t = setTimeout(() => { setHaciaIzq(false); setCaminando(!reduceMov()); setPos(destino); }, 30);
      const t2 = setTimeout(() => setCaminando(false), CAMINATA_MS + 60);
      return () => { clearTimeout(t); clearTimeout(t2); };
    }
    const dx = destino.x - pos.x, dy = destino.y - pos.y;
    if (Math.abs(dx) + Math.abs(dy) < 4) { if (destino.RH !== pos.RH || destino.mira !== pos.mira) setPos(destino); return undefined; }
    setHaciaIzq(dx < 0);
    setCaminando(!reduceMov() && Math.abs(dx) + Math.abs(dy) > 40);
    setPos(destino);
    const t = setTimeout(() => setCaminando(false), CAMINATA_MS + 60);
    return () => clearTimeout(t);
  }, [abierto, rect, vista]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tocar el botón iluminado lo usa de verdad y termina el tour
  useEffect(() => {
    const el = elRef.current;
    if (!abierto || !el || !rect) return undefined;
    const usar = () => cerrar();
    el.addEventListener("click", usar);
    return () => el.removeEventListener("click", usar);
  }, [abierto, rect, cerrar]);

  useLayoutEffect(() => {
    if (globoRef.current) setAltoGlobo(globoRef.current.offsetHeight);
  }, [i, abierto, vista.vw]);

  useEffect(() => {
    if (abierto && !caminando) { const bs = btnRef.current?.querySelectorAll("button"); bs?.[bs.length - 1]?.focus({ preventScroll: true }); }
  }, [abierto, i, caminando]);

  if (!abierto || !user || !pos) return null;

  const globo = ubicarGlobo(pos, rect, vista.vw, vista.vh, altoGlobo);
  const probar = () => { const el = elRef.current; cerrar(); if (el) setTimeout(() => el.click(), 60); };
  const sinMov = reduceMov();
  const voltear = caminando ? haciaIzq : pos.mira === "izq";
  const pad = 8;

  // Paneles que bloquean el resto de la pantalla, dejando libre el botón iluminado
  const hueco = rect && { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
  const bloqueos = hueco
    ? [
        { left: 0, top: 0, width: "100%", height: Math.max(0, hueco.y) },
        { left: 0, top: hueco.y + hueco.h, width: "100%", bottom: 0 },
        { left: 0, top: hueco.y, width: Math.max(0, hueco.x), height: hueco.h },
        { left: hueco.x + hueco.w, top: hueco.y, right: 0, height: hueco.h },
      ]
    : [{ inset: 0 }];

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-d"
      onKeyDown={(e) => { if (e.key === "Escape") cerrar(); }} style={{ position: "fixed", inset: 0, zIndex: 120 }}>
      {/* oscurecido con un hueco iluminado sobre el botón */}
      <div aria-hidden="true" style={{
        position: "fixed", pointerEvents: "none", borderRadius: 16,
        left: hueco ? hueco.x : vista.vw / 2, top: hueco ? hueco.y : vista.vh / 2, width: hueco ? hueco.w : 0, height: hueco ? hueco.h : 0,
        boxShadow: "0 0 0 9999px rgba(34,48,31,.48)", outline: hueco ? "3px solid #8cc47a" : "none", outlineOffset: 2,
        transition: sinMov ? "none" : "left .45s cubic-bezier(.4,0,.2,1), top .45s cubic-bezier(.4,0,.2,1), width .45s, height .45s",
      }} className={hueco ? "tour-hueco" : ""} />
      {bloqueos.map((b, k) => <div key={k} aria-hidden="true" style={{ position: "fixed", ...b }} />)}

      {/* Recci (el volteo va en un envoltorio para no pisar el translate de la caminata) */}
      <FlipRecci pos={pos} voltear={voltear} caminando={caminando} pose={caminando ? "corriendo" : paso.pose} sinMov={sinMov} />

      {/* globo de diálogo */}
      <div ref={globoRef} className="pop" key={i} style={{
        position: "fixed", left: globo.left, top: globo.top, width: globo.width, zIndex: 3,
        background: "#fff", borderRadius: 22, padding: "18px 20px 16px", boxShadow: "0 30px 70px -24px rgba(0,0,0,.5)",
        transition: sinMov ? "none" : "left .45s, top .45s",
      }}>
        <button type="button" onClick={cerrar} style={{ position: "absolute", top: 10, right: 10, border: "none", background: "#f2f6ee", borderRadius: 999, padding: "6px 12px", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13, color: "var(--ink)" }}>Saltar</button>
        <h2 id="tour-t" style={{ fontFamily: "var(--serif)", fontSize: 25, color: "var(--ink)", margin: "0 70px 0 0", lineHeight: 1.1 }}>{paso.titulo}</h2>
        <p id="tour-d" style={{ fontFamily: "var(--sans)", fontSize: 15.5, lineHeight: 1.55, color: "var(--ink-soft)", margin: "8px 0 14px" }}>{paso.texto}</p>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <div aria-label={`Paso ${i + 1} de ${pasos.length}`} style={{ display: "flex", gap: 6 }}>
            {pasos.map((_, k) => <span key={k} style={{ width: k === i ? 20 : 8, height: 8, borderRadius: 999, background: k === i ? "var(--green)" : "#d6e5cf", transition: "width .25s" }} />)}
          </div>
          <div ref={btnRef} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {i > 0 && <button type="button" onClick={() => setI(i - 1)} style={{ border: "none", background: "none", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 14, color: "var(--ink-soft)", padding: "8px 4px" }}>Atrás</button>}
            <PrimaryButton type="button" size="sm" onClick={() => (ultimo ? cerrar() : setI(i + 1))}>{ultimo ? "¡Empezar!" : "Siguiente"}</PrimaryButton>
          </div>
        </div>
        {paso.probar && rect && (
          <button type="button" onClick={probar} style={{ marginTop: 10, width: "100%", border: "1px solid #cfe6c6", background: "var(--green-tint)", color: "var(--green-deep)", borderRadius: 12, padding: "10px 12px", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5 }}>
            {paso.probar} ahora
          </button>
        )}
      </div>
    </div>
  );
}

/** Recci con el volteo aplicado en un contenedor que se mueve igual que la caminata. */
function FlipRecci({ pos, voltear, caminando, pose, sinMov }) {
  return (
    <div aria-hidden="true" style={{
      position: "fixed", left: 0, top: 0, width: pos.RW, height: pos.RH, pointerEvents: "none", zIndex: 2,
      transform: `translate(${pos.x}px, ${pos.y}px)`,
      transition: sinMov ? "none" : `transform ${CAMINATA_MS}ms cubic-bezier(.45,.05,.3,1)`,
    }}>
      <img src={recciPose(pose)} alt="" draggable="false" className={caminando && !sinMov ? "recci-paso" : ""}
        style={{ width: "100%", height: "100%", objectFit: "contain", transform: voltear ? "scaleX(-1)" : "none", filter: "drop-shadow(0 14px 18px rgba(0,0,0,.28))" }} />
    </div>
  );
}
