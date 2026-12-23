// Inicio de sesión con cuenta personal de Microsoft (OneDrive): OAuth 2.0 + PKCE, sin bibliotecas externas.
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { fetchT, testToken } from "./util.js";
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, "");
let tok = null;
// Estado de PKCE del inicio de sesión en curso (code_verifier, state y cómo se pidió). Se guarda en localStorage, no en
// sessionStorage: en el móvil, sobre todo con la aplicación instalada, la vuelta de Microsoft puede llegar a otra pestaña o
// ventana (con su sessionStorage vacío) y el inicio de sesión fallaba con «estado no válido». Caduca a los 10 minutos, se borra
// al usarse y al cerrar la sesión (logout borra las claves «cf-»); el «state» se sigue exigiendo igual (S-05).
const PKCE = "cf-pkce", PKCE_MS = 10 * 60000;
// Solo se consume (y se borra) si el «state» de la respuesta coincide: un enlace con un «state» cualquiera no cancela un inicio de
// sesión en curso (S2-03). Si ha caducado, se borra sin usarlo. No guarda el correo: el login_hint se toma de la cuenta ya conocida (S2-04).
const leerPkce = (st) => { let s = null; try { s = JSON.parse(localStorage.getItem(PKCE) || "null") || JSON.parse(sessionStorage.getItem("pkce") || "null"); } catch {}
  const caducado = !!(s && s.exp && s.exp <= Date.now());
  if (!s || caducado || !st || s.state !== st) { if (caducado) purgarPkce(true); return null; }
  purgarPkce(true); return s; };
function purgarPkce(todo = false) { try { const s = JSON.parse(localStorage.getItem(PKCE) || "null"); if (todo || !s || (s.exp && s.exp <= Date.now())) localStorage.removeItem(PKCE); if (todo) sessionStorage.removeItem("pkce"); } catch { try { localStorage.removeItem(PKCE); } catch {} } }
export const authMs = {
  configured: () => !!CONFIG.CLIENT_ID,
  async load() { purgarPkce(); tok = (await store.getMeta("token")) || null; return tok; },
  account: () => tok?.account || null,
  signedIn: () => !!tok?.refresh_token || (!!tok?.access_token && tok.exp > Date.now()),
  // Inicio de sesión a nivel superior (nunca en un marco: los navegadores bloquean las cookies de terceros).
  // silencioso: prompt=none con login_hint → si la sesión de Microsoft sigue viva vuelve sin pedir nada; si no, Microsoft
  // responde login_required/interaction_required y se repite una vez con la selección de cuenta normal (ver handleRedirect).
  // auto: intento automático al abrir la aplicación; si no sale en silencio, no se pasa a la pantalla de Microsoft.
  async login(hint, extra = [], { silencioso = false, auto = false, seleccionar = false } = {}) {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    const state = b64url(crypto.getRandomValues(new Uint8Array(12)));
    const sil = !!(silencioso && hint);
    localStorage.setItem(PKCE, JSON.stringify({ verifier, state, exp: Date.now() + PKCE_MS, silencioso: sil, auto: sil && auto, extra }));
    const p = new URLSearchParams({ client_id: CONFIG.CLIENT_ID, response_type: "code", redirect_uri: redirectUri(), response_mode: "query",
      scope: [...CONFIG.SCOPES, ...extra].join(" "), code_challenge: challenge, code_challenge_method: "S256", state });
    if (hint) p.set("login_hint", hint);
    if (sil) p.set("prompt", "none"); else if (!hint || seleccionar) p.set("prompt", "select_account");
    location.assign(`${CONFIG.AUTHORITY}/oauth2/v2.0/authorize?${p}`);
  },
  // Al volver de Microsoft: canjear el código por tokens
  async handleRedirect() {
    const q = new URLSearchParams(location.search);
    if (!q.has("code") && !q.has("error")) return null;
    history.replaceState(null, "", redirectUri());
    // Primero el «state»: una respuesta (también de error) que no corresponde a un inicio de sesión empezado aquí se ignora
    // sin mostrar nada; así nadie puede hacer que la aplicación muestre un mensaje suyo con un enlace (RFC 6749 §4.1.2.1).
    const saved = leerPkce(q.get("state")) || {};
    if (!saved.state || saved.state !== q.get("state")) { if (q.has("error")) return null; throw new Error("Respuesta de inicio de sesión no válida (estado)."); }
    if (q.has("error")) {
      const cod = String(q.get("error") || "").slice(0, 40);
      // El intento silencioso no ha podido (no hay sesión de Microsoft viva o hace falta elegir cuenta): si lo pidió el usuario
      // se repite una sola vez con la selección de cuenta normal; si fue el intento automático al abrir, se deja el aviso
      if (saved.silencioso && ["login_required", "interaction_required", "consent_required", "account_selection_required"].includes(cod)) return { repetir: !saved.auto, hint: tok?.account?.user || "", extra: saved.extra || [] };
      const desc = String(q.get("error_description") || "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 200);
      const txt = { access_denied: "Ha cancelado el inicio de sesión o no ha concedido el permiso.", consent_required: "Hace falta conceder el permiso a la aplicación.", interaction_required: "Hace falta volver a iniciar sesión.", login_required: "Hace falta volver a iniciar sesión.", temporarily_unavailable: "El servicio de inicio de sesión de Microsoft no está disponible ahora mismo.", server_error: "El servicio de inicio de sesión de Microsoft ha fallado." }[cod] || "No se ha podido iniciar sesión con Microsoft.";
      throw new Error(desc ? `${txt} (${desc})` : txt);
    }
    await this._token({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirectUri(), code_verifier: saved.verifier });
    try { localStorage.removeItem("cf-sesion-caducada"); } catch {}
    return tok;
  },
  async _token(params) {
    let r, j;
    try { ({ r, body: j } = await fetchT(`${CONFIG.AUTHORITY}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CONFIG.CLIENT_ID, scope: CONFIG.SCOPES.join(" "), ...params }) }, 30000, "json")); }
    catch (e) { if (e.timeout) throw new Error("El servicio de inicio de sesión de Microsoft no responde (" + e.message + ")"); throw e; }
    if (!r.ok) { const e = new Error(j.error_description || j.error || "Error de autenticación"); e.code = j.error; throw e; }
    let account = tok?.account || null;
    if (j.id_token) { try { const p = JSON.parse(atob(j.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      const nuevo = { name: p.name, user: p.preferred_username || p.email, id: p.oid || p.sub || p.preferred_username };
      account = { ...(account || {}), ...Object.fromEntries(Object.entries(nuevo).filter(([, v]) => v)) }; } catch {} }   // no perder el nombre obtenido del perfil
    tok = { access_token: j.access_token, refresh_token: j.refresh_token || tok?.refresh_token, exp: Date.now() + (j.expires_in - 120) * 1000, account };
    await store.setMeta("token", tok); await store.setMeta("sesionOk", Date.now());   // última sesión válida (intento automático al abrir: S2-05)
  },
  // Token válido para Microsoft Graph; lanza error con code "login_required" si hay que volver a entrar
  async getToken() {
    if (testToken()) return testToken();
    if (tok?.access_token && tok.exp > Date.now()) return tok.access_token;
    if (!tok?.refresh_token) { const e = new Error("Sesión no iniciada"); e.code = "login_required"; throw e; }
    // Una sola renovación a la vez: las peticiones paralelas de la sincronización esperan a la misma (si cada una renovase
    // por su cuenta, un «invalid_grant» tardío podía anular el token que otra acababa de obtener)
    if (!this._ref) this._ref = (async () => {
      const usado = tok.refresh_token;
      try { await this._token({ grant_type: "refresh_token", refresh_token: usado }); }
      catch (e) { const caduca = ["invalid_grant", "interaction_required", "login_required"].includes(e.code);
        // Refresh token caducado (AADSTS700084: en una SPA dura 24 h fijas) o revocado: se olvida (no se vuelve a probar) y se
        // anota la caducidad. Los datos y la cola de cambios del dispositivo no se tocan; se envían al volver a conectar.
        if (caduca && tok?.refresh_token === usado) { tok.refresh_token = null; await store.setMeta("token", tok); try { localStorage.setItem("cf-sesion-caducada", String(Date.now())); } catch {} }
        if (caduca) { e.code = "login_required"; e.message = "La sesión con Microsoft ha caducado (dura 24 h por norma de Microsoft)."; } throw e; }
    })().finally(() => { this._ref = null; });
    await this._ref;
    return tok.access_token;
  },
  // Token para un permiso adicional (p. ej. Mail.Send) sin tocar el de la sincronización. Si el usuario aún no lo ha
  // concedido, lanza un error con code "consent_required": hay que volver a entrar pidiendo ese permiso.
  async getTokenFor(scopes) {
    if (testToken()) return testToken();
    const k = scopes.join(" "); this._extra = this._extra || {};
    if (this._extra[k] && this._extra[k].exp > Date.now()) return this._extra[k].t;
    if (!tok?.refresh_token) { const e = new Error("Sesión no iniciada"); e.code = "login_required"; throw e; }
    const { r, body: j } = await fetchT(`${CONFIG.AUTHORITY}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CONFIG.CLIENT_ID, grant_type: "refresh_token", refresh_token: tok.refresh_token, scope: [...scopes, "offline_access"].join(" ") }) }, 30000, "json");
    if (!r.ok || !j.access_token) { const e = new Error(j.error_description || j.error || "Permiso no concedido"); e.code = "consent_required"; throw e; }
    if (j.refresh_token) { tok.refresh_token = j.refresh_token; await store.setMeta("token", tok); }
    this._extra[k] = { t: j.access_token, exp: Date.now() + (j.expires_in - 120) * 1000 }; return j.access_token;
  },
  // Vuelve a leer el token guardado (p. ej., la vuelta de Microsoft se completó en otra pestaña o ventana): true si ahora hay sesión
  async recargar() { const antes = this.signedIn(); await this.load(); return !antes && this.signedIn(); },
  // Había una sesión (se conoce la cuenta) y ya no sirve: hay que volver a conectar
  caducada: () => !!tok?.account && !authMs.signedIn(),
  // Sustituye el token en memoria y en el dispositivo (cambio de cuenta con cambios pendientes: S2-01)
  async setToken(t) { tok = t || null; if (t) await store.setMeta("token", t); else await store.delMeta("token"); },
  async setAccount(patch) { if (!tok) return; tok.account = { ...(tok.account || {}), ...patch }; await store.setMeta("token", tok); },
  async logout() { tok = null; try { localStorage.removeItem(PKCE); localStorage.removeItem("cf-sesion-caducada"); localStorage.removeItem("cf-recon-auto"); sessionStorage.removeItem("pkce"); } catch {} await store.delMeta("token"); },
};
