import { useState, useCallback } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Splash         from "./pages/Splash";
import Landing        from "./pages/Landing";
import Login          from "./pages/Login";
import Register       from "./pages/Register";
import AuthPage       from "./pages/AuthPage";
import Profile        from "./pages/Profile";
import CitizenHome    from "./pages/CitizenHome";
import MisSolicitudes from "./pages/MisSolicitudes";
import RecyclerHome   from "./pages/RecyclerHome";
import AdminHome      from "./pages/AdminHome";
import NotFound       from "./pages/NotFound";
import MapaTracking   from "./components/MapaTracking/MapaTracking";
import DetalleSolicitud from "./pages/DetalleSolicitud";
import Niveles        from "./pages/Niveles";
import Correos        from "./pages/Correos";
import AdminUsuarios  from "./pages/AdminUsuarios";
import Salas          from "./pages/Salas";
import SalaDetalle    from "./pages/SalaDetalle";
import AsistenteReci  from "./components/Reci/AsistenteReci";
import BarraPWA       from "./components/PWA/BarraPWA";
import SincronizadorGlobal from "./components/PWA/SincronizadorGlobal";
import EncuestaSUS    from "./pages/EncuestaSUS";
import AdminMetricas  from "./pages/AdminMetricas";
import Canje          from "./pages/Canje";
import CentrosAcopio  from "./pages/CentrosAcopio";
import Ganancias      from "./pages/Ganancias";
import Notificaciones from "./pages/Notificaciones";
import RecuperarClave from "./pages/RecuperarClave";
import Privacidad     from "./pages/Privacidad";
import TutorialRecci  from "./components/Tutorial/TutorialRecci";

const HAS_SEEN_KEY = "reciapp_splash_seen";
const shouldShowSplash = () => !sessionStorage.getItem(HAS_SEEN_KEY);

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Landing />;  // visitantes: página de inicio con el hero animado
  const map = { ciudadano:"/ciudadano", reciclador:"/reciclador", admin:"/admin" };
  return <Navigate to={map[user.rol] || "/perfil"} replace />;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(shouldShowSplash);
  const handleDone = useCallback(() => { sessionStorage.setItem(HAS_SEEN_KEY, "1"); setShowSplash(false); }, []);

  return (
    <>
      {/* Splash fuera de cualquier motion/layout para que position:fixed cubra toda la pantalla */}
      <AnimatePresence>
        {showSplash && <Splash key="splash" onDone={handleDone} />}
      </AnimatePresence>

      <Routes>
        <Route path="/"        element={<RootRedirect />} />
        <Route element={<AuthPage />}>
          <Route path="/login"               element={<Login />} />
          <Route path="/register"            element={<Register tipo="ciudadano" />} />
          <Route path="/register/reciclador" element={<Register tipo="reciclador" />} />
          <Route path="/recuperar"           element={<RecuperarClave />} />
        </Route>
      <Route path="/ciudadano"           element={<ProtectedRoute roles={["ciudadano"]}><CitizenHome /></ProtectedRoute>} />
      <Route path="/ciudadano/solicitudes" element={<ProtectedRoute roles={["ciudadano"]}><MisSolicitudes /></ProtectedRoute>} />
      <Route path="/ciudadano/solicitudes/:id" element={<ProtectedRoute roles={["ciudadano"]}><DetalleSolicitud /></ProtectedRoute>} />
      <Route path="/ciudadano/niveles"   element={<ProtectedRoute roles={["ciudadano"]}><Niveles /></ProtectedRoute>} />
      <Route path="/correos"             element={<ProtectedRoute><Correos /></ProtectedRoute>} />
      <Route path="/ciudadano/solicitudes/:id/seguimiento" element={<ProtectedRoute roles={["ciudadano"]}><MapaTracking /></ProtectedRoute>} />
      <Route path="/reciclador"          element={<ProtectedRoute roles={["reciclador"]}><RecyclerHome /></ProtectedRoute>} />
      <Route path="/admin"               element={<ProtectedRoute roles={["admin"]}><AdminHome /></ProtectedRoute>} />
      <Route path="/perfil"              element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/salas"               element={<ProtectedRoute roles={["ciudadano", "reciclador"]}><Salas /></ProtectedRoute>} />
      <Route path="/salas/:id"           element={<ProtectedRoute roles={["ciudadano", "reciclador"]}><SalaDetalle /></ProtectedRoute>} />
      <Route path="/encuesta"            element={<ProtectedRoute roles={["ciudadano", "reciclador"]}><EncuestaSUS /></ProtectedRoute>} />
      <Route path="/admin/usuarios"      element={<ProtectedRoute roles={["admin"]}><AdminUsuarios /></ProtectedRoute>} />
      <Route path="/admin/metricas"      element={<ProtectedRoute roles={["admin"]}><AdminMetricas /></ProtectedRoute>} />
      <Route path="/ciudadano/canje"     element={<ProtectedRoute roles={["ciudadano"]}><Canje /></ProtectedRoute>} />
      <Route path="/ciudadano/centros"   element={<ProtectedRoute roles={["ciudadano"]}><CentrosAcopio /></ProtectedRoute>} />
      <Route path="/reciclador/ganancias" element={<ProtectedRoute roles={["reciclador"]}><Ganancias /></ProtectedRoute>} />
      <Route path="/notificaciones"      element={<ProtectedRoute><Notificaciones /></ProtectedRoute>} />
      <Route path="/privacidad"          element={<Privacidad />} />
      <Route path="/sin-acceso" element={<NotFound />} />
      <Route path="*"           element={<NotFound />} />
    </Routes>

      {/* Capas globales: asistente de voz (Reci) y avisos PWA */}
      <AsistenteReci />
      <BarraPWA />
      <SincronizadorGlobal />
      <TutorialRecci />
    </>
  );
}
