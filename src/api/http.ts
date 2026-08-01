import { API_BASE_URL, REQUEST_TIMEOUT_MS } from './config';

/**
 * Xom HTTP qatlami.
 *
 * Bu modul TOKENLAR HAQIDA HECH NARSA BILMAYDI — u faqat so'rov
 * yuboradi va javobni ochadi. Sabab: `session-store` refresh qilish
 * uchun HTTP'ga muhtoj, HTTP esa token uchun `session-store` ga —
 * ikkalasi bir faylda bo'lsa aylanma bog'liqlik hosil bo'lardi.
 *
 * Shuning uchun qatlamlar shunday: `http` (bu fayl) → `session-store`
 * → `client`. Har biri faqat pastdagisini biladi.
 */

/** Backend xato javobi: `{ error: { code, message } }`. */
interface ErrorEnvelope {
  error?: { code?: string; message?: string };
}

/** Muvaffaqiyatli javob: `{ data: ... }`. */
interface DataEnvelope<T> {
  data?: T;
}

export class ApiError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Access token eskirgan — refresh qilib takrorlash mumkin. */
  get isTokenExpired(): boolean {
    return this.code === 'TOKEN_EXPIRED';
  }

  /**
   * So'rov endi mavjud emas (410).
   *
   * Qurilma logini uchun bu normal holat: kod eskirgan, ishlatilgan
   * yoki `pollSecret` mos kelmagan. Uchalasi bir xil javob beradi.
   */
  get isGone(): boolean {
    return this.statusCode === 410;
  }
}

/** Tarmoq umuman yetib bormadi (internet yo'q, server o'chiq, timeout). */
export class NetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NetworkError';
  }
}

export interface HttpOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Berilsa `Authorization: Bearer <token>` qo'shiladi. */
  accessToken?: string | null;
  /** Tashqaridan bekor qilish uchun (masalan ekran yopilganda). */
  signal?: AbortSignal;
  /**
   * `data` ni ochmasdan BUTUN javobni qaytaradi.
   *
   * Sahifalangan ro'yxatlar uchun kerak: `meta` (nechanchi sahifa,
   * jami nechta) `data` yonida turadi va ochib tashlansa yo'qolardi.
   * Sukut bo'yicha `false` — chaqiruvlarning aksariyati `meta` ni
   * ishlatmaydi va ular soddaroq qolishi kerak.
   */
  raw?: boolean;
}

export async function httpRequest<T>(path: string, options: HttpOptions = {}): Promise<T> {
  const { method = 'GET', body, accessToken, signal, raw = false } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  // `fetch` timeout'ni qo'llab-quvvatlamaydi, shuning uchun o'zimiz
  // uzamiz. Tashqi `signal` ham hurmat qilinadi: ikkalasidan biri
  // ishlasa so'rov to'xtaydi.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    // Tashqaridan bekor qilingan bo'lsa — bu xato emas, ataylab
    // to'xtatish. Chaqiruvchi uni ajrata olishi uchun asl xatoni
    // qaytaramiz.
    if (signal?.aborted) throw error;

    throw new NetworkError(
      'Serverga ulanib bo\'lmadi. Internetni tekshirib, qaytadan urinib ko\'ring.',
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  // 204 — tanasi yo'q (masalan logout).
  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let parsed: unknown = null;

  if (text.length > 0) {
    try {
      parsed = JSON.parse(text);
    } catch {
      // Server JSON qaytarmadi — odatda proxy yoki nginx xato sahifasi.
      throw new ApiError(
        response.status,
        'INVALID_RESPONSE',
        'Serverdan kutilmagan javob keldi.',
      );
    }
  }

  if (!response.ok) {
    const envelope = parsed as ErrorEnvelope | null;
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? 'UNKNOWN',
      envelope?.error?.message ?? 'Xatolik yuz berdi.',
    );
  }

  if (raw) return parsed as T;

  // Backend javoblarni `{ data: ... }` ichiga o'raydi. O'ralmagan
  // javoblar ham bor (masalan `{ success: true }`), shuning uchun
  // `data` bo'lmasa butun tanani qaytaramiz.
  const envelope = parsed as DataEnvelope<T> | null;
  return (envelope?.data ?? parsed) as T;
}
