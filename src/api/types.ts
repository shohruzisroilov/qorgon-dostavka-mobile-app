/**
 * Backend API kontrakti.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  BU FAYL QO'LDA SINXRONLANADI
 *
 *  Ilova `qorgon-dostavka` monorepo'sidan BUTUNLAY mustaqil — u yerdagi
 *  `@qorgon/types` paketiga ulanmagan. Sabab: ilova alohida turishi
 *  kerak, monorepo'ga bog'lansa Metro bundler symlink'lar bilan
 *  kurashardi va ikkala loyiha bir-birini qulflab qo'yardi.
 *
 *  Buning narxi: backend kontrakti o'zgarsa, u IKKI joyda yangilanadi.
 *  Shuning uchun bu yerda faqat ilova HAQIQATAN ishlatadigan maydonlar
 *  bor — kontrakt qanchalik kichik bo'lsa, moslikni saqlash shuncha
 *  oson.
 *
 *  Manba: `qorgon-dostavka/packages/types/src/auth.ts`
 * ══════════════════════════════════════════════════════════════════════
 */

// ─────────────────────────────────────────────────────────────────────
// Rollar
// ─────────────────────────────────────────────────────────────────────

export const RoleName = {
  CUSTOMER: 'CUSTOMER',
  STORE_OWNER: 'STORE_OWNER',
  COURIER: 'COURIER',
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
} as const;

export type RoleName = (typeof RoleName)[keyof typeof RoleName];

/** Native ilovadan kira oladigan rollar (admin saytga alohida kiradi). */
export const APP_ROLES: readonly RoleName[] = [
  RoleName.CUSTOMER,
  RoleName.STORE_OWNER,
  RoleName.COURIER,
];

// ─────────────────────────────────────────────────────────────────────
// Sessiya
// ─────────────────────────────────────────────────────────────────────

export interface AuthenticatedUserDto {
  id: string;
  telegramId: string | null;
  firstName: string;
  lastName: string | null;
  telegramUsername: string | null;
  phoneNumber: string | null;
}

export interface RoleAssignmentDto {
  userRoleId: string;
  role: RoleName;
  neighborhoodId: string | null;
  neighborhoodName: string | null;
  storeId: string | null;
  courierId: string | null;
}

export interface AuthSessionDto {
  accessToken: string;
  refreshToken: string;
  /** Access token amal qilish muddati, soniyalarda. */
  expiresIn: number;
  user: AuthenticatedUserDto;
  role: RoleAssignmentDto;
  permissions: string[];
}

// ─────────────────────────────────────────────────────────────────────
// Qurilma logini
// ─────────────────────────────────────────────────────────────────────

export const DeviceAuthStatus = {
  /** So'rov ochildi; foydalanuvchi hali botga o'tmagan. */
  PENDING: 'PENDING',
  /** Botga `/start` yubordi — endi xabardagi tugmani bosishi kerak. */
  AWAITING_CONFIRMATION: 'AWAITING_CONFIRMATION',
  /** Tasdiqladi — sessiya berildi. */
  CONFIRMED: 'CONFIRMED',
  /** "Bu men emas" bosildi — sessiya berilmaydi. */
  REJECTED: 'REJECTED',
} as const;

export type DeviceAuthStatus = (typeof DeviceAuthStatus)[keyof typeof DeviceAuthStatus];

export interface DeviceAuthStartDto {
  /** Deep-link ichida ketadi — MAXFIY EMAS. */
  nonce: string;
  /** Qurilmadan CHIQMAYDI. Sessiyani olish uchun SHART. */
  pollSecret: string;
  /** `https://t.me/<bot>?start=auth_<nonce>` */
  deepLink: string;
  /** So'rov necha soniyadan keyin kuchini yo'qotadi. */
  expiresIn: number;
  /** Ilova qanchadan keyin qayta so'rashi kerak (server tavsiyasi). */
  pollIntervalSeconds: number;
}

export interface DeviceAuthPollDto {
  status: DeviceAuthStatus;
  /** Faqat `CONFIRMED` da to'ldiriladi. */
  session: AuthSessionDto | null;
}

// ─────────────────────────────────────────────────────────────────────
// Profil va mahalla
// ─────────────────────────────────────────────────────────────────────

export interface NeighborhoodDto {
  id: string;
  name: string;
  region: string | null;
  isActive: boolean;
}

export interface MyProfileDto {
  id: string;
  telegramId: string | null;
  firstName: string;
  lastName: string | null;
  telegramUsername: string | null;
  phoneNumber: string | null;
  neighborhoodId: string | null;
  neighborhoodName: string | null;
  /** `false` — onboarding ko'rsatiladi. Server hisoblaydi. */
  isProfileComplete: boolean;
  createdAt: string;
}

/**
 * `PATCH /users/me` tanasi.
 *
 * Barcha maydonlar ixtiyoriy, lekin KAMIDA BITTASI bo'lishi shart —
 * bo'sh obyekt server tomonda rad etiladi.
 */
export interface UpdateMyProfileInput {
  firstName?: string;
  lastName?: string | null;
  phoneNumber?: string;
  neighborhoodId?: string;
}

// ─────────────────────────────────────────────────────────────────────
// Xato kodlari
// ─────────────────────────────────────────────────────────────────────

/**
 * Ilova QAROR QABUL QILADIGAN kodlar.
 *
 * Backend ancha ko'p kod qaytaradi, lekin ularning aksariyati uchun
 * ilovaning yagona harakati — xabarni ko'rsatish. Bu yerda faqat
 * alohida MANTIQ talab qiladiganlari sanaladi.
 */
export const ErrorCode = {
  /** Access token eskirgan → refresh qilib, so'rovni takrorlash kerak. */
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  /** Refresh token bekor qilingan → to'liq qayta login. */
  SESSION_REVOKED: 'SESSION_REVOKED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  USER_BLOCKED: 'USER_BLOCKED',
  NO_ACTIVE_ROLE: 'NO_ACTIVE_ROLE',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_FOUND: 'NOT_FOUND',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
