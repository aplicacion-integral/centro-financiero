// Almacenamiento en la nube: OneDrive (Microsoft Graph) o Google Drive, según el proveedor con el que se inició sesión.
// Las dos implementaciones ofrecen las mismas operaciones y devuelven los elementos con la misma forma.
import { auth } from "./auth.js";
import { graph } from "./graph.js";
import { gdrive } from "./gdrive.js";
export const nube = new Proxy({}, { get: (_, k) => (auth.proveedor() === "google" ? gdrive : graph)[k] });
