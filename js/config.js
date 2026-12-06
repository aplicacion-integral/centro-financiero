// Configuración de la aplicación. Solo hay que rellenar CLIENT_ID tras registrar la app en Microsoft Entra.
export const CONFIG = {
  REPO: "aplicacion-integral/centro-financiero",                                         // repositorio público de GitHub (fecha de la última actualización)
  GOOGLE_CLIENT_ID: "",                                                                // «ID de cliente» OAuth de Google Cloud (tipo «Aplicación web»); vacío = sin Google Drive
  CLIENT_ID: "ffc97a80-4c20-4441-b9f5-2619ce999383",                               // «Id. de aplicación (cliente)» de Entra
  AUTHORITY: "https://login.microsoftonline.com/consumers",
  SCOPES: ["openid", "offline_access", "User.Read", "Files.ReadWrite.AppFolder"],
  GRAPH: "https://graph.microsoft.com/v1.0",
  DATA_FOLDER: "datos",                       // subcarpeta de la carpeta de la aplicación en OneDrive
  VERSION: "2.14.0",
};
