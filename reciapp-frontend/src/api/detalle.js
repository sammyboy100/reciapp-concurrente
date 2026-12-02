import client from "./client";

// Detalle del recojo, fotos, calificación, perfil del reciclador, niveles y correos
export const getDetalle = (id) => client.get(`/api/solicitudes/${id}/detalle`).then((r) => r.data);
export const subirFotos = (id, fotos) => client.post(`/api/solicitudes/${id}/fotos`, { fotos }).then((r) => r.data);
export const calificar = (id, data) => client.post(`/api/solicitudes/${id}/calificar`, data).then((r) => r.data);
export const cancelarSolicitud = (id) => client.put(`/api/solicitudes/${id}/cancelar`).then((r) => r.data);
export const getPerfilReciclador = (id) => client.get(`/api/recicladores/${id}/perfil`).then((r) => r.data);
export const getNiveles = () => client.get("/api/niveles").then((r) => r.data);
export const getCorreos = () => client.get("/api/correos").then((r) => r.data);
export const getCorreo = (id) => client.get(`/api/correos/${id}`).then((r) => r.data);
export const getAdminUsuarios = (params) => client.get("/api/admin/usuarios", { params }).then((r) => r.data);
export const getAdminUsuario = (id) => client.get(`/api/admin/usuarios/${id}`).then((r) => r.data);
export const setUsuarioActivo = (id, activo) => client.put(`/api/admin/usuarios/${id}/activo`, { activo }).then((r) => r.data);
