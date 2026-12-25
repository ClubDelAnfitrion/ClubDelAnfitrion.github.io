# Avisos y correos

La función avisos.js se despliega en el sitio de Netlify de api-gratis. Requiere la cuenta de servicio privada del mismo proyecto Firebase y los permisos para enviar con Firebase Cloud Messaging. Verificá en Firebase que la clave pública VAPID de index.html corresponda al proyecto. No publiques la clave privada.

El visitante toca Recibir novedades y decide el permiso del navegador. La suscripción guarda un token de dispositivo en Firestore. En el panel se puede solicitar el recuento y revisar el estado de la cola. Un aviso manual o una publicación con aviso seleccionado usa lotes de hasta 50 destinatarios. La aceptación por FCM no acredita que se haya mostrado en cada dispositivo. Revisá la cola antes de repetir envíos sin confirmar.

Para correo comercial, configurá en el panel o en EMAILJS_NEWS_TEMPLATE_ID una plantilla de EmailJS diferente de la de acceso con to_email, to_name, subject y message. Sin plantilla se mantiene la apertura del cliente de correo para socios con permiso. Usá una casilla autorizada. Confirmá límites de envío y remitentes en el plan gratuito existente.

La función cumpleanos está programada a las 13 UTC en api-gratis/netlify.toml. Solo procesa saludos si el administrador activó esa opción y el socio aceptó correos y tiene fecha de nacimiento. Consultá los registros de Netlify y EmailJS ante errores o límites de cuota. No se envió ningún mensaje durante la preparación del ZIP.
