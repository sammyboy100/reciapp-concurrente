// Capa global PC3: envía la cola offline al volver la red y convierte los
// eventos en tiempo real en notificaciones del sistema cuando la app está oculta.
import { useCallback, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { usePerfil } from "../../context/PerfilContext";
import { useFeedback } from "../../context/FeedbackContext";
import { useWebSocket } from "../../hooks/useWebSocket";
import { sincronizar, leerCola } from "../../lib/colaOffline";
import { notificar } from "../../lib/notificaciones";

const AVISOS = {
  solicitud_asignada: (m) => ["Tu recojo fue aceptado 🙌", "Un reciclador tomó tu solicitud.", `/ciudadano/solicitudes/${m.solicitud_id}`],
  solicitud_en_camino: (m) => ["Tu reciclador va en camino 🚲", "Toca para verlo en el mapa.", `/ciudadano/solicitudes/${m.solicitud_id}`],
  evidencia_registrada: (m) => ["Confirma tu entrega", "El reciclador registró la evidencia.", `/ciudadano/solicitudes/${m.solicitud_id}`],
  eco_creditos_acreditados: (m) => ["¡Eco-créditos recibidos! 🌱", `Sumaste ${m.eco_creditos ?? ""} eco-créditos.`, "/perfil"],
  solicitud_disponible: () => ["Nueva solicitud cerca", "Hay un recojo disponible para tomar.", "/reciclador"],
  sala_jornada: (m) => ["Novedades en tu sala 📅", "Hay cambios en una jornada de recojo.", `/salas/${m.sala_id}`],
  sala_mensaje: (m) => [`Mensaje en tu sala`, `${m.mensaje?.autor?.split(" ")[0] || "Aviso"}: ${m.mensaje?.contenido || ""}`, `/salas/${m.sala_id}`],
  sala_meta_alcanzada: (m) => ["¡Meta cumplida! 🎉", `Tu sala llegó a ${m.meta_kg} kg.`, `/salas/${m.sala_id}`],
};

export default function SincronizadorGlobal() {
  const { user } = useAuth();
  const { perfil } = usePerfil();
  const { avisar } = useFeedback();
  const activas = perfil.preferencias?.notificaciones;

  // Lo guardado sin red se envía solo: al volver la conexión, al volver a la app y cada 20 s
  // mientras quede algo pendiente (navigator.onLine no siempre es fiable). Sin hablar de «conexión».
  const enviarPendientes = useCallback(async () => {
    const r = await sincronizar();
    if (r.solicitudes) avisar(r.solicitudes === 1 ? "Tu solicitud ya está con los recicladores de tu zona" : `Tus ${r.solicitudes} solicitudes ya están con los recicladores de tu zona`, "exito", 4500);
    if (r.descartadas) avisar("Una acción no se pudo completar. Revísala en Mis solicitudes.", "error", 5000);
  }, [avisar]);

  useEffect(() => {
    if (!user) return undefined;
    enviarPendientes();
    const t = setInterval(() => { if (leerCola().length) enviarPendientes(); }, 20000);
    const alVolver = () => { if (document.visibilityState === "visible") enviarPendientes(); };
    window.addEventListener("online", enviarPendientes);
    document.addEventListener("visibilitychange", alVolver);
    return () => { clearInterval(t); window.removeEventListener("online", enviarPendientes); document.removeEventListener("visibilitychange", alVolver); };
  }, [user, enviarPendientes]);

  const onMsg = useCallback((m) => {
    if (!activas || document.visibilityState === "visible") return;
    if (m.tipo === "sala_mensaje" && m.mensaje?.usuario_id === user?.id) return;
    const f = AVISOS[m.tipo];
    if (f) { const [t, c, u] = f(m); notificar(t, c, u); }
  }, [activas, user?.id]);
  useWebSocket(onMsg, Boolean(user && activas));
  return null;
}
