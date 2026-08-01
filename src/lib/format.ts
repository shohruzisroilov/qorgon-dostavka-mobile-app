/**
 * Ko'rsatish uchun formatlash.
 *
 * Mantiq `qorgon-dostavka/packages/shared/src/format.ts` dan
 * ko'chirilgan — ikkala ilovada summa va telefon AYNAN bir xil
 * ko'rinishi uchun. Farq paydo bo'lsa, bitta foydalanuvchi bitta
 * buyurtmani ikki xil narxda ko'radi.
 */

export const CURRENCY_LABEL = "so'm";

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Uch xonadan guruhlaydi: `1234567` → `1 234 567`.
 *
 * Ajratgich — UZILMAYDIGAN probel (U+00A0). Oddiy probel bilan summa
 * qator oxiriga tushganda "1 234" va "567" ikkiga bo'linib ketardi.
 */
function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Pul summasi, valyutasiz: `"1234567.00"` → `"1 234 567"`.
 *
 * Qiymat `Number` ga AYLANTIRILMAYDI: katta summalarda suzuvchi nuqta
 * aniqlikni buzadi. Kasr qismi ataylab tashlanadi — so'mda tiyin
 * ishlatilmaydi.
 */
export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '0';

  const raw = String(value).trim();
  const negative = raw.startsWith('-');
  const digits = onlyDigits(raw.split('.')[0] ?? '');

  if (!digits) return '0';

  // Bosh nollar ketadi ("007" → "7"), lekin bitta nol qolsin.
  const normalized = digits.replace(/^0+(?=\d)/, '');

  return `${negative ? '−' : ''}${groupDigits(normalized)}`;
}

export function formatMoneyWithCurrency(value: string | number | null | undefined): string {
  return `${formatMoney(value)} ${CURRENCY_LABEL}`;
}

/**
 * Telefon: `+998901234567` → `+998 90 123 45 67`.
 *
 * Kutilgan shakldan farq qilsa matn O'ZGARTIRILMAY qaytariladi.
 * Noto'g'ri bo'laklarga bo'lishdan ko'ra xom ko'rsatgan yaxshiroq —
 * foydalanuvchi hech bo'lmasa nima yozilganini ko'radi va terib
 * ko'ra oladi.
 */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return '';

  const digits = onlyDigits(value);
  const local = digits.length === 12 && digits.startsWith('998') ? digits.slice(3) : digits;

  if (local.length !== 9) return value;

  return `+998 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
}

/**
 * Pul maydonida terilayotgan matnni guruhlaydi: `1234567` → `1 234 567`.
 *
 * Bu yerda ODDIY probel: input ichida qator ko'chmaydi, lekin
 * uzilmaydigan probel nusxalanganda ko'rinmas muammoga aylanardi.
 *
 * Kasr qismi AVVAL kesiladi — busiz serverdan kelgan `"5000.00"`
 * maydonda `500 000` bo'lib ko'rinardi.
 */
export function formatMoneyInput(value: string): string {
  const integerPart = String(value).split('.')[0] ?? '';
  const digits = onlyDigits(integerPart).replace(/^0+(?=\d)/, '');

  return digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : '';
}

/** Pul maydonidan serverga yuboriladigan qiymat: `"1 234 567"` → `"1234567"`. */
export function normalizeMoneyInput(value: string): string {
  return onlyDigits(value);
}

// ─────────────────────────────────────────────────────────────────────
// Vaqt
// ─────────────────────────────────────────────────────────────────────

/** `2026-08-01T10:30:00Z` → `1-avg, 15:30`. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleString('uz-UZ', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** `15:30` — bugungi voqealar uchun sana ortiqcha. */
export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
}

/** Soniyani `MM:SS` ga o'giradi — taymer ko'rsatkichi uchun. */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
