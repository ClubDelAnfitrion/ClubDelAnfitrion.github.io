# Resultados de pruebas

## Navegador y alcance

Chrome de escritorio en Windows, servidor HTTP estático local y perfil temporal. Se usaron emulación táctil, CPU ralentizada 4×, cinco anchos de viewport y ambos valores de prefers-reduced-motion. Se ejercitó el código entregado. Para los recorridos comerciales se sustituyeron las respuestas de Firebase por datos locales de prueba, sin sesión de usuario. Las demás peticiones HTTPS se bloquearon durante este recorrido.

Se completaron **28 comprobaciones de navegador**. No se registraron excepciones JavaScript sin capturar durante el recorrido final. Los fallos de red inyectados son intencionales. El manejo de la caída del CDN del puesto de puntos se corrigió y se repitió la prueba.

- Control de edad al ingresar
- Consentimiento esencial persistido
- Catálogo recibe producto simulado
- Animación de entrada al desplazarse
- Menú móvil abierto por toque
- Escape cierra el menú y devuelve el foco
- Búsqueda sin coincidencias
- Carrito muestra el producto agregado
- Carrito cerrado
- Clubcito abierto
- Clubcito cerrado
- Validación local de reserva
- Reapertura de preferencias
- Ancho sin desbordamiento 320
- Ancho sin desbordamiento 390
- Ancho sin desbordamiento 768
- Ancho sin desbordamiento 1024
- Ancho sin desbordamiento 1440
- Movimiento reducido
- Carga HTTP y título acceso.html
- Carga HTTP y título club-clientes.html
- Club presenta alta e ingreso al visitante
- Administración exige inicio de sesión
- Carga HTTP y título local_puntos_club_del_anfitrion.html
- Carga HTTP y título privacidad.html
- Carga HTTP y título terminos.html
- Carga HTTP y título 404.html
- Texto visible sin el módulo de animación

## Inspección visual

Se inspeccionaron capturas de la historia a 390 × 844 y del contacto a 1440 × 900. Se comprobó la composición de título, foto y párrafos, y la distribución del mapa y los datos de contacto. En la captura aislada, el mapa mostró la respuesta de recurso bloqueado del navegador. Su URL respondió por separado por HTTP. No se verificaron sus controles interactivos. Los puntos flotantes conservan las posiciones originales mientras se desplaza el contenido. El pie deja espacio inferior para sus enlaces.

## Comprobaciones del proyecto

- Se analizaron las 24 páginas HTML, incluidos el documento de verificación y el del backend. Se resolvieron las rutas locales explícitas en atributos src, href y poster y los imports relativos detectados. Todos sus archivos de destino existen.
- Node analizó 41 bloques y archivos JavaScript. Se validaron la sintaxis de los JSON, JSON-LD, SVG y sitemap XML. Una revisión por patrones buscó formatos comunes de claves privadas y tokens. Esto no sustituye una auditoría de seguridad.
- Se compararon los 53 archivos extraídos con los bytes del ZIP de origen. En el paquete final se cotejaron nuevamente los archivos publicables y los del respaldo, y se verificó la integridad CRC del ZIP.
- Se conservó la estructura estática para el dominio de GitHub Pages, con los archivos directamente en la raíz. No se realizó un despliegue.

## Consultas de recursos públicos

Se hicieron solicitudes GET independientes de la prueba aislada. Los códigos comprueban disponibilidad HTTP en ese momento.

- 200 — https://cdn.tailwindcss.com
- 200 — https://i.postimg.cc/8zY0R1pd/images.jpg
- 200 — https://www.google.com/maps?q=C%C3%B3rdoba+1309,+Bell+Ville,+C%C3%B3rdoba,+Argentina&hl=es&z=17&output=embed
- 200 — https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js
- 200 — https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js
- 200 — https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js
- 200 — https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js

## Límites

No se hicieron altas reales, OAuth de Google, escrituras de Firestore, pedidos, canjes, operaciones administrativas con privilegios, cargas a Cloudinary, correos de EmailJS ni consultas de IA al Worker de producción. Se comprobó la barrera del administrador como visitante. No se validaron las pantallas autenticadas con datos reales. La prueba de Clubcito cubre su panel y no la generación de respuestas remotas.

Los tamaños emulados no equivalen a pruebas en Android, Safari, iPhone o iPad físicos. La ralentización de CPU ejercita la interfaz bajo carga, pero no constituye una medida de FPS o Core Web Vitals de producción. Se comprobaron navegación de teclado del menú, persistencia de consentimiento, movimiento reducido y lectura con el módulo de animaciones bloqueado. No se realizó una auditoría completa con lector de pantalla.
