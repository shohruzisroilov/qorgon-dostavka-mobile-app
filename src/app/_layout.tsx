import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { NetworkError } from '@/api/http';
import { hydrate } from '@/auth/session-store';
import { useForegroundSync } from '@/auth/use-foreground-sync';
import { useSession } from '@/auth/use-session';
import { TabBar } from '@/components/tab-bar';
import { initNotifications, registerExpoPushToken } from '@/realtime/notifications';
import { RealtimeProvider } from '@/realtime/realtime-provider';
import { Colors } from '@/theme/tokens';

// Saqlangan sessiya o'qilguncha splash turadi. Aks holda ilova bir
// zumga login ekranini ko'rsatib, keyin asosiy ekranga sakrardi — bu
// "chiqib ketdimmi?" degan taassurot qoldiradi.
void SplashScreen.preventAutoHideAsync();

/**
 * So'rov keshi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  `retry` — FAQAT tarmoq xatolarida.
 *
 *  403 yoki 409 ni qayta yuborish natijani o'zgartirmaydi: ruxsat
 *  yo'q bo'lsa u ikkinchi urinishda ham yo'q. Bu faqat kechikish
 *  qo'shadi va foydalanuvchi "ilova osilib qoldi" deb o'ylaydi.
 *
 *  `refetchOnWindowFocus` o'chirilgan: ilova fondan qaytganda
 *  yangilashni `use-live-updates` va soketning o'zi boshqaradi —
 *  ikkinchi mexanizm ortiqcha so'rov to'lqinini yaratardi.
 * ══════════════════════════════════════════════════════════════════════
 */
function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => error instanceof NetworkError && failureCount < 2,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
        refetchOnWindowFocus: false,
        // Buyurtma holati tez o'zgaradi, lekin real-time hodisalar
        // keshni o'zi yangilaydi — 30 soniya "yangi" deb hisoblash
        // ekranlar orasida o'tganda ortiqcha so'rovni oldini oladi.
        staleTime: 30_000,
      },
      mutations: {
        // Amalni avtomatik takrorlash XAVFLI: "buyurtmani tasdiqlash"
        // ikki marta ketsa ikkinchisi xato beradi va foydalanuvchi
        // nima bo'lganini tushunmaydi.
        retry: false,
      },
    },
  });
}

export default function RootLayout() {
  const { isSignedIn, isLoading } = useSession();

  // Client BIR MARTA yaratiladi. `new QueryClient()` ni to'g'ridan-
  // to'g'ri render ichida chaqirish har qayta chizishda meyorida keshni
  // tashlab yuborardi.
  const [queryClient] = useState(createQueryClient);

  useForegroundSync();

  useEffect(() => {
    void hydrate();
    void initNotifications();
  }, []);

  useEffect(() => {
    if (isSignedIn) {
      void registerExpoPushToken();
    }
  }, [isSignedIn]);

  useEffect(() => {
    if (!isLoading) void SplashScreen.hideAsync();
  }, [isLoading]);

  // Splash hali ko'rinib turibdi — o'z yuklash indikatorimizni
  // chizmaymiz, aks holda ikkita "yuklanmoqda" ketma-ket ko'rinardi.
  if (isLoading) return null;

  return (
    <QueryClientProvider client={queryClient}>
      {/*
        Real-time ulanish ildizda: u ilovaning butun umri davomida
        bitta bo'lishi kerak. Ekran ichida bo'lsa, har navigatsiyada
        uzilib qayta ulanardi va o'sha oraliqdagi hodisalar
        yo'qolardi.
      */}
      <RealtimeProvider>
        <StatusBar style="light" />
        <View style={styles.root}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Colors.surfaceSunken },
              animation: 'fade',
            }}
          />
          {/*
            Panel navigator'dan TASHQARIDA turadi: u ekranlar bilan
            birga almashmaydi va o'zi qaysi yo'lda ko'rinishini hal
            qiladi. Navigator ichida bo'lsa, har o'tishda u ham
            qayta chizilib miltillardi.
          */}
          <TabBar />
        </View>
      </RealtimeProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
});
