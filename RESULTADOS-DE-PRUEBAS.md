# Pruebas y límites de esta entrega

## Verificado en el entorno local

- Chromium recorrió los 26 documentos HTML iniciales, incluidos la página de la API y el archivo de verificación de Google. Se probaron anchos de 320, 360, 375, 390, 768, 1280 y 1366 px en diferentes recorridos. Las vistas de usuario revisadas no presentaron desplazamiento horizontal de página. El archivo de Google contiene sólo texto de verificación.
- Se revisaron las referencias locales estáticas, los identificadores HTML duplicados, la sintaxis de los scripts externos e integrados, los JSON y los datos estructurados. Se leyeron las cabeceras de 37 imágenes y los datos del video H.264.
- Acceso en escritorio y móvil con cambio entre registro e ingreso. Se midieron 15 px por encima y por debajo de la casilla. Se probó el orden de evaluación, autenticación, guardado de perfil y solicitud del código. Se simularon token vacío, rechazo, caída de red, script bloqueado y falta de clave. En esos casos no se inició la autenticación ni se pidió un código y el botón volvió a estar disponible. Se verificó un reintento correcto y la recuperación desde el enlace sin cargar reCAPTCHA.
- Con Node se ejecutaron las 14 pruebas de `api-gratis/test/acceso.test.js` sobre el endpoint y la constancia. Pasaron las 14. Para repetirlas desde la raíz, ejecutá `node --test api-gratis/test/acceso.test.js`. Se ensayó además el rechazo de solicitudes de correo sin constancia válida y de un guardado inicial sin verificación.
- Se probaron el catálogo con datos de ejemplo, la ficha desde una posición desplazada, la vuelta al catálogo y un enlace directo con movimiento reducido. En el Club se probaron la vista de invitado y las pestañas de resumen, canjes, actividad y datos personales con una cuenta simulada.
- El panel redirigió a acceso sin sesión. Con un usuario de prueba autorizado se revisaron el menú, filtros de stock y archivados, editor, selección de archivo de cámara, detección de duplicados, eliminación de la vista previa, ajustes y vista previa de avisos. Una imagen sintética de 3,38 MB se redujo a 1,63 MB y 1920 px de ancho. El resultado depende de la imagen.
- Se simularon 62 dispositivos, dos tokens inválidos y dos lotes en la función de avisos. Se comprobó el permiso de administración, el recuento, el tratamiento de tokens inválidos y que repetir una solicitud de una cola ya terminada no vuelva a enviarla.

## Límites

- Estas pruebas usaron Chromium con vistas adaptadas y servicios simulados. No se crearon cuentas reales, no se enviaron correos ni notificaciones y no se hicieron compras, reservas o escrituras de producción. Quedan por comprobar la instalación, la cámara y la recepción de avisos en teléfonos físicos, la persistencia entre aperturas y los servicios con las credenciales del titular.
- La verificación del servidor protege el flujo implementado, el guardado inicial por contraseña y el envío de códigos de acceso. La autenticación de correo y contraseña sigue usando el SDK público de Firebase. Una evaluación propia previa no impone esa política a llamadas externas directas a Firebase Auth. Si necesitás esa garantía, evaluá también la protección propia de Identity Platform según el plan del proyecto.

## Seguimiento de publicación

- Google Search Console detectó un único 404 en `/producto`. GitHub Pages ya ofrece la página de transición en esa ruta, sin añadirla al sitemap. Se verificó HTTP 200 para `/producto`, `/producto.html` y `/producto?id=ejemplo`. Se probaron ocho variantes del destino con y sin identificador.
- Se inició la validación de la corrección en Search Console. El sitemap reenviado aparece como correcto con dos páginas descubiertas. Las inspecciones de la portada y del Club confirmaron que ambas estaban indexadas. Se solicitó la retirada individual de `terminos.html` de los resultados mientras Google vuelve a rastrear la etiqueta `noindex`. La página sigue disponible en el sitio.
- En la vista previa de Netlify, las acciones `login` y `register` admitieron la solicitud OPTIONS del dominio del Club (204) y rechazaron el envío sin token (400). La verificación de la rama usa el proyecto del Club con los valores de entorno asignados a esa rama. Se comprobó la respuesta 204 de OPTIONS y el rechazo 403 de un token inválido para ambas acciones. La prueba completa requiere la publicación conjunta del frontend y las funciones, y una cuenta de prueba controlada.

- Se verificó la casilla horizontal de Google a 320, 360 y 390 px. El diseño se adapta al ancho de la pantalla sin recargar el widget al aparecer el teclado. El cambio de panel y la recuperación se probaron con servicios simulados a 320, 360, 379, 380, 390 y 1366 px. Queda pendiente verificar un token real contra la API publicada.
