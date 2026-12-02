import client from "./client";

// PC4 · canje, centros de acopio, ganancias, notificaciones, reportes y recuperación
export const getRecompensas = () => client.get("/api/recompensas").then((r) => r.data);
export const getCanjes = () => client.get("/api/canjes").then((r) => r.data);
export const canjear = (recompensa_id) => client.post("/api/canjes", { recompensa_id }).then((r) => r.data);

export const getCentros = (material) =>
  client.get("/api/centros-acopio", { params: material ? { material } : {} }).then((r) => r.data);

export const getGanancias = () => client.get("/api/reciclador/ganancias").then((r) => r.data);

export const getNotificaciones = (limite = 50) => client.get("/api/notificaciones", { params: { limite } }).then((r) => r.data);
export const leerTodas = () => client.put("/api/notificaciones/leer-todas").then((r) => r.data);
export const marcarLeida = (id) => client.put(`/api/notificaciones/${id}/leida`).then((r) => r.data);

export const getResumenAdmin = () => client.get("/api/admin/resumen").then((r) => r.data);
export const getReporte = (params) => client.get("/api/admin/reporte", { params }).then((r) => r.data);
export async function descargarReporteCSV(params) {
  const r = await client.get("/api/admin/reporte.csv", { params, responseType: "blob" });
  const url = URL.createObjectURL(r.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `reporte-reciapp-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const pedirCodigo = (correo) => client.post("/auth/recuperar", { correo }).then((r) => r.data);
export const restablecer = (correo, codigo, nueva) => client.post("/auth/restablecer", { correo, codigo, nueva }).then((r) => r.data);
