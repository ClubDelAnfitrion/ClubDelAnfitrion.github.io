# Pruebas locales y límites

## Comprobaciones realizadas

- Inventario comparado con las 79 rutas originales del ZIP de GitHub, incluido el archivo comprimido interno. Se comprobó la integridad de ambas copias y la presencia de index.html en la raíz.
- Navegación local por las 25 páginas HTML, incluidas las auxiliares y las de error. El documento de verificación de Google se comprobó como texto. Las páginas privadas redirigieron al acceso sin una sesión autorizada. Una primera apertura concurrente tardó en iniciar sesión. Al recargar se mostró la vista de visitante del Club y el panel redirigió al acceso. Se agregó una opción de reintento para esperas largas.
- Se revisaron los mensajes de consola de las vistas probadas, la restricción por edad, el acceso de mayores, las preferencias de cookies, la carga pública del catálogo, el agregado al carrito, el subtotal y la redirección a identificación al pedir sin sesión. Se comprobó el silencio inicial de los avisos. En el navegador de prueba se cargaron la portada AVIF y las fotos adaptables de Cloudinary.
- Control de sintaxis de scripts y módulos, metadatos sociales, rutas estáticas locales, JSON-LD, XML, manifiesto, dimensiones de imágenes, apertura de AVIF y JPG, iconos y peso de la imagen social. No se detectaron claves privadas o contraseñas administrativas literales en la revisión del código.
- En un DOM de prueba se ejecutaron los controladores de carga, error, reintento y vacío, la respuesta de pedido y el vaciado del carrito. Se probaron la carga y edición del formulario de productos con respuestas simuladas de subida y persistencia.
- En el emulador de Firestore se verificaron permisos de administrador, usuario y visitante, documentos personales, actividad, ajustes bancarios, alta y edición de producto, rechazo de cupón ajeno, pedido repetido, motivo de cancelación y restitución de stock. También se probaron puntos por venta, canje único, consumo de voucher con permisos, rechazo de segundo uso, reserva repetida y constancia de arrepentimiento sin duplicados.
- Se ejecutó el código de verificación y sesión con Firebase Auth y transporte de EmailJS simulados. Se revisaron la generación del enlace de recuperación, el límite de reenvíos, el uso único del código y el saludo de cumpleaños con permiso y deduplicación. Se comprobó el cambio de día en horario de Córdoba.

## Pendiente de verificación en el entorno del comercio

No se validaron la constancia ARCA, los planes y cuotas contratados, las credenciales del servidor, la entrega en casillas reales, el restablecimiento completo con una cuenta real, el acceso privado de un administrador, la subida efectiva a Cloudinary ni la recepción de push. No se enviaron notificaciones o correos a clientes ni se modificó la base del comercio. No se verificaron todos los destinos externos ni la apariencia final en Google o WhatsApp. Las pruebas locales no sustituyen un control de producción después de desplegar GitHub Pages, Firestore y Netlify.
