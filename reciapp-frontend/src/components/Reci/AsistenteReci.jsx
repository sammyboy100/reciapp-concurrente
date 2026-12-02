// ============================================================
// Asistente "Reci": interfaz de voz + LLM, disponible en toda la app.
// - Dictado (STT) y lectura en voz alta (TTS) con velocidad adaptativa.
// - Texto como alternativa equivalente (personas sordas / sin micrófono).
// - El tono y la expresión de Reci cambian según la emoción detectada.
// Ábrelo desde cualquier parte con:  window.dispatchEvent(new CustomEvent("reci:abrir", { detail: { mensaje } }))
// ============================================================
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon, PrimaryButton, GhostButton } from "../ui/Primitivos";
import ReciMascota, { expresionPara } from "./ReciMascota";
import NuevaSolicitudModal from "../NuevaSolicitud/NuevaSolicitudModal";
import { useAuth } from "../../context/AuthContext";
import { usePerfil } from "../../context/PerfilContext";
import { useFeedback } from "../../context/FeedbackContext";
import { useVoz, mensajeErrorVoz } from "../../hooks/useVoz";
import { useConfetti } from "../ui/useConfetti";
import { chatAsistente } from "../../api/asistente";
import { enviarOEncolar, esErrorDeRed } from "../../lib/colaOffline";
import { responderSinConexion } from "../../lib/reciSinConexion";
import { getMe } from "../../api/users";
import { MAT, FRANJAS } from "../../lib/datos";

const TONO_LABEL = { amigable: "Amigable", empatico: "Empático", celebratorio: "Festivo", directo: "Directo", calido: "Cálido", formal: "Formal" };
const DIA_LABEL = (d) => (d === 0 ? "Hoy" : d === 1 ? "Mañana" : d === 2 ? "Pasado mañana" : `En ${d} días`);

function saludoInicial(nombre, derivado, rol) {
  if (derivado?.emocion_actual === "frustracion")
    return `Hola, ${nombre}. Noté que algo no salió bien hace un rato. Dime con tus palabras qué necesitas y lo hacemos juntos.`;
  if (rol === "reciclador") return `¡Hola, ${nombre}! Puedo mostrarte tus pedidos y aceptarlos por ti. Prueba: «¿qué pedidos tengo?» o «acepta el primero».`;
  const mat = derivado?.material_frecuente ? MAT[derivado.material_frecuente]?.label.toLowerCase() : null;
  return mat
    ? `¡Hola, ${nombre}! ¿Reciclamos ${mat} otra vez? Dime, por ejemplo: «3 kilos de ${mat} mañana».`
    : `¡Hola, ${nombre}! Soy Reci. Dime qué quieres reciclar y cuándo, y yo lo programo.`;
}

function TarjetaBorrador({ b, auto = [], onConfirmar, onEditar, cargando }) {
  const franja = FRANJAS.find((f) => f.id === b.franja_horaria);
  const Fila = ({ icon, label, valor, aprendido }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "var(--sans)", fontSize: 14 }}>
      <Icon name={icon} size={16} stroke="var(--green-deep)" />
      <span style={{ color: "var(--ink-soft)", width: 74, flexShrink: 0 }}>{label}</span>
      <span style={{ fontWeight: 700, color: "var(--ink)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{valor}</span>
      {aprendido && <span title="Lo aprendí de tus solicitudes anteriores" style={{ fontSize: 10.5, fontWeight: 700, color: "var(--green-deep)", background: "color-mix(in oklch, var(--green) 16%, transparent)", borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>✨ de tu perfil</span>}
    </div>
  );
  return (
    <div className="pop" style={{ background: "var(--cream)", border: "1.5px solid var(--green-soft)", borderRadius: 18, padding: 16, marginTop: 8 }}>
      <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
        {(b.tipos || []).map((t) => (
          <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: MAT[t]?.color, color: "#fff", borderRadius: 999, padding: "5px 11px 5px 7px", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13 }}>
            <Icon name={MAT[t]?.icon} size={14} stroke="#fff" />{MAT[t]?.label}
          </span>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Fila icon="weight" label="Cantidad" valor={`${b.cantidad_kg} kg aprox.`} />
        <Fila icon="calendar" label="Cuándo" valor={`${DIA_LABEL(b.dia_offset ?? 1)} · ${franja?.label || "—"}`} aprendido={auto.includes("franja_horaria")} />
        <Fila icon="pin" label="Dónde" valor={b.direccion || "Falta marcar en el mapa"} aprendido={auto.includes("direccion")} />
      </div>
      <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
        <PrimaryButton type="button" size="sm" loading={cargando} onClick={onConfirmar}><Icon name="check" size={17} stroke="#fff" />{b.latitud ? "Confirmar" : "Elegir punto"}</PrimaryButton>
        <GhostButton onClick={onEditar}><Icon name="edit" size={16} stroke="var(--ink-soft)" />Editar</GhostButton>
      </div>
    </div>
  );
}

// Pedidos que Reci muestra en el chat, con botones que le dan la orden a Reci
const COLOR_ESTADO = { pendiente: "var(--yellow)", asignada: "var(--blue)", en_camino: "var(--green-deep)", pendiente_confirmacion: "var(--orange)", completada: "var(--green)", cancelada: "var(--pink)" };
function ListaPedidos({ items, rol, onOrden, deshabilitado, conBotones = true }) {
  return (
    <div className="pop" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
      {items.map((s, k) => {
        // Solo la lista más reciente tiene botones: las anteriores pueden estar desactualizadas
        // [etiqueta, intención, principal]; el id viaja oculto en la memoria, nunca se muestra
        const botones = !conBotones ? [] : rol === "reciclador"
          ? (s.estado === "pendiente" ? [["Tomar", "aceptar_pedido", true]]
            : s.estado === "asignada" ? [["Aceptar", "aceptar_pedido", true], ["Rechazar", "rechazar_pedido", false]] : [])
          : (s.estado === "pendiente_confirmacion" ? [["Ya me recogieron", "confirmar_entrega", true]]
            : ["pendiente", "asignada"].includes(s.estado) ? [["Cancelar", "cancelar_solicitud", false]] : []);
        const desc = `${s.cantidad_kg} kg de ${(MAT[s.tipo_residuo]?.label || s.tipo_residuo).toLowerCase()}`;
        return (
          <div key={s.id} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 16, padding: "11px 12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <span style={{ width: 30, height: 30, borderRadius: 9, background: MAT[s.tipo_residuo]?.color || "var(--green)", display: "grid", placeItems: "center", flexShrink: 0 }}>
                <Icon name={MAT[s.tipo_residuo]?.icon || "recycle"} size={15} stroke="#fff" />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>
                  <span style={{ color: "var(--ink-soft)", fontWeight: 600 }}>{k + 1}. </span>{desc}
                </div>
                <div style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.cuando} · {s.direccion}</div>
              </div>
              <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 11, color: "#fff", background: COLOR_ESTADO[s.estado] || "var(--ink-soft)", borderRadius: 999, padding: "3px 8px", whiteSpace: "nowrap" }}>{s.estado_texto}</span>
            </div>
            {botones.length > 0 && (
              <div style={{ display: "flex", gap: 7, marginTop: 9 }}>
                {botones.map(([label, intencion, principal]) => (
                  <button key={label} type="button" disabled={deshabilitado} onClick={() => onOrden(`${label}: ${desc}`, { intencion, id: s.id })} style={{
                    flex: 1, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13.5, borderRadius: 11, padding: "8px 10px", cursor: deshabilitado ? "default" : "pointer",
                    border: principal ? "none" : "1px solid var(--line)", background: principal ? "var(--green)" : "#fff", color: principal ? "#fff" : "var(--ink)",
                  }}>{label}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TarjetaCodigo({ canje }) {
  return (
    <div className="pop" style={{ marginTop: 8, background: "var(--green-tint)", border: "1px solid #cfe6c6", borderRadius: 16, padding: "12px 14px", textAlign: "center" }}>
      <div style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", fontWeight: 600 }}>{canje.recompensa}</div>
      <div style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, fontSize: 22, letterSpacing: 2, color: "var(--green-deep)", marginTop: 2 }}>{canje.codigo}</div>
    </div>
  );
}

function TarjetaImpacto({ imp }) {
  return (
    <div className="pop" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 8 }}>
      {[[imp.kg_total, "kg", "reciclados"], [imp.co2_evitado_kg, "kg", "CO₂ evitado"], [imp.arboles_equivalentes, "", "árboles/año"]].map(([v, u, l]) => (
        <div key={l} style={{ background: "var(--cream)", border: "1.5px solid var(--line)", borderRadius: 14, padding: "10px 8px", textAlign: "center" }}>
          <div style={{ fontFamily: "var(--serif)", fontSize: 24, color: "var(--green-deep)", lineHeight: 1 }}>{v}<span style={{ fontSize: 13 }}> {u}</span></div>
          <div style={{ fontFamily: "var(--sans)", fontSize: 11.5, color: "var(--ink-soft)", marginTop: 3 }}>{l}</div>
        </div>
      ))}
    </div>
  );
}

export default function AsistenteReci() {
  const { user, login } = useAuth();
  const { perfil, refrescar, registrar } = usePerfil();
  const { avisar } = useFeedback();
  const { burst } = useConfetti();
  const navigate = useNavigate();
  const pref = perfil.preferencias || {};
  const der = perfil.derivado || {};
  const voz = useVoz({ velocidad: der.velocidad_voz || 1 });

  const [abierto, setAbierto] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [tono, setTono] = useState(der.tono_asistente || "amigable");
  const [borrador, setBorrador] = useState(null);
  const [proveedor, setProveedor] = useState(null);
  const [sugerencias, setSugerencias] = useState([]);
  const [celebrar, setCelebrar] = useState(false);
  const [creando, setCreando] = useState(false);
  const [modal, setModal] = useState(null);           // datos iniciales para NuevaSolicitudModal
  const [memoria, setMemoria] = useState({});         // lo que Reci recuerda entre turnos: última lista, foco, orden por confirmar
  const inicioRef = useRef(null);
  const listaRef = useRef(null);
  const nombre = user?.nombre?.split(" ")[0] || "vecino";
  const vozActiva = pref.voz_activada !== false;

  // Mensaje de bienvenida personalizado al abrir
  useEffect(() => {
    if (!abierto || msgs.length) return;
    inicioRef.current = Date.now();
    const saludo = saludoInicial(nombre, der, user?.rol);
    setMsgs([{ rol: "assistant", texto: saludo }]);
    setTono(der.tono_asistente || "amigable");
    setSugerencias(user?.rol === "reciclador"
      ? ["¿Qué pedidos tengo?", "¿Hay pedidos nuevos?", "¿Cuánto he ganado?"]
      : ["Reciclar plástico mañana", "Mis solicitudes", "¿Cuántos créditos tengo?", "¿Dónde está mi reciclador?"]);
    if (pref.lectura_automatica) voz.hablar(saludo);
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { listaRef.current?.scrollTo({ top: 1e6, behavior: "smooth" }); }, [msgs, pensando, voz.parcial]);

  const crearDesdeBorrador = useCallback(async (b, canal = "voz") => {
    if (!b?.latitud || !b?.longitud || !b?.direccion) {
      // Falta el punto en el mapa: abrir el asistente táctil en el paso de dirección
      setModal({ b, paso: 3 });
      return;
    }
    setCreando(true);
    try {
      const f = new Date(); f.setDate(f.getDate() + (b.dia_offset ?? 1));
      const r = await enviarOEncolar("solicitud", {
        tipo_residuo: b.tipos[0], cantidad_kg: b.cantidad_kg, fecha_recoleccion: f.toISOString().split("T")[0],
        franja_horaria: b.franja_horaria || "manana", direccion: b.direccion, latitud: b.latitud, longitud: b.longitud,
        canal, duracion_seg: inicioRef.current ? Math.round((Date.now() - inicioRef.current) / 1000) : null,
      }, `Recojo de ${b.cantidad_kg} kg`);
      // Si no había red, el recojo quedó guardado y se envía solo cuando vuelva (lib/colaOffline.js)
      setBorrador(null);
      setCelebrar(true);
      burst();
      const fin = r.encolada
        ? `¡Listo, ${nombre}! Estás sin conexión, así que guardé tu recojo en el celular. Lo envío solito apenas vuelva el internet 💚`
        : `¡Listo, ${nombre}! Tu recojo quedó programado. Gracias por reciclar 💚`;
      setMsgs((m) => [...m, { rol: "assistant", texto: fin }]);
      avisar("Solicitud creada", "exito");
      if (pref.lectura_automatica || canal === "voz") voz.hablar(fin);
      if (!r.encolada) refrescar();
      setTimeout(() => setCelebrar(false), 3200);
    } catch {
      registrar("error", { contexto: "crear_por_voz" });
      setMsgs((m) => [...m, { rol: "assistant", texto: "Uy, no pude registrarla. Probemos completando el formulario, ya lo dejé casi listo." }]);
      setModal({ b, paso: 3 });
    } finally {
      setCreando(false);
    }
  }, [avisar, burst, nombre, pref.lectura_automatica, refrescar, registrar, voz]);

  const ejecutarAccion = useCallback((r, canal) => {
    const a = r.accion || {};
    if (a.tipo === "navegar") {
      setTimeout(() => { navigate(a.ruta); setAbierto(false); }, 900);
    } else if (a.tipo === "aplicar_preferencias") {
      refrescar();
      avisar("Preferencias actualizadas", "exito");
    } else if (a.tipo === "crear_solicitud") {
      crearDesdeBorrador(a.borrador, canal);
    } else if (a.tipo === "cancelar_borrador") {
      setBorrador(null);
    } else if (a.tipo === "solicitud_actualizada" || a.tipo === "canje_hecho") {
      // Reci ejecutó una orden: las pantallas abiertas recargan sus listas
      window.dispatchEvent(new CustomEvent("reci:solicitudes", { detail: a.solicitud || null }));
      window.dispatchEvent(new Event("reci:notificaciones"));
      if (a.celebrar) { setCelebrar(true); burst(); setTimeout(() => setCelebrar(false), 3200); }
      if (a.refrescar_usuario) getMe().then(login).catch(() => {});
    }
  }, [avisar, burst, crearDesdeBorrador, login, navigate, refrescar]);

  // forzar: { intencion, id } cuando la orden viene de un botón de una tarjeta (sin mostrar el id)
  const enviar = useCallback(async (mensaje, canal = "texto", forzar = null) => {
    const limpio = (mensaje || "").trim();
    if (!limpio) return;
    const historial = msgs.slice(-6).map((m) => ({ rol: m.rol, texto: m.texto }));
    setMsgs((m) => [...m, { rol: "user", texto: limpio, canal }]);
    setTexto("");
    setPensando(true);
    try {
      const r = await chatAsistente({ mensaje: limpio, canal, historial, borrador, contexto: forzar ? { ...memoria, forzar } : memoria });
      setMemoria(r.contexto || {});
      setTono(r.tono);
      setProveedor(r.proveedor + (r.uso_respaldo ? " (respaldo)" : ""));
      setSugerencias(r.sugerencias || []);
      setBorrador(r.borrador && (r.accion?.tipo === "confirmar_solicitud" || r.accion?.tipo === "preguntar") ? r.borrador : (r.accion?.tipo === "crear_solicitud" ? null : borrador));
      setMsgs((m) => [...m, { rol: "assistant", texto: r.respuesta, accion: r.accion, emocion: r.emocion_detectada }]);
      if (r.emocion_detectada === "frustracion") refrescar();
      if (pref.lectura_automatica || canal === "voz") voz.hablar(r.respuesta, { velocidad: r.velocidad_voz });
      ejecutarAccion(r, canal);
    } catch (err) {
      if (esErrorDeRed(err)) {
        // Sin red: Reci sigue respondiendo en el teléfono y el pedido se guarda para enviarse solo
        const r = responderSinConexion(limpio, borrador, perfil);
        setSugerencias(r.sugerencias);
        setBorrador(r.accion.tipo === "crear_solicitud" || r.accion.tipo === "cancelar_borrador" ? null : r.borrador);
        if (r.respuesta) {
          setMsgs((m) => [...m, { rol: "assistant", texto: r.respuesta, accion: r.accion }]);
          if (pref.lectura_automatica || canal === "voz") voz.hablar(r.respuesta);
        }
        if (r.accion.tipo === "crear_solicitud") crearDesdeBorrador(r.accion.borrador, canal);
      } else {
        registrar("error", { contexto: "asistente" });
        setMsgs((m) => [...m, { rol: "assistant", texto: "Uy, algo salió mal de mi lado. Vuelve a intentarlo en un momento o usa los botones de la app." }]);
      }
    } finally {
      setPensando(false);
    }
  }, [borrador, crearDesdeBorrador, ejecutarAccion, memoria, msgs, perfil, pref.lectura_automatica, refrescar, registrar, voz]);

  const dictar = async () => {
    if (voz.escuchando) { voz.detener(); return; }
    const dicho = await voz.escuchar();
    if (dicho) enviar(dicho, "voz");
  };
  // Si el dictado falla, Reci explica por qué y qué hacer (en vez de quedarse callado)
  useEffect(() => {
    if (!voz.error || !abierto) return;
    setMsgs((m) => [...m, { rol: "assistant", texto: mensajeErrorVoz(voz.error) }]);
  }, [voz.error]); // eslint-disable-line react-hooks/exhaustive-deps

  // Atajo del ícono instalado (manifest → /ciudadano?reci=1)
  useEffect(() => {
    if (user && new URLSearchParams(window.location.search).has("reci")) setAbierto(true);
  }, [user]);

  // Abrir desde cualquier pantalla
  useEffect(() => {
    const h = (e) => { setAbierto(true); if (e.detail?.mensaje) setTimeout(() => enviar(e.detail.mensaje, e.detail.canal || "texto"), 350); };
    window.addEventListener("reci:abrir", h);
    return () => window.removeEventListener("reci:abrir", h);
  }, [enviar]);

  if (!user || user.rol === "admin") return null;

  const expresion = expresionPara({ escuchando: voz.escuchando, hablando: voz.hablando, pensando, tono, celebrar });

  return (
    <>
      {!abierto && (
        <button type="button" className="reci-fab" onClick={() => setAbierto(true)} aria-label="Hablar con Reci, tu asistente de voz"
          style={{ position: "fixed", right: "max(16px, env(safe-area-inset-right))", bottom: "max(18px, env(safe-area-inset-bottom))", zIndex: 90, display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,.92)", backdropFilter: "blur(10px)", border: "1px solid rgba(34,48,31,.1)", borderRadius: 999, padding: "6px 18px 6px 6px", cursor: "pointer", boxShadow: "0 10px 22px -12px rgba(51,134,44,.55), 0 18px 30px -14px oklch(0.3 0.06 140 / 0.5)" }}>
          <span style={{ width: 50, height: 50, borderRadius: "50%", background: "var(--green-tint)", display: "grid", placeItems: "center", overflow: "hidden" }}><ReciMascota estado={der.emocion_actual === "frustracion" ? "empatico" : "feliz"} size={48} style={{ marginTop: 8 }} /></span>
          <span className="reci-fab-label" style={{ textAlign: "left", lineHeight: 1.1 }}>
            <span style={{ display: "block", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 15.5, color: "var(--ink)" }}>Habla con Reci</span>
            <span style={{ display: "block", fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}>{vozActiva && voz.soportaSTT ? "Toca y dicta 🎙️" : "Escríbele ✍️"}</span>
          </span>
        </button>
      )}

      {abierto && (
        <div className="ov-anim" onClick={() => setAbierto(false)} style={{ position: "fixed", inset: 0, zIndex: 95, background: "oklch(0.2 0.02 140 / 0.35)", backdropFilter: "blur(2px)", display: "flex", alignItems: "flex-end", justifyContent: "flex-end", padding: "0 max(0px, env(safe-area-inset-right)) 0 0" }}>
          <section role="dialog" aria-label="Asistente Reci" onClick={(e) => e.stopPropagation()} className="sheet-anim reci-sheet"
            style={{ width: "min(440px, 100%)", height: "min(720px, 100dvh)", display: "flex", flexDirection: "column", background: "var(--cream-card)", borderRadius: "26px 26px 0 0", boxShadow: "0 -10px 50px -10px oklch(0.2 0.04 130 / 0.4)", overflow: "hidden", marginRight: "clamp(0px, 2vw, 24px)" }}>
            {/* cabecera */}
            <header style={{ position: "relative", overflow: "hidden", background: "linear-gradient(180deg, #e9f4e4, #f6f8f1)", borderBottom: "1px solid var(--line)", padding: "14px 18px 12px", display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 68, height: 68, borderRadius: "50%", background: "#fff", boxShadow: "0 0 0 5px rgba(255,255,255,.7), 0 0 0 7px rgba(51,134,44,.2)", display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0 }}><ReciMascota estado={expresion} size={60} nivel={voz.nivel} style={{ marginTop: 10 }} /></span>
              <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
                <h2 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 28, color: "var(--ink)", margin: 0, lineHeight: 1 }}>Reci</h2>
                <div style={{ display: "flex", gap: 6, marginTop: 7, flexWrap: "wrap" }}>
                  <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 11, letterSpacing: 0.5, textTransform: "uppercase", color: "var(--green-deep)", background: "#fff", border: "1px solid #cfe6c6", borderRadius: 999, padding: "3px 9px" }}>Tono · {TONO_LABEL[tono] || tono}</span>
                  {proveedor && <span title="Proveedor de lenguaje activo (capa de abstracción LLM)" style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 11, color: "#fff", background: "var(--green-deep)", borderRadius: 999, padding: "3px 9px" }}>LLM · {proveedor}</span>}
                </div>
              </div>
              <button type="button" onClick={() => { voz.callar(); setAbierto(false); }} aria-label="Cerrar asistente" style={{ position: "relative", width: 40, height: 40, borderRadius: "50%", border: "none", background: "#fff", boxShadow: "inset 0 0 0 1px rgba(34,48,31,.12)", cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="x" size={20} stroke="var(--ink)" /></button>
            </header>

            {/* conversación */}
            <div ref={listaRef} className="no-bar" aria-live="polite" style={{ flex: 1, overflowY: "auto", padding: "16px 16px 8px", display: "flex", flexDirection: "column", gap: 10 }}>
              {msgs.map((m, i) => (
                <div key={i} className="msg-in" style={{ alignSelf: m.rol === "user" ? "flex-end" : "flex-start", maxWidth: "88%" }}>
                  <div style={{
                    background: m.rol === "user" ? "var(--green)" : "#f2f6ee", color: m.rol === "user" ? "#fff" : "var(--ink)",
                    border: m.rol === "user" ? "none" : "1px solid var(--line)", borderRadius: m.rol === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                    padding: "10px 14px", fontFamily: "var(--sans)", fontSize: 15, lineHeight: 1.45, boxShadow: m.rol === "user" ? "0 10px 22px -12px rgba(51,134,44,.55)" : "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3)",
                  }}>
                    {m.canal === "voz" && <span aria-label="dictado" style={{ marginRight: 6 }}>🎙️</span>}
                    {m.texto}
                  </div>
                  {m.rol === "assistant" && voz.soportaTTS && i > 0 && (
                    <button type="button" onClick={() => voz.hablar(m.texto)} aria-label="Escuchar este mensaje" style={{ marginTop: 4, border: "none", background: "transparent", color: "var(--ink-soft)", fontFamily: "var(--sans)", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: "2px 4px" }}>🔊 Escuchar</button>
                  )}
                  {m.accion?.tipo === "confirmar_solicitud" && borrador && i === msgs.length - 1 && (
                    <TarjetaBorrador b={borrador} auto={m.accion.autocompletado} cargando={creando}
                      onConfirmar={() => crearDesdeBorrador(borrador, "voz")} onEditar={() => setModal({ b: borrador, paso: 0 })} />
                  )}
                  {m.accion?.tipo === "mostrar_impacto" && <TarjetaImpacto imp={m.accion.impacto} />}
                  {m.accion?.tipo === "lista_solicitudes" && m.accion.items?.length > 0 && (
                    <ListaPedidos items={m.accion.items} rol={m.accion.rol} deshabilitado={pensando} conBotones={i === msgs.length - 1} onOrden={(o, forzar) => enviar(o, "texto", forzar)} />
                  )}
                  {m.accion?.tipo === "canje_hecho" && <TarjetaCodigo canje={m.accion.canje} />}
                  {m.accion?.tipo === "pedir_confirmacion" && i === msgs.length - 1 && !pensando && (
                    <div className="pop" style={{ display: "flex", gap: 8, marginTop: 8 }}>
                      <PrimaryButton type="button" size="sm" onClick={() => enviar("Sí", "texto")}>Sí, hazlo</PrimaryButton>
                      <GhostButton onClick={() => enviar("No", "texto")}>No</GhostButton>
                    </div>
                  )}
                  {m.accion?.ruta && ["solicitud_actualizada", "ganancias", "ninguna"].includes(m.accion.tipo) && (
                    <button type="button" onClick={() => { navigate(m.accion.ruta); setAbierto(false); }} style={{ marginTop: 6, border: "none", background: "transparent", color: "var(--green-deep)", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13.5, cursor: "pointer", padding: "2px 4px" }}>
                      {m.accion.ruta === "/reciclador" ? "Ver la ruta" : m.accion.ruta === "/reciclador/ganancias" ? "Ver el detalle" : m.accion.ruta === "/ciudadano/canje" ? "Ver recompensas" : m.accion.ruta === "/ciudadano/centros" ? "Ver centros de acopio" : "Abrir"} →
                    </button>
                  )}
                </div>
              ))}
              {pensando && (
                <div className="msg-in" style={{ alignSelf: "flex-start", background: "var(--cream)", border: "1.5px solid var(--line)", borderRadius: "18px 18px 18px 4px", padding: "12px 16px", display: "flex", gap: 5 }} aria-label="Reci está pensando">
                  {[0, 1, 2].map((d) => <span key={d} className="typing-dot" style={{ animationDelay: d * 0.15 + "s" }} />)}
                </div>
              )}
              {voz.escuchando && (
                <div style={{ alignSelf: "flex-end", maxWidth: "88%", fontFamily: "var(--sans)", fontSize: 15, fontStyle: "italic", color: "var(--ink-soft)", padding: "6px 10px" }}>
                  {voz.parcial || "Te escucho…"}
                </div>
              )}
            </div>

            {/* sugerencias */}
            {sugerencias.length > 0 && !voz.escuchando && (
              <div className="no-bar" style={{ display: "flex", gap: 7, overflowX: "auto", padding: "4px 16px 10px" }}>
                {sugerencias.map((s) => (
                  <button key={s} type="button" onClick={() => enviar(s, "texto")} style={{ flexShrink: 0, fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13.5, color: "var(--green-deep)", background: "var(--cream)", border: "1.5px solid var(--green-soft)", borderRadius: 999, padding: "7px 13px", cursor: "pointer" }}>{s}</button>
                ))}
              </div>
            )}

            {/* entrada */}
            <form onSubmit={(e) => { e.preventDefault(); enviar(texto, "texto"); }} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px max(14px, env(safe-area-inset-bottom))", borderTop: "1px solid var(--line)", background: "var(--cream-card)" }}>
              {vozActiva && voz.soportaSTT && (
                <button type="button" onClick={dictar} aria-label={voz.escuchando ? "Detener dictado" : "Dictar mensaje"} aria-pressed={voz.escuchando}
                  className={voz.escuchando ? "mic-on" : ""}
                  style={{ position: "relative", width: 58, height: 58, borderRadius: "50%", border: "none", cursor: "pointer", flexShrink: 0, display: "grid", placeItems: "center",
                    background: voz.escuchando ? "var(--pink)" : "var(--green)", boxShadow: `0 4px 0 ${voz.escuchando ? "oklch(0.6 0.16 8)" : "var(--green-deep)"}`,
                    transform: `scale(${1 + voz.nivel * 0.12})`, transition: "transform .08s, background .2s" }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {voz.escuchando ? <rect x="7" y="7" width="10" height="10" rx="2" fill="#fff" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></>}
                  </svg>
                </button>
              )}
              <label style={{ flex: 1, minWidth: 0 }}>
                <span className="sr-only">Escribe tu mensaje</span>
                <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={voz.escuchando ? "Escuchando…" : "Escribe o dicta tu pedido…"}
                  style={{ width: "100%", fontFamily: "var(--sans)", fontSize: 15.5, color: "var(--ink)", background: "#fff", border: "1.5px solid var(--line)", borderRadius: 999, padding: "13px 16px", outline: "none" }} />
              </label>
              <button type="submit" aria-label="Enviar" disabled={!texto.trim()} style={{ width: 46, height: 46, borderRadius: "50%", border: "none", background: texto.trim() ? "var(--green-deep)" : "var(--line)", cursor: texto.trim() ? "pointer" : "default", display: "grid", placeItems: "center", flexShrink: 0 }}>
                <Icon name="arrowRight" size={20} stroke="#fff" sw={2.4} />
              </button>
            </form>
          </section>
        </div>
      )}

      <NuevaSolicitudModal open={!!modal} onClose={() => setModal(null)} canal="voz"
        inicial={modal ? {
          paso: modal.paso,
          data: { tipos: modal.b.tipos || [], kg: Math.round(modal.b.cantidad_kg || 5), dia: modal.b.dia_offset ?? 1, franja: modal.b.franja_horaria || "manana",
            direccion: modal.b.direccion || "", lat: modal.b.latitud ?? null, lon: modal.b.longitud ?? null },
        } : null}
        onSubmit={() => { setModal(null); setBorrador(null); navigate("/ciudadano/solicitudes"); setAbierto(false); }} />
    </>
  );
}
