# Club del Anfitrión · Demo de compra y retiro

## Cómo aplicar la actualización

El ZIP de cambios es incremental. Descomprimilo sobre la raíz del proyecto original, conservá las subcarpetas y aceptá reemplazar los archivos. Hacé una copia de seguridad antes de publicar. El ZIP no contiene los recursos que ya tenías sin cambios.

Si ya publicaste los archivos de raíz de la entrega anterior en GitHub Pages, para reparar esa versión alcanza con reemplazar `index.html`, `club-clientes.html` y `admin.html` en la misma ubicación. Mantené los demás archivos públicos, incluido `pedido-detalle.js`. Una vez terminado el despliegue, recargá con Ctrl + F5. El catálogo, el portal y el lector ya llevan sus módulos nuevos integrados. Si la suscripción de Firebase tarda, la tienda intenta una lectura pública de productos, promociones y eventos. Los pedidos y datos de clientes quedan fuera de ese mecanismo.

Para modificar el código fuente de esos módulos, editá `pago/` o `cuenta/` y ejecutá `npm ci` y `npm run preparar`. Eso actualiza los bloques marcados en los tres HTML. Comprobalo con `node scripts/inline.js --check`. Para generar todo el sitio estático usá `npm run pages`. Nunca publiques el ZIP de cambios completo como raíz de Pages ni subas el archivo `.env`.

## Demo en el servidor local

**Empezá en `/prueba`.** La demo funciona sin credenciales y sin llamadas a Mercado Pago. También admite Payment Brick y Orders con claves de prueba. El servidor rechaza un modo de producción.

La tienda original conserva Firebase, el alta de clientes, WhatsApp, el pedido web con pago en el local, las reservas y Netlify. **Esos servicios originales siguen apuntando al proyecto existente.** Para un ensayo aislado usá las tres rutas de la muestra. No confirmes pedidos, reservas ni cambios en la cuenta real para probar el simulador.

## 1. Arranque local

1. Descomprimí el ZIP y abrí una terminal en la carpeta que contiene este README y `package.json`.
2. Instalá Node.js 24 LTS con npm. Se requiere al menos Node 22.13 por `node:sqlite`.
3. Ejecutá los siguientes comandos.

```sh
npm ci
npm test
npm start
```

4. Abrí [la compra de prueba](http://127.0.0.1:3000/prueba). Usá el mismo host y navegador durante todo el recorrido. Se necesita internet para instalar dependencias. El simulador usa fuentes y fotos incluidas.
5. Copiá la clave temporal que aparece en la terminal al iniciar. Abrí [el gestor](http://127.0.0.1:3000/gestor) en otra pestaña e ingresá esa clave. Cambia en cada arranque si no configurás `ADMIN_KEY`.
6. Detené el servidor con Ctrl+C. Los pedidos, borradores, promociones y registros quedan en `data/local.sqlite` o `data/mp.sqlite`. No se distribuye ninguna base. Usá una sola instancia del servidor por archivo.

| Ruta | Qué permite probar |
| --- | --- |
| `/prueba` | Abrir o retomar un carrito de muestra con dos productos |
| `/checkout` | Continuar la operación de la pestaña actual sin publicar un identificador |
| `/mi-cuenta` | Consultar compras de la sesión, historial y comprobantes. Simular beneficios y editar el perfil de ejemplo |
| `/gestor` | Consultar pedidos, gestionar retiros, pagos y promociones, y revisar el embudo y los avisos |
| `/` | Tienda original. Express agrega «Probar pago con tarjeta» en el carrito |
| `/club-clientes.html` | Cuenta Firebase real con portal renovado, pedidos, canjes, actividad y edición verificada |
| `/admin.html` | Administración original. En Pedidos y retiros, Express agrega el acceso al gestor separado |

## 2. Recorrido recomendado

- En **Editar** cambiá el nombre y correo ficticios. Desplegá un producto para ver su sugerencia. Indicá cero unidades para sacarlo. Elegí una franja. Al cerrar y volver a abrir `/prueba` se recupera el borrador vigente de la sesión.
- Elegí crédito y tocá **Visa**, **Mastercard** o **Amex**. Para débito usá **Visa Débito**. Si elegís otro tipo, la pantalla avisa la incompatibilidad. Los botones completan los campos con ejemplos. Enfocá el CVV para girar la tarjeta. El simulador sólo admite los números incluidos. Nunca uses datos reales.
- Elegí **Aprobado**, **Pendiente** o **Rechazado**. Confirmá y abrí Mis compras. El simulador manda al servidor el ejemplo, tipo y resultado. No manda el número, nombre del titular, vencimiento, CVV ni DNI del formulario local.
- En el gestor pulsá **Actualizar lista**. Buscá por persona, referencia, carrito o código. Un pago aprobado habilita **Preparando → Listo para retirar → Retirado**. Para entregar, verificá el DNI e ingresá el código del comprobante del cliente. Para ver el cambio, pulsá **Actualizar** en Compras.
- Un pago pendiente admite cancelación. Uno aprobado admite reembolso total. Confirmá el pedido y el importe y escribí `REEMBOLSAR`. El backend exige una segunda solicitud con un token de un solo uso que vence en 60 segundos. Si ya se entregó, el retiro queda registrado aun después del reintegro.
- En **Repetir compra** se vuelven a consultar los productos y precios. Las compras de la tienda abren el carrito original con confirmación y control de disponibilidad. En la muestra, probá además un canje y filtrá el historial de puntos. Los puntos, vouchers y cambios de perfil de ejemplo se reinician al recargar. Los pedidos persisten.
- En **Perfil → Cerrar sesión de prueba** se revoca la sesión local. Para ensayar dos compradores aislados usá dos perfiles de navegador o una ventana privada independiente. Cambiar el correo de prueba no cambia la identidad.

## 3. Descuentos y retiro

En el gestor desplegá **Descuentos por tiempo limitado**. Probá una categoría `Picadas` con 20 % y el producto `tabla` con 10 %. La picada recibe 10 %. El otro producto es `cata`, categoría `Experiencias`. Para la tienda se usa el ID del documento en `productos` o el campo `categoria`.

- El producto tiene prioridad. Dentro del mismo nivel se usa el mayor porcentaje y, en empate, el vencimiento más próximo. Se acepta del 1 al 99 %. No se acumulan promociones.
- Las fechas se expresan en hora argentina. Se incluye el inicio y se excluye el fin. El servidor usa centavos enteros, redondea por unidad y valida precio de lista, stock, visibilidad, vigencia y cantidades antes de crear la orden. El descuento de tarjeta es independiente del pago por transferencia, el efectivo y los cupones originales.
- El catálogo servido por Express actualiza las reglas cada 30 segundos y al recuperar visibilidad. La ficha y el catálogo muestran el vencimiento. No hay relojes ficticios. Si el carrito cambia, usá **Actualizar carrito** y verificá el nuevo importe antes de volver a pagar.
- Retiro sin cargo en Córdoba 1309, Bell Ville. Las franjas se calculan para hoy y los próximos tres días con un margen estimado de 30 minutos. Horarios de referencia del ZIP, lunes a viernes de 9 a 12:30 y de 17 a 21, sábados de 9 a 13 y de 17 a 21, domingos y feriados de 10:30 a 12:30. Configurá `HOLIDAYS` con fechas separadas por comas. El horario es orientativo. Esperá el aviso de pedido listo y presentá el DNI y el código. Alcohol sólo para mayores de 18.
- La prueba con tarjeta consulta el stock publicado pero no lo reserva, no lo descuenta y no acredita puntos. Se evita tocar inventario o ventas reales. La lógica original de reservas y puntos de `api-gratis/pedidos.js` se conserva para los pedidos originales.

## 4. Prueba conectada con Mercado Pago Argentina

1. Desde [Tus integraciones](https://www.mercadopago.com.ar/developers/panel/app) creá o elegí la aplicación de Checkout API para Argentina. Buscá el ID de aplicación y las credenciales de **prueba** que correspondan a esa aplicación. Usá vendedor y comprador de prueba distintos del mismo país.
2. Duplicá `.env.example` como `.env` en la raíz. En Linux o macOS podés usar `cp .env.example .env`. En PowerShell usá `Copy-Item .env.example .env`. Completá las variables y reiniciá con `npm start`. No pegues las claves en el HTML, en capturas ni en un repositorio.
3. Configurá `CHECKOUT_MODE=mp`, `MP_PUBLIC_KEY`, `MP_ACCESS_TOKEN` y `MP_APP_ID`. Se requieren claves `TEST-` y un ID numérico. Si el panel entrega otras credenciales, verificá el tipo de aplicación y entorno con Mercado Pago antes de continuar. No cambies el prefijo de una clave. La URL de la API es la misma en ambos entornos. Las credenciales determinan el entorno.
4. Abrí `/prueba`, verificá que diga **MP · Prueba** y editá el email del comprador con su dirección de prueba `@testuser.com`. El importe está en ARS y se procesa en un pago. La prueba sólo habilita tarjetas en el Brick, sin preferencias de redirección ni saldo de wallet.
5. Usá una [tarjeta de prueba vigente para Argentina](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/test/cards). Como referencia, Visa crédito `4509 9535 6623 3704`, titular `APRO`, vencimiento `11/30`, CVV `123`, DNI `12345678`. Para probar rechazo usá la combinación de titular y documento indicada en la tabla oficial, por ejemplo `OTHE`. Priorizá siempre los valores actuales del panel.
6. Comprobá el ID de Mercado Pago y el estado en `/gestor`. **Consultar en MP** vuelve a leer la orden. Una interrupción de red deja el pago sin confirmar y bloquea otro cobro del mismo carrito. El gestor puede buscarlo por referencia externa. Una notificación sin orden vinculada recibe una respuesta reintentable.

El SDK oficial se carga únicamente en modo MP desde `https://sdk.mercadopago.com/js/v2`. El backend recibe un token efímero y el DNI para Orders. No persiste esos datos. La única credencial MP pública es la Public Key. El ID se valida en el servidor. Se usan `POST /v1/orders`, `GET /v1/orders/{id}`, búsqueda, `POST /cancel` y `POST /refund` sobre la orden. Cada operación de escritura usa su propia clave de idempotencia.

**Límites de la tarjeta virtual.** El simulador muestra titular, vencimiento, número parcial y dorso con CVV oculto. El [Payment Brick](https://github.com/mercadopago/sdk-js/blob/main/docs/bricks/payment-guest.md) informa el BIN al evento disponible y puede devolver nombre y últimos cuatro dígitos al enviar. La tienda no accede a los campos privados para copiar el vencimiento ni detectar el foco del CVV. El formulario oficial se encarga de esa validación. No se guardan tarjetas. El autocompletado depende del navegador, del sistema y de los campos habilitados por el proveedor. Google Pay y WebAuthn no están integrados. WebAuthn autentica al usuario.

En `pago/bins.js` agregá prefijos de 4, 6 u 8 dígitos confirmados por el emisor, red, tipo, colores y logo local autorizado. Gana el prefijo más largo. Los ejemplos tienen paletas de demostración. No se atribuyen números a Bancor, Naranja o Macro sin una fuente verificable.

## 5. Identidad y operaciones del servidor

La dirección visible es siempre `/checkout`. Cada borrador tiene UUID de pedido, UUID de carrito y titular. Los borradores duran 48 horas. La pestaña conserva el identificador interno en `sessionStorage`. Compartir la URL no entrega datos. Las llamadas del comprador usan `X-Club: sandbox` y, para el detalle, `X-Cart`. La autorización se evalúa de nuevo en cada operación.

- El simulador crea una identidad temporal con cookie aleatoria HttpOnly, SameSite Strict, revocable y válida hasta siete días. Sólo ve sus propias pruebas. No habilita datos de Firebase.
- Para el carrito real se exige sesión Firebase verificada. Se verifica el ID token firmado, el proyecto, el emisor, el vencimiento y las condiciones de acceso del Club. El usuario se obtiene del token. El panel real consulta Firestore por UID y muestra las pruebas de tarjeta de ese UID por separado si lo sirve Express. La configuración web pública original sigue en `firebase-session.js`.
- El gestor Express usa `ADMIN_KEY` de al menos 16 caracteres. La clave se conserva sólo en memoria de esa pestaña. `ADMIN_USER` identifica al operador de esta instancia. La administración original conserva sus permisos Firebase. Firestore permite leer pedidos al titular verificado y al administrador. El seguimiento por código continúa restringido al administrador.
- `/api/session`, `/api/session/end`, `/api/resume`, `/api/checkout`, `/api/checkout/review`, `/api/checkout/slot`, `/api/checkout/pay` y `/api/mine` cubren sesión, borrador y compra. `/api/admin/orders` lista pedidos. Bajo cada ID están la consulta y las acciones `sync`, `ready`, `collect`, `confirm-refund`, `refund` y `cancel`.
- `/api/admin/sales` permite consultar y modificar promociones. `/api/admin/events` cuenta una vez cada etapa por carrito y muestra los resultados del conector. Los eventos incluyen apertura, intento de pago, estados de pago, preparación, disponibilidad y retiro. Son métricas de la muestra.

## 6. Notificaciones y WhatsApp

**Mercado Pago.** Configurá `MP_WEBHOOK_SECRET` y registrá en la aplicación el evento de órdenes con una URL HTTPS que llegue a `POST /webhooks/mercadopago`. El puerto local no es accesible desde Internet. El SDK valida `x-signature`, `x-request-id`, `data.id` y una tolerancia de cinco minutos. Se deduplica por recurso y solicitud firmada. Para un nuevo intento con otro identificador se relee la orden y sólo se registran cambios de estado. Nunca se toma como pago aprobado el cuerpo de una notificación. Sin secreto el endpoint no procesa eventos.

**WhatsApp.** Por defecto no hay envíos. El paso a listo genera `READY_FOR_PICKUP` con una única clave por pedido. Un lector USB o Bluetooth que emule teclado puede ingresar el código y Enter en Pedidos y retiros de `admin.html`. El pedido debe estar visible. El botón manual utiliza la misma confirmación y el mismo backend. La entrega exige pago y código correctos.

| Entorno | Configuración |
| --- | --- |
| Express de prueba | `WA_TEST_WEBHOOK_URL`, `WA_TEST_WEBHOOK_TOKEN` y `WA_TEST_PHONE` en formato internacional con +. Usá sólo un teléfono de prueba autorizado. Si la URL queda vacía, verás «simulado» |
| Netlify original | `WA_WEBHOOK_URL` y `WA_WEBHOOK_TOKEN` en los secretos del sitio. Conservá `FIREBASE_SERVICE_ACCOUNT_JSON` y las variables originales. Sólo se prepara el envío para pedidos con consentimiento de WhatsApp y teléfono |
| Receptor | Webhook HTTPS que acepte JSON con `event`, `eventId`, `orderId`, `phone` y `message`. Autenticación Bearer. Debe deduplicar por `Idempotency-Key`, responder 2xx al aceptar y adaptar el mensaje a la plantilla aprobada de WhatsApp Cloud API |

El conector envía al webhook configurado. Para WhatsApp Cloud API hace falta el adaptador autorizado, con normalización del teléfono y plantilla aprobada. No se incluyen credenciales de Meta. Con errores hay hasta cinco intentos con espera creciente. En Netlify la cola y el pedido se crean o actualizan dentro de la transacción de cambio de estado. El registro de intentos queda en `cola_whatsapp/{evento}/log`. `whatsapp-retry` revisa pendientes cada cinco minutos. Desplegá el índice incluido y verificá la tarea programada. La deduplicación del receptor es necesaria ante una respuesta perdida.

## 7. Publicación y requisitos previos a producción

GitHub Pages sólo sirve archivos estáticos. `npm run pages` genera una carpeta nueva bajo `dist/` con el sitio tradicional y el portal actualizado, sin servidor ni bases. Publicá únicamente el contenido de esa carpeta en la raíz del dominio. Conserva el CNAME original. La muestra completa requiere Express y las rutas del mismo origen. La opción más simple es servir la web y la API juntas detrás de HTTPS. El proyecto Netlify original está en `api-gratis/` y tiene dependencias y despliegue propios. Publicar HTML no actualiza funciones, reglas ni índices.

Los demás informes y guías del ZIP original documentan versiones anteriores. Esta guía corresponde al checkout y al portal nuevos.

### Checklist de salida

- [ ] Separar proyectos, bases, secretos y cuentas. Las variables `MP_PROD_*` de ejemplo están reservadas y no se leen. Esta demo no tiene un interruptor de cobro real.
- [ ] Habilitar HTTPS, cookies Secure, protección de origen, CSP compatible con el SDK, gestión y rotación de secretos, y registros sin credenciales ni datos de tarjeta.
- [ ] Verificar Firebase Auth, dominios autorizados, permisos por UID, revocación de tokens, reglas e índices en emulador y ambiente de pruebas. Revisar CORS de Netlify y publicar frontend y backend compatibles juntos.
- [ ] Reemplazar la clave compartida del gestor por operadores individuales con roles, segundo factor y auditoría protegida. Establecer retención y purga de datos personales.
- [ ] Unificar pedidos, puntos y reservas reales de stock en una base transaccional. Definir cupos, feriados y política de cambios. Para varias instancias, sustituir los bloqueos en memoria y la base local.
- [ ] Probar con credenciales autorizadas los cobros, rechazos, desafíos del emisor, vencimientos, conciliación, reembolsos y webhooks. Confirmar requisitos de Mercado Pago, PCI, facturación y condiciones comerciales antes de habilitar ventas.
- [ ] Validar consentimiento, plantillas de WhatsApp, destino, reintentos y alertas. Probar el lector y la entrega física, incluyendo DNI y mayoría de edad.
- [ ] Separar el despliegue de prueba del público. Excluir claves, bases, dependencias locales, informes internos, ZIP anidados y archivos temporales.

## Verificación de esta entrega

Se probaron los flujos locales, el cálculo de descuentos, el aislamiento de sesiones, las acciones de retiro y el webhook firmado con datos controlados. Las pruebas de navegador usaron Chromium a 320, 390, 768, 1024 y 1440 px. Para revisar el catálogo, el perfil autenticado y el contrato del Brick se usaron respuestas simuladas. No se realizó una operación contra una cuenta de Mercado Pago, no se envió WhatsApp y no se publicó nada. Falta validar esas integraciones con credenciales propias y dispositivos físicos.
