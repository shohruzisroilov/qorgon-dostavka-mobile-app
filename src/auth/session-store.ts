import { ApiError, httpRequest, NetworkError } from '@/api/http';
import type { AuthSessionDto, AuthenticatedUserDto, RoleAssignmentDto } from '@/api/types';
import { deleteSecureItem, getSecureItem, setSecureItem } from './secure-storage';

/**
 * Sessiyaga EGALIK QILADIGAN modul.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA REACT KONTEKSTI EMAS
 *
 *  Tokenni yangilash React'dan TASHQARIDA ham kerak bo'ladi: har qanday
 *  API chaqiruvi 401 olishi mumkin va u komponent ichida bo'lishi shart
 *  emas. Agar tokenlar faqat kontekst state'ida yashasa, `client.ts`
 *  ularga yeta olmasdi va har chaqiruvga token qo'lda uzatilardi.
 *
 *  Shuning uchun holat shu yerda — oddiy modul o'zgaruvchilarida.
 *  React esa `subscribe` orqali unga QARAB turadi (`auth-context.tsx`).
 * ══════════════════════════════════════════════════════════════════════
 */

const ACCESS_TOKEN_KEY = 'qorgon.accessToken';
const REFRESH_TOKEN_KEY = 'qorgon.refreshToken';
const PROFILE_KEY = 'qorgon.profile';

/** Sessiyaning tokensiz qismi — UI shu asosda chiziladi. */
export interface SessionProfile {
  user: AuthenticatedUserDto;
  role: RoleAssignmentDto;
  permissions: string[];
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let profile: SessionProfile | null = null;
let hydrated = false;

/**
 * Parallel refresh'ni birlashtiradi.
 *
 * Ilova ochilganda bir nechta so'rov birdan ketadi va hammasi bir vaqtda
 * 401 olishi mumkin. Har biri alohida refresh qilsa, backend'dagi
 * rotatsiya ikkinchisini "qayta ishlatilgan token" deb biladi va BUTUN
 * sessiyani yopadi (reuse detection). Shuning uchun refresh — bitta.
 */
let refreshPromise: Promise<string> | null = null;

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ───────────────────────────────────────────────────────────────────
// O'qish
// ───────────────────────────────────────────────────────────────────

export function getAccessToken(): string | null {
  return accessToken;
}

export function getProfile(): SessionProfile | null {
  return profile;
}

export function isSignedIn(): boolean {
  return refreshToken !== null && profile !== null;
}

export function isHydrated(): boolean {
  return hydrated;
}

// ───────────────────────────────────────────────────────────────────
// Yozish
// ───────────────────────────────────────────────────────────────────

/** Ilova ishga tushganda BIR MARTA — saqlangan sessiyani tiklaydi. */
export async function hydrate(): Promise<void> {
  if (hydrated) return;

  const [storedAccess, storedRefresh, storedProfile] = await Promise.all([
    getSecureItem(ACCESS_TOKEN_KEY),
    getSecureItem(REFRESH_TOKEN_KEY),
    getSecureItem(PROFILE_KEY),
  ]);

  accessToken = storedAccess;
  refreshToken = storedRefresh;

  if (storedProfile) {
    try {
      profile = JSON.parse(storedProfile) as SessionProfile;
    } catch {
      // Buzilgan yozuv — sessiyani yo'q deb hisoblaymiz. Tokenlarni ham
      // tashlaymiz: profilsiz ular bilan UI qura olmaymiz.
      profile = null;
      accessToken = null;
      refreshToken = null;
    }
  }

  // Yarim holat (token bor, profil yo'q yoki aksincha) — ishonchsiz.
  if (!refreshToken || !profile) {
    accessToken = null;
    refreshToken = null;
    profile = null;
  }

  hydrated = true;
  notify();
}

export async function setSession(dto: AuthSessionDto): Promise<void> {
  accessToken = dto.accessToken;
  refreshToken = dto.refreshToken;
  profile = { user: dto.user, role: dto.role, permissions: dto.permissions };

  await Promise.all([
    setSecureItem(ACCESS_TOKEN_KEY, dto.accessToken),
    setSecureItem(REFRESH_TOKEN_KEY, dto.refreshToken),
    setSecureItem(PROFILE_KEY, JSON.stringify(profile)),
  ]);

  notify();
}

/**
 * Saqlangan profilni qisman yangilaydi (tokenlarga tegmaydi).
 *
 * Onboarding'dan keyin kerak: telefon va mahalla o'zgaradi, lekin
 * sessiya o'sha-o'sha. Qayta login qilish yoki `/auth/me` ni so'rash
 * shart emas — server yangilangan profilni allaqachon qaytargan.
 */
export async function mergeProfile(patch: {
  user?: Partial<AuthenticatedUserDto>;
  role?: Partial<RoleAssignmentDto>;
}): Promise<void> {
  if (!profile) return;

  profile = {
    ...profile,
    user: { ...profile.user, ...patch.user },
    role: { ...profile.role, ...patch.role },
  };

  await setSecureItem(PROFILE_KEY, JSON.stringify(profile));
  notify();
}

export async function clearSession(): Promise<void> {
  accessToken = null;
  refreshToken = null;
  profile = null;

  await Promise.all([
    deleteSecureItem(ACCESS_TOKEN_KEY),
    deleteSecureItem(REFRESH_TOKEN_KEY),
    deleteSecureItem(PROFILE_KEY),
  ]);

  notify();
}

// ───────────────────────────────────────────────────────────────────
// Refresh
// ───────────────────────────────────────────────────────────────────

export async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = performRefresh().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function performRefresh(): Promise<string> {
  const token = refreshToken;

  if (!token) {
    throw new ApiError(401, 'SESSION_REVOKED', 'Sessiya topilmadi, qaytadan kiring.');
  }

  try {
    const dto = await httpRequest<AuthSessionDto>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: token },
    });

    await setSession(dto);
    return dto.accessToken;
  } catch (error) {
    // MUHIM FARQ: tarmoq xatosida sessiyani O'CHIRMAYMIZ.
    //
    // Foydalanuvchi shunchaki internetsiz joyda bo'lishi mumkin. Uni
    // chiqarib yuborsak, u qaytib kelganda Telegram orqali qaytadan
    // kirishga majbur bo'lardi — hech qanday sabab yo'qligi holda.
    //
    // Serverdan kelgan xato esa boshqa gap: refresh token bekor
    // qilingan yoki eskirgan, ya'ni sessiya haqiqatan o'lgan.
    if (error instanceof NetworkError) throw error;

    await clearSession();
    throw error;
  }
}
