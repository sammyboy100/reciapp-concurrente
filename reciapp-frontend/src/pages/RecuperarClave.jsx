// PC4 · Recuperar contraseña con un código de 6 dígitos (se muestra dentro del panel de login).
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Field, EyeToggle, PrimaryButton, SuccessBox } from "../components/ui/Primitivos";
import { pedirCodigo, restablecer } from "../api/pc4";

export default function RecuperarClave() {
  const navigate = useNavigate();
  const [paso, setPaso] = useState(1);
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [show, setShow] = useState(false);
  const [aviso, setAviso] = useState("");
  const [demo, setDemo] = useState("");
  const [err, setErr] = useState({});
  const [cargando, setCargando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) { setErr({ correo: "Escribe un correo válido." }); return; }
    setErr({}); setCargando(true);
    try {
      const r = await pedirCodigo(correo);
      setAviso(r.mensaje); setDemo(r.codigo_demo || ""); setPaso(2);
    } catch { setErr({ correo: "No pudimos enviar el código. Revisa tu conexión." }); }
    finally { setCargando(false); }
  };

  const cambiar = async (e) => {
    e.preventDefault();
    const x = {};
    if (!/^\d{6}$/.test(codigo.trim())) x.codigo = "El código tiene 6 números.";
    if (nueva.length < 8) x.nueva = "Mínimo 8 caracteres.";
    setErr(x);
    if (Object.keys(x).length) return;
    setCargando(true);
    try { await restablecer(correo, codigo.trim(), nueva); setPaso(3); }
    catch (er) { setErr({ codigo: er.response?.data?.detail || "No se pudo cambiar la contraseña." }); }
    finally { setCargando(false); }
  };

  return (
    <div style={{ width: "100%", maxWidth: 400, marginInline: "auto" }}>
      <h2 style={{ fontFamily: "var(--serif)", fontSize: "clamp(30px, 3.6vw, 40px)", color: "var(--ink)", margin: "0 0 12px", lineHeight: 1.15 }}>Recupera tu cuenta</h2>

      {paso === 1 && (
        <form onSubmit={enviar} noValidate style={{ display: "flex", flexDirection: "column", gap: 17 }}>
          <p style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", margin: 0, fontSize: 15.5 }}>Escribe el correo de tu cuenta y te enviaremos un código para crear una contraseña nueva.</p>
          <Field label="Correo electrónico" name="email" type="email" autoComplete="email" value={correo} onChange={setCorreo} placeholder="tucorreo@ejemplo.com" error={err.correo} />
          <PrimaryButton loading={cargando} full>Enviar código</PrimaryButton>
        </form>
      )}

      {paso === 2 && (
        <form onSubmit={cambiar} noValidate style={{ display: "flex", flexDirection: "column", gap: 17 }}>
          <p role="status" style={{ fontFamily: "var(--sans)", color: "var(--ink-soft)", margin: 0, fontSize: 15 }}>{aviso}</p>
          {demo && (
            <p style={{ fontFamily: "var(--sans)", fontSize: 14, color: "var(--green-deep)", background: "var(--green-tint)", border: "1px solid #cfe6c6", borderRadius: 12, padding: "10px 12px", margin: 0 }}>
              Modo demostración (sin servidor de correo): tu código es <strong style={{ letterSpacing: 2 }}>{demo}</strong>
            </p>
          )}
          <Field label="Código de 6 dígitos" name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={setCodigo} placeholder="123456" error={err.codigo} />
          <Field label="Contraseña nueva" name="password" type={show ? "text" : "password"} autoComplete="new-password" value={nueva} onChange={setNueva} placeholder="Mínimo 8 caracteres" error={err.nueva} trailing={<EyeToggle show={show} onClick={() => setShow(!show)} />} />
          <PrimaryButton loading={cargando} full>Cambiar contraseña</PrimaryButton>
          <button type="button" onClick={() => { setPaso(1); setCodigo(""); }} style={{ border: "none", background: "none", cursor: "pointer", fontFamily: "var(--sans)", fontSize: 14, color: "var(--ink-soft)" }}>Usar otro correo o pedir un código nuevo</button>
        </form>
      )}

      {paso === 3 && (
        <>
          <SuccessBox title="Contraseña cambiada" msg="Ya puedes entrar con tu nueva contraseña." />
          <div style={{ marginTop: 16, display: "flex", justifyContent: "center" }}><PrimaryButton type="button" onClick={() => navigate("/login")}>Iniciar sesión</PrimaryButton></div>
        </>
      )}

      {paso !== 3 && (
        <p style={{ textAlign: "center", marginTop: 22 }}>
          <button type="button" onClick={() => navigate("/login")} style={{ border: "none", background: "none", cursor: "pointer", fontFamily: "var(--sans)", fontWeight: 700, fontSize: 14.5, color: "var(--green-deep)" }}>Volver a iniciar sesión</button>
        </p>
      )}
    </div>
  );
}
