/* SPDX-License-Identifier: Apache-2.0 */
/**
 * typed-number.js: what was typed in a box that takes one plain number (a price, a percentage, a count), for the dialogs. A comma is a decimal
 * mark (2,5), except where it can mark thousands: 1,000 is a thousand to one person and one to another, so it is refused in words, not
 * guessed. Where the language writes decimals with a comma, decimal-comma.js has made a point of it before it gets here. Lengths go through
 * parseLength (units.js), which refuses a comma by itself.
 *
 *   numberTyped(text) → number       NaN for no number and for 1,000; an empty box is 0, as Number() has it
 *   countTyped(text) → number        the same for a box that counts things, which can only mean a thousand: 1,000 is 1000
 *   thousandsWords(...texts) → string   why the first of them that can mark thousands was refused; '' when none does
 */
import { t } from './i18n.js';

// it starts with commas that have three digits after each, as they mark thousands; a unit, a percent sign or more of a size (1,000'6") may follow
const GROUPED = /^([-+]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?)(?![\d.,])/;

export function numberTyped(text) {
  const s = String(text ?? '').trim();
  return GROUPED.test(s) ? NaN : Number(s.replace(',', '.'));
}
export function countTyped(text) {
  const s = String(text ?? '').trim();
  return numberTyped(GROUPED.test(s) ? s.replace(/,/g, '') : s);
}
export function thousandsWords(...texts) {
  for (const text of texts) {
    const typed = GROUPED.exec(String(text ?? '').trim())?.[1];
    if (!typed) continue;
    const whole = typed.replace(/,/g, '');
    return /[,.].*[,.]/.test(typed) ? t('app.number.thousands', { whole }) : t('app.number.thousands_or_decimal', { typed, whole, point: typed.replace(',', '.') });   // 1,000,000 and 1,000.5 can only be thousands
  }
  return '';
}
