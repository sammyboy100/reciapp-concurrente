import { Link } from "react-router-dom";
import ReciCrowdHero from "../components/ui/ReciCrowdHero";
import { PieVecinos } from "../components/ui/Primitivos";
import { npc } from "../components/Reci/ReciMascota";

// Para quién es ReciApp: lo que gana cada actor del modelo de negocio
const ACTORES = [
  { npc: "madre", t: "Vecinos", d: "Recojo gratis en tu puerta, eco-créditos que canjeas por descuentos con bodegas del barrio, y tu impacto en kilos y CO₂." },
  { npc: "reciclador", t: "Recicladores formales", d: "Solicitudes cerca de tu zona, ruta en el mapa y tus ganancias por recojo, semana y mes, a la vista." },
  { npc: "profesional", t: "Municipalidad, colegios y empresas", d: "Salas con metas para campañas, y reportes de kilos por material y por zona para el programa de segregación." },
];

const PASOS = [
  { t: "Dile a Reci qué tienes", d: "«Quiero reciclar 3 kilos de plástico mañana en la tarde». Reci arma la solicitud con tu dirección y tu horario de siempre. También puedes escribir." },
  { t: "Un reciclador formal acepta", d: "Ves quién va a pasar, lo sigues en el mapa en tiempo real y confirmas cuando entregas tus materiales." },
  { t: "Suma kilos con tu barrio", d: "Ganas eco-créditos, ves el CO₂ que evitaste y, en tu sala, llegan juntos a la meta del mes." },
];

export default function Landing() {
  return (
    <>
      <ReciCrowdHero />
      <section id="como-funciona" aria-labelledby="cf-titulo" style={{ padding: "72px 20px 64px" }}>
        <div style={{ maxWidth: 1040, margin: "0 auto" }}>
          <h2 id="cf-titulo" style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(34px, 4.6vw, 50px)", color: "var(--ink)", margin: 0, textAlign: "center" }}>Cómo funciona</h2>
          <ol style={{ listStyle: "none", padding: 0, margin: "40px 0 0", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
            {PASOS.map((p, i) => (
              <li key={p.t} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "24px 24px 26px", boxShadow: "var(--sombra)" }}>
                <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: "50%", background: "var(--green)", color: "#fff", fontFamily: "var(--serif)", fontSize: 22 }}>{i + 1}</span>
                <h3 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 25, color: "var(--ink)", margin: "16px 0 8px" }}>{p.t}</h3>
                <p style={{ fontFamily: "var(--sans)", fontSize: 16.5, lineHeight: 1.6, color: "var(--ink-soft)", margin: 0 }}>{p.d}</p>
              </li>
            ))}
          </ol>
          <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap", marginTop: 40 }}>
            <Link to="/register" style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 16, color: "#fff", background: "var(--green)", borderRadius: 14, padding: "15px 26px", textDecoration: "none" }}>Crear cuenta gratis</Link>
            <Link to="/register/reciclador" style={{ fontFamily: "var(--sans)", fontWeight: 700, fontSize: 16, color: "var(--ink)", background: "var(--cream-card)", border: "1.5px solid var(--line)", borderRadius: 14, padding: "14px 24px", textDecoration: "none" }}>Soy reciclador</Link>
          </div>
        </div>
      </section>
      <section aria-labelledby="para-quien" style={{ padding: "8px 20px 20px" }}>
        <div style={{ maxWidth: 1040, margin: "0 auto" }}>
          <h2 id="para-quien" style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: "clamp(34px, 4.6vw, 50px)", color: "var(--ink)", margin: 0, textAlign: "center" }}>Gana todo el barrio</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, marginTop: 34 }}>
            {ACTORES.map((a) => (
              <article key={a.t} style={{ position: "relative", background: "#fff", border: "1px solid var(--line)", borderRadius: 20, padding: "22px 22px 24px", paddingRight: 112, boxShadow: "var(--sombra)", overflow: "hidden", minHeight: 190 }}>
                <img src={npc(a.npc)} alt="" style={{ position: "absolute", right: 10, bottom: -10, height: 170 }} />
                <h3 style={{ fontFamily: "var(--serif)", fontWeight: 400, fontSize: 24, color: "var(--ink)", margin: "0 0 8px" }}>{a.t}</h3>
                <p style={{ fontFamily: "var(--sans)", fontSize: 15.5, lineHeight: 1.6, color: "var(--ink-soft)", margin: 0 }}>{a.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <PieVecinos>Juntos por una Lima más limpia</PieVecinos>
      <footer style={{ display: "flex", justifyContent: "center", gap: 20, flexWrap: "wrap", padding: "14px 20px 26px", fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink-soft)", borderTop: "1px solid var(--line)" }}>
        <span>ReciApp · Puente Piedra, Lima</span>
        <Link to="/privacidad" style={{ color: "var(--green-deep)", fontWeight: 700 }}>Términos y privacidad</Link>
        <Link to="/register/reciclador" style={{ color: "var(--green-deep)", fontWeight: 700 }}>Soy reciclador</Link>
      </footer>
    </>
  );
}
