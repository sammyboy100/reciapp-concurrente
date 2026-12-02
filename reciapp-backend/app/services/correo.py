"""Envío de correos (comprobante de canje).

Todos los correos se guardan en la tabla `correos`, así el usuario los ve en
"Mis correos" dentro de la app. Si se configura un servidor SMTP con las
variables SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS y SMTP_FROM, además se
envían de verdad (por ejemplo con una contraseña de aplicación de Gmail).
Sin SMTP el correo queda como "simulado": la demo funciona sin internet.
"""
from __future__ import annotations

import html as _html
import os
import smtplib
import threading
from email.message import EmailMessage

from sqlalchemy.orm import Session

from app.models.pc5 import Correo
from app.models.user import Usuario

SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
SMTP_FROM = os.getenv("SMTP_FROM", SMTP_USER or "ReciApp <no-responder@reciapp.pe>")


def enmascarar(correo: str) -> str:
    """lucia@reciapp.pe → l***a@reciapp.pe"""
    if "@" not in correo:
        return correo
    nombre, dominio = correo.split("@", 1)
    if len(nombre) <= 2:
        return nombre[0] + "***@" + dominio
    return f"{nombre[0]}***{nombre[-1]}@{dominio}"


def _enviar_smtp(para: str, asunto: str, html: str, texto: str) -> bool:
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = SMTP_FROM, para, asunto
    msg.set_content(texto)
    msg.add_alternative(html, subtype="html")
    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as s:
            s.starttls()
            if SMTP_USER:
                s.login(SMTP_USER, SMTP_PASS)
            s.send_message(msg)
        return True
    except Exception as exc:  # noqa: BLE001 — un correo caído no debe romper el canje
        print(f"[correo] no se pudo enviar a {para}: {exc}")
        return False


def enviar(db: Session, usuario: Usuario, asunto: str, html: str, texto: str) -> Correo:
    c = Correo(usuario_id=usuario.id, para=usuario.correo, asunto=asunto, html=html,
               estado="enviado" if SMTP_HOST else "simulado")
    db.add(c)
    db.commit()
    db.refresh(c)
    if SMTP_HOST:
        threading.Thread(target=_enviar_smtp, args=(usuario.correo, asunto, html, texto), daemon=True).start()
    return c


def plantilla_canje(nombre: str, recompensa: str, aliado: str, codigo: str, creditos: float, saldo: float, instrucciones: str) -> tuple[str, str]:
    e = _html.escape
    html = f"""<!doctype html><html lang="es"><body style="margin:0;background:#f4f7ef;font-family:Arial,Helvetica,sans-serif;color:#22301f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7ef;padding:24px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #dfe6d6">
<tr><td style="background:#1f7a1f;padding:22px 28px;color:#fff">
  <div style="font-size:13px;letter-spacing:1px;text-transform:uppercase;opacity:.85">ReciApp · Comprobante de canje</div>
  <div style="font-size:24px;font-weight:bold;margin-top:6px">¡Listo, {e(nombre)}!</div>
</td></tr>
<tr><td style="padding:26px 28px">
  <p style="margin:0 0 14px;font-size:15px;line-height:1.5">Canjeaste <strong>{e(recompensa)}</strong> con <strong>{creditos:g} eco-créditos</strong>.</p>
  <div style="border:2px dashed #1f7a1f;border-radius:14px;padding:18px;text-align:center;margin:18px 0">
    <div style="font-size:12px;color:#5b6b55;text-transform:uppercase;letter-spacing:1px">Tu código</div>
    <div style="font-family:'Courier New',monospace;font-size:28px;font-weight:bold;color:#1f7a1f;letter-spacing:2px;margin-top:6px">{e(codigo)}</div>
  </div>
  <p style="margin:0 0 8px;font-size:14px;line-height:1.5"><strong>Cómo usarlo:</strong> {e(instrucciones)}</p>
  <p style="margin:0 0 8px;font-size:14px;color:#5b6b55">Lo entrega: {e(aliado)}</p>
  <p style="margin:16px 0 0;font-size:14px;color:#5b6b55">Saldo restante: <strong style="color:#22301f">{saldo:g} eco-créditos</strong></p>
</td></tr>
<tr><td style="padding:16px 28px;background:#f4f7ef;font-size:12px;color:#5b6b55">Este canje lo gestiona ReciApp con el aliado; tu reciclador no interviene. Si tienes un problema, responde a este correo.</td></tr>
</table></td></tr></table></body></html>"""
    texto = (f"¡Listo, {nombre}! Canjeaste {recompensa} con {creditos:g} eco-créditos.\n"
             f"Tu código: {codigo}\nCómo usarlo: {instrucciones}\nLo entrega: {aliado}\nSaldo restante: {saldo:g} eco-créditos.")
    return html, texto
