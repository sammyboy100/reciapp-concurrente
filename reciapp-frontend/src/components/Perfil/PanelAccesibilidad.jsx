// Preferencias explícitas (voz, accesibilidad, tono) + transparencia de lo aprendido.
// Vista de panel: cada ajuste es un mosaico que se activa con un toque,
// en vez de una lista larga que hay que recorrer.
import React from "react";
import { Icon } from "../ui/Primitivos";
import { usePerfil } from "../../context/PerfilContext";
import { useFeedback } from "../../context/FeedbackContext";
import { useVoz } from "../../hooks/useVoz";
import { MAT, FRANJAS } from "../../lib/datos";
import { pedirPermiso, notificar, soportaNotificaciones } from "../../lib/notificaciones";

const EMO = { alegria: "Con energía", calma: "Tranquilo", cansancio: "Cansado", ansiedad: "Apurado", frustracion: "Frustrado", tristeza: "Triste" };
const TONO = { amigable: "Amigable", empatico: "Empático", celebratorio: "Festivo", directo: "Directo", calido: "Cálido", formal: "Formal" };

const tarjeta = { background: "#fff", border: "1px solid var(--line)", borderRadius: 22, boxShadow: "var(--sombra)" };

/** Mosaico encendido/apagado: todo el mosaico es el interruptor. */
function Mosaico({ icon, label, desc, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} onClick={() => onChange(!on)} title={desc}
      className="mosaico" style={{
        display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, textAlign: "left", cursor: "pointer",
        minHeight: 128, padding: "14px 14px 12px", borderRadius: 18,
        border: "1px solid " + (on ? "#bfdcb3" : "var(--line)"), background: on ? "var(--green-tint)" : "#fff",
        transition: "background .18s, border-color .18s, transform .12s",
      }}>
      <span style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ width: 38, height: 38, borderRadius: 12, display: "grid", placeItems: "center", background: on ? "var(--green)" : "#f2f6ee", transition: "background .18s" }}>
          <Icon name={icon} size={20} stroke={on ? "#fff" : "var(--ink-soft)"} />
        </span>
        <span aria-hidden="true" style={{ width: 38, height: 22, borderRadius: 999, background: on ? "var(--green)" : "#dfe6d8", position: "relative", transition: "background .18s" }}>
          <span style={{ position: "absolute", top: 3, left: on ? 19 : 3, width: 16, height: 16, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.2)", transition: "left .2s cubic-bezier(.34,1.56,.64,1)" }} />
        </span>
      </span>
      <span>
        <span style={{ display: "block", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--ink)", lineHeight: 1.25 }}>{label}</span>
        <span style={{ display: "block", fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)", marginTop: 2, lineHeight: 1.35 }}>{desc}</span>
      </span>
    </button>
  );
}

/** Mosaico con opciones (tamaño de letra, tono). */
function MosaicoOpciones({ icon, label, valor, opciones, onChange }) {
  return (
    <div style={{ gridColumn: "span 2", border: "1px solid var(--line)", borderRadius: 18, padding: "14px", background: "#fff", minHeight: 128, display: "flex", flexDirection: "column", gap: 12 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 38, height: 38, borderRadius: 12, display: "grid", placeItems: "center", background: "#f2f6ee" }}><Icon name={icon} size={20} stroke="var(--ink-soft)" /></span>
        <span style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--ink)" }}>{label}</span>
      </span>
      <div role="radiogroup" aria-label={label} style={{ display: "grid", gridTemplateColumns: `repeat(${opciones.length}, 1fr)`, gap: 4, background: "#f2f6ee", borderRadius: 12, padding: 4 }}>
        {opciones.map(([id, txt]) => (
          <button key={id} type="button" role="radio" aria-checked={valor === id} onClick={() => onChange(id)} style={{
            fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13, padding: "8px 4px", borderRadius: 9, cursor: "pointer", border: "none",
            background: valor === id ? "#fff" : "transparent", color: valor === id ? "var(--green-deep)" : "var(--ink-soft)",
            boxShadow: valor === id ? "0 1px 3px rgba(34,48,31,.15)" : "none", transition: "background .15s",
          }}>{txt}</button>
        ))}
      </div>
    </div>
  );
}

export default function PanelAccesibilidad() {
  const { perfil, preferir } = usePerfil();
  const { avisar } = useFeedback();
  const p = perfil.preferencias || {};
  const d = perfil.derivado || {};
  const voz = useVoz({ velocidad: d.velocidad_voz || 1 });
  const cambiar = async (c) => { await preferir(c); avisar("Guardado", "exito", 1400); };
  const adaptativa = p.velocidad_voz == null;
  const vel = p.velocidad_voz ?? d.velocidad_voz ?? 1;

  return (
    <section id="preferencias" aria-labelledby="pref-t" style={{ ...tarjeta, padding: "20px 20px 22px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <h2 id="pref-t" style={{ fontFamily: "var(--serif)", fontSize: 26, color: "var(--ink)", margin: 0 }}>Voz y accesibilidad</h2>
        <span style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)" }}>También puedes pedírselo a Reci: «letra más grande», «habla más lento».</span>
      </div>

      <div className="mosaicos" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
        <Mosaico icon="mic" label="Asistente de voz" desc="Micrófono para dictar pedidos" on={p.voz_activada} onChange={(v) => cambiar({ voz_activada: v })} />
        <Mosaico icon="volume" label="Leer en voz alta" desc="Reci lee sus respuestas" on={p.lectura_automatica} onChange={(v) => cambiar({ lectura_automatica: v })} />
        <Mosaico icon="contrast" label="Alto contraste" desc="Textos y bordes más oscuros" on={p.alto_contraste} onChange={(v) => cambiar({ alto_contraste: v })} />
        <Mosaico icon="motion" label="Reducir animaciones" desc="Sin movimientos ni confeti" on={p.reducir_movimiento} onChange={(v) => cambiar({ reducir_movimiento: v })} />
        <Mosaico icon="footprints" label="Modo simple" desc="Paso a paso, frases cortas" on={p.modo_simple} onChange={(v) => cambiar({ modo_simple: v })} />
        {soportaNotificaciones() && (
          <Mosaico icon="bell" label="Notificaciones" desc="Avisos aunque la app esté en segundo plano" on={p.notificaciones}
            onChange={async (v) => {
              if (!v) { cambiar({ notificaciones: false }); return; }
              const permiso = await pedirPermiso();
              if (permiso === "granted") { await cambiar({ notificaciones: true }); notificar("Notificaciones activadas", "Así te avisaremos de tus recojos y salas.", "/perfil"); }
              else avisar("El navegador no dio permiso. Actívalo en la configuración del sitio.", "error", 5000);
            }} />
        )}

        <MosaicoOpciones icon="type" label="Tamaño de letra" valor={p.tamano_fuente} onChange={(v) => cambiar({ tamano_fuente: v })}
          opciones={[["normal", "Normal"], ["grande", "Grande"], ["muy_grande", "Muy grande"]]} />
        <MosaicoOpciones icon="chat" label="Tono de Reci" valor={p.tono_preferido} onChange={(v) => cambiar({ tono_preferido: v })}
          opciones={[["auto", "Auto"], ["amigable", "Amigable"], ["formal", "Formal"], ["celebratorio", "Festivo"]]} />

        <div style={{ gridColumn: "span 2", border: "1px solid var(--line)", borderRadius: 18, padding: "14px", background: "#fff", minHeight: 128, display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, display: "grid", placeItems: "center", background: "#f2f6ee" }}><Icon name="gauge" size={20} stroke="var(--ink-soft)" /></span>
            <span style={{ flex: 1, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--ink)" }}>Velocidad de voz</span>
            <span style={{ fontFamily: "var(--serif)", fontSize: 22, color: "var(--green-deep)" }}>{Number(vel).toFixed(2)}×</span>
          </span>
          <input type="range" min="0.6" max="1.4" step="0.05" value={vel} aria-label="Velocidad de voz"
            onChange={(e) => preferir({ velocidad_voz: parseFloat(e.target.value) })} style={{ width: "100%", accentColor: "var(--green)" }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 7, fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", cursor: "pointer" }}>
              <input type="checkbox" checked={adaptativa} onChange={(e) => cambiar(e.target.checked ? { usar_velocidad_adaptativa: true } : { velocidad_voz: d.velocidad_voz || 1 })} style={{ accentColor: "var(--green)", width: 17, height: 17 }} />
              Adaptativa a tu ritmo
            </label>
            <button type="button" onClick={() => voz.hablar(`Hola, así sueno a esta velocidad. Tono ${TONO[d.tono_asistente] || "amigable"}.`)}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--sans)", fontWeight: 700, fontSize: 13, color: "var(--green-deep)", background: "var(--green-tint)", border: "1px solid #cfe6c6", borderRadius: 10, padding: "6px 11px", cursor: "pointer" }}>
              <Icon name="volume" size={15} stroke="var(--green-deep)" />Probar
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Lo que la app aprendió del usuario, como indicadores. */
export function LoAprendido() {
  const { perfil } = usePerfil();
  const d = perfil.derivado || {};
  const ap = perfil.aprendido || {};
  const datos = [
    [d.material_frecuente ? MAT[d.material_frecuente]?.icon : "recycle", "Material habitual", d.material_frecuente ? MAT[d.material_frecuente]?.label : "Aún no"],
    ["clock", "Franja preferida", FRANJAS.find((f) => f.id === d.franja_preferida)?.label || "Aún no"],
    ["activity", "Tu ritmo", { rapido: "Rápido", normal: "Normal", pausado: "Pausado" }[d.ritmo] || "Normal"],
    ["hand", "Canal favorito", { voz: "Voz", texto: "Texto", tactil: "Táctil" }[d.canal_preferido] || "Táctil"],
    ["smile", "Cómo te sientes", EMO[d.emocion_actual] || "Sin dato"],
    ["chat", "Tono de Reci", TONO[d.tono_asistente] || "Amigable"],
    ["footprints", "Nivel de guía", { guiado: "Paso a paso", estandar: "Estándar", experto: "Experto" }[d.nivel_guia] || "Estándar"],
    ["sparkles", "Interacciones", ap.interacciones ?? 0],
  ];
  return (
    <section aria-labelledby="apr-t" style={{ ...tarjeta, padding: "18px 20px 20px" }}>
      <h2 id="apr-t" style={{ fontFamily: "var(--serif)", fontSize: 22, color: "var(--ink)", margin: 0 }}>Lo que ReciApp aprendió de ti</h2>
      <p style={{ fontFamily: "var(--sans)", fontSize: 13, color: "var(--ink-soft)", margin: "4px 0 14px" }}>Se actualiza con cada uso para ahorrarte pasos. Puedes cambiarlo en tus ajustes.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
        {datos.map(([icon, k, v]) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 10, background: "#f6f8f1", borderRadius: 14, padding: "10px 12px" }}>
            <Icon name={icon} size={19} stroke="var(--green-deep)" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: "var(--sans)", fontSize: 12, color: "var(--ink-soft)" }}>{k}</div>
              <div style={{ fontFamily: "var(--sans)", fontSize: 14.5, fontWeight: 700, color: "var(--ink)" }}>{v}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
