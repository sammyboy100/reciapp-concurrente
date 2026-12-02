// PWA: aviso de instalación (beforeinstallprompt) y estado sin conexión.
import React, { useEffect, useState } from "react";
import { Icon } from "../ui/Primitivos";
import { MarcaRecci } from "../Reci/ReciMascota";
import { leerCola } from "../../lib/colaOffline";

export default function BarraPWA() {
  const [evento, setEvento] = useState(null);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [pendientes, setPendientes] = useState(() => leerCola().length);
  const [oculto, setOculto] = useState(() => { try { return localStorage.getItem("reciapp_pwa_oculto") === "1"; } catch { return false; } });

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setEvento(e); };
    const on = () => setOnline(true), off = () => setOnline(false);
    const onCola = (e) => setPendientes(e.detail?.pendientes ?? leerCola().length);
    window.addEventListener("reciapp:cola", onCola);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("reciapp:cola", onCola); window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  const instalar = async () => { evento.prompt(); await evento.userChoice; setEvento(null); };
  const cerrar = () => { setOculto(true); try { localStorage.setItem("reciapp_pwa_oculto", "1"); } catch { /* sin storage */ } };

  return (
    <>
      {/* Sin conexión: aviso discreto arriba. Todo sigue funcionando; lo que se haga se guarda y se envía solo al volver */}
      {!online && (
        <div style={{ position: "fixed", bottom: 18, left: 0, right: 0, zIndex: 90, display: "flex", justifyContent: "center", padding: "0 12px", pointerEvents: "none" }}>
          <div role="status" className="pop" style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 10, maxWidth: 560, background: "var(--ink)", color: "#fff", borderRadius: 999, padding: "8px 16px 8px 10px", boxShadow: "0 12px 28px -14px rgba(0,0,0,.6)", fontFamily: "var(--sans)", fontSize: 13.5 }}>
            <span style={{ width: 28, height: 28, borderRadius: "50%", background: "oklch(1 0 0 / 0.14)", display: "grid", placeItems: "center", flexShrink: 0 }}><Icon name="wifiOff" size={15} stroke="#fff" /></span>
            <span><strong>Sin conexión.</strong> Puedes seguir usando ReciApp: lo guardamos y lo enviamos solo al volver{pendientes ? ` · ${pendientes} por enviar` : ""}.</span>
          </div>
        </div>
      )}
      {online && pendientes > 0 && (
        <div style={{ position: "fixed", bottom: 18, left: 0, right: 0, zIndex: 90, display: "flex", justifyContent: "center", padding: "0 12px", pointerEvents: "none" }}>
          <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--green)", color: "#fff", borderRadius: 999, padding: "8px 16px", boxShadow: "0 12px 28px -14px rgba(0,0,0,.5)", fontFamily: "var(--sans)", fontWeight: 600, fontSize: 13.5 }}>
            <Icon name="cloudUp" size={16} stroke="#fff" />Volvió la conexión · enviando {pendientes} {pendientes === 1 ? "pendiente" : "pendientes"}…
          </div>
        </div>
      )}
      {evento && !oculto && (
        <div className="pop" style={{ position: "fixed", left: 16, bottom: 18, zIndex: 80, maxWidth: 360, display: "flex", alignItems: "center", gap: 12, background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 20, padding: "12px 14px", boxShadow: "0 1px 2px rgba(34,48,31,.05), 0 12px 28px -20px rgba(34,48,31,.3), 0 20px 40px -20px oklch(0.3 0.05 130 / 0.5)" }}>
          <MarcaRecci size={44} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontFamily: "var(--serif)", fontSize: 17, color: "var(--ink)" }}>Instala ReciApp</p>
            <p style={{ margin: 0, fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--ink-soft)" }}>Ábrela como app, incluso sin señal.</p>
          </div>
          <button type="button" onClick={instalar} style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14, color: "#fff", background: "var(--green)", border: "none", borderRadius: 12, padding: "10px 14px", cursor: "pointer", boxShadow: "0 10px 22px -12px rgba(51,134,44,.55)" }}>Instalar</button>
          <button type="button" aria-label="Ahora no" onClick={cerrar} style={{ border: "none", background: "transparent", cursor: "pointer", padding: 4 }}><Icon name="x" size={16} stroke="var(--ink-soft)" /></button>
        </div>
      )}
    </>
  );
}
