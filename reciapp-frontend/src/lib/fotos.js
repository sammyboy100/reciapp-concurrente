// Reduce una foto del celular (3–8 MB) a un JPEG liviano antes de enviarla o
// guardarla sin conexión: el lado mayor queda en `max` px.
export function comprimirImagen(file, max = 1024, calidad = 0.72) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error("No se pudo leer la foto"));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Ese archivo no es una imagen"));
      img.onload = () => {
        const escala = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * escala);
        c.height = Math.round(img.height * escala);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", calidad));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(file);
  });
}

export const OPCIONES_RECOJO = [
  { id: "ayuda_carga", label: "Necesito ayuda para cargar", icon: "hand" },
  { id: "traer_bolsas", label: "Que traiga bolsas o sacos", icon: "bag" },
  { id: "voluminoso", label: "Es pesado o voluminoso", icon: "weight" },
  { id: "piso_alto", label: "Está en un piso alto", icon: "home" },
  { id: "llamar_al_llegar", label: "Llamar al llegar", icon: "phone" },
  { id: "separado", label: "Ya está separado y limpio", icon: "sparkles" },
];
export const OPCION = Object.fromEntries(OPCIONES_RECOJO.map((o) => [o.id, o]));
