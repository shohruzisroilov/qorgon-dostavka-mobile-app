import { authedRequest } from './client';
import type { MyProfileDto, NeighborhoodDto, UpdateMyProfileInput } from './types';

/**
 * Profil va mahalla endpoint'lari.
 */

/**
 * Faol mahallalar ro'yxati.
 *
 * Bu endpoint'da permission tekshiruvi YO'Q — ro'yxat onboarding'da
 * kerak, ya'ni foydalanuvchi hali hech qanday mahallaga bog'lanmagan
 * paytda. Ro'yxatning o'zi sir emas.
 *
 * `limit=100` — mahallalar soni kam va sahifalash ortiqcha
 * murakkablik bo'lardi. Agar bir kun 100 dan oshsa, bu yerda qidiruv
 * qo'shish kerak bo'ladi (server `search` parametrini qo'llaydi).
 */
export async function listNeighborhoods(signal?: AbortSignal): Promise<NeighborhoodDto[]> {
  return authedRequest<NeighborhoodDto[]>('/neighborhoods?isActive=true&limit=100', { signal });
}

export async function getMyProfile(signal?: AbortSignal): Promise<MyProfileDto> {
  return authedRequest<MyProfileDto>('/users/me', { signal });
}

/**
 * Profilni yangilaydi va YANGILANGAN profilni qaytaradi.
 *
 * Server javobidan foydalanamiz, o'zimiz yuborgan qiymatlardan emas:
 * u telefon raqamini normallashtiradi va `neighborhoodName` ni
 * qo'shadi — bularni client tomonda taxmin qilish xatolikka olib
 * kelardi.
 */
export async function updateMyProfile(input: UpdateMyProfileInput): Promise<MyProfileDto> {
  return authedRequest<MyProfileDto>('/users/me', {
    method: 'PATCH',
    body: input,
  });
}
