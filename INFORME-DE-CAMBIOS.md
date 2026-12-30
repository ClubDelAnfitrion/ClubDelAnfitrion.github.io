# Club del Anfitrión · Cambios del sitio

La entrega incluye todos los archivos originales por ruta y los nuevos. El ZIP interno se regeneró con el contenido actualizado, sin incluirse a sí mismo. La referencia para la clave pública es la línea 1 de `acceso-recaptcha.js`. Revisá `GUIA-DE-PUBLICACION.md` antes de desplegar.

- **Acceso.** Se usa reCAPTCHA Essentials con casilla oscura y evaluación por puntaje. Se carga automáticamente al mostrar el ingreso o el registro. Cada panel mantiene su casilla y la misma clave pública. Cada envío consume un token único. En cada envío se pide un token nuevo y se consulta la función de Netlify. Google recibe el token, la clave pública y la acción esperada. La API comprueba origen, dominio, acción, validez y puntaje. Emite una constancia firmada ligada al correo y al origen, con un plazo de 20 minutos y una ventana de inicio de sesión de dos minutos. El enlace de recuperación abre su propia pantalla. No existe un archivo functions/index.js de autenticación en el proyecto.
- **Catálogo y Club.** La ficha aparece mediante un fundido sin movimiento desde abajo. Volver al catálogo recupera la posición de lectura. En móvil se priorizan los accesos del Club y las cinco pestañas de socios quedan a la vista. Se restauró el favicon original y se reservó el dibujo con ADMIN para la app administrativa. Se conservaron los logos internos.
- **Búsqueda.** El sitemap contiene únicamente la raíz y el Club. Se corrigieron las directivas de indexación de las páginas legales, la descripción del Club y los enlaces de recuperación. La dirección histórica `/producto` se resuelve mediante `producto.html` en GitHub Pages. Lleva al catálogo o conserva el identificador de la ficha y queda fuera del índice. La pantalla de error incluye accesos útiles y reconoce rutas históricas de productos.
- **Administración.** La app instalada se llama Administración, con iconos propios. Mantiene la sesión local de Firebase donde lo permite el dispositivo y sigue verificando la autorización. Hay filtros para stock bajo y archivados, listado compacto, atajos de ajustes, cámara, optimización de fotos y progreso de transferencia. Se incorporó el envío de avisos que faltaba en la API original.
- **Retiro del asistente.** Se retiraron la interfaz, administración, consultas, carga remota y lecturas públicas de su configuración. Las rutas antiguas del script y la hoja de estilos quedan inertes para sobrescribir las copias que ya existan al cargar por GitHub web. El antiguo controlador de Cloudflare devuelve 410 al desplegarse. Se conservaron las herramientas de contacto manual y asignación de cupones. Los controles de correo automatizado que dependían de la función de administración ausente se retiraron junto con ese módulo.
- **Alcance.** Se mantuvieron la firma de autoría, la lógica de pedidos y reservas, los archivos de detalle de pedidos y la verificación de propiedad de Google.

## Inventario de archivos incluidos en la actualización

### Modificados (29)

- `404.html`
- `ACTIVAR-AVISOS.md`
- `Club-del-Anfitrion-Sitio-Completo.zip`
- `GUIA-DE-PUBLICACION.md`
- `INFORME-DE-CAMBIOS.md`
- `RESULTADOS-DE-PRUEBAS.md`
- `acceso.html`
- `admin-192.png`
- `admin-512.png`
- `admin-manifest.json`
- `admin-sw.js`
- `admin.html`
- `api-gratis/functions/codigo.js`
- `api-gratis/functions/cuentas.js`
- `arrepentimiento.html`
- `cloudflare/clubcito-ai.mjs`
- `club-clientes.html`
- `club-surface.js`
- `clubcito.css`
- `clubcito.js`
- `experiencia.css`
- `experiencia.js`
- `firebase-messaging-sw.js`
- `firestore.rules`
- `index.html`
- `privacidad.html`
- `producto.css`
- `sitemap.xml`
- `terminos.html`

### Nuevos (10)

- `acceso-recaptcha.js`
- `admin-180.png`
- `admin-movil.css`
- `admin-movil.js`
- `api-gratis/acceso.js`
- `api-gratis/functions/avisos.js`
- `api-gratis/functions/recaptcha.js`
- `api-gratis/test/acceso.test.js`
- `aviso-96.png`
- `producto.html`
