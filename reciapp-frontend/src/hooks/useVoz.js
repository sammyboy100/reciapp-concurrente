import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Interfaz de voz del navegador (Web Speech API):
 *  - escuchar(): reconocimiento de voz (STT) en es-PE con resultados parciales.
 *  - hablar(texto): síntesis de voz (TTS) con la velocidad del perfil adaptativo.
 * Si el navegador no soporta STT (Firefox), `soportaSTT` es false y la UI
 * ofrece el campo de texto como alternativa equivalente.
 */
const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

function elegirVoz() {
  const voces = window.speechSynthesis?.getVoices?.() || [];
  return (
    voces.find((v) => v.lang === "es-PE") ||
    voces.find((v) => v.lang === "es-US" || v.lang === "es-419" || v.lang === "es-MX") ||
    voces.find((v) => v.lang?.startsWith("es")) ||
    null
  );
}

/** Explicación clara de por qué no se pudo dictar, y qué hacer. */
export function mensajeErrorVoz(error) {
  return {
    "not-allowed": "No tengo permiso para usar el micrófono. Toca el candado junto a la dirección de la página, activa «Micrófono» y vuelve a intentarlo.",
    "service-not-allowed": "Tu navegador bloqueó el dictado. Prueba en Chrome o Edge, o escríbeme.",
    "audio-capture": "No encontré un micrófono. Revisa que esté conectado y elegido en tu computadora.",
    ocupado: "Otra aplicación está usando el micrófono. Ciérrala y vuelve a intentarlo.",
    network: "El dictado de tu navegador necesita internet y funciona en Chrome o Edge (en Brave o Firefox no). Mientras tanto, escríbeme.",
    "no-speech": "No te escuché. Toca el micrófono y habla cerca, apenas se ponga rojo.",
    no_soportado: "Tu navegador no permite dictar. Usa Chrome o Edge, o escríbeme.",
    inseguro: "El dictado solo funciona si abres la app con https o desde localhost. Si entraste con la IP de la computadora (http://192.168…), usa el link https del túnel.",
    "language-not-supported": "Tu navegador no tiene dictado en español. Prueba en Chrome o Edge.",
  }[error] || (error ? "No pude escucharte. Vuelve a intentarlo o escríbeme." : "");
}

export function useVoz({ idioma = "es-PE", velocidad = 1 } = {}) {
  const [escuchando, setEscuchando] = useState(false);
  const [hablando, setHablando] = useState(false);
  const [parcial, setParcial] = useState("");
  const [error, setError] = useState(null);
  const [nivel, setNivel] = useState(0);           // 0–1 volumen del micrófono (para la onda)
  const recRef = useRef(null);
  const audioRef = useRef(null);
  const velRef = useRef(velocidad);
  useEffect(() => { velRef.current = velocidad; }, [velocidad]);

  const soportaSTT = Boolean(SR);
  const soportaTTS = typeof window !== "undefined" && "speechSynthesis" in window;

  const detenerMedidor = () => {
    const a = audioRef.current;
    if (!a) return;
    cancelAnimationFrame(a.raf);
    a.stream?.getTracks().forEach((t) => t.stop());
    a.ctx?.close?.();
    audioRef.current = null;
    setNivel(0);
  };

  // Medidor de volumen: retroalimentación visual mientras el usuario habla
  const iniciarMedidor = (stream) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const a = { stream, ctx, raf: 0 };
      const loop = () => {
        an.getByteFrequencyData(buf);
        const avg = buf.reduce((s, v) => s + v, 0) / buf.length;
        setNivel(Math.min(1, avg / 90));
        a.raf = requestAnimationFrame(loop);
      };
      loop();
      audioRef.current = a;
    } catch { stream?.getTracks().forEach((t) => t.stop()); }
  };

  const escuchar = useCallback(() => new Promise((resolve) => {
    if (!SR) { setError("no_soportado"); resolve(""); return; }
    // El dictado del navegador solo funciona en https o en localhost
    if (typeof window !== "undefined" && window.isSecureContext === false) { setError("inseguro"); resolve(""); return; }
    window.speechSynthesis?.cancel();
    setError(null);
    setParcial("");
    setEscuchando(true);
    if (navigator.vibrate) navigator.vibrate(30);

    let final = "";
    let reintento = false;
    const arrancar = () => {
      const rec = new SR();
      rec.lang = idioma;
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        let txt = "";
        for (let i = 0; i < e.results.length; i++) {
          txt += e.results[i][0].transcript;
          if (e.results[i].isFinal) final = txt;
        }
        setParcial(txt);
        if (!final) final = ""; // se usa el parcial si el navegador corta sin marcar «final»
        rec._ultimo = txt;
      };
      rec.onerror = (e) => {
        // Algunos equipos no dejan abrir el micrófono dos veces (medidor + dictado): se reintenta sin medidor
        if (e.error === "audio-capture" && !reintento && audioRef.current) { reintento = true; detenerMedidor(); rec._reintentar = true; return; }
        if (e.error !== "aborted") setError(e.error);
      };
      rec.onend = () => {
        if (rec._reintentar) { rec._reintentar = false; arrancar(); return; }
        setEscuchando(false);
        detenerMedidor();
        resolve((final || rec._ultimo || "").trim());
        setTimeout(() => setParcial(""), 400);
      };
      recRef.current = rec;
      try { rec.start(); } catch { setEscuchando(false); detenerMedidor(); setError("ocupado"); resolve(""); }
    };

    // 1) Pedir permiso del micrófono ANTES de dictar: así el navegador muestra su aviso
    //    y el dictado no arranca sin permiso (causa común de «no funciona»).
    const md = navigator.mediaDevices;
    if (!md?.getUserMedia) { arrancar(); return; }
    md.getUserMedia({ audio: true })
      .then((stream) => { iniciarMedidor(stream); arrancar(); })
      .catch((err) => {
        setEscuchando(false);
        setError(err?.name === "NotFoundError" || err?.name === "OverconstrainedError" ? "audio-capture"
          : err?.name === "NotReadableError" ? "ocupado" : "not-allowed");
        resolve("");
      });
  }), [idioma]);

  const detener = useCallback(() => { recRef.current?.stop(); }, []);

  const hablar = useCallback((texto, opciones = {}) => new Promise((resolve) => {
    if (!soportaTTS || !texto) { resolve(); return; }
    window.speechSynthesis.cancel();
    // Quitar emojis para que no se lean literalmente
    const limpio = texto.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").replace(/«|»/g, "");
    const u = new SpeechSynthesisUtterance(limpio);
    u.lang = idioma;
    u.rate = opciones.velocidad ?? velRef.current ?? 1;
    u.pitch = opciones.tono ?? 1.05;
    const voz = elegirVoz();
    if (voz) u.voice = voz;
    u.onstart = () => setHablando(true);
    u.onend = u.onerror = () => { setHablando(false); resolve(); };
    window.speechSynthesis.speak(u);
  }), [idioma, soportaTTS]);

  const callar = useCallback(() => { window.speechSynthesis?.cancel(); setHablando(false); }, []);

  useEffect(() => () => { recRef.current?.abort?.(); detenerMedidor(); window.speechSynthesis?.cancel(); }, []);

  return { soportaSTT, soportaTTS, escuchando, hablando, parcial, error, nivel, escuchar, detener, hablar, callar };
}
