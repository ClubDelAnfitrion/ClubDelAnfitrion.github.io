# Renovación de Club del Anfitrión

Documento para uso local. La base de trabajo fue el ZIP entregado. Se preservaron las 53 rutas de archivo del original y se incorporaron seis recursos al sitio. No hace falta compilar ni instalar paquetes.

## Experiencia visual

| Zona | Implementación |
| --- | --- |
| Portada y navegación | Entrada por grupos de palabras en el título, aparición coordinada de la bajada y los accesos. La barra fija indica el avance de lectura en navegadores con animaciones vinculadas al scroll. En escritorio con puntero preciso, el fondo se desplaza suavemente dentro de la portada. |
| Quiénes somos | Título en tres grupos, primer párrafo destacado, párrafos posteriores con entrada vertical, foto del showroom tomada de la galería original y enlace a ubicación. La línea dorada acompaña la entrada de la etiqueta. Se conserva el texto comercial. |
| Ubicación | Entrada por máscara del encabezado, escala breve sobre el contenedor del mapa y entrada escalonada de las filas de contacto. El acceso al mapa y los enlaces de contacto mantienen sus destinos. |
| Catálogo, promociones y eventos | Los encabezados, el buscador, las tarjetas insertadas y los estados vacíos entran al llegar a la pantalla. Los cambios de filtro y búsqueda usan los mismos renderizadores del catálogo. |
| Galería, reservas y pie | Se conserva la galería administrable, su contador y su indicador de progreso. Se anima el formulario de reserva, su confirmación y las columnas del pie. Los enlaces legales se agrupan en una franja con áreas táctiles ampliadas. |
| Club, acceso, punto de venta y administración | Los títulos y controles comparten foco, presión y transiciones. Los paneles administrativos y mensajes de cuenta tienen una entrada corta. La renovación también alcanza las listas dinámicas de compras, movimientos y canjes. |
| Carrito y Clubcito | Se elimina la espera mínima artificial del carrito, se conserva la revalidación y se animan las nuevas filas. Clubcito conserva su apertura y cierre, sus mensajes y las posiciones diferenciadas de sus accesos flotantes. |
| Errores y legales | Los títulos de las páginas de error y de los documentos legales usan la capa común. Los enlaces de política, términos, baja de cuenta y preferencias siguen disponibles. |

## Rendimiento y accesibilidad

JavaScript nativo, Web Animations API, CSS e Intersection Observer. Los elementos se presentan visibles por defecto. La animación empieza al entrar en pantalla y cada nodo se registra una vez por aparición en el DOM. Los observadores de mutaciones se limitan a los contenedores dinámicos y liberan elementos retirados. Se evita animar un elemento que ya contiene el foco. El efecto de desenfoque se reserva a etiquetas cortas en pantallas con puntero preciso.

El texto de la historia ya no se divide en decenas de elementos ni se recalculan sus opacidades palabra por palabra durante el scroll. Las entradas duran 270–540 ms según elemento y dispositivo. Se reducen recorrido y escalonamiento en pantallas pequeñas, punteros táctiles o ahorro de datos. Al activar movimiento reducido se cancelan las entradas en curso y se desconectan sus observadores.

El video y la imagen de la introducción se extrajeron sin recodificar del HTML. El documento principal pasó de 670,803 a 263,545 bytes sin compresión. Los dos medios ahora se pueden cachear independientemente. Esta cifra mide el HTML, no el peso total de una primera visita. La foto del showroom y el logo de portada usan copias locales de las imágenes originales. Los ajustes remotos de identidad y de galería conservan precedencia.

## Correcciones concretas

- La portada deja de esperar hasta 16 segundos después de la carga de la ventana por colecciones remotas. La introducción conserva la salida normal y tiene un límite de tres segundos antes del fundido cuando alguna dependencia tarda. La verificación de edad continúa controlando el acceso.
- Las tarjetas y la portada dejan de ejecutar el antiguo fundido CSS al mismo tiempo que la entrada por visibilidad. Se retira la pérdida de legibilidad de los párrafos de la historia.
- Se elimina el mínimo artificial de 600 ms al abrir el carrito. La revalidación de precios y cupones mantiene su lógica anterior.
- El menú móvil empieza fuera del recorrido de teclado mientras está cerrado. Si se pasa al diseño de escritorio con el menú abierto, se restituye el desplazamiento y el foco vuelve a un control visible.
- El puesto local de puntos conserva la ocultación de sus vistas y evita una excepción de JavaScript si el CDN de Tailwind falla. Su diseño completo sigue dependiendo del CDN original.

## Archivos modificados

- `400.html`
- `401.html`
- `403.html`
- `404.html`
- `405.html`
- `408.html`
- `409.html`
- `410.html`
- `413.html`
- `422.html`
- `429.html`
- `500.html`
- `502.html`
- `503.html`
- `504.html`
- `acceso.html`
- `admin.html`
- `club-clientes.html`
- `index.html`
- `local_puntos_club_del_anfitrion.html`
- `privacidad.html`
- `recorrido.js`
- `terminos.html`

## Archivos agregados para publicación

- `experiencia.css`
- `experiencia.js`
- `media/intro.mp4`
- `media/intro.webp`
- `media/logo.jpg`
- `media/showroom.jpg`

## Servicios y dependencias existentes

Firebase Authentication gestiona las sesiones y proveedores, y Firestore alimenta el catálogo, las mesas, la configuración y el Club. Se conservaron el módulo compartido de sesión, la lectura de claims y los controles de acceso. El repositorio incluye índices de Firestore. El ZIP de origen no incluye un archivo de reglas de Firestore.

Cloudinary se usa para imágenes, videos y cargas. EmailJS participa en envíos de correo. La carpeta `api-gratis/` contiene funciones y configuración de Netlify con `firebase-admin`. El Worker de `cloudflare/clubcito-ai.mjs` atiende la integración de IA. Se preservaron las URL configuradas, las funciones y sus referencias a variables de entorno. La interfaz también utiliza Google Maps, Google Fonts y recursos gráficos externos. Las páginas principales incluyen estilos de Tailwind ya compilados. El puesto de puntos conserva su carga desde CDN.

No se requieren cambios en Firebase, Firestore, Netlify, Cloudinary, EmailJS, Cloudflare, DNS ni en el dominio. Las pruebas se describen en RESULTADOS-DE-PRUEBAS.md. La política de privacidad recibida tiene campos TODO visibles, incluidos razón social, CUIT y plazo. Esos datos siguen pendientes de validación por el titular.

## Inventario de origen

- `.nojekyll`
- `400.html`
- `401.html`
- `403.html`
- `404.html`
- `405.html`
- `408.html`
- `409.html`
- `410.html`
- `413.html`
- `422.html`
- `429.html`
- `500.html`
- `502.html`
- `503.html`
- `504.html`
- `CNAME`
- `acceso.html`
- `admin.html`
- `api-gratis/club.js`
- `api-gratis/functions/codigo.js`
- `api-gratis/functions/compartir-producto.js`
- `api-gratis/functions/cuentas.js`
- `api-gratis/netlify.toml`
- `api-gratis/operaciones.js`
- `api-gratis/package.json`
- `api-gratis/pedidos.js`
- `api-gratis/public/_headers`
- `api-gratis/public/index.html`
- `catalog-calendar.js`
- `catalog-media.js`
- `cloudflare/clubcito-ai.mjs`
- `club-clientes.html`
- `clubcito.css`
- `clubcito.js`
- `cookie-consent.js`
- `cuenta-visual.js`
- `favicon.svg`
- `firebase-session.js`
- `firestore.indexes.json`
- `googlecb2064e7c9d9fae1.html`
- `icono-club-clientes.png`
- `index.html`
- `local_puntos_club_del_anfitrion.html`
- `logo-club-clientes.webp`
- `media-consent.js`
- `pedido-detalle.css`
- `pedido-detalle.js`
- `privacidad.html`
- `recorrido.js`
- `robots.txt`
- `sitemap.xml`
- `terminos.html`
