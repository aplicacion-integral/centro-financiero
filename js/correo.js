// Envío de informes al correo de la cuenta con la que se ha iniciado sesión (Microsoft Graph, /me/sendMail).
// Necesita el permiso «Mail.Send», que se pide solo la primera vez que se usa (no hace falta para sincronizar).
import { CONFIG } from "./config.js";
import { auth } from "./auth.js";
import { store } from "./store.js";
import { fetchT } from "./util.js";

const ES_MS = /@(outlook|hotmail|live|msn|windowslive)\.[a-z.]+$/i;   // dominios de buzones de Microsoft para particulares
const MAX = 3 * 1024 * 1024;   // límite práctico de un adjunto enviado en la misma petición
const b64 = (txt) => { const bytes = new TextEncoder().encode(txt); let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

// accion: { tipo: "economico" | "diario", params } — se guarda para reanudar el envío si hay que conceder el permiso
export async function enviarInforme(doc, accion) {
  const to = auth.account()?.user;
  if (!to) throw new Error("No se conoce el correo de la cuenta. Abra Ajustes › Sincronización y diario para que la aplicación lo obtenga y vuelva a intentarlo.");
  // Microsoft solo envía correo desde un buzón de Outlook.com: una cuenta de Microsoft creada con otra dirección (p. ej. Gmail)
  // no lo tiene hasta que se le añade un alias @outlook.com. Se avisa antes de intentarlo.
  if (!ES_MS.test(to) && !(await store.getMeta("correoAliasOk")) && !confirm(`Su cuenta de Microsoft usa la dirección ${to}, que no es de Outlook.com.\n\nMicrosoft solo permite enviar correo desde un buzón de Outlook.com. Si su cuenta no lo tiene, el envío fallará: puede crearlo gratis añadiendo una dirección @outlook.com a su cuenta en account.live.com/names/manage (el informe le seguirá llegando a ${to}).\n\n¿Intentar el envío?`)) return { cancelado: true };
  let token;
  try { token = await auth.getTokenFor(["https://graph.microsoft.com/Mail.Send"]); }
  catch (e) {
    if (e.code !== "consent_required") throw e;
    await store.setMeta("correoPendiente", { ...accion, at: Date.now() });
    if (confirm("Para enviar informes a su correo, Microsoft le pedirá una sola vez el permiso «Enviar correo como usted».\n\nLa aplicación solo lo usará cuando usted pulse «Enviar a mi correo» y siempre a su propia dirección.\n\n¿Continuar?")) await auth.login(to, ["https://graph.microsoft.com/Mail.Send"]);
    else await store.delMeta("correoPendiente");
    return { redirigido: true };
  }
  const contenido = b64(doc.html);
  if (contenido.length > MAX * 1.37) throw new Error("El informe ocupa más de 3 MB y no se puede adjuntar. Genérelo sin el registro contable completo o en un periodo más corto.");
  const nombre = doc.title.replace(/[\\/:*?"<>|]+/g, "-") + ".html";
  const r = await fetchT(`${CONFIG.GRAPH}/me/sendMail`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ saveToSentItems: false, message: {
      subject: `Centro Financiero · ${doc.title}`,
      body: { contentType: "HTML", content: `<p>Adjunto encontrará el informe <b>${doc.title}</b>, generado el ${new Date().toLocaleString("es-ES")}.</p><p>Ábralo con cualquier navegador. Para guardarlo en PDF, pulse «Imprimir / Guardar PDF» y elija «Guardar como PDF».</p><p style="color:#55595E">Enviado desde Centro Financiero.</p>` },
      toRecipients: [{ emailAddress: { address: to } }],
      attachments: [{ "@odata.type": "#microsoft.graph.fileAttachment", name: nombre, contentType: "text/html", contentBytes: contenido }] } }) }, 60000, null);
  if (r.status === 202 || r.ok) { if (!ES_MS.test(to)) await store.setMeta("correoAliasOk", true); return { enviado: true, to }; }
  let m = r.statusText; try { const j = await r.json(); m = j.error?.message || j.error?.code || m; } catch {}
  if (/MailboxNotEnabled|mailbox/i.test(m)) throw new Error(`Su cuenta de Microsoft (${to}) no tiene un buzón de Outlook.com, así que Microsoft no permite enviar correo desde ella. Para activarlo, entre en account.live.com/names/manage, pulse «Agregar correo electrónico» y cree una dirección @outlook.com (el informe le seguirá llegando a ${to}). Mientras tanto, descargue el PDF y envíelo usted.`);
  throw new Error(`Microsoft ha rechazado el envío (${r.status}: ${m}).`);
}
