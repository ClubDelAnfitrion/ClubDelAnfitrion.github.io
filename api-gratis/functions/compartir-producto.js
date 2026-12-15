const site = 'https://clubdelanfitrion.com.ar';
const shareOrigin = 'https://club-del-anfitrion-api-8a6f1.netlify.app';
const brand = 'Club del Anfitrión';
const logo = 'https://i.postimg.cc/wvcKQ7jq/Whats-App-Image-2026-10-12-at-22-04-06.jpg';
const catalog = 'https://firestore.googleapis.com/v1/projects/clubdelanfitrion-8a6f1/databases/(default)/documents/productos';
const fields = ['titulo', 'descripcion', 'categoria', 'imagenes', 'imagenUrl', 'oculto', 'oculta', 'archivado'];

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function coverImage(fields) {
  const sources = [
    ...(fields.imagenes?.arrayValue?.values || []).map(value => value.stringValue),
    fields.imagenUrl?.stringValue,
  ];
  for (const source of sources) {
    if (!source) continue;
    try {
      const image = new URL(source);
      if (image.protocol !== 'https:' || image.username || image.password) continue;
      if (image.hostname === 'res.cloudinary.com') {
        image.pathname = image.pathname.replace(/\/image\/upload\/(?=v\d+\/)/, '/image/upload/f_jpg,q_auto,w_1200/');
      }
      return image.href;
    } catch { /* Probá la siguiente imagen del catálogo. */ }
  }
  return logo;
}

function response(statusCode, product, headOnly = false) {
  const title = product?.title || (statusCode === 404 ? 'Producto no disponible' : brand);
  const destination = product?.destination || site + '/#productos';
  const description = product?.description || 'Explorá el catálogo del Club del Anfitrión.';
  const image = product?.image || logo;
  const meta = [
    ['og:site_name', brand], ['og:type', 'website'], ['og:title', title],
    ['og:description', description], ['og:image', image], ['og:image:alt', title],
    ['og:url', product?.url || site + '/'],
  ].map(([key, value]) => `<meta property="${key}" content="${escapeHtml(value)}">`).join('\n');

  return {
    statusCode,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': statusCode === 200 ? 'public, max-age=60, s-maxage=300' : 'no-store',
      'X-Robots-Tag': 'noindex, follow',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      ...(statusCode === 405 && { Allow: 'GET, HEAD' }),
    },
    body: headOnly ? '' : `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
${meta}
<meta name="robots" content="noindex, follow">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
<main>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(description)}</p>
<a id="catalog-link" href="${escapeHtml(destination)}">${product ? 'Ver producto en el catálogo' : 'Ir al catálogo'}</a>
</main>
${product ? '<script>location.replace(document.getElementById("catalog-link").href);</script>' : ''}
</body>
</html>`,
  };
}

exports.handler = async (event) => {
  const headOnly = event.httpMethod === 'HEAD';
  if (event.httpMethod !== 'GET' && !headOnly) return response(405);
  const id = event.queryStringParameters?.id;
  if (typeof id !== 'string' || !id.trim() || id.length > 256 || id === '.' || id === '..' || /[\/\\\u0000-\u001f]/.test(id)) {
    return response(404, null, headOnly);
  }

  try {
    const endpoint = new URL(catalog + '/' + encodeURIComponent(id));
    fields.forEach(field => endpoint.searchParams.append('mask.fieldPaths', field));
    const result = await fetch(endpoint, { signal: AbortSignal.timeout(6000) });
    if (result.status === 404) return response(404, null, headOnly);
    if (!result.ok) return response(503, null, headOnly);
    const { fields: data = {} } = await result.json();
    const title = data.titulo?.stringValue?.trim();
    if (!title || ['oculto', 'oculta', 'archivado'].some(field => data[field]?.booleanValue === true)) {
      return response(404, null, headOnly);
    }
    const description = data.descripcion?.stringValue?.replace(/\s+/g, ' ').trim().slice(0, 190)
      || `Conocé ${title} en ${brand}.`;
    const url = new URL('/producto', shareOrigin);
    url.searchParams.set('id', id);
    const destination = new URL('/', site);
    destination.searchParams.set('producto', id);
    return response(200, { title, description, image: coverImage(data), url, destination }, headOnly);
  } catch {
    return response(503, null, headOnly);
  }
};
