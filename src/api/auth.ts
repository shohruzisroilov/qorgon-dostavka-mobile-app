import { authedRequest, publicRequest } from './client';
import type { AuthMeDto, DeviceAuthPollDto, DeviceAuthStartDto } from './types';

/**
 * Auth endpoint'lari.
 *
 * Manzillar bir joyda turadi — komponentlar ichida `'/auth/device/poll'`
 * kabi satrlar sochilib ketmasin. Backend yo'lni o'zgartirsa, tuzatish
 * shu faylda.
 */

/**
 * Qurilma logini so'rovini ochadi.
 *
 * Javobdagi `pollSecret` — qurilmadan chiqmasligi kerak bo'lgan sir.
 * Uni jurnalga yozmang va tashqariga uzatmang.
 */
export async function startDeviceAuth(signal?: AbortSignal): Promise<DeviceAuthStartDto> {
  return publicRequest<DeviceAuthStartDto>('/auth/device/start', {
    method: 'POST',
    signal,
  });
}

/**
 * So'rov holatini so'raydi.
 *
 * `410` kelsa — so'rov eskirgan, ishlatilgan yoki `pollSecret` mos
 * kelmagan (`ApiError.isGone`). Ilova uchun uchalasida ham yagona
 * to'g'ri harakat: qaytadan boshlash.
 */
export async function pollDeviceAuth(
  nonce: string,
  pollSecret: string,
  signal?: AbortSignal,
): Promise<DeviceAuthPollDto> {
  return publicRequest<DeviceAuthPollDto>('/auth/device/poll', {
    method: 'POST',
    body: { nonce, pollSecret },
    signal,
  });
}

/**
 * Serverdagi joriy rol va ruxsatlar.
 *
 * Server bularni HAR SO'ROVDA bazadan o'qiydi, ya'ni qurilmada
 * saqlangan nusxa istalgan payt eskirishi mumkin: administrator rolni
 * o'zgartiradi yoki taklif kodi uni almashtiradi. Bu endpoint —
 * yagona ishonchli manba.
 */
export async function getMe(signal?: AbortSignal): Promise<AuthMeDto> {
  return authedRequest<AuthMeDto>('/auth/me', { signal });
}

/**
 * Sessiyani yopadi.
 *
 * `allDevices: true` — barcha qurilmalardagi sessiyalar bekor qilinadi
 * va `tokenVersion` oshadi, ya'ni hali muddati tugamagan access
 * tokenlar ham darhol kuchsizlanadi.
 */
export async function logout(allDevices = false): Promise<void> {
  await authedRequest<void>('/auth/logout', {
    method: 'POST',
    body: { allDevices },
  });
}
