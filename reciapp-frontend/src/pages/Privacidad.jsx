// PC4 · Términos de uso y política de privacidad (pública).
import React from "react";
import { Link } from "react-router-dom";
import { MarcaRecci, recciPose } from "../components/Reci/ReciMascota";
import { PieVecinos } from "../components/ui/Primitivos";

const SECCIONES = [
  ["Qué datos guardamos", [
    "Tu nombre, correo, DNI (opcional) y celular, para identificarte y que el reciclador pueda contactarte.",
    "La dirección y la ubicación de cada recojo, para asignar al reciclador más cercano y mostrar la ruta.",
    "Tus solicitudes, la foto y el peso que registra el reciclador, y tus eco-créditos y canjes.",
    "Tus preferencias y lo que la app aprende de tu uso (material frecuente, horario, ritmo) y, si lo compartes, cómo te sientes en el check-in emocional.",
    "Los mensajes que escribes o dictas en las salas y al asistente Reci.",
  ]],
  ["Voz y asistente", [
    "El dictado usa el reconocimiento de voz de tu navegador. ReciApp guarda el texto de lo que dices, no la grabación de audio.",
    "Para entender tu pedido, el texto puede procesarse con el modelo de lenguaje que configure el operador. Por defecto se usa un modelo local que no envía datos a terceros.",
    "Puedes usar toda la app sin voz y apagar la lectura en voz alta desde tu perfil.",
  ]],
  ["Para qué los usamos", [
    "Para programar y hacer el seguimiento de tus recojos, acreditarte eco-créditos y mostrar tu impacto.",
    "Para adaptar la app a ti. En tu perfil puedes ver qué aprendió de ti y cambiar tus preferencias.",
    "Para enviar a la municipalidad reportes de kilos por material y por zona. Esos reportes nunca incluyen datos personales.",
  ]],
  ["Con quién los compartimos", [
    "Con el reciclador asignado: solo tu nombre, celular, dirección y lo que vas a entregar, mientras dura el recojo.",
    "Con los miembros de tus salas: tu nombre, tus mensajes y tus kilos aportados.",
    "No vendemos tus datos ni los usamos para publicidad.",
  ]],
  ["Tus derechos", [
    "Conforme a la Ley N.° 29733 de Protección de Datos Personales del Perú, puedes pedir acceso, rectificación, cancelación u oposición al tratamiento de tus datos.",
    "Puedes corregir tus datos en Perfil o escribirnos para eliminar tu cuenta.",
  ]],
  ["Reglas de uso", [
    "Entrega solo los materiales que declaraste, limpios y separados.",
    "Los eco-créditos no se cambian por dinero y vencen si la cuenta se elimina.",
    "Los recicladores deben estar validados por el administrador para recibir solicitudes.",
    "No publiques contenido ofensivo en las salas; el administrador puede retirarlo.",
  ]],
];

export default function Privacidad() {
  return (
    <div className="rk-pagina" style={{ minHeight: "100vh" }}>
      <header style={{ maxWidth: 1240, margin: "0 auto", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <MarcaRecci size={40} /><span style={{ fontFamily: "var(--serif)", fontSize: 25, color: "var(--ink)" }}>ReciApp</span>
        </Link>
        <Link to="/login" className="rk-ghost" style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--ink)", textDecoration: "none", border: "1px solid rgba(34,48,31,.12)", borderRadius: 12, padding: "10px 16px" }}>Iniciar sesión</Link>
      </header>
      <main className="screen" style={{ maxWidth: 760, margin: "0 auto", padding: "24px clamp(16px, 4vw, 36px) 20px" }}>
        <span className="rk-kick"><i />Actualizado el 30 de noviembre de 2026</span>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
          <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(36px, 5vw, 54px)", color: "var(--ink)", margin: "12px 0 0", lineHeight: 1.05, letterSpacing: -1 }}>Términos y privacidad</h1>
          <img src={recciPose("apuntando")} alt="" className="rk-recci" style={{ height: 120, flexShrink: 0 }} />
        </div>
        <p style={{ fontFamily: "var(--sans)", fontSize: 17, lineHeight: 1.6, color: "var(--ink-soft)", margin: "14px 0 26px" }}>
          ReciApp conecta a los vecinos de Puente Piedra con recicladores formales. Aquí te contamos, sin letra pequeña, qué datos usamos y para qué. Este es un prototipo académico del curso CC451.
        </p>
        {SECCIONES.map(([t, items]) => (
          <section key={t} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "20px 22px", marginBottom: 14, boxShadow: "var(--sombra)" }}>
            <h2 style={{ fontFamily: "var(--serif)", fontSize: 24, margin: "0 0 10px", color: "var(--ink)" }}>{t}</h2>
            <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((x) => <li key={x} style={{ fontFamily: "var(--sans)", fontSize: 15.5, lineHeight: 1.6, color: "var(--ink)" }}>{x}</li>)}
            </ul>
          </section>
        ))}
      </main>
      <PieVecinos>Gracias por reciclar con nosotros</PieVecinos>
    </div>
  );
}
