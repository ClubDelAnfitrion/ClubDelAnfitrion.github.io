export const CHECKOUT_CONFIG = Object.freeze({
  ENVIOS_ANDREANI_ACTIVO: false,
  MP_PUBLIC_KEY: "APP_USR-e89a9c95-53df-409d-9e20-bef7fa4df822",
  MP_PAYMENT_ENDPOINT: "/api/mercadopago/process-payment",
  // GitHub Pages sirve la tienda. Netlify recibe las solicitudes autenticadas.
  API_ORIGIN: "https://club-del-anfitrion-api-8a6f1.netlify.app",
  MP_FEE_CONFIG: { porcentaje: null, fijo: 0, ivaPorcentaje: 0 },
  ACCOUNT_MONEY: null,
  ANDREANI: null
});

export const andreani = {
  cotizar: (domicilio,cp,items) => CHECKOUT_CONFIG.ANDREANI.cotizar({domicilio,cp,items}),
  seguimiento: tracking_number => CHECKOUT_CONFIG.ANDREANI.seguimiento(tracking_number)
};
