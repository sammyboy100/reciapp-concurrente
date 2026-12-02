/* Hero animado de ReciApp (adaptado de "cold-email-crowd-hero" de 21st.dev).
   Una multitud de vecinos camina; sobre uno aparece lo que tiene para reciclar,
   el vecino le habla a Reci (se escribe la frase), la solicitud viaja en arco
   hasta él y vuelve la respuesta del reciclador.
   - Personas: los 10 vecinos del pack de marca ReciApp (public/reciapp/npcs),
     locales para que funcione sin internet (PWA). Recci es el faro central.
   - Animación: framer-motion (ya instalado; trae las mismas animate/stagger que "motion").
   - Respeta prefers-reduced-motion: muestra un cuadro fijo. */
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { animate, stagger } from "framer-motion";
import ReciMascota, { MarcaRecci, NPCS, npc } from "../Reci/ReciMascota";

const PEEPS = NPCS.map(npc);

/* tc / rc: "caution" (amarillo), "route" (verde), "plain" (gris) */
export const DEFAULT_DATA = [
  { tag: "Plástico", tc: "route", signal: "Lucía tiene 3 kg de botellas", lab: "Voz · Reci", line: "«Reci, que recojan mis 3 kilos mañana»", rtag: "Aceptado", rc: "route", reply: "Juan pasa mañana entre 2 y 4 p. m." },
  { tag: "Cartón", tc: "caution", signal: "Don Mario juntó 5 kg de cajas", lab: "Voz · Reci", line: "«Quiero reciclar cartón hoy»", rtag: "En camino", rc: "route", reply: "Rosa llega en 12 minutos" },
  { tag: "Sala", tc: "plain", signal: "Vecinos de Santa Rosa: 80 % de la meta", lab: "Reci · Sala", line: "«Súmame a la jornada del sábado»", rtag: "+4 kg", rc: "caution", reply: "¡Faltan solo 20 kg para la meta!" },
  { tag: "Vidrio", tc: "route", signal: "Ana tiene 2 kg de frascos", lab: "Voz · Reci", line: "«¿Pueden pasar el jueves?»", rtag: "Confirmado", rc: "route", reply: "Jueves 10 a. m. · +20 eco-créditos" },
];

const CSS = `
.rch{--base:#f6f8f1;--c1:#b5d98c;--c2:#8cc5a6;--c3:#c6e4f1;--c4:#f3e9c4;--ac:51,134,44;--route2:#24691f;--tint:#e4f1df;--rline:#cfe6c6;--route:rgb(var(--ac));--panel:#fff;--ink:#22301f;--ink2:#46533f;--muted:#5c6a55;
  --hero-top:92px;--beacon-top:430px;--compose-top:504px;--crowd-top:556px;--crowd-h:360px}
.rch,.rch *{box-sizing:border-box}
.rch{position:relative;width:100%;height:100vh;min-height:920px;overflow:hidden;background:var(--base);color:var(--ink);font-family:var(--sans,"Hanken Grotesk",system-ui,sans-serif);-webkit-font-smoothing:antialiased}
.rch a{color:inherit;text-decoration:none}
.rch .bg{position:absolute;inset:0;overflow:hidden;background:var(--base)}
.rch .bg i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.2;will-change:transform}
.rch .b1{left:-14%;top:48%;width:58%;height:84%;background:var(--c1);animation:rch-d1 24s ease-in-out infinite alternate}
.rch .b2{left:24%;top:58%;width:54%;height:76%;background:var(--c2);animation:rch-d2 28s ease-in-out infinite alternate}
.rch .b3{right:-16%;top:42%;width:56%;height:88%;background:var(--c3);animation:rch-d3 26s ease-in-out infinite alternate}
.rch .b4{left:52%;top:52%;width:26%;height:36%;background:var(--c4);animation:rch-d2 20s ease-in-out infinite alternate-reverse}
.rch .dome{position:absolute;left:-28%;right:-28%;top:-52%;height:112%;border-radius:50%;background:radial-gradient(closest-side,#fff 64%,rgba(255,255,255,.86) 78%,rgba(255,255,255,0) 100%)}
.rch .grain{position:absolute;inset:0;width:100%;height:100%;opacity:.05}
@keyframes rch-d1{to{transform:translate(9%,-7%) scale(1.08)}}
@keyframes rch-d2{to{transform:translate(-8%,-5%) scale(1.1)}}
@keyframes rch-d3{to{transform:translate(-7%,6%) scale(1.06)}}
.rch .fx{position:absolute;z-index:3;left:0;top:0;width:100%;height:100%;pointer-events:none}
.rch .nav{position:absolute;z-index:10;top:0;left:0;right:0;height:72px}
.rch .nav .in{max-width:1240px;height:100%;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.rch .brand{display:inline-flex;align-items:center;gap:10px;font-family:var(--serif,Georgia,serif);font-size:26px;letter-spacing:-.01em}
.rch .brand .lg{display:inline-grid}
.rch .links{display:flex;gap:30px;font-size:15px;font-weight:600;color:var(--ink2)}
.rch .links a{opacity:.85;transition:opacity .2s}
.rch .links a:hover{opacity:1}
.rch .acts{display:flex;align-items:center;gap:6px}
.rch .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border-radius:12px;border:1px solid rgba(34,48,31,.12);background:rgba(255,255,255,.75);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:var(--ink);font-size:15px;font-weight:600;transition:background .2s,transform .35s cubic-bezier(.3,1.6,.5,1),box-shadow .3s;cursor:pointer}
.rch .btn:hover{background:#fff}
.rch .btn:focus-visible{outline:3px solid var(--route);outline-offset:3px}
.rch .btn.ghost{border-color:transparent;background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}
.rch .btn.pri{border-color:transparent;background:var(--route);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 10px 24px -10px rgba(var(--ac),.75)}
.rch .btn.pri:hover{background:var(--route2);transform:translateY(-1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 16px 30px -10px rgba(var(--ac),.8)}
.rch .hero{position:absolute;z-index:6;left:0;right:0;top:var(--hero-top);text-align:center;padding:0 20px}
.rch .kick{display:inline-flex;align-items:center;gap:10px;font-size:12.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--ink2)}
.rch .kick i{width:7px;height:7px;border-radius:50%;background:var(--route);box-shadow:0 0 0 4px rgba(var(--ac),.16)}
.rch h1{margin:18px 0 0;font-family:var(--serif,Georgia,serif);font-size:84px;line-height:1.05;letter-spacing:-1.5px;font-weight:400;color:var(--ink)}
.rch h1 .w{display:inline-block}
.rch h1 em{font-style:italic;color:var(--route)}
.rch .ph{position:relative;white-space:nowrap}
.rch .ph::after{content:"";position:absolute;z-index:-1;left:-.04em;right:-.04em;bottom:.09em;height:.3em;border-radius:.08em;background:var(--rline);transform:scaleX(0);transform-origin:0 50%;opacity:0}
.rch .ph.hit::after{animation:rch-mark 1.8s cubic-bezier(.5,0,.2,1)}
.rch .ph.lit::after{transform:none;opacity:1}
@keyframes rch-mark{0%{transform:scaleX(0);opacity:1}28%{transform:scaleX(1);opacity:1}76%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}
.rch .lead{max-width:760px;margin:20px auto 0;font-size:18.5px;line-height:1.6;color:var(--muted)}
.rch .ctas{display:flex;justify-content:center;flex-wrap:wrap;gap:10px;margin-top:26px}
.rch .ctas .btn{min-height:50px;padding:0 24px;border-radius:14px;font-size:16px;font-weight:700}
.rch .beacon{position:absolute;z-index:5;left:50%;top:var(--beacon-top);width:64px;height:64px;margin-left:-32px}
.rch .btile{width:100%;height:100%;border-radius:50%;background:#e9f4e4;display:grid;place-items:center;overflow:hidden;box-shadow:0 0 0 6px rgba(255,255,255,.6),0 0 0 8px rgba(var(--ac),.25),0 18px 34px -12px rgba(var(--ac),.75)}
.rch .compose{position:absolute;z-index:5;left:50%;top:var(--compose-top);pointer-events:none}
.rch .cen{position:absolute;left:0;top:0;transform:translateX(-50%);width:max-content}
.rch .cbox{display:flex;align-items:center;gap:8px;height:32px;padding:0 13px 0 5px;border-radius:999px;background:rgba(255,255,255,.94);border:1px solid rgba(34,48,31,.08);box-shadow:0 14px 30px -14px rgba(30,40,35,.4);font-size:13.5px;white-space:nowrap;transform:scale(0);transform-origin:50% 0}
.rch .cbox .lab{height:22px;padding:0 9px;border-radius:999px;background:var(--tint);color:var(--route2);font:700 11.5px/22px var(--sans,system-ui)}
.rch .caret{width:1.5px;height:14px;margin-left:-6px;background:var(--route);animation:rch-blink 1s steps(1) infinite}
@keyframes rch-blink{50%{opacity:0}}
.rch .crowd{position:absolute;z-index:2;left:0;right:0;top:var(--crowd-top);height:var(--crowd-h);pointer-events:none}
.rch .pw{position:absolute;left:0}
.rch .pe{width:100%;height:100%;will-change:transform;transform-origin:50% 88%}
.rch .hp{position:relative;width:100%;height:100%}
.rch .pw img{display:block;width:100%;height:100%;object-fit:contain;object-position:50% 100%;transition:filter .45s,transform .5s cubic-bezier(.3,1.6,.5,1)}
.rch .ok{position:absolute;left:64%;top:4%;width:24px;height:24px;border-radius:50%;background:var(--route);box-shadow:0 0 0 2.5px #fff,0 6px 12px -4px rgba(var(--ac),.6);display:grid;place-items:center;transform:scale(0);transition:transform .45s cubic-bezier(.3,1.7,.5,1)}
.rch .ok svg{width:13px;height:13px}
.rch .pw.done .ok{transform:scale(1)}
.rch .tip{position:absolute;z-index:4;left:0;top:0;pointer-events:none;will-change:transform}
.rch .tip .cen{top:auto;bottom:0}
.rch .tbox{position:relative;display:flex;align-items:center;gap:8px;height:38px;padding:0 13px 0 7px;border-radius:12px;background:var(--panel);border:1px solid rgba(34,48,31,.08);box-shadow:0 18px 40px -16px rgba(30,40,35,.42),0 2px 6px -2px rgba(30,40,35,.12);font-size:13.5px;font-weight:700;white-space:nowrap;transform:scale(0);transform-origin:50% 100%}
.rch .tbox::after{content:"";position:absolute;left:50%;bottom:-5px;width:9px;height:9px;margin-left:-5px;background:var(--panel);border-right:1px solid rgba(34,48,31,.08);border-bottom:1px solid rgba(34,48,31,.08);transform:rotate(45deg)}
.rch .tbox.reply{font-weight:600}
.rch .tg{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:7px;font-size:12px;font-weight:700}
.rch .tg.caution{color:#6e5108;background:#fbf0c9}
.rch .tg.route{color:#1f5e1a;background:#d9eed3}
.rch .tg.plain{color:#45443f;background:#ecece8}
@media (max-width:900px){
  .rch .links{display:none}
  .rch h1{font-size:60px}
}
@media (max-width:640px){
  .rch{min-height:860px;--hero-top:80px;--beacon-top:452px;--compose-top:522px;--crowd-top:560px;--crowd-h:270px}
  .rch .nav{height:64px}
  .rch .nav .in{padding:0 16px}
  .rch .brand{font-size:22px}
  .rch .acts .ghost{display:none}
  .rch h1{font-size:42px;letter-spacing:-.6px}
  .rch .ph{white-space:normal}
  .rch .lead{font-size:16.5px}
  .rch .ctas{flex-wrap:nowrap;gap:8px;margin-top:20px}
  .rch .ctas .btn{flex:1;padding:0 12px;font-size:15px;min-height:48px}
  .rch .lead{margin-top:14px}
  .rch .tbox,.rch .cbox{font-size:12px}
}
@media (prefers-reduced-motion:reduce){.rch *{animation:none!important;transition:none!important}}
`;

export default function ReciCrowdHero({ data = DEFAULT_DATA, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    const $ = (s) => root.querySelector(s);
    const frozen = !!navigator.webdriver || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const A = frozen ? null : animate;
    let seed = frozen ? 11 : (Math.random() * 1e9) | 0;
    const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

    const fx = $(".fx"), g = fx.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2);
    const crowd = $(".crowd"), beacon = $(".beacon");
    let W = root.clientWidth, H = root.clientHeight, BY = 462, TOP = 556, BH = 360, SC = 1;
    /* las posiciones salen del CSS, así el canvas coincide en escritorio y en celular */
    const size = () => {
      W = root.clientWidth; H = root.clientHeight; fx.width = W * dpr; fx.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      BY = beacon.offsetTop + beacon.offsetHeight / 2; TOP = crowd.offsetTop; BH = crowd.offsetHeight;
      SC = Math.max(0.7, Math.min(1, W / 1240));
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(root);

    const AC = getComputedStyle(root).getPropertyValue("--ac").trim() || "51,134,44", COL = `rgb(${AC})`, al = (o) => `rgba(${AC},${o})`;

    /* la multitud: los vecinos lejanos se ven más claros */
    const P = [];
    crowd.innerHTML = "";
    const fade = (p) => `blur(${Math.max(0, (74 - p.t) * 0.045).toFixed(2)}px) contrast(${(0.36 + 0.3 * p.depth).toFixed(2)}) brightness(${(1 / (0.68 + 0.15 * p.depth)).toFixed(2)})`;
    function place(p, anywhere) {
      p.t = 31 + rnd() * 54; p.depth = (p.t - 31) / 54; p.w = (70 + (p.t - 31.8) * 1.4) * SC; p.h = p.w * 1.9;
      p.dir = rnd() < 0.5 ? 1 : -1; p.speed = 108 / (12 + rnd() * 26); p.x = anywhere ? -4 + rnd() * 108 : p.dir > 0 ? -10 : 110;
      p.v = 1; p.state = "walk"; p.reached = false; p.ph = rnd() * 6.283; p.f = 1.5 + p.speed * 0.22; p.bob = 0; p.px = (p.x / 100) * W;
      p.el.className = "pw"; p.el.style.cssText = `top:${p.t.toFixed(2)}%;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px;z-index:${p.t | 0}`;
      p.img.src = PEEPS[(rnd() * PEEPS.length) | 0]; p.img.style.filter = fade(p); p.img.style.transform = "none";
    }
    const N = W < 640 ? 18 : 40;
    for (let i = 0; i < N; i++) {
      const el = document.createElement("div");
      el.innerHTML = '<div class="pe"><div class="hp"><img alt="" draggable="false" decoding="async"><i class="ok"><svg viewBox="0 0 24 24"><path fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i></div></div>';
      crowd.appendChild(el);
      const p = { el, pe: el.firstChild, hp: el.firstChild.firstChild, img: el.querySelector("img") };
      place(p, true); P.push(p);
    }
    const head = (p) => [p.px, TOP + (BH * p.t) / 100 - p.h / 2 + p.h * 0.14 + p.bob];

    /* hasta tres solicitudes en el aire a la vez */
    const S = [0, 1, 2].map(() => {
      const tip = document.createElement("div"); tip.className = "tip"; tip.innerHTML = '<div class="cen"><div class="tbox"></div></div>'; root.appendChild(tip);
      return { tip, box: tip.querySelector(".tbox"), p: null };
    });
    const btile = $(".btile"), cbox = $(".cbox"), clab = $(".cbox .lab"), ctxt = $(".cbox .txt");
    let comp = null;
    const pop = (el, on) => {
      if (A) A(el, { scale: on ? [0, 1] : [1, 0], opacity: on ? [0, 1] : [1, 0] }, on ? { type: "spring", stiffness: 420, damping: 22 } : { duration: 0.2 });
      else { el.style.transform = `scale(${on ? 1 : 0})`; el.style.opacity = on ? "1" : "0"; }
    };
    const flip = (s) => {
      const d = s.d, set = () => { s.box.className = "tbox reply"; s.box.innerHTML = `<span class="tg ${d.rc}">${d.rtag}</span>${d.reply}`; };
      if (A) A(s.box, { rotateX: [0, 90] }, { duration: 0.14, ease: "easeIn" }).then(() => { set(); A(s.box, { rotateX: [-90, 0] }, { type: "spring", stiffness: 480, damping: 20 }); });
      else set();
    };
    const hop = (p) => { if (A) A(p.hp, { y: [0, -22, 0], scale: [1, 1.05, 1] }, { duration: 0.6, ease: [0.3, 0, 0.3, 1] }); };
    const bump = (k) => { if (A) A(btile, { scale: [1, k, 1] }, { duration: 0.45, ease: [0.3, 0, 0.2, 1] }); };
    const hit = (c) => { if (frozen) return; const e = $("." + c); e.classList.remove("hit"); void e.offsetWidth; e.classList.add("hit"); };

    let side = 1, di = 0, nextAt = 0.6;
    function pick() {
      const act = S.filter((s) => s.p).map((s) => s.p.px), cx = W / 2, gap = Math.min(400, W * 0.6);
      const ok = (p) => {
        if (p.state !== "walk" || p.reached || p.t < 47) return false;
        const f = p.px + ((p.dir * p.speed) / 100) * W * 2.4;
        return p.px > W * 0.2 && p.px < W * 0.8 && f > W * 0.12 && f < W * 0.88 && Math.abs(p.px - cx) > Math.min(120, W * 0.12) && act.every((a) => Math.abs(a - p.px) > gap);
      };
      let c = P.filter(ok); const pref = c.filter((p) => (p.px - cx) * side > 0); if (pref.length) c = pref;
      if (!c.length) return null; side = -side; return c[(rnd() * c.length) | 0];
    }
    function start(now) {
      const s = S.find((s) => !s.p); if (!s) { nextAt = now + 0.2; return; }
      const p = pick(); if (!p) { nextAt = now + 0.3; return; }
      s.p = p; s.d = data[di++ % data.length]; s.t0 = now; s.st = 0; s.ly = 0; nextAt = now + 2.4;
      p.state = "locked"; p.el.style.zIndex = 200; p.img.style.filter = "none"; p.img.style.transform = `scale(1.07)`;
    }
    /* lo que viaja: una bolsa de reciclaje con el símbolo ♻ */
    const bolsa = (x, y, rot, sc) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = 1; g.setLineDash([]); g.shadowColor = al(0.55); g.shadowBlur = 16;
      g.fillStyle = "#fff"; g.strokeStyle = COL; g.lineWidth = 2; g.lineJoin = "round";
      g.beginPath(); g.moveTo(-12, -8); g.lineTo(12, -8); g.lineTo(14, 12); g.quadraticCurveTo(0, 16, -14, 12); g.closePath(); g.fill(); g.shadowBlur = 0; g.stroke();
      g.beginPath(); g.moveTo(-5, -8); g.lineTo(-3, -14); g.lineTo(3, -14); g.lineTo(5, -8); g.stroke();
      g.fillStyle = COL; g.font = "bold 13px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("♻", 0, 3);
      g.restore();
    };

    function drawReach(s, a, now, hx, hy) {
      const p = s.p, P0 = [W / 2, BY], P1 = [(P0[0] + hx) / 2, Math.min(BY, hy) - (26 + Math.abs(hx - P0[0]) * 0.07)];
      const Bz = (u) => { const v = 1 - u; return [v * v * P0[0] + 2 * v * u * P1[0] + u * u * hx, v * v * P0[1] + 2 * v * u * P1[1] + u * u * hy]; };
      const seg = (u0, u1, n) => { g.beginPath(); for (let i = 0; i <= n; i++) { const q = Bz(u0 + ((u1 - u0) * i) / n); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); };
      g.strokeStyle = COL; g.lineCap = "round";
      if (a < 3.75) { /* el aro se fija sobre el vecino */
        const R = p.w * 0.22, k = Math.min(1, a / 0.5), e = 1 - Math.pow(1 - k, 3);
        g.save(); g.translate(hx, hy); g.rotate(now * 1.2); g.globalAlpha = 0.9 * k; g.lineWidth = 2; g.setLineDash([R * 0.5, R * 0.285]); g.beginPath(); g.arc(0, 0, R * (2.2 - 1.2 * e), 0, 6.2832); g.stroke(); g.restore();
      }
      if (a < 6.2) { /* el hilo: punteado mientras apunta, sólido mientras vuelve la respuesta */
        g.save(); g.lineWidth = 1.2;
        if (a < 3.75) { g.globalAlpha = 0.55; g.setLineDash([3, 6]); g.lineDashOffset = -now * 24; seg(0, Math.min(1, a / 0.6), 28); }
        else { g.globalAlpha = 0.35 * Math.min(1, (6.2 - a) / 0.4); seg(0, 1, 28); }
        g.restore();
      }
      if (a >= 2.9 && a < 3.75) { /* la solicitud viaja por el arco */
        const u = ease((a - 2.9) / 0.85); g.save(); g.shadowColor = al(0.8); g.shadowBlur = 14;
        for (let i = 0; i < 14; i++) { const u1 = u - (0.46 * i) / 14, u0 = u - (0.46 * (i + 1)) / 14; if (u1 <= 0) break; const f = 1 - i / 14; g.globalAlpha = f * 0.22; g.lineWidth = 16 * f; seg(Math.max(0, u0), u1, 3); g.globalAlpha = f * 0.95; g.lineWidth = 6 * f + 1; seg(Math.max(0, u0), u1, 3); }
        g.restore(); const q = Bz(u), q2 = Bz(Math.min(1, u + 0.02)), dx = q2[0] - q[0];
        bolsa(q[0], q[1], Math.atan2(q2[1] - q[1], Math.abs(dx) || 1e-6) * (dx >= 0 ? 1 : -1) * 0.4, Math.min(1, (a - 2.9) / 0.15));
      }
      if (a >= 3.75 && a < 4.4) { /* llega */
        const k = (a - 3.75) / 0.65, e = 1 - Math.pow(1 - k, 3); g.save(); g.globalAlpha = 1 - k; g.lineWidth = 2.5; g.beginPath(); g.arc(hx, hy, p.w * 0.16 + e * p.w * 0.28, 0, 6.2832); g.stroke(); g.lineWidth = 2;
        for (let i = 0; i < 10; i++) { const an = (i / 10) * 6.2832 + s.t0, r0 = p.w * 0.26 + e * p.w * 0.2, r1 = r0 + 12 * (1 - k); g.beginPath(); g.moveTo(hx + Math.cos(an) * r0, hy + Math.sin(an) * r0); g.lineTo(hx + Math.cos(an) * r1, hy + Math.sin(an) * r1); g.stroke(); }
        g.restore();
      }
      if (a >= 5.3 && a < 6) { /* la respuesta del reciclador vuelve a Reci */
        const u = 1 - ease((a - 5.3) / 0.7); g.save();
        for (let i = 0; i < 8; i++) { const u0 = u + (0.22 * i) / 8, u1 = u + (0.22 * (i + 1)) / 8; if (u0 >= 1) break; g.globalAlpha = (1 - i / 8) * 0.7; g.lineWidth = 3 * (1 - i / 10); seg(u0, Math.min(1, u1), 3); }
        const q = Bz(u); g.globalAlpha = 1; g.shadowColor = al(0.8); g.shadowBlur = 12; g.fillStyle = COL; g.beginPath(); g.arc(q[0], q[1], 6, 0, 6.2832); g.fill(); g.shadowBlur = 0; g.fillStyle = "#fff"; g.beginPath(); g.arc(q[0], q[1], 2.4, 0, 6.2832); g.fill(); g.restore();
      }
    }

    let mx = 0, tmx = 0;
    const onMove = (e) => { tmx = (e.clientX - root.getBoundingClientRect().left) / W - 0.5; };
    addEventListener("pointermove", onMove);
    function tick(now, dt, draw) {
      mx += (tmx - mx) * Math.min(1, dt * 4);
      for (const p of P) {
        const tv = p.state === "walk" ? 1 : p.state === "locked" ? 0.45 : 0; p.v += (tv - p.v) * Math.min(1, dt * 5);
        p.x += p.dir * p.speed * p.v * dt; if ((p.x > 111 || p.x < -11) && p.state === "walk") place(p, false);
        const sn = Math.sin(now * Math.PI * p.f + p.ph); p.bob = -Math.abs(sn) * (1.5 + 2.5 * p.depth) * p.v; p.px = (p.x / 100) * W - mx * p.depth * W * 0.02;
        if (draw) p.pe.style.transform = `translate3d(${(p.px - p.w / 2).toFixed(1)}px,${(-p.h / 2 + p.bob).toFixed(1)}px,0) rotate(${(sn * 0.7 * p.v).toFixed(2)}deg)`;
      }
      if (now >= nextAt) start(now);
      if (draw) g.clearRect(0, 0, W, H);
      for (const s of S) {
        if (!s.p) continue; const a = now - s.t0, p = s.p, d = s.d;
        if (s.st < 1 && a >= 0.9) { s.st = 1; s.box.className = "tbox"; s.box.innerHTML = `<span class="tg ${d.tc}">${d.tag}</span>${d.signal}`; pop(s.box, true); }
        if (s.st < 2 && a >= 1.8) { s.st = 2; comp = { d, t0: now, n: -1 }; clab.textContent = d.lab; ctxt.textContent = ""; pop(cbox, true); }
        if (s.st < 3 && a >= 2.9) { s.st = 3; if (comp && comp.d === d) { pop(cbox, false); comp = null; } bump(1.16); hit("p1"); }
        if (s.st < 4 && a >= 3.75) { s.st = 4; p.state = "read"; p.reached = true; p.img.style.filter = `drop-shadow(0 0 14px ${al(0.6)})`; hop(p); }
        if (s.st < 5 && a >= 4.45) { s.st = 5; flip(s); hit("p2"); }
        if (s.st < 6 && a >= 6) { s.st = 6; bump(1.1); p.el.classList.add("done"); }
        if (s.st < 7 && a >= 6.7) { s.st = 7; pop(s.box, false); p.state = "walk"; p.el.style.zIndex = p.t | 0; p.img.style.transform = "none"; p.img.style.filter = `drop-shadow(0 0 8px ${al(0.45)})`; }
        if (a >= 7.1) { s.p = null; continue; }
        if (draw) {
          const [hx, hy] = head(p); s.hx = hx; s.ty = hy - p.h * 0.12 - 14;
          let lift = 0; for (const o of S) if (o !== s && o.p && o.t0 < s.t0 && Math.abs(o.hx - hx) < 350 && Math.abs(o.ty - s.ty) < 46) lift = -46;
          s.ly += (lift - s.ly) * Math.min(1, dt * 8);
          /* que la burbuja no se salga de la pantalla en celular */
          const bw = s.box.offsetWidth || 0, cxb = Math.max(bw / 2 + 8, Math.min(W - bw / 2 - 8, hx));
          s.tip.style.transform = `translate(${cxb.toFixed(1)}px,${(s.ty + s.ly).toFixed(1)}px)`; drawReach(s, a, now, hx, hy);
        }
      }
      if (comp) { const L = comp.d.line, n = Math.ceil(Math.min(1, (now - comp.t0) / 0.8) * L.length); if (n !== comp.n) { comp.n = n; ctxt.textContent = L.slice(0, n); } }
    }

    let raf = 0;
    if (frozen) { /* capturas y movimiento reducido: avanza hasta que haya una solicitud en el aire y congela ese cuadro */
      let i = 0; for (; i < 1500; i++) { tick(i / 60, 1 / 60, false); if (i > 420 && S.filter((s) => s.p).length > 1 && S.some((s) => s.p && i / 60 - s.t0 > 3.32 && i / 60 - s.t0 < 3.4)) break; }
      tick(i / 60, 0, true); $(".p1").classList.add("lit");
    } else {
      animate(root.querySelectorAll("h1 .w"), { opacity: [0, 1], y: [28, 0], filter: ["blur(10px)", "blur(0px)"] }, { duration: 0.9, ease: [0.2, 0.7, 0.2, 1], delay: stagger(0.08) });
      animate(root.querySelectorAll(".kick,.lead,.ctas"), { opacity: [0, 1], y: [16, 0] }, { duration: 0.8, ease: [0.2, 0.7, 0.2, 1], delay: stagger(0.1, { startDelay: 0.25 }) });
      animate(btile, { scale: [0, 1] }, { type: "spring", stiffness: 300, damping: 16, delay: 0.6 });
      animate(crowd, { opacity: [0, 1] }, { duration: 0.9 });
      let last = performance.now(), now = 0;
      const loop = (ms) => { const dt = Math.min(0.25, Math.max(0, (ms - last) / 1000)); last = ms; now += dt; tick(now, dt, true); raf = requestAnimationFrame(loop); };
      loop(last);
    }

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("pointermove", onMove);
      S.forEach((s) => s.tip.remove()); crowd.innerHTML = "";
    };
  }, [data]);

  return (
    <div ref={ref} className={`rch ${className}`}>
      <style>{CSS}</style>
      <div className="bg" aria-hidden="true">
        <i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" />
        <div className="dome" />
        <svg className="grain"><filter id="rch-n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves={2} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter="url(#rch-n)" /></svg>
      </div>
      <header className="nav"><div className="in">
        <Link className="brand" to="/"><span className="lg"><MarcaRecci size={40} /></span>ReciApp</Link>
        <nav className="links" aria-label="Principal">
          <a href="#como-funciona">Cómo funciona</a>
          <Link to="/register/reciclador">Soy reciclador</Link>
        </nav>
        <div className="acts"><Link className="btn ghost" to="/login">Iniciar sesión</Link><Link className="btn pri" to="/register">Crear cuenta</Link></div>
      </div></header>
      <main className="hero">
        <span className="kick"><i />Reciclaje con voz, en comunidad</span>
        <h1><span className="ph p1"><span className="w">Recicla</span> <span className="w">desde</span> <span className="w">casa</span></span> <span className="ph p2"><em><span className="w">con</span> <span className="w">tu</span> <span className="w">voz.</span></em></span></h1>
        <p className="lead">Dile a Reci qué tienes y un reciclador formal de Puente Piedra pasa por tu puerta. Sigue el recojo en vivo, gana eco-créditos y suma kilos con tu barrio.</p>
        <div className="ctas"><Link className="btn pri" to="/register">Crear cuenta gratis</Link><Link className="btn" to="/login">Ya tengo cuenta</Link></div>
      </main>
      <div className="crowd" aria-hidden="true" />
      <canvas className="fx" aria-hidden="true" />
      <div className="beacon" aria-hidden="true"><div className="btile"><ReciMascota estado="feliz" size={60} style={{ marginTop: 10 }} /></div></div>
      <div className="compose" aria-hidden="true"><div className="cen"><div className="cbox"><span className="lab" /><span className="txt" /><i className="caret" /></div></div></div>
    </div>
  );
}
