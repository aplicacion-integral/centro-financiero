# Centro Financiero

Aplicación web instalable (PWA) para el móvil y el ordenador. Guarda las anotaciones en la carpeta de la aplicación de su OneDrive personal, funciona sin conexión y lee las listas de cuentas, conceptos y activos de su libro de Excel. No usa bibliotecas externas: todo el código está en esta carpeta.

## Publicar en GitHub Pages
1. En GitHub, cree un repositorio público llamado `centro-financiero`.
2. «Add file» › «Upload files»: arrastre el contenido de esta carpeta (no la carpeta en sí) y pulse «Commit changes».
3. «Settings» › «Pages» › «Source: Deploy from a branch» › rama `main`, carpeta `/ (root)` › «Save».
4. En uno o dos minutos estará en `https://SUUSUARIO.github.io/centro-financiero/`.

## Conectar con Google Drive (opcional)
1. En https://console.cloud.google.com cree un proyecto y active la **Google Drive API** (APIs y servicios › Biblioteca).
2. En **Google Auth Platform**: *Branding* (nombre de la app y correos de contacto), *Audience* (tipo **External**; en *Testing* solo pueden entrar los usuarios de prueba que añada, hasta 100, y Google pide renovar el permiso cada 7 días; con *Publish app* puede entrar cualquier cuenta de Google) y *Data access* (permisos `.../auth/drive.appdata`, `openid`, `email`, `profile`; todos no sensibles).
3. *Clients* › **Create client** › tipo **Web application**:
   - Orígenes de JavaScript autorizados: `https://aplicacion-integral.github.io`
   - URI de redirección autorizados: `https://aplicacion-integral.github.io/centro-financiero/`
4. Copie el **ID de cliente** en `js/config.js` › `GOOGLE_CLIENT_ID`. Google mostrará también un «secreto de cliente»: **no lo copie en la aplicación ni lo comparta**; no se usa.
5. Los datos se guardan en la carpeta privada de la aplicación en Google Drive (no aparece entre sus archivos). El acceso dura una hora; después basta pulsar «Renovar acceso» en la cabecera.

## Conectar con OneDrive
1. Registre la aplicación en Microsoft Entra (cuentas personales, plataforma SPA, URI de redirección = la dirección anterior; permisos `Files.ReadWrite.AppFolder`, `User.Read`, `offline_access`).
2. Copie el «Id. de aplicación (cliente)» en `js/config.js` → `CLIENT_ID` y vuelva a subir ese archivo.
3. Abra la aplicación, pulse «Conectar con OneDrive» y acepte los permisos. Se creará la carpeta **OneDrive › Aplicaciones › Centro Financiero**.
4. Copie allí su libro de Excel y pulse «Ya lo he copiado». Después, en Ajustes, «Importar el histórico del Excel».

## Dónde está cada cosa
- `OneDrive/Aplicaciones/Centro Financiero/` → su libro de Excel.
- `OneDrive/Aplicaciones/Centro Financiero/datos/` → un archivo `.json` por anotación (movimiento, operación o valoración). Las anulaciones no borran el archivo: lo marcan como `"anulado": true`.

## Instalar en el móvil
- Android (Chrome): menú ⋮ › «Instalar aplicación».
- iPhone (Safari): botón Compartir › «Añadir a pantalla de inicio». Úsela siempre desde el icono: así Safari no borra los datos locales.

## Actualizar a una versión nueva
1. Descomprima el zip en su ordenador.
2. En el repositorio, «Add file» › «Upload files», arrastre TODO el contenido (no la carpeta) y pulse «Commit changes». Los archivos con el mismo nombre se sustituyen solos; no hace falta borrar nada antes.
3. Solo si una versión elimina archivos, bórrelos a mano (se indica en el historial de versiones).
4. Cuando aparezca la marca verde ✓, recargue la aplicación dos veces (Ctrl + F5).
