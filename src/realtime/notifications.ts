import { authedRequest } from '@/api/client';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Tizim bildirishnomalari sozlamasi.
 *
 * Ilova ochiq turganda ham, fonda (minimized) bo'lganda ham telefonning
 * o'ziga (Status Bar / Lock Screen) ovoz va tebranish bilan xabar tushadi.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
    priority: Notifications.AndroidNotificationPriority.MAX,
  }),
});

/** Android uchun yuqori ustuvorlikdagi va ovozli kanal yaratish hamda iOS ruxsatlarini so'rash. */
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
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Buyurtmalar',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1e88e5',
        sound: 'default',
      });
    }
  } catch {
    // Platforma qo'llab-quvvatlamasa yoki web bo'lsa
  }
}

let registeredToken: string | null = null;

/**
 * Expo Push tokenni qurilmadan oladi va serverga (`PATCH /users/me/push-token`) yuboradi.
 */
export async function registerExpoPushToken(): Promise<void> {
  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    const token = tokenData.data;
    if (!token || token === registeredToken) return;

    await authedRequest<{ success: boolean }>('/users/me/push-token', {
      method: 'PATCH',
      body: { token },
    });

    registeredToken = token;
  } catch {
    // Token registration ignored in simulator / offline mode
  }
}

/** Telefonga tizim darajasida push/local bildirishnoma chiqarish. */
export function sendSystemNotification(title: string, body: string, urgent: boolean = false): void {
  void Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      priority: urgent
        ? Notifications.AndroidNotificationPriority.MAX
        : Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: null, // Darhol chiqarish
  }).catch(() => undefined);
}
