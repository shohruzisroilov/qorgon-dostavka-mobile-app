import { authedRequest } from '@/api/client';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import type { AlertKind } from './alert';

/**
 * Tizim bildirishnomalari sozlamasi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  ILOVA OCHIQ TURGANDA TIZIM BANNERI CHIQMAYDI.
 *
 *  Har bir real-time hodisa `use-live-updates.ts` da allaqachon
 *  ikki ish qiladi: ekran tepasida `LiveBanner` ko'rsatadi va
 *  `playAlert()` bilan ovoz chaladi. Ustiga OS banneri ham tushsa,
 *  foydalanuvchi bitta voqeani ikki marta ko'radi — bannerni yopish
 *  uchun ish jarayoni uziladi va ovoz ikki manbadan chiqib bir-birini
 *  bosadi.
 *
 *  Fonda (minimized/yopiq) esa hammasi YOQIQ qoladi: o'sha payt
 *  telefonning o'ziga tushadigan xabar — yagona signal.
 * ══════════════════════════════════════════════════════════════════════
 */
Notifications.setNotificationHandler({
  handleNotification: async () => {
    const inForeground = AppState.currentState === 'active';

    return {
      shouldShowAlert: !inForeground,
      shouldPlaySound: !inForeground,
      shouldShowBanner: !inForeground,
      // Ro'yxat va nishoncha ham fonda: ilova ochiq turganda ko'rilgan
      // xabar uchun tortmada o'qilmagan yozuv qoldirish noto'g'ri.
      shouldSetBadge: !inForeground,
      shouldShowList: !inForeground,
      priority: Notifications.AndroidNotificationPriority.MAX,
    };
  },
});

/**
 * Ovozli kanal — FAQAT yangi buyurtma va yangi yetkazish taklifi uchun.
 *
 * Android'da ovoz kanalning xossasi: bitta xabarni jim qilish uchun
 * uni boshqa kanalga yuborishdan boshqa yo'l yo'q.
 */
export const CHANNEL_ORDERS = 'orders';

/**
 * Jim kanal — bekor qilish, rad etish, muddat tugashi kabi xabarlar.
 *
 * Ular javob talab qilmaydi: telefon tortmasida ko'rinsa yetarli,
 * ovoz esa buyurtma signalining ma'nosini yo'qotardi.
 */
export const CHANNEL_UPDATES = 'updates';

/** Android kanallarini yaratadi hamda iOS ruxsatlarini so'raydi. */
export async function initNotifications(): Promise<void> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();

    if (existingStatus !== 'granted') {
      await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ORDERS, {
        name: 'Yangi buyurtmalar',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1e88e5',
        sound: 'order_alert.mp3',
        enableVibrate: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
      });

      await Notifications.setNotificationChannelAsync(CHANNEL_UPDATES, {
        name: 'Buyurtma yangiliklari',
        // DEFAULT — MAX emas: bu xabarlar ekran ustiga qalqib chiqmaydi,
        // tortmada kutib turadi.
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#1e88e5',
        sound: null,
        // Tebranish qoladi: cho'ntakdagi telefonda xabar kelganini
        // bildiradigan yagona jim signal.
        vibrationPattern: [0, 150],
        enableVibrate: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
  } catch {
    // Platforma qo'llab-quvvatlamasa yoki web bo'lsa
  }
}

/**
 * Serverga ALLAQACHON yuborilgan token — takroriy so'rovni to'xtatadi.
 *
 * Bu kesh chiqishda `unregisterExpoPushToken()` orqali tozalanadi.
 * Aks holda bitta telefonda hisobni almashtirgan odamda token eski
 * egasida qolib ketardi: yangi kirgan odam uchun `token === registeredToken`
 * bo'lib, so'rov umuman yuborilmasdi.
 */
let registeredToken: string | null = null;

/** Qurilmaning Expo Push tokeni (olinmasa `null`). */
async function readDeviceToken(): Promise<string | null> {
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

  const tokenData = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );

  return tokenData.data || null;
}

/**
 * Oxirgi urinish nima bilan tugagani — tashxis uchun.
 *
 * Ilgari bu xato butunlay jim yutilardi va natijasi shunday
 * ko'rinardi: "ilova yopiq bo'lsa ovoz kelmayapti". Sabab esa
 * butunlay boshqa qatlamda — token umuman olinmagan bo'lardi.
 */
export type PushTokenState =
  | { status: 'idle' }
  | { status: 'ok'; token: string }
  | { status: 'failed'; reason: string };

let pushTokenState: PushTokenState = { status: 'idle' };

/** Push tokeni ro'yxatdan o'tdimi — profil ekranida ko'rsatish uchun. */
export function getPushTokenState(): PushTokenState {
  return pushTokenState;
}

/**
 * Expo Push tokenni qurilmadan oladi va serverga (`PATCH /users/me/push-token`) yuboradi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  XATO ENDI JIM YUTILMAYDI.
 *
 *  Android'da bu chaqiruv FCM sozlanmagan bo'lsa (`google-services.json`
 *  yo'q) xato beradi. Ilgari `catch {}` uni yeb qo'yardi: server hech
 *  qachon token olmasdi, ilova yopiq paytda push kelmasdi va sabab
 *  hech qayerda ko'rinmasdi.
 *
 *  Xato baribir YUQORIGA OTILMAYDI — bildirishnoma ishlamagani ilovaga
 *  kirishni to'xtatmasligi kerak. Faqat holat saqlanadi va log'ga
 *  yoziladi.
 * ══════════════════════════════════════════════════════════════════════
 */
export async function registerExpoPushToken(): Promise<void> {
  try {
    const token = await readDeviceToken();

    if (!token) {
      pushTokenState = { status: 'failed', reason: 'Qurilma token qaytarmadi' };
      return;
    }

    if (token === registeredToken) return;

    await authedRequest<{ success: boolean }>('/users/me/push-token', {
      method: 'PATCH',
      body: { token },
    });

    registeredToken = token;
    pushTokenState = { status: 'ok', token };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    pushTokenState = { status: 'failed', reason };

    // Simulyatorda va tarmoqsiz holatda bu odatiy — shuning uchun
    // `warn`, `error` emas.
    console.warn('[push] Token ro\'yxatdan o\'tmadi:', reason);
  }
}

/**
 * Tokenni serverdan uzadi — ilovadan chiqishda.
 *
 * Usiz chiqib ketgan hisob shu telefonga push olishda davom etardi:
 * do'konchi chiqib, o'rniga kuryer kirgan telefonda "YANGI BUYURTMA
 * KELDI!" xabari kuryerga tushib turardi.
 *
 * Sessiya YOPILISHIDAN OLDIN chaqirilishi shart — so'rov `authedRequest`
 * orqali ketadi va tokensiz 401 bo'lardi.
 */
export async function unregisterExpoPushToken(): Promise<void> {
  try {
    await authedRequest<{ success: boolean }>('/users/me/push-token', {
      method: 'PATCH',
      body: { token: null },
    });
  } catch {
    // Chiqishni TO'XTATMAYDI: server tozalay olmasa ham, keyingi kirgan
    // odam tokenni o'ziga biriktirib, eski egasidan uzib oladi.
  } finally {
    registeredToken = null;
    pushTokenState = { status: 'idle' };
  }
}

/**
 * Telefonga tizim darajasida local bildirishnoma chiqarish.
 *
 * `kind` ovozni hal qiladi: `'new-order'` — chalinadi, `'info'` — jim.
 * Bu `playAlert()` bilan BIR XIL so'z boyligi, chunki qaror ham bir
 * xil: javob talab qiladigan hodisami yoki shunchaki xabarmi.
 *
 * Ilova ochiq turganda bu chaqiruv KO'RINMAYDI — yuqoridagi
 * `handleNotification` uni bostiradi. Chaqiruvni shart bilan o'rash
 * shu qarorni ikki joyga bo'lib yuborardi; bu yerda hodisa har doim
 * yuboriladi, ko'rsatish yoki ko'rsatmaslikni handler hal qiladi.
 */
export function sendSystemNotification(
  title: string,
  body: string,
  kind: AlertKind = 'info',
): void {
  const isOrder = kind === 'new-order';

  void Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: isOrder,
      priority: isOrder
        ? Notifications.AndroidNotificationPriority.MAX
        : Notifications.AndroidNotificationPriority.DEFAULT,
      // Android'da ovozni aynan kanal belgilaydi — `sound: false` yolg'iz
      // yetarli emas, xabar jim kanaldan chiqishi kerak.
      ...(Platform.OS === 'android' && {
        channelId: isOrder ? CHANNEL_ORDERS : CHANNEL_UPDATES,
      }),
    },
    trigger: null, // Darhol chiqarish
  }).catch(() => undefined);
}
