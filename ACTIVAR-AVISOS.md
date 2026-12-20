# Activación de los avisos de Club del Anfitrión

La publicación en GitHub Pages sirve la web. El envío requiere desplegar la función y las reglas en Firebase por separado.

1. En Firebase, seleccioná clubdelanfitrion-8a6f1. En Configuración del proyecto → Cloud Messaging → Configuración web → Certificados push web, generá el par de claves y copiá la pública entre las comillas del marcador en index.html. La privada queda en Firebase.
2. Para desplegar Cloud Functions, el proyecto requiere el plan Blaze. Verificá que estén habilitadas Firebase Cloud Messaging API y FCM Registration API en Google Cloud. Usá Node.js 22 y Firebase CLI con acceso al proyecto.
3. Desde la raíz descomprimida ejecutá una vez los siguientes comandos. Las reglas reemplazan las publicadas con la versión adjunta ampliada.
   
   ```sh
   firebase login
   npm --prefix functions install
   firebase deploy --only firestore:rules,functions:club-avisos --project clubdelanfitrion-8a6f1
   ```

4. Subí los archivos del ZIP con el index.html actualizado a la raíz de GitHub Pages. Excluí functions/node_modules y archivos locales generados al desplegar. No subas claves privadas. El service worker usa HTTPS en el dominio de la tienda.
5. En un dispositivo de prueba, aceptá la verificación de edad y tocá Recibir novedades al pie de la tienda o después de instalar. En iOS abrí la app desde la pantalla de inicio. En Chrome la instalación depende de que el navegador ofrezca el diálogo nativo.
6. En el panel, usá Resumen → Accesos rápidos → Enviar Notificación Manual. Los avisos llegan a todos los dispositivos suscritos, incluso a navegadores autorizados sin instalación. Las publicaciones con el interruptor activado se notifican al guardar, incluso con vigencia futura. En Firestore, cada documento de cola_notificaciones informa el estado y los totales aceptados por FCM, fallidos y eliminados. La aceptación por FCM no garantiza la visualización.

La verificación local incluyó pruebas simuladas. Quedan pendientes el despliegue y la comprobación real de permisos, instalación y entrega en dispositivos con la clave del proyecto.
