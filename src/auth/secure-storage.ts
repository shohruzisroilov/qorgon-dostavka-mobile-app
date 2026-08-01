import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Maxfiy qiymatlar uchun saqlash.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA AsyncStorage EMAS
 *
 *  `AsyncStorage` — oddiy fayl (Android'da SharedPreferences, iOS'da
 *  plist). Root olingan yoki jailbreak qilingan qurilmada, shuningdek
 *  ba'zi zaxira nusxalarida u OCHIQ o'qiladi. Refresh token esa 30 kun
 *  amal qiladi va undan yangi sessiya chiqarish mumkin — ya'ni u parol
 *  bilan bir xil darajadagi sir.
 *
 *  `SecureStore` Android Keystore va iOS Keychain'ni ishlatadi: qiymat
 *  OS darajasida shifrlanadi va boshqa ilovaga ko'rinmaydi.
 * ══════════════════════════════════════════════════════════════════════
 *
 * Web'da `SecureStore` MAVJUD EMAS va chaqirilsa xato beradi. Brauzerda
 * `localStorage` ga tushamiz — u himoyalanmagan, lekin web faqat tez
 * sinov uchun ishlatiladi (haqiqiy ilova — telefonda). Bu farq
 * ataylab ochiq yozilgan, jimgina emas.
 */

const isWeb = Platform.OS === 'web';

export async function getSecureItem(key: string): Promise<string | null> {
  if (isWeb) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    // Keychain/Keystore o'qib bo'lmadi (masalan qurilma qulflangan).
    // Bu "token yo'q" bilan bir xil natija — foydalanuvchi qayta kiradi.
    return null;
  }
}

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Brauzer saqlashni bloklagan (private rejim). Sessiya faqat
      // shu ochilishda yashaydi — bu web uchun maqbul.
    }
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

export async function deleteSecureItem(key: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Ignore.
    }
    return;
  }

  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Yo'q narsani o'chirish — xato emas.
  }
}
