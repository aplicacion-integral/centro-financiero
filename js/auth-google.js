// Inicio de sesión con cuenta de Google (Google Drive), sin bibliotecas externas ni claves secretas.
// Google no admite el canje de código con PKCE sin «client_secret» para aplicaciones web, así que una web sin servidor solo
// puede usar el flujo de token: Google devuelve un acceso de 1 hora en la dirección de vuelta (#access_token=…). Para
// renovarlo hay que volver a pasar por Google con un clic; si el permiso ya se concedió, vuelve en un instante sin preguntar.
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { fetchT } from "./util.js";
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const SCOPES = ["https://www.googleapis.com/auth/drive.appdata", "openid", "email", "profile"];
const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, "");
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
let tok = null;
export const authGoogle = {
  configured: () => !!CONFIG.GOOGLE_CLIENT_ID,
  async load() { tok = (await store.getMeta("gtoken")) || null; return tok; },
  account: () => tok?.account || null,
  signedIn: () => !!tok?.access_token && tok.exp > Date.now(),
  async login(hint) {
    const state = b64url(crypto.getRandomValues(new Uint8Array(12)));
    sessionStorage.setItem("gstate", JSON.stringify({ state, ruta: location.hash.startsWith("#/") ? location.hash : "" }));
    const p = new URLSearchParams({ client_id: CONFIG.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: "token", scope: SCOPES.join(" "),
      include_granted_scopes: "true", state });
    if (hint) p.set("login_hint", hint); else p.set("prompt", "select_account");
    location.assign(`${AUTH}?${p}`);
  },
  // Al volver de Google: el token llega en el fragmento (#access_token=…&state=…)
  async handleRedirect() {
    const h = location.hash.replace(/^#/, "");
    if (!/(^|&)(access_token|error)=/.test(h)) return null;
    const q = new URLSearchParams(h), saved = JSON.parse(sessionStorage.getItem("gstate") || "{}"); sessionStorage.removeItem("gstate");
    history.replaceState(null, "", redirectUri() + (saved.ruta || ""));
    if (!saved.state || saved.state !== q.get("state")) throw new Error("Respuesta de inicio de sesión de Google no válida (estado).");
    if (q.has("error")) throw new Error(q.get("error") === "access_denied" ? "No se concedió el permiso en Google." : q.get("error"));
    const concedidos = (q.get("scope") || "").split(" ");
    if (!concedidos.includes(SCOPES[0])) throw new Error("Google no ha concedido el permiso para la carpeta de la aplicación en Google Drive. Vuelva a intentarlo y marque esa casilla.");
    tok = { access_token: q.get("access_token"), exp: Date.now() + (Number(q.get("expires_in")) - 120) * 1000, account: tok?.account || null };
    try {   // nombre y correo de la cuenta (permisos «openid email profile»)
      const { r, body } = await fetchT("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: `Bearer ${tok.access_token}` } }, 15000, "json");
      if (r.ok) tok.account = { ...(tok.account || {}), name: body.name || body.email, user: body.email, id: body.sub };
    } catch {}
    await store.setMeta("gtoken", tok);
    return tok;
  },
  async getToken() {
    if (window.__TEST_TOKEN__) return window.__TEST_TOKEN__;
    if (tok?.access_token && tok.exp > Date.now()) return tok.access_token;
    const e = new Error(tok ? "El acceso a Google Drive ha caducado (dura una hora). Pulse «Renovar acceso» para continuar." : "Sesión no iniciada");
    e.code = "login_required"; throw e;
  },
  async getTokenFor() { const e = new Error("El envío de informes por correo solo está disponible con una cuenta de Microsoft."); e.code = "no_disponible"; throw e; },
  async setAccount(patch) { if (!tok) return; tok.account = { ...(tok.account || {}), ...patch }; await store.setMeta("gtoken", tok); },
  async logout() { tok = null; await store.delMeta("gtoken"); },
};
