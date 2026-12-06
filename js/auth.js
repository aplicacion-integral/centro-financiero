// Inicio de sesión: fachada común para Microsoft (OneDrive) y Google (Google Drive).
// El proveedor elegido se recuerda en este dispositivo; el resto de la aplicación no necesita saber cuál es.
import { store } from "./store.js";
import { authMs } from "./auth-ms.js";
import { authGoogle } from "./auth-google.js";

let prov = "ms";
const cur = () => (prov === "google" ? authGoogle : authMs);
export const auth = {
  proveedor: () => prov,
  nube: () => (prov === "google" ? "Google Drive" : "OneDrive"),
  disponibles: () => ({ ms: authMs.configured(), google: authGoogle.configured() }),
  configured: () => cur().configured(),
  async load() { prov = window.__TEST_PROV__ || (await store.getMeta("proveedor")) || "ms"; await authMs.load(); await authGoogle.load(); return cur().account(); },
  account: () => cur().account(),
  signedIn: () => cur().signedIn(),
  // Sesión iniciada antes, pero el acceso ha caducado (en Google, cada hora): hay que pulsar para renovarlo
  caducado: () => !!cur().account() && !cur().signedIn(),
  async login(hint, extra = [], proveedor) {
    if (proveedor && proveedor !== prov) { prov = proveedor; }
    await store.setMeta("proveedor", prov);
    return cur().login(hint, extra);
  },
  async handleRedirect() {
    const g = await authGoogle.handleRedirect();
    if (g) { prov = "google"; await store.setMeta("proveedor", "google"); return g; }
    const m = await authMs.handleRedirect();
    if (m) { prov = "ms"; await store.setMeta("proveedor", "ms"); }
    return m;
  },
  getToken: () => cur().getToken(),
  getTokenFor: (scopes) => cur().getTokenFor(scopes),
  setAccount: (patch) => cur().setAccount(patch),
  async logout() { await cur().logout(); await store.delMeta("proveedor"); prov = "ms"; },
};
