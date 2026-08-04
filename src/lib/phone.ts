/**
 * O'zbekiston telefon raqami bilan ishlash.
 *
 * Mantiq Mini App'dagi `OnboardingScreen` dan ko'chirilgan — ikkala
 * ilovada raqam bir xil ko'rinishi va bir xil tekshirilishi uchun.
 * Server ham aynan shu shaklni kutadi (`phoneNumberSchema`).
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NUSXA — asli `packages/shared/src/phone.ts` da
 *
 *  Bu loyiha monorepo'dan tashqarida turadi va `@qorgon/shared` ni
 *  import qila olmaydi. Operator kodlari ro'yxati o'zgarsa IKKALA
 *  faylni ham yangilash kerak, aks holda ilova serverdan 400 oladi.
 * ══════════════════════════════════════════════════════════════════════
 */

/** Serverga yuboriladigan yagona to'g'ri shakl: `+998901234567`. */
const CANONICAL = /^\+998\d{9}$/;

/**
 * Mobil operator kodlari — `+998` dan keyingi ikki raqam.
 *
 * FAQAT MOBIL: shahar (statsionar) kodlari ataylab yo'q. Mijoz,
 * do'kon va kuryer — hammasi qo'l telefonida.
 */
const MOBILE_CODES = [
  '90', '91', // Beeline
  '93', '94', // Ucell
  '88', '97', // Mobiuz
  '77', '95', '99', // Uzmobile
  '98', // Perfectum
  '20', '33', // Humans
  '50', '55', '70', '87', '92', // keyinroq ajratilgan kodlar
];

/**
 * Kiritilayotgan matnni `+998 (90) 123-45-67` ko'rinishiga keltiradi.
 *
 * Har bosishda chaqiriladi, shuning uchun HAR QANDAY kiritishga
 * chidashi kerak: foydalanuvchi o'rtadan o'chirishi, boshiga raqam
 * qo'shishi yoki butun raqamni nusxalab tashlashi mumkin. Shu sababli
 * matn qayta ishlanmaydi — raqamlar ajratib olinib, shakl NOLDAN
 * qayta quriladi.
 *
 * Bu yerda TEKSHIRUV YO'Q: noto'g'ri kod terilsa ham matn shakllanadi.
 * Terish paytida raqamni rad etish odamni chalg'itardi — xato maydon
 * tagida yozuv bo'lib chiqadi (`uzPhoneError`).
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
  const digits = value.replace(/[\s()-]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

/** Har qanday kiritishdan 9 xonali mahalliy qismni ajratadi. */
function localDigits(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.startsWith('998') ? digits.slice(3) : digits;
}

/**
 * Xato matni, raqam to'g'ri bo'lsa `null`.
 *
 * Shakldan tashqari yana ikki shart tekshiriladi:
 *   1. Operator kodi haqiqiy (`00`, `11`, `12` — yo'q);
 *   2. Koddan keyingi 7 raqam bir xil emas (`90 000 00 00`).
 *
 * Ikkalasi ham bitta sababga xizmat qiladi: kuryer mijozga qo'ng'iroq
 * qila olishi kerak. Soxta raqam bazaga tushsa, buyurtma allaqachon
 * yo'lda bo'ladi va uni aniqlashtirishning imkoni qolmaydi.
 */
export function uzPhoneError(value: string): string | null {
  const local = localDigits(value);

  if (local.length === 0) return 'Telefon raqamini kiriting';
  if (local.length !== 9) return "Raqam to'liq emas — +998 dan keyin 9 ta raqam bo'lishi kerak";
  if (!MOBILE_CODES.includes(local.slice(0, 2))) {
    return "Operator kodi noto'g'ri. Masalan: 90, 91, 93, 94, 97, 99";
  }
  if (/^(\d)\1{6}$/.test(local.slice(2))) return "To'g'ri telefon raqam kiriting";

  return null;
}

/**
 * IXTIYORIY maydon uchun xato matni: bo'sh qoldirish xato EMAS.
 *
 * Maydon `+998` bilan ochiladi — o'sha holatda qizil yozuv chiqarish
 * ekranga hali tegmagan foydalanuvchini ayblagandek bo'lardi.
 */
export function optionalUzPhoneError(value: string): string | null {
  if (localDigits(value).length === 0) return null;
  return uzPhoneError(value);
}

export function isValidUzPhone(value: string): boolean {
  return CANONICAL.test(normalizeUzPhone(value)) && uzPhoneError(value) === null;
}
