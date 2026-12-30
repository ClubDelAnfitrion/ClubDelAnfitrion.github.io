import { CHECKOUT_CONFIG as config } from './checkout-config.js';
export const digits = (s) => s.replace(/\D/g, '');
export function brand(bin) {
  if (/^4/.test(bin)) return 'visa';
  if (/^5[1-5]/.test(bin) || (Number(bin.slice(0, 4)) >= 2221 && Number(bin.slice(0, 4)) <= 2720))
    return 'master';
  if (/^3[47]/.test(bin)) return 'amex';
  if (/^(604[23]|6271|5896)/.test(bin)) return 'cabal';
  if (/^589562/.test(bin)) return 'naranja';
  return 'club';
}
export function luhn(n) {
  if (!/^\d{13,19}$/.test(n) || /^0+$/.test(n)) return false;
  return (
    [...n].reverse().reduce((a, d, i) => {
      const v = Number(d) * (i % 2 ? 2 : 1);
      return a + (v > 9 ? v - 9 : v);
    }, 0) %
      10 ===
    0
  );
}
export function validDate(s, now = new Date()) {
  if (!/^(0[1-9]|1[012])\/\d\d$/.test(s)) return false;
  return new Date(2000 + Number(s.slice(-2)), Number(s.slice(0, 2)), 1) > now;
}
const logos = {
  visa: '<svg width="64" height="24" viewBox="0 0 68 24"><text x="0" y="21" fill="white" font-family="Arial" font-weight="900" font-size="25" font-style="italic">VISA</text></svg>',
  master:
    '<svg width="58" height="34" viewBox="0 0 58 34"><circle cx="18" cy="17" r="16" fill="#dc4930"/><circle cx="39" cy="17" r="16" fill="#ffb354" opacity=".88"/></svg>',
  amex: 'AMERICAN<br>EXPRESS',
  cabal: 'CABAL',
  naranja: 'Naranja X',
  club: 'Club del Anfitrión',
};
let loading;
export async function sdk() {
  if (config.MP_PUBLIC_KEY.startsWith('PEGAR_'))
    throw Error('El pago online todavía no está habilitado. Podés reservar y pagar en el local.');
  if (!window.MercadoPago)
    await (loading ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://sdk.mercadopago.com/js/v2';
      script.onload = resolve;
      script.onerror = () => {
        loading = null;
        reject(Error('No pudimos conectar con Mercado Pago. Reintentá.'));
      };
      document.head.append(script);
    }));
  return new window.MercadoPago(config.MP_PUBLIC_KEY, { locale: 'es-AR' });
}
export function mountCard(root, dni) {
  root.innerHTML = `
    <button type="button" class="plastic" aria-label="Volver al frente de la tarjeta">
      <span class="turn"><span class="face">
        <span class="plastic-top"><span class="chip"></span><b></b></span>
        <span class="amex-code"></span><span class="pan"></span>
        <span class="plastic-foot"><span><small>TITULAR</small><span class="holder"></span></span><span><small>VENCE</small><span class="expiry"></span></span></span>
      </span><span class="face reverse"><span class="stripe"></span><span class="signature"></span></span></span>
    </button>
    <div class="buy-grid">
      <label class="wide">Número de tarjeta<input autocomplete="cc-number" inputmode="numeric" maxlength="23" placeholder="0000 0000 0000 0000"><small></small></label>
      <label class="wide">Titular como figura en la tarjeta<input autocomplete="cc-name" maxlength="60"><small></small></label>
      <label>Vencimiento<input autocomplete="cc-exp" inputmode="numeric" maxlength="5" placeholder="MM/AA"><small></small></label>
      <label>Código de seguridad<input autocomplete="cc-csc" inputmode="numeric" maxlength="3" placeholder="CVV"><small></small></label>
      <label class="wide">DNI del titular<input inputmode="numeric" maxlength="8" autocomplete="off"><small></small></label>
    </div>`;
  const el = (s) => root.querySelector(s);
  const [number, name, exp, cvv, doc] = root.querySelectorAll('input');
  doc.value = dni;
  const card = el('.plastic');
  let amex = false,
    groups,
    kind;
  function onBinChange(bin) {
    kind = brand(bin);
    amex = kind === 'amex';
    groups = amex ? [4, 6, 5] : [4, 4, 4, 4, ...(digits(number.value).length > 16 ? [3] : [])];
    card.dataset.brand = kind;
    el('b').innerHTML = logos[kind];
    cvv.maxLength = amex ? 4 : 3;
    cvv.placeholder = amex ? '4 dígitos' : '3 dígitos';
  }
  function paint() {
    const n = digits(number.value);
    onBinChange(n.slice(0, 6));
    let pos = 0;
    const parts = [];
    el('.pan').replaceChildren(
      ...groups.map((size, i) => {
        const group = n.slice(pos, pos + size);
        if (group) parts.push(group);
        const block = document.createElement('span');
        block.textContent = group.padEnd(size, '•');
        block.classList.toggle(
          'writing',
          document.activeElement === number &&
            n.length >= pos &&
            (n.length < pos + size || i === groups.length - 1),
        );
        pos += size;
        return block;
      }),
    );
    el('.pan').style.fontSize = n.length > 16 ? '4.5cqw' : '5.6cqw';
    const formatted = parts.join(' ');
    if (formatted !== number.value) number.value = formatted;
    const date = digits(exp.value).slice(0, 4);
    exp.value = date.length > 2 ? date.slice(0, 2) + '/' + date.slice(2) : date;
    cvv.value = digits(cvv.value).slice(0, cvv.maxLength);
    doc.value = digits(doc.value);
    el('.holder').textContent = name.value.toUpperCase() || 'NOMBRE Y APELLIDO';
    el('.expiry').textContent = exp.value || 'MM/AA';
    el('.amex-code').textContent = amex ? cvv.value || '••••' : '';
    el('.signature').textContent = amex ? '' : cvv.value || '•••';
  }
  function check(field) {
    const n = digits(number.value);
    const valid = new Map([
      [number, [luhn(n) && (!amex || n.length === 15), 'Revisá el número de tarjeta.']],
      [name, [name.value.trim().length > 2, 'Ingresá el nombre del titular.']],
      [exp, [validDate(exp.value), 'Revisá el mes y el año.']],
      [cvv, [cvv.value.length === cvv.maxLength, 'Ingresá ' + cvv.maxLength + ' dígitos.']],
      [doc, [/^\d{7,8}$/.test(doc.value), 'Ingresá 7 u 8 dígitos.']],
    ]);
    const [ok, error] = valid.get(field);
    field.setAttribute('aria-invalid', !ok);
    field.nextElementSibling.textContent = ok ? '' : error;
    return ok;
  }
  for (const input of root.querySelectorAll('input')) {
    input.oninput = () => {
      paint();
      if (
        input.getAttribute('aria-invalid') === 'true' ||
        (input === number && digits(number.value).length >= (amex ? 15 : 16)) ||
        (input === exp && exp.value.length === 5)
      )
        check(input);
    };
    input.onfocus = () => {
      paint();
      card.classList.toggle('flip', input === cvv && !amex);
    };
    input.onblur = () => {
      card.classList.remove('flip');
      check(input);
    };
  }
  card.onclick = () => card.classList.remove('flip');
  paint();
  async function tokenize() {
    const errors = [number, name, exp, cvv, doc].filter((input) => !check(input));
    if (errors.length) {
      errors[0].focus();
      return;
    }
    const mp = await sdk();
    try {
      const bin = digits(number.value).slice(0, 8);
      const { results } = await mp.getPaymentMethods({ bin });
      const method = results.find((m) => ['credit_card', 'debit_card'].includes(m.payment_type_id));
      if (!method) throw Error();
      const [month, year] = exp.value.split('/');
      const identification = { type: 'DNI', number: doc.value };
      const token = await mp.createCardToken({
        cardNumber: digits(number.value),
        cardholderName: name.value.trim(),
        identificationType: 'DNI',
        identificationNumber: doc.value,
        cardExpirationMonth: month,
        cardExpirationYear: '20' + year,
        securityCode: cvv.value,
      });
      if (!token.id) throw Error();
      return {
        token: token.id,
        payment_method_id: method.id,
        issuer_id: token.issuer_id ?? method.issuer?.id ?? null,
        installments: 1,
        identification,
        label: kind === 'club' ? method.name : logos[kind].includes('<') ? method.name : logos[kind],
        last: digits(number.value).slice(-4),
      };
    } catch {
      throw Error('Mercado Pago no pudo validar la tarjeta. Revisá los datos o elegí otro medio.');
    }
  }
  tokenize.clear = () => {
    for (const input of root.querySelectorAll('input')) input.value = '';
    root.replaceChildren();
  };
  return tokenize;
}
