/**
 * O'zbekiston telefon raqami bilan ishlash.
 *
 * Mantiq Mini App'dagi `OnboardingScreen` dan ko'chirilgan — ikkala
 * ilovada raqam bir xil ko'rinishi va bir xil tekshirilishi uchun.
 * Server ham aynan shu shaklni kutadi (`phoneNumberSchema`).
 */

/** Serverga yuboriladigan yagona to'g'ri shakl: `+998901234567`. */
const CANONICAL = /^\+998\d{9}$/;

/**
 * Kiritilayotgan matnni `+998 (90) 123-45-67` ko'rinishiga keltiradi.
 *
 * Har bosishda chaqiriladi, shuning uchun HAR QANDAY kiritishga
 * chidashi kerak: foydalanuvchi o'rtadan o'chirishi, boshiga raqam
 * qo'shishi yoki butun raqamni nusxalab tashlashi mumkin. Shu sababli
 * matn qayta ishlanmaydi — raqamlar ajratib olinib, shakl NOLDAN
 * qayta quriladi.
 */
export function formatUzPhone(value: string): string {
  let input = value.replace(/[^\d+]/g, '');

  if (!input.startsWith('+')) {
    if (input.startsWith('998')) {
      input = `+${input}`;
    } else if (input.length > 0) {
      input = `+998${input}`;
    } else {
      input = '+998';
    }
  }

  const rest = input.slice(4).replace(/\D/g, '').slice(0, 9);

  let formatted = '+998';
  if (rest.length === 0) return formatted;

  formatted += ` (${rest.slice(0, 2)}`;
  if (rest.length > 2) {
    formatted += `) ${rest.slice(2, 5)}`;
    if (rest.length > 5) {
      formatted += `-${rest.slice(5, 7)}`;
      if (rest.length > 7) {
        formatted += `-${rest.slice(7, 9)}`;
      }
    }
  }

  return formatted;
}

/** Ko'rsatish shaklidan serverga yuboriladigan shaklga. */
export function normalizeUzPhone(value: string): string {
  const digits = value.replace(/[\s()\-]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export function isValidUzPhone(value: string): boolean {
  return CANONICAL.test(normalizeUzPhone(value));
}
