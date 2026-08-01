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

/**
 * `GET /auth/me` dagi rol.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  DIQQAT: bu `RoleAssignmentDto` EMAS — unda `neighborhoodName` YO'Q,
 *  o'rniga `status` bor.
 *
 *  Sabab serverda: login javobi DTO quradi va mahalla nomini alohida
 *  so'rov bilan qo'shadi, `/auth/me` esa ichki `AuthContext.activeRole`
 *  ni borligicha qaytaradi (`auth.routes.ts`).
 *
 *  Ikkalasini bir tip deb hisoblash jimgina yo'qotishga olib keladi:
 *  sinxronizatsiyadan keyin mahalla nomi ekrandan g'oyib bo'lardi.
 * ══════════════════════════════════════════════════════════════════════
 */
export interface ActiveRoleDto {
  userRoleId: string;
  role: RoleName;
  /** Amalda har doim `ACTIVE`: faol bo'lmagan rol `/auth/me` gacha yetmaydi. */
  status: string;
  neighborhoodId: string | null;
  storeId: string | null;
  courierId: string | null;
}

/**
 * `GET /auth/me` javobi — sessiyaning O'ZGARUVCHAN qismi.
 *
 * Foydalanuvchi maydonlari (ism, telefon) bu yerda YO'Q: ular kamdan
 * kam o'zgaradi va o'zgarganda `PATCH /users/me` javobidan olinadi.
 * Rol va ruxsatlar esa foydalanuvchidan MUSTAQIL o'zgaradi —
 * administrator tayinlaydi yoki taklif kodi almashtiradi.
 */
export interface AuthMeDto {
  userId: string;
  telegramId: string | null;
  role: ActiveRoleDto;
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
// Taklif kodi
// ─────────────────────────────────────────────────────────────────────

/** Kod uzunligi — server ham aynan shuncha kutadi. */
export const INVITE_CODE_LENGTH = 8;

/**
 * Kod muvaffaqiyatli ishlatilgandagi javob — YANGI rol.
 *
 * Ilova bundan foydalanmaydi (rolni `/auth/me` dan qayta o'qiymiz,
 * chunki RUXSATLAR ham o'zgargan bo'ladi), lekin kontraktni ochiq
 * yozib qo'yamiz: javobda nima kelishini bilib turish kerak.
 */
export interface RedeemedInviteDto {
  userRoleId: string;
  role: RoleName;
  neighborhoodId: string;
  neighborhoodName: string;
  storeId: string | null;
  storeName: string | null;
  courierId: string | null;
  courierName: string | null;
}

// ─────────────────────────────────────────────────────────────────────
// Sahifalash
// ─────────────────────────────────────────────────────────────────────

/** Ro'yxat javoblarida `data` yonida keladi. */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta?: PaginationMeta;
}

// ─────────────────────────────────────────────────────────────────────
// Do'kon
// ─────────────────────────────────────────────────────────────────────

export const StoreStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;

export type StoreStatus = (typeof StoreStatus)[keyof typeof StoreStatus];

export interface StoreDto {
  id: string;
  name: string;
  category: string | null;
  status: StoreStatus;
  phoneNumber: string | null;
  address: string | null;
  neighborhoodId: string;
  /**
   * Do'konchi ishni boshlaganmi.
   *
   * Yopiq do'kon mijoz ro'yxatida ham KO'RINADI, faqat tanlab
   * bo'lmaydi — u yerdaligini bilgan mijoz keyinroq qaytadi.
   */
  isOpen: boolean;
  imageUrl: string | null;
}

/** `GET /stores/me` — do'kon egasining o'z do'koni. */
export interface MyStoreDto extends StoreDto {
  neighborhoodName: string;
  openedAt: string | null;
  activeOrderCount: number;
  /** Tasdiqlash kutayotgan buyurtmalar — ekranning asosiy signali. */
  pendingOrderCount: number;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────────────
// Kuryer
// ─────────────────────────────────────────────────────────────────────

export interface CourierDto {
  id: string;
  fullName: string;
  phoneNumber: string | null;
  vehicleType: string | null;
  status: string;
  isOnline: boolean;
  neighborhoodId: string;
  neighborhoodName?: string;
  activeOrderCount?: number;
}

// ─────────────────────────────────────────────────────────────────────
// Buyurtma
// ─────────────────────────────────────────────────────────────────────

export const OrderStatus = {
  NEW: 'NEW',
  WAITING_FOR_STORE: 'WAITING_FOR_STORE',
  STORE_ACCEPTED: 'STORE_ACCEPTED',
  COURIER_SEARCHING: 'COURIER_SEARCHING',
  COURIER_ASSIGNED: 'COURIER_ASSIGNED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

/** Buyurtma hali "tirik" — ekranda alohida ajratiladi. */
export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  OrderStatus.NEW,
  OrderStatus.WAITING_FOR_STORE,
  OrderStatus.STORE_ACCEPTED,
  OrderStatus.COURIER_SEARCHING,
  OrderStatus.COURIER_ASSIGNED,
  OrderStatus.IN_PROGRESS,
];

export interface OrderDto {
  id: string;
  /** 6 xonali, mijozga ko'rsatiladi. */
  orderCode: string;
  status: OrderStatus;
  storeId: string;
  storeName: string;
  storePhone: string | null;
  courierId: string | null;
  courierName: string | null;
  courierPhone: string | null;
  /**
   * Mijoz kontakti — SHARTLI.
   *
   * Faqat shu buyurtma do'koni, unga tayinlangan kuryer va adminlar
   * ko'radi; qolganlarga `null` keladi. Ya'ni bu maydonni yashirish
   * client ishi emas — server allaqachon hal qilgan.
   */
  customerName: string | null;
  customerPhone: string | null;
  neighborhoodId: string;
  subtotalAmount: string;
  deliveryFee: string;
  totalAmount: string;
  deliveryAddress: string | null;
  customerNote: string | null;
  createdAt: string;
  /** Taymer shu bo'yicha hisoblanadi. Faqat kutish bosqichida to'ldirilgan. */
  expiresAt: string | null;
  confirmedAt: string | null;
  /** `null` — kuryer hali do'kondan olmagan va voz kechishi mumkin. */
  pickedUpAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  courierSearchFailedAt: string | null;
}

export interface OrderStatusHistoryDto {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface OrderDetailDto extends OrderDto {
  statusHistory: OrderStatusHistoryDto[];
}

// ─────────────────────────────────────────────────────────────────────
// Balans
// ─────────────────────────────────────────────────────────────────────

export interface BalanceDto {
  id: string;
  ownerType: 'STORE' | 'COURIER';
  ownerId: string;
  ownerName: string;
  amount: string;
  currency: string;
  /** Bundan past bo'lsa yangi buyurtma qabul qilinmaydi. */
  minThreshold: string;
  isSufficient: boolean;
  updatedAt: string;
}

export interface BalanceTransactionDto {
  id: string;
  type: string;
  direction: string;
  amount: string;
  balanceAfter: string;
  relatedOrderId: string | null;
  relatedOrderCode: string | null;
  note: string | null;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────────────
// Statistika
// ─────────────────────────────────────────────────────────────────────

/**
 * Do'kon va kuryer endpointlari TURLI kalit qaytaradi (`revenue` va
 * `earnings`). Ilova ikkalasini bitta shaklga keltiradi, shunda ekran
 * ikkala rol uchun bir xil bo'ladi.
 */
export interface AnalyticsPeriod {
  count: number;
  amount: string;
}

export interface AnalyticsDto {
  today: AnalyticsPeriod;
  month: AnalyticsPeriod;
  year: AnalyticsPeriod;
}

/** Serverdan kelgan xom shakl — ikkala roldagi kalitlar birlashtirilgan. */
export interface RawAnalyticsPeriod {
  count?: number;
  earnings?: string;
  revenue?: string;
}

export interface RawAnalyticsDto {
  today?: RawAnalyticsPeriod;
  month?: RawAnalyticsPeriod;
  year?: RawAnalyticsPeriod;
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
