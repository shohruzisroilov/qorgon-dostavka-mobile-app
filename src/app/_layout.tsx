import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { hydrate } from '@/auth/session-store';
import { useSession } from '@/auth/use-session';
import { Colors } from '@/theme/tokens';

// Saqlangan sessiya o'qilguncha splash turadi. Aks holda ilova bir
// zumga login ekranini ko'rsatib, keyin asosiy ekranga sakrardi — bu
// "chiqib ketdimmi?" degan taassurot qoldiradi.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { isLoading } = useSession();

  useEffect(() => {
    void hydrate();
  }, []);

  useEffect(() => {
    if (!isLoading) void SplashScreen.hideAsync();
  }, [isLoading]);

  // Splash hali ko'rinib turibdi — o'z yuklash indikatorimizni
  // chizmaymiz, aks holda ikkita "yuklanmoqda" ketma-ket ko'rinardi.
  if (isLoading) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.surfaceSunken },
          animation: 'fade',
        }}
      />
    </>
  );
}
