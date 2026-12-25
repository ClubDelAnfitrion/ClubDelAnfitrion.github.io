# Publicación de Club del Anfitrión

## Antes de publicar

1. Verificá que el titular Fernando Carlini, la razón social Carlini Fernando Alberto y el CUIT coincidan con la constancia de inscripción de ARCA. La constancia no venía en el repositorio. Los datos publicados en el HTML son los aportados por el responsable. Revisá también la gestión de datos, los plazos de conservación y el circuito de arrepentimiento con el titular.
2. Conservá una copia de los ajustes actuales y del despliegue anterior de Netlify. El ZIP original no incluía las funciones de avisos, administración de Clubcito ni consultas públicas. Compará las versiones si había otras en producción. La versión incluida usa respuestas locales predeterminadas. No hay un modelo generativo conectado, análisis automático de imágenes ni uso de AI Gateway. Las instrucciones de IA del panel quedan guardadas para una futura integración.
3. Configurá el proyecto existente de Netlify con directorio base api-gratis, publicación public y funciones functions. Conservá el dominio club-del-anfitrion-api-8a6f1.netlify.app. La API acepta la URL principal con HTTPS y sin www. Conservá la redirección de www al dominio principal en el hosting. Netlify debe instalar firebase-admin desde package.json. No borres funciones remotas sin comparar antes.
4. En el entorno privado de las funciones configurá FIREBASE_SERVICE_ACCOUNT_JSON para clubdelanfitrion-8a6f1, CODIGO_SECRET y EMAILJS_PRIVATE_KEY o CDA_EMAILJS_PRIVATE_KEY. No subas esos valores al repositorio. Confirmá las referencias públicas EMAILJS_SERVICE_ID, EMAILJS_PUBLIC_KEY y EMAILJS_CODE_TEMPLATE_ID en EmailJS. La plantilla de acceso recibe to_email, codigo, motivo, reset_url, email_titulo y email_mensaje. La ruta heredada por enlace usa EMAILJS_VERIFY_TEMPLATE_ID, verification_code y origin. La recuperación estándar usa Firebase Authentication. Verificá el dominio autorizado y el enlace de acción a https://clubdelanfitrion.com.ar/acceso.html.
5. Publicá Netlify. Ingresá al panel actualizado con la cuenta autorizada y revisá los valores de Ajustes antes de guardar. Usá una copia local o de prepublicación autorizada para preparar la migración. Guardar Ajustes mueve los campos de pago de settings/general a settings/pago en un lote y elimina los campos bancarios públicos. Confirmá que settings/general no contenga alias, cbu, banco ni medioPago. Si están presentes las nuevas reglas bloquean la lectura pública de ese documento completo. Revisá que los campos de contacto, horarios y galería estén en settings/general y no dependan del antiguo ajustes/general.
6. Revisá settings/puntos en el panel. Usá 1000 pesos y 10 puntos. Un valor ya guardado en Firestore tiene prioridad sobre los valores predeterminados. El cambio no modifica saldos históricos. No hay niveles ni vencimiento de puntos mientras la cuenta permanezca activa.
7. Desde la raíz publicá las reglas y los índices en el proyecto correspondiente con el comando siguiente, después de revisar el proyecto seleccionado y cualquier aviso de borrado de índices.

```sh
firebase deploy --only firestore:rules,firestore:indexes --project clubdelanfitrion-8a6f1
```

8. Subí el contenido de la raíz del ZIP a la rama que sirve GitHub Pages. Conservá CNAME, .nojekyll y el archivo de verificación de Google. El ZIP interno se conserva como copia actualizada del repositorio. No requiere otra extracción para publicar. GitHub Pages sirve contenido estático. Un commit por sí solo no actualiza Firestore ni ejecuta las funciones de Netlify.
9. Comprobá en el dominio final el acceso del cliente y administrador, un pedido de prueba, la recepción de correos, un canje, un arrepentimiento y los avisos en un dispositivo autorizado. No envíes notificaciones a toda la clientela durante las pruebas. Controlá las cuotas gratuitas de Firebase, Netlify, Cloudinary y EmailJS. No se incorporan suscripciones ni funciones de Firebase que requieran Blaze.

## Seguimiento

- La guía ACTIVAR-AVISOS.md explica los avisos y las plantillas opcionales.
- Las solicitudes web de arrepentimiento se registran en Firestore y reciben un código en pantalla. Revisá Pedidos en el panel. El enlace de correo y el de WhatsApp abren un borrador que debe enviar el cliente. Las solicitudes recibidas directamente por esos canales necesitan una constancia del equipo dentro de las 24 horas. La recepción no cancela automáticamente la compra.
- La baja, la supresión y el cumplimiento de los plazos de conservación requieren gestión del titular. El sitio no borra comprobantes automáticamente. Revisá periódicamente los registros de avisos, correos y límites de uso.
- Revisá el preset de subida pública en Cloudinary, con formatos, tamaños, carpeta y límites restringidos. La clave de configuración web de Firebase y la clave pública VAPID son visibles por diseño. Aplicá restricciones de API compatibles con los dominios y proveedores de acceso habilitados.
- En Search Console reenviá sitemap.xml y solicitá rastreo de la portada. La imagen social lleva ?v=2. Para probar una nueva lectura en WhatsApp se puede compartir https://clubdelanfitrion.com.ar/?v=2. Google y WhatsApp deciden las fechas de actualización.
