// Optimizar una foto por vez limita la memoria necesaria en celulares.
export async function preparePhoto(file) {
  if (!/^image\/(jpeg|webp|png)$/.test(file.type) || file.size < 450000 ||
      !window.createImageBitmap) return file;
  let image;
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.86));
    if (blob?.type === 'image/webp' && blob.size < file.size)
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: blob.type });
  } catch {
    // El cargador comprueba el tamaño y formato del original.
  } finally { image?.close(); }
  return file;
}

const jump = document.getElementById('settings-jump');
const sections = [...document.querySelectorAll('#sec-ajustes h3')];
sections.forEach((heading, i) => {
  if (!heading.closest('[hidden]') && !heading.parentElement.querySelector('[data-legacy-shipping]'))
    jump.add(new Option(heading.textContent, String(i)));
});
jump.onchange = () => {
  const heading = sections[jump.value];
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'start' });
  jump.value = '';
};

const form = document.getElementById('push-form');
function preview() {
  document.querySelector('#notice-preview strong').textContent =
    form.elements.titulo.value.trim() || 'Club del Anfitrión';
  document.querySelector('#notice-preview p').textContent =
    form.elements.mensaje.value.trim() || 'Acá vas a ver cómo queda el mensaje.';
}
form.addEventListener('input', preview);
form.addEventListener('reset', () => setTimeout(preview));
preview();
