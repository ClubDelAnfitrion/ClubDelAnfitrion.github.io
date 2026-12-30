# Publicación de Club del Anfitrión

**Este ZIP ya incluye la clave pública del Club en la línea 1 de acceso-recaptcha.js. Confirmá que la API de Netlify esté operativa antes de publicar.** Mientras falten la clave pública, las variables o la nueva API, el registro y el ingreso quedan bloqueados, incluido el formulario que se usa para entrar al panel. Conservá una sesión administrativa de respaldo durante el cambio. No pegues secretos en el chat, en JavaScript ni en archivos del repositorio.

## Servicio temporal de verificación

La rama `club-acceso-recaptcha` de Netlify atiende exclusivamente la verificación desde la web hasta que la función principal esté publicada. Mantené la rama disponible. Al abrir el ingreso o el registro, el cliente comprueba con OPTIONS si la función principal está lista y selecciona el servidor antes de enviar un único token. Las funciones de cuentas y códigos permanecen en producción. Mientras sigan en su versión anterior, no exigen por sí mismas la constancia del servidor temporal.

Cuando haya saldo suficiente, integrá la solicitud de GitHub y comprobá que la función principal responda 204 a OPTIONS, rechace tokens inválidos y valide las dos acciones con una cuenta controlada. Después de actualizar las pestañas anteriores, se puede retirar la ruta temporal y las excepciones de la rama. Cada entorno tiene su propio secreto.

## 1. Google Cloud y Firebase

1. Usá tu cuenta de Google y un proyecto bajo tu control. En [reCAPTCHA de Google Cloud](https://console.cloud.google.com/security/recaptcha) habilitá **reCAPTCHA Enterprise API**. El nombre de la API es el mismo para Essentials. Revisá en la consola el nivel, la cuota y la facturación del proyecto.
2. Creá una clave para **sitio web, con desafío de casilla de verificación y dificultad equilibrada**, con verificación de dominio activa. Agregá `clubdelanfitrion.com.ar` sin protocolo, puerto ni ruta. El sitio usa HTTPS sin www. Redirigí www a la raíz canónica. Para desarrollo usá preferentemente una clave separada con el dominio `localhost` y un entorno de prueba. También podés añadir localhost como segundo dominio en la interfaz de Google.
3. Copiá la clave pública en `acceso-recaptcha.js`, **línea 1**, entre las comillas de `SITE_KEY`. El mismo valor va en la variable de Netlify `RECAPTCHA_SITE_KEY`. No edites el archivo comprimido interno, que es una copia de entrega.
4. En [Credenciales](https://console.cloud.google.com/apis/credentials) creá una clave de API del mismo proyecto y restringila a **reCAPTCHA Enterprise API**. Sólo la usa el servidor. No uses una restricción de referentes HTTP de navegador para esta credencial. Si tenés una IP de salida estable, restringila también por IP.
5. En **Firebase Authentication → Configuración → Dominios autorizados**, comprobá el dominio principal y agregá `localhost` al proyecto de prueba. Mantené habilitado correo y contraseña. Revisá que el enlace de acción de recuperación apunte a `https://clubdelanfitrion.com.ar/acceso.html`.

## 2. Netlify

En **Project configuration → Environment variables**, cargá estas variables para Functions. Elegí el contexto de despliegue correcto y marcá los secretos como tales.

| Variable | Valor |
| --- | --- |
| RECAPTCHA_PROJECT_ID | ID textual del proyecto de Google Cloud de la clave |
| RECAPTCHA_SITE_KEY | Clave pública de la línea 1 |
| RECAPTCHA_API_KEY | Clave privada de API restringida a reCAPTCHA Enterprise API |
| RECAPTCHA_LOGIN_THRESHOLD | `0.5` como punto de partida |
| RECAPTCHA_REGISTER_THRESHOLD | `0.7` como punto de partida |
| RECAPTCHA_LOCAL_ORIGIN | Sólo en pruebas, por ejemplo `http://localhost:4173` con el puerto exacto y sin barra final |
| FIREBASE_SERVICE_ACCOUNT_JSON | Cuenta de servicio existente del proyecto Firebase, en JSON privado |
| CODIGO_SECRET | Secreto aleatorio largo existente, compartido por las funciones de cuentas, código y reCAPTCHA |
| CDA_EMAILJS_PRIVATE_KEY | Clave privada de EmailJS. La función de códigos también admite EMAILJS_PRIVATE_KEY |

Conservá los valores existentes de `EMAILJS_SERVICE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_CODE_TEMPLATE_ID` y, si se usa el envío antiguo por enlace, `EMAILJS_VERIFY_TEMPLATE_ID`. Revisá las demás variables que ya use el sitio antes de reemplazar el despliegue. Los puntajes son propuestas iniciales. Observá el tráfico real y ajustalos entre 0 y 1, excluyendo 0. No se aceptan valores faltantes o inválidos.

Usá el sitio Netlify existente `club-del-anfitrion-api-8a6f1.netlify.app`, con directorio base `api-gratis`, publicación `public`, funciones `functions` y Node 22. Netlify instala `firebase-admin` desde `package.json`. Compará las funciones remotas con las del ZIP antes de reemplazarlas. En particular, si hay un servicio antiguo de asistencia desplegado por separado, apagalo y retirale las credenciales. El ZIP no modifica servicios remotos.

El frontend apunta a la API de ese dominio. Para un entorno separado ajustá los enlaces de la API en la copia de pruebas y usá los valores públicos de prueba. No habilites localhost en el servidor de producción. En el directorio del sitio podés servir los archivos con `python -m http.server 4173 --bind 127.0.0.1` y entrar por `http://localhost:4173`. El permiso local de la API se limita a cuentas, código y verificación. Las operaciones comerciales mantienen sus restricciones originales.

## 3. Orden de publicación

1. Conservá copia de los despliegues y ajustes actuales. Probá las dos vistas contra la API configurada en un entorno aislado. Coordiná el cambio de Netlify y GitHub Pages en la misma ventana. El backend nuevo exige una constancia que el frontend anterior no envía. Si quedan pestañas con la versión vieja, recargá y volvé a ingresar.
2. Descomprimí el ZIP exterior. Subí el contenido a la raíz del repositorio y conservá `.nojekyll`, `CNAME` y el archivo de verificación de Google. No subas una carpeta contenedora adicional. El ZIP interno ya estaba en el proyecto y queda como copia actualizada. Si GitHub web limita la cantidad de archivos, usá GitHub Desktop o el ZIP adicional de cambios sobre la misma versión original.
3. Confirmá que Netlify haya desplegado por separado la API con sus variables. GitHub Pages sirve archivos estáticos. Verificá también la publicación de `firestore.rules` en el proyecto correcto tras revisar las reglas vigentes. El único cambio de reglas retira la lectura pública de la antigua configuración del asistente. No hace falta reemplazar los índices por este cambio.
4. Probá con una cuenta controlada el registro, ingreso, código, recuperación y salida. La evaluación falla de forma cerrada. Un código pendiente iniciado antes de la actualización o una verificación vencida pueden requerir cerrar sesión e ingresar otra vez. Seguí `ACTIVAR-AVISOS.md` para los avisos.
5. En el teléfono, abrí Administración con conexión. Firebase conserva la sesión local si el sistema lo admite. Safari y la app instalada pueden tener almacenamiento separado y pedir otro ingreso inicial. El sistema puede volver a pedir identificación si se eliminan los datos, se revoca la sesión o cambian los permisos. Cerrá sesión en los equipos compartidos. El cambio de nombre e ícono puede requerir reinstalar la app.

## 4. Google Search Console

- Reenviá [sitemap.xml](https://clubdelanfitrion.com.ar/sitemap.xml). Inspeccioná [la portada](https://clubdelanfitrion.com.ar/) y [el Club](https://clubdelanfitrion.com.ar/club-clientes.html), probá las URL publicadas y pedí indexación para ambas.
- En **Indexación → Páginas → No se ha encontrado (404) → Ejemplos**, revisá las rutas exactas del aviso. Para una URL movida, corregí el enlace de origen y configurá una redirección HTTP 301 al destino equivalente en el proveedor que sirve el dominio. GitHub Pages no interpreta las redirecciones del Netlify de la API. Si una URL ya no existe y no tiene reemplazo, que responda 404 es correcto.
- GitHub Pages ya sirve `producto.html` en `/producto` con HTTP 200. El navegador envía al visitante al catálogo y conserva los identificadores de producto válidos. Esta ruta lleva `noindex` y se excluye del sitemap. El 404 personalizado ofrece salidas y reconoce rutas históricas de productos en navegadores con JavaScript. Eso no cambia el estado HTTP de una ruta inexistente. Usá **Validar corrección** cuando estén resueltas las URL afectadas. Google decide cuándo indexa, el favicon y qué enlaces adicionales muestra. La recuperación está enlazada en el sitio, pero queda excluida de los resultados independientes para respetar el límite de dos páginas.
