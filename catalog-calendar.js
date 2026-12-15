const cordobaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Argentina/Cordoba", year: "numeric", month: "2-digit", day: "2-digit"
});

export const todayInCordoba = (now = new Date()) => cordobaDate.format(now);

export function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function hasValidPromotionDates({ publicarDesde, vigencia }) {
  return (!publicarDesde || isCalendarDate(publicarDesde)) &&
    (!vigencia || isCalendarDate(vigencia)) && (!publicarDesde || !vigencia || publicarDesde <= vigencia);
}

export function promotionIsActive(promotion, today = todayInCordoba()) {
  const { publicarDesde, vigencia, activo } = promotion;
  return activo !== false && hasValidPromotionDates(promotion) &&
    (!publicarDesde || publicarDesde <= today) && (!vigencia || today <= vigencia);
}
