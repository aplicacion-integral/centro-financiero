// Inicio de sesión con cuenta personal de Microsoft: OAuth 2.0 + PKCE, sin bibliotecas externas.
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { fetchT } from "./util.js";
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, "");
let tok = null;
export const auth = {
  configured: () => !!CONFIG.CLIENT_ID,
  async load() { tok = (await store.getMeta("token")) || null; return tok; },
  account: () => tok?.account || null,
  signedIn: () => !!tok?.refresh_token || (!!tok?.access_token && tok.exp > Date.now()),
  async login(hint) {
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    const state = b64url(crypto.getRandomValues(new Uint8Array(12)));
    sessionStorage.setItem("pkce", JSON.stringify({ verifier, state }));
    const p = new URLSearchParams({ client_id: CONFIG.CLIENT_ID, response_type: "code", redirect_uri: redirectUri(), response_mode: "query",
      scope: CONFIG.SCOPES.join(" "), code_challenge: challenge, code_challenge_method: "S256", state });
    if (hint) p.set("login_hint", hint); else p.set("prompt", "select_account");
    location.assign(`${CONFIG.AUTHORITY}/oauth2/v2.0/authorize?${p}`);
  },
  // Al volver de Microsoft: canjear el código por tokens
  async handleRedirect() {
    const q = new URLSearchParams(location.search);
    if (!q.has("code") && !q.has("error")) return null;
    history.replaceState(null, "", redirectUri());
    if (q.has("error")) throw new Error(q.get("error_description") || q.get("error"));
    const saved = JSON.parse(sessionStorage.getItem("pkce") || "{}"); sessionStorage.removeItem("pkce");
    if (!saved.state || saved.state !== q.get("state")) throw new Error("Respuesta de inicio de sesión no válida (estado).");
    await this._token({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirectUri(), code_verifier: saved.verifier });
    return tok;
  },
  async _token(params) {
    let r, j;
    try { ({ r, body: j } = await fetchT(`${CONFIG.AUTHORITY}/oauth2/v2.0/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CONFIG.CLIENT_ID, scope: CONFIG.SCOPES.join(" "), ...params }) }, 30000, "json")); }
    catch (e) { if (e.timeout) throw new Error("El servicio de inicio de sesión de Microsoft no responde (" + e.message + ")"); throw e; }
    if (!r.ok) { const e = new Error(j.error_description || j.error || "Error de autenticación"); e.code = j.error; throw e; }
    let account = tok?.account || null;
    if (j.id_token) { try { const p = JSON.parse(atob(j.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); account = { name: p.name, user: p.preferred_username || p.email, id: p.oid || p.sub || p.preferred_username }; } catch {} }
    tok = { access_token: j.access_token, refresh_token: j.refresh_token || tok?.refresh_token, exp: Date.now() + (j.expires_in - 120) * 1000, account };
    await store.setMeta("token", tok);
  },
  // Token válido para Microsoft Graph; lanza error con code "login_required" si hay que volver a entrar
  async getToken() {
    if (window.__TEST_TOKEN__) return window.__TEST_TOKEN__;
    if (tok?.access_token && tok.exp > Date.now()) return tok.access_token;
    if (!tok?.refresh_token) { const e = new Error("Sesión no iniciada"); e.code = "login_required"; throw e; }
    try { await this._token({ grant_type: "refresh_token", refresh_token: tok.refresh_token }); }
    catch (e) { if (e.code === "invalid_grant" || e.code === "interaction_required") { tok.refresh_token = null; await store.setMeta("token", tok); e.code = "login_required"; } throw e; }
    return tok.access_token;
  },
  async setAccount(patch) { if (!tok) return; tok.account = { ...(tok.account || {}), ...patch }; await store.setMeta("token", tok); },
  async logout() { tok = null; await store.delMeta("token"); },
};
