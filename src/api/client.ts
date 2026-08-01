import { getAccessToken, refreshAccessToken } from '@/auth/session-store';
import { ApiError, httpRequest, type HttpOptions } from './http';

/**
 * Autentifikatsiyalangan so'rov.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Access token 15 daqiqa yashaydi, ilova esa soatlab ochiq turishi
 *  mumkin. Ya'ni 401 — bu ISTISNO EMAS, oddiy holat. Uni har chaqiruv
 *  joyida qo'lda ushlash o'nlab takrorlanishga olib kelardi va bittasi
 *  albatta unutilardi.
 *
 *  Shuning uchun qayta urinish shu yerda, bir marta: 401 kelsa token
 *  yangilanadi va so'rov AYNAN BIR MARTA takrorlanadi.
 *
 *  Nega faqat bir marta: ikkinchi 401 endi "token eskirgan" degani
 *  emas, "bu token bilan ruxsat yo'q" degani. Qayta-qayta urinish uni
 *  tuzatmaydi, faqat cheksiz siklga aylanadi.
 * ══════════════════════════════════════════════════════════════════════
 */
export async function authedRequest<T>(
  path: string,
  options: Omit<HttpOptions, 'accessToken'> = {},
): Promise<T> {
  let token = getAccessToken();

  // Token umuman yo'q, lekin refresh token bor (masalan ilova
  // yopilgandan keyin qayta ochildi) — darhol yangilaymiz.
  if (!token) {
    token = await refreshAccessToken();
  }

  try {
    return await httpRequest<T>(path, { ...options, accessToken: token });
  } catch (error) {
    if (!(error instanceof ApiError) || !error.isTokenExpired) throw error;

    const freshToken = await refreshAccessToken();
    return httpRequest<T>(path, { ...options, accessToken: freshToken });
  }
}

/** Tokensiz so'rov — login oqimi uchun. */
export async function publicRequest<T>(
  path: string,
  options: Omit<HttpOptions, 'accessToken'> = {},
): Promise<T> {
  return httpRequest<T>(path, options);
}
