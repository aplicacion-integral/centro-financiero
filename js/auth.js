// Inicio de sesión: cuenta de Microsoft (OneDrive). Quien use Gmail puede crear gratis una cuenta de Microsoft con esa
// misma dirección de correo. Se mantiene esta fachada para que el resto de la aplicación no dependa del módulo concreto.
import { authMs } from "./auth-ms.js";
export const auth = {
  proveedor: () => "ms",
  nube: () => "OneDrive",
  disponibles: () => ({ ms: authMs.configured() }),
  configured: () => authMs.configured(),
  load: () => authMs.load(),
  account: () => authMs.account(),
  signedIn: () => authMs.signedIn(),
  login: (hint, extra = [], op) => authMs.login(hint, extra, op),
  recargar: () => authMs.recargar(),
  caducada: () => authMs.caducada(),
  setToken: (t) => authMs.setToken(t),
  handleRedirect: () => authMs.handleRedirect(),
  getToken: () => authMs.getToken(),
  getTokenFor: (scopes) => authMs.getTokenFor(scopes),
  setAccount: (patch) => authMs.setAccount(patch),
  logout: () => authMs.logout(),
};
