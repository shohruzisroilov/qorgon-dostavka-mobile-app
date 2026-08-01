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
 * Fayl serveri manzili.
 *
 * Yuklangan rasmlar `/api/v1` OSTIDA EMAS — ular API'ning ildiz
 * domenida turadi (`app.ts` dagi `@fastify/static`). Server esa
 * nisbiy yo'l qaytaradi (`/uploads/stores/<uuid>.jpg`), shuning uchun
 * uni to'liq manzilga aylantirish uchun aynan origin kerak.
 */
export const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * So'rov kutish muddati.
 *
 * `fetch` ning o'zida timeout yo'q — mobil tarmoqda so'rov cheksiz
 * osilib qolishi mumkin va foydalanuvchi aylanuvchi indikatorga qarab
 * o'tiraveradi. 15 soniya sekin 3G uchun ham yetarli.
 */
export const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Real-time ulanish manzili.
 *
 * `API_BASE_URL` dan olinadi, qo'lda ikkinchi marta yozilmaydi:
 * server ko'chganda bitta qatorni o'zgartirish yetarli bo'lsin.
 * `https` → `wss`, `http` → `ws`.
 */
export const WS_URL = `${API_BASE_URL.replace(/^http/, 'ws')}/ws`;
