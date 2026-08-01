import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { WS_URL } from '@/api/config';
import {
  NON_RETRYABLE_CLOSE_CODES,
  RealtimeCloseCode,
  RealtimeControl,
  type RealtimeEnvelope,
  type RealtimeEventName,
} from '@/api/realtime-types';

/**
 * Real-time ulanish.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA QAYTA ULANISH SHUNCHAKI "QULAYLIK" EMAS
 *
 *  Kuryer ko'chada yuradi: lift, yerto'la, Wi-Fi'dan mobil internetga
 *  o'tish — soket muntazam uziladi. Qayta ulanish bo'lmasa u "sizga
 *  yangi buyurtma" xabarini BUTUNLAY boy beradi va taklif muddati
 *  tugab ketadi.
 *
 *  Shuning uchun uchta mexanizm:
 *    1. eksponensial backoff (jitter bilan) — server yiqilganda uni
 *       yana urib yiqitmaslik uchun;
 *    2. `lastSeq` bilan tiklash — uzilish davomidagi hodisalar server
 *       buferidan qaytariladi;
 *    3. watchdog — "yarim o'lik" ulanishni aniqlash. Soket ochiq
 *       ko'rinib, aslida hech narsa o'tmayotgan holat mobil
 *       tarmoqlarda juda keng tarqalgan.
 * ══════════════════════════════════════════════════════════════════════
 *
 *  MINI APP'DAN FARQI: `document.visibilitychange` o'rniga `AppState`.
 *  Brauzer tab'i emas, OS ilovani fonga oladi va JS taymerlarini
 *  to'xtatadi — qaytganda soket allaqachon o'lik bo'lishi mumkin,
 *  lekin buni faqat urinib ko'rib bilamiz.
 */

const BASE_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
/** Server PING oralig'i 25s; undan uzoq sukut — ulanish o'lik. */
const SERVER_SILENCE_TIMEOUT_MS = 35_000;

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected' | 'unauthorized';

export interface RealtimeHandlers {
  onEvent: (type: RealtimeEventName, data: unknown) => void;
  /**
   * Uzilishdan keyin qayta ulanildi.
   *
   * Server buferi cheklangan (500 ta hodisa) — uzoq uzilishdan keyin
   * unga ishonib bo'lmaydi, shuning uchun to'liq qayta yuklash.
   */
  onResync: () => void;
}

export function useRealtime(params: {
  /** `null` bo'lsa ulanilmaydi (login qilinmagan). */
  accessToken: string | null;
  role: string | undefined;
  handlers: RealtimeHandlers;
}): { status: RealtimeStatus } {
  const { accessToken, role } = params;
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');

  // Handler'lar har render'da yangi funksiya bo'ladi. Ref'siz `useEffect`
  // har render'da soketni uzib qayta ulardi.
  const handlersRef = useRef(params.handlers);
  handlersRef.current = params.handlers;

  const socketRef = useRef<WebSocket | null>(null);
  const lastSeqRef = useRef(0);
  const attemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Effekt tozalangandan keyin qayta ulanishni to'xtatish uchun. */
  const activeRef = useRef(true);

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    if (watchdogRef.current) clearTimeout(watchdogRef.current);
    reconnectTimerRef.current = null;
    watchdogRef.current = null;
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setStatus('disconnected');
      return;
    }

    activeRef.current = true;

    /** Serverdan uzoq sukut — ulanishni o'lik deb yopamiz. */
    const armWatchdog = (socket: WebSocket): void => {
      if (watchdogRef.current) clearTimeout(watchdogRef.current);
      watchdogRef.current = setTimeout(() => {
        // `close()` odatiy `onclose` oqimini ishga tushiradi va u
        // qayta ulanishni rejalashtiradi.
        socket.close();
      }, SERVER_SILENCE_TIMEOUT_MS);
    };

    const connect = (): void => {
      if (!activeRef.current) return;

      setStatus('connecting');

      const socket = new WebSocket(WS_URL);
      socketRef.current = socket;

      socket.onopen = () => {
        // Token URL'da EMAS — birinchi freym sifatida yuboriladi,
        // shunda u proxy va nginx access log'iga tushmaydi.
        socket.send(
          JSON.stringify({
            type: RealtimeControl.AUTH,
            token: accessToken,
            role,
            lastSeq: lastSeqRef.current || undefined,
          }),
        );
        armWatchdog(socket);
      };

      socket.onmessage = (event: WebSocketMessageEvent) => {
        armWatchdog(socket);

        // `type` ataylab keng `string`: bitta soketdan HAM protokol
        // freym'lari (PING/READY), HAM domen hodisalari keladi.
        // Uni `RealtimeEventName` deb e'lon qilsak, protokol
        // freym'lari bilan solishtirish "mos kelmaydi" deb qizarardi.
        let frame: { type?: string; seq?: number; data?: unknown };
        try {
          frame = JSON.parse(String(event.data));
        } catch {
          return; // buzuq freym — e'tiborsiz
        }

        if (frame.type === RealtimeControl.PING) {
          socket.send(JSON.stringify({ type: RealtimeControl.PONG }));
          return;
        }

        if (frame.type === RealtimeControl.READY) {
          const wasReconnect = attemptRef.current > 0;
          attemptRef.current = 0;
          setStatus('connected');

          if (wasReconnect) handlersRef.current.onResync();
          return;
        }

        if (frame.type === RealtimeControl.ERROR) return;

        if (typeof frame.seq === 'number') {
          // Tartibsiz kelgan eski hodisa holatni orqaga surmasin.
          if (frame.seq <= lastSeqRef.current) return;
          lastSeqRef.current = frame.seq;
        }

        const envelope = frame as RealtimeEnvelope;
        handlersRef.current.onEvent(envelope.type, envelope.data);
      };

      socket.onclose = (event: WebSocketCloseEvent) => {
        if (watchdogRef.current) clearTimeout(watchdogRef.current);
        if (!activeRef.current) return;

        const code = event.code ?? 0;

        // Bloklangan foydalanuvchi — qayta urinish holatni
        // o'zgartirmaydi, faqat batareyani yeydi.
        if (NON_RETRYABLE_CLOSE_CODES.includes(code)) {
          setStatus('unauthorized');
          return;
        }

        setStatus('disconnected');

        // Token eskirgan bo'lsa qayta ulanish MA'NOLI: `accessToken`
        // yangilanganda bu effekt qaytadan ishga tushadi.
        const isAuthIssue =
          code === RealtimeCloseCode.UNAUTHORIZED || code === RealtimeCloseCode.SESSION_REVOKED;

        const attempt = attemptRef.current;
        attemptRef.current = attempt + 1;

        const backoff = Math.min(BASE_RECONNECT_DELAY_MS * 2 ** attempt, MAX_RECONNECT_DELAY_MS);
        // Deploy paytida hamma client bir vaqtda qaytib urilmasin.
        const jitter = Math.random() * backoff * 0.3;
        const delay = isAuthIssue ? Math.max(backoff, 2_000) : backoff + jitter;

        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      socket.onerror = () => {
        // `onclose` baribir chaqiriladi — qayta ulanish o'sha yerda.
      };
    };

    // Ilova fondan qaytdi: soket o'lgan bo'lishi mumkin. Yopiq bo'lsa
    // darhol ulanamiz, ochiq bo'lsa PONG bilan tekshiramiz — jo'natish
    // xato bersa demak u haqiqatan o'lik.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !activeRef.current) return;

      const socket = socketRef.current;

      if (!socket || socket.readyState === WebSocket.CLOSED) {
        clearTimers();
        connect();
        return;
      }

      if (socket.readyState === WebSocket.OPEN) {
        try {
          socket.send(JSON.stringify({ type: RealtimeControl.PONG }));
        } catch {
          socket.close();
        }
      }
    });

    connect();

    return () => {
      subscription.remove();
      activeRef.current = false;
      clearTimers();
      // 1000 — normal yopilish; server buni "ketdi" deb qabul qiladi.
      socketRef.current?.close(1000, 'Client navigating away');
      socketRef.current = null;
      setStatus('disconnected');
    };
  }, [accessToken, role, clearTimers]);

  return { status };
}
