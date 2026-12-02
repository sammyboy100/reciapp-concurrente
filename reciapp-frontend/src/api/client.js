import axios from "axios";

const client = axios.create({
  // VITE_API_URL=/ → mismo dominio que la página (vía proxy de Vite o túnel)
  baseURL: import.meta.env.VITE_API_URL === "/" ? window.location.origin : (import.meta.env.VITE_API_URL || "http://localhost:8000"),
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redirige al login cuando el servidor devuelve 401
client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default client;
