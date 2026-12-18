# Publicación en GitHub Pages

1. Descomprimí el ZIP en una carpeta local. En su raíz están `index.html`, `CNAME`, `.nojekyll` y los demás archivos del proyecto.
2. En la rama y carpeta que GitHub Pages ya usa para este dominio, reemplazá los archivos enumerados abajo y agregá los seis recursos nuevos en el mismo commit. Conservá las carpetas y las mayúsculas exactamente como aparecen. Los demás archivos ya coinciden con el ZIP original.
3. Dejá fuera del repositorio publicado **archivos-originales/**, **INFORME-DE-CAMBIOS.md**, **GUIA-DE-PUBLICACION.md**, **RESULTADOS-DE-PRUEBAS.md** y el ZIP. No subas la carpeta contenedora de la descompresión.
4. Revisá el diff antes de confirmar. Conservá el destino de Pages, el CNAME, la verificación de Google, robots.txt y sitemap.xml. Este cambio no requiere ejecutar npm, desplegar las funciones ni reconfigurar Firebase o Cloudflare.
5. Cuando termine el despliegue, abrí el dominio en una ventana privada. Verificá edad, consentimiento, catálogo, mapa y navegación. Para validar los recorridos que necesitan una cuenta, usá identidades de prueba autorizadas y un entorno de prueba para operaciones que creen pedidos, canjes, reservas o correos.

## Reemplazar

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

## Agregar

- `experiencia.css`
- `experiencia.js`
- `media/intro.mp4`
- `media/intro.webp`
- `media/logo.jpg`
- `media/showroom.jpg`

## Volver a la versión anterior

Revertí el commit de publicación. También se puede restaurar el contenido del directorio original incluido dentro de archivos-originales/ y retirar los seis recursos nuevos. El respaldo guarda la jerarquía que tenía el ZIP de GitHub.
