import { Resend } from 'resend';

export async function enviarCorreo({ destinatario, asunto, contenido }) {
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: process.env.MAIL_FROM || 'Aprendalia <no-reply@aprendalia.com>',
      to: destinatario,
      subject: asunto,
      text: contenido,
    });
    return 'enviado';
  } catch (err) {
    console.error('[mail]', err.message);
    return 'fallido';
  }
}
