import { getMe } from '@/api/auth';
import { ApiError, NetworkError } from '@/api/http';
import { getMyProfile } from '@/api/profile';
import { ErrorCode, type ActiveRoleDto, type AuthMeDto, type RoleAssignmentDto } from '@/api/types';
import {
  clearSession,
  getProfile,
  setIdentity,
  type SessionEndReason,
} from './session-store';

/**
 * Rol va ruxsatlarni server bilan tenglashtiradi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA BU KERAK
 *
 *  Qurilmadagi rol — FAQAT UI uchun nusxa. Server har so'rovda uni
 *  bazadan qayta o'qiydi (`auth.plugin.ts`), ya'ni ikkalasi ajralib
 *  qolishi mumkin va bu normal holat:
 *
 *    • administrator foydalanuvchini kuryer qilib tayinlaydi;
 *    • taklif kodi mijoz rolini do'kon egasiga almashtiradi;
 *    • profilga kiritilgan telefon oldindan tayyorlangan kuryer
 *      yozuviga mos tushadi (`claimByPhone`).
 *
 *  Uchala holatda ham foydalanuvchi hech narsa qilmaydi — o'zgarish
 *  BOSHQA joyda sodir bo'ladi. Client buni faqat so'rab bilib oladi.
 * ══════════════════════════════════════════════════════════════════════
 *
 *  NEGA XATO OTMAYDI
 *
 *  Bu har doim IKKILAMCHI amal: undan oldin asosiy ish (kod
 *  faollashtirildi, profil saqlandi) allaqachon MUVAFFAQIYATLI
 *  bo'lgan. Sinxronizatsiya uddalamasa, ekranda eski rol qoladi —
 *  yoqimsiz, lekin ilovani buzmaydi va keyingi urinishda tuzaladi.
 *
 *  Shuning uchun natija `null` orqali qaytariladi: kimga muhim bo'lsa
 *  tekshiradi, qolganlar e'tibor bermaydi.
 */

/**
 * Parallel chaqiruvlarni birlashtiradi.
 *
 * Ilova fondan qaytganda va shu paytda ekran ham o'z sinxronizatsiyasini
 * boshlaganda ikkita bir xil so'rov ketardi. Ikkinchisi foyda
 * keltirmaydi, faqat rate limit'ga yaqinlashtiradi.
 */
let inFlight: Promise<AuthMeDto | null> | null = null;

export async function syncIdentity(): Promise<AuthMeDto | null> {
  // Sessiyasiz ma'no yo'q — `/auth/me` baribir 401 qaytaradi.
  if (!getProfile()) return null;

  if (inFlight) return inFlight;

  inFlight = performSync().finally(() => {
    inFlight = null;
  });

  return inFlight;
}

/**
 * Sessiyani BUTUNLAY yaroqsiz qiladigan xatolar.
 *
 * Bu kodlar "qayta urinib ko'ring" degani emas — hisob bilan biror
 * narsa sodir bo'lgan va joriy tokenlar endi hech qachon ishlamaydi.
 * Ilova ularni ushlab qolmasa, foydalanuvchi har bir ekranda xato
 * ko'radi va nima uchunligini tushunmaydi.
 */
const FATAL_REASONS: Readonly<Record<string, SessionEndReason>> = {
  [ErrorCode.SESSION_REVOKED]: 'revoked',
  [ErrorCode.USER_BLOCKED]: 'blocked',
  [ErrorCode.NO_ACTIVE_ROLE]: 'no-role',
};

async function performSync(): Promise<AuthMeDto | null> {
  try {
    const me = await getMe();
    await setIdentity(await withNeighborhoodName(me.role), me.permissions);
    return me;
  } catch (error) {
    // Tarmoq yo'q — kutilgan holat, jim o'tamiz. Eski rol ekranda
    // qoladi va aloqa tiklanganda o'zi yangilanadi.
    if (error instanceof NetworkError) return null;

    if (error instanceof ApiError) {
      const reason = FATAL_REASONS[error.code];
      if (reason) await clearSession(reason);
    }

    return null;
  }
}

/**
 * `/auth/me` bermagan mahalla NOMINI to'ldiradi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Javobda faqat `neighborhoodId` bor, nom esa ekranlarda ko'rsatiladi.
 *  Uni tashlab ketsak, sinxronizatsiyadan keyin mahalla nomi jimgina
 *  yo'qolardi — foydalanuvchi hech narsa qilmagan holda.
 *
 *  Odatda mahalla o'zgarmaydi, shuning uchun avval saqlangan nomni
 *  ishlatamiz va qo'shimcha so'rov FAQAT haqiqatan boshqa mahallaga
 *  o'tilganda yuboriladi.
 * ══════════════════════════════════════════════════════════════════════
 */
async function withNeighborhoodName(role: ActiveRoleDto): Promise<RoleAssignmentDto> {
  const current = getProfile()?.role;

  const base: RoleAssignmentDto = {
    userRoleId: role.userRoleId,
    role: role.role,
    neighborhoodId: role.neighborhoodId,
    neighborhoodName: null,
    storeId: role.storeId,
    courierId: role.courierId,
  };

  if (role.neighborhoodId === null) return base;

  if (current && current.neighborhoodId === role.neighborhoodId) {
    return { ...base, neighborhoodName: current.neighborhoodName };
  }

  try {
    const profile = await getMyProfile();
    return { ...base, neighborhoodName: profile.neighborhoodName };
  } catch {
    // Nom kelmadi — mahalla `id` si baribir to'g'ri va darvozalar shu
    // asosda ishlaydi. Nom keyingi sinxronizatsiyada to'ldiriladi.
    return base;
  }
}
