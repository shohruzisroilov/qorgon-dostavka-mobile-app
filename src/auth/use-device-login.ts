import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { pollDeviceAuth, startDeviceAuth } from '@/api/auth';
import { ApiError, NetworkError } from '@/api/http';
import { DeviceAuthStatus } from '@/api/types';
import { setSession } from './session-store';

/**
 * Qurilma logini oqimi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Oqim:
 *    1. `begin()` → serverdan `nonce` + `pollSecret` + deep-link
 *    2. Telegram ochiladi
 *    3. Foydalanuvchi "Start" bosadi   → AWAITING_CONFIRMATION
 *    4. "Ha, bu men" bosadi            → CONFIRMED + sessiya
 *
 *  2–4 bosqichda foydalanuvchi BOSHQA ILOVADA bo'ladi. Shuning uchun
 *  holat serverda yashaydi va biz uni so'rab turamiz.
 * ══════════════════════════════════════════════════════════════════════
 */

export type DeviceLoginPhase =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'waiting'; deepLink: string; awaitingConfirmation: boolean }
  | { kind: 'rejected' }
  | { kind: 'expired' }
  | { kind: 'error'; message: string };

interface Credentials {
  nonce: string;
  pollSecret: string;
  /** `Date.now()` shkalasida — shundan keyin so'rov o'lik. */
  deadline: number;
  intervalMs: number;
}

export interface DeviceLogin {
  phase: DeviceLoginPhase;
  /** Yangi login so'rovini boshlaydi va Telegram'ni ochadi. */
  begin: () => Promise<void>;
  /** Telegram ochilmagan bo'lsa — qayta urinish. */
  openTelegram: () => Promise<void>;
  /** Boshlang'ich holatga qaytaradi. */
  reset: () => void;
}

export function useDeviceLogin(): DeviceLogin {
  const [phase, setPhase] = useState<DeviceLoginPhase>({ kind: 'idle' });

  const credentialsRef = useRef<Credentials | null>(null);

  /**
   * Kutishni ERTA to'xtatish uchun.
   *
   * iOS ilova fonga o'tganda JS taymerlarini to'xtatadi. Foydalanuvchi
   * Telegram'dan qaytganda kutish qoldig'i "uyg'onishi" mumkin emas —
   * u yotib qolgan bo'ladi. Shuning uchun ilova aktiv bo'lganda
   * kutishni majburan uzamiz va darhol so'raymiz.
   */
  const wakeRef = useRef<(() => void) | null>(null);

  const reset = useCallback(() => {
    credentialsRef.current = null;
    wakeRef.current?.();
    setPhase({ kind: 'idle' });
  }, []);

  // ── Telegram'dan qaytishni kuzatish ──────────────────────────────
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') wakeRef.current?.();
    });

    return () => subscription.remove();
  }, []);

  // ── So'rash sikli ────────────────────────────────────────────────
  useEffect(() => {
    if (phase.kind !== 'waiting') return;

    const credentials = credentialsRef.current;
    if (!credentials) return;

    let cancelled = false;
    const controller = new AbortController();

    /** Uzilishi mumkin bo'lgan kutish. */
    const sleep = (ms: number): Promise<void> =>
      new Promise((resolve) => {
        const timer = setTimeout(() => {
          wakeRef.current = null;
          resolve();
        }, ms);

        wakeRef.current = () => {
          clearTimeout(timer);
          wakeRef.current = null;
          resolve();
        };
      });

    const loop = async (): Promise<void> => {
      while (!cancelled) {
        if (Date.now() > credentials.deadline) {
          setPhase({ kind: 'expired' });
          return;
        }

        try {
          const result = await pollDeviceAuth(
            credentials.nonce,
            credentials.pollSecret,
            controller.signal,
          );

          if (cancelled) return;

          if (result.status === DeviceAuthStatus.CONFIRMED && result.session) {
            // Sessiya saqlanishi bilan `useSession` xabar oladi va
            // navigatsiya o'zi ilovaga o'tkazadi — bu yerda `router`
            // chaqirilmaydi.
            credentialsRef.current = null;
            await setSession(result.session);
            return;
          }

          if (result.status === DeviceAuthStatus.REJECTED) {
            credentialsRef.current = null;
            setPhase({ kind: 'rejected' });
            return;
          }

          // PENDING → AWAITING_CONFIRMATION o'tishini ekranga chiqaramiz:
          // foydalanuvchi "Start bosdim, endi nima?" degan holatda
          // qolmasin.
          const awaiting = result.status === DeviceAuthStatus.AWAITING_CONFIRMATION;
          setPhase((prev) =>
            prev.kind === 'waiting' && prev.awaitingConfirmation !== awaiting
              ? { ...prev, awaitingConfirmation: awaiting }
              : prev,
          );
        } catch (error) {
          if (cancelled) return;

          // 410 — so'rov eskirgan, ishlatilgan yoki sir mos kelmadi.
          if (error instanceof ApiError && error.isGone) {
            credentialsRef.current = null;
            setPhase({ kind: 'expired' });
            return;
          }

          // Tarmoq uzilishi — SIKLNI TO'XTATMAYMIZ. Foydalanuvchi
          // Telegram'da turganda tarmoq bir zumga yo'qolishi odatiy
          // hol; buning uchun butun oqimni bekor qilish ortiqcha.
          // Muddat baribir yuqorida tekshiriladi.
          if (!(error instanceof NetworkError)) {
            credentialsRef.current = null;
            setPhase({
              kind: 'error',
              message:
                error instanceof ApiError
                  ? error.message
                  : 'Kutilmagan xatolik. Qaytadan urinib ko\'ring.',
            });
            return;
          }
        }

        await sleep(credentials.intervalMs);
      }
    };

    void loop();

    return () => {
      cancelled = true;
      controller.abort();
      // Kutayotgan `sleep` ni uzamiz, aks holda sikl yana bir
      // aylanishni kutib turardi.
      wakeRef.current?.();
    };
  }, [phase.kind]);

  // ── Boshlash ─────────────────────────────────────────────────────
  const openLink = useCallback(async (deepLink: string) => {
    try {
      await Linking.openURL(deepLink);
    } catch {
      // Telegram o'rnatilmagan yoki OS havolani ochmadi. Bu halokat
      // emas: havola ekranda ko'rinib turadi va foydalanuvchi uni
      // qo'lda ocha oladi.
    }
  }, []);

  const begin = useCallback(async () => {
    setPhase({ kind: 'starting' });

    try {
      const start = await startDeviceAuth();

      credentialsRef.current = {
        nonce: start.nonce,
        pollSecret: start.pollSecret,
        deadline: Date.now() + start.expiresIn * 1000,
        // Server tavsiyasiga amal qilamiz, lekin 1 soniyadan tez
        // so'ramaymiz — rate limit'ga urilib qolmaslik uchun.
        intervalMs: Math.max(1, start.pollIntervalSeconds) * 1000,
      };

      setPhase({ kind: 'waiting', deepLink: start.deepLink, awaitingConfirmation: false });
      await openLink(start.deepLink);
    } catch (error) {
      setPhase({
        kind: 'error',
        message:
          error instanceof NetworkError || error instanceof ApiError
            ? error.message
            : 'Kirishni boshlab bo\'lmadi. Qaytadan urinib ko\'ring.',
      });
    }
  }, [openLink]);

  const openTelegram = useCallback(async () => {
    if (phase.kind === 'waiting') await openLink(phase.deepLink);
  }, [phase, openLink]);

  return { phase, begin, openTelegram, reset };
}
