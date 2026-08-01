import { ApiError, NetworkError } from '@/api/http';

/**
 * Server xatosini mijoz BAJARA OLADIGAN amalga aylantiradi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Server xabarlari to'g'ri, lekin ular TEXNIK holatni tasvirlaydi:
 *  "Do'kon balansi yetarli emas". Mijoz uchun bu ma'nosiz — bu uning
 *  aybi emas va u buni tuzata olmaydi.
 *
 *  Shuning uchun bu yerda har bir holat "endi nima qilay?" savoliga
 *  javob beradi: "Boshqa do'konni tanlang".
 *
 *  DIQQAT: bu FAQAT buyurtma yaratish uchun. Boshqa joylarda
 *  serverning o'z matni ko'rsatiladi — u yerda u allaqachon aniq.
 * ══════════════════════════════════════════════════════════════════════
 */
export function explainOrderError(error: unknown): string {
  if (error instanceof NetworkError) return error.message;

  const text = error instanceof ApiError ? error.message : '';

  if (text.includes('balans')) {
    return "Bu do'kon hozir buyurtma qabul qila olmaydi. Boshqa do'konni tanlang.";
  }
  if (text.includes('tugallanmagan')) {
    return 'Sizda tugallanmagan buyurtma bor. Avval uni yakunlang yoki bekor qiling.';
  }
  if (text.includes('yopiq') || text.includes('ochiq emas')) {
    return "Do'kon ish tugatdi. Boshqa do'konni tanlang.";
  }
  if (text.includes('mahalla')) {
    return 'Profilingizda mahalla ko\'rsatilmagan. Administratorga murojaat qiling.';
  }

  return text || "Buyurtma yuborilmadi. Qayta urinib ko'ring.";
}
