# Centro Financiero

Aplicación web instalable (PWA) para el móvil y el ordenador. Guarda las anotaciones en la carpeta de la aplicación de su OneDrive personal, funciona sin conexión y lee las listas de cuentas, conceptos y activos de su libro de Excel. Todo el código está en esta carpeta; la única biblioteca externa es pdf.js (`js/vendor/pdfjs`, de Mozilla, Apache-2.0), que lee los extractos en PDF.

## Publicar en GitHub Pages
1. En GitHub, cree un repositorio público llamado `centro-financiero`.
2. «Add file» › «Upload files»: arrastre el contenido de esta carpeta (no la carpeta en sí) y pulse «Commit changes».
3. «Settings» › «Pages» › «Source: Deploy from a branch» › rama `main`, carpeta `/ (root)` › «Save».
4. En uno o dos minutos estará en `https://SUUSUARIO.github.io/centro-financiero/`.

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

## Derechos

© 2026 X.C.I. Todos los derechos reservados (excepto `js/vendor/pdfjs`: pdf.js, de Mozilla y colaboradores, licencia Apache-2.0). Este repositorio es público para poder servir la aplicación con GitHub Pages, pero no se publica con ninguna licencia de uso: no se autoriza a reproducir, distribuir, modificar ni crear obras derivadas del código, los textos o el diseño sin permiso expreso del autor. La aplicación no incluye fuentes tipográficas; la única librería de terceros es pdf.js. Detalle en la propia aplicación: «Más información › Derechos y licencias».
