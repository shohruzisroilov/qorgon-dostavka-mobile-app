/**
 * API manzili.
 *
 * Ilova PRODUCTION backend bilan ishlaydi — lokal server ko'zda
 * tutilmagan, shuning uchun manzil shu yerda to'g'ridan-to'g'ri
 * yozilgan. `.env` fayli YO'Q va kerak ham emas: u shunchaki shu
 * qiymatni takrorlagan bo'lardi.
 *
 * Bu manzilni kodda saqlashning amaliy sababi ham bor: `.env` git'ga
 * tushmaydi, ya'ni EAS Build unga ega bo'lmasdi va tayyor build
 * manzilsiz qolardi.
 *
 * `/api/v1` prefiksi SHART: barcha route'lar shu ostida ro'yxatga
 * olinadi (`qorgon-dostavka/apps/api/src/app.ts`), usiz har so'rov 404
 * qaytaradi.
 *
 * Boshqa serverga (masalan test) o'tish kerak bo'lsa — shu qatorni
 * o'zgartiring.
 */
export const API_BASE_URL = 'https://api.qorgondastavka.uz/api/v1';

/**
 * So'rov kutish muddati.
 *
 * `fetch` ning o'zida timeout yo'q — mobil tarmoqda so'rov cheksiz
 * osilib qolishi mumkin va foydalanuvchi aylanuvchi indikatorga qarab
 * o'tiraveradi. 15 soniya sekin 3G uchun ham yetarli.
 */
export const REQUEST_TIMEOUT_MS = 15_000;
