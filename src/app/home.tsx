import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { syncIdentity } from '@/auth/sync-identity';
import { useNeedsOnboarding } from '@/auth/use-onboarding';
import { useSession } from '@/auth/use-session';
import {
  ActionErrorBanner,
  ConnectionBanner,
  ErrorState,
  LiveBanner,
  LoadingState,
} from '@/components/states';
import { isAppRole } from '@/lib/roles';
import { useLive } from '@/realtime/realtime-provider';
import { CourierDashboard } from '@/screens/courier-dashboard';
import { CustomerDashboard } from '@/screens/customer-dashboard';
import { StoreDashboard } from '@/screens/store-dashboard';
import { useAppState, useOrderActions } from '@/state/use-app-state';
import { Colors, FontSize, Spacing } from '@/theme/tokens';

/**
 * Bosh ekran — rolga qarab tegishli panelni ochadi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Bu fayl faqat ULAGICH: darvozalar, umumiy karkas (sarlavha,
 *  bannerlar, tortib yangilash) va rol tanlovi. Panellarning o'zi
 *  `screens/` da yashaydi.
 *
 *  Rol tanlovi bitta joyda bo'lgani uchun yangi rol qo'shilganda
 *  qayerni o'zgartirish kerakligi shubhasiz.
 * ══════════════════════════════════════════════════════════════════════
 */
/**
 * Skroll pastki chekkasiga yaqinlashdimi.
 *
 * Chegara aynan oxiri emas, bir ekran balandligi (`layoutMeasurement`)
 * oldin: keyingi sahifa foydalanuvchi bo'sh joyga qarab turishidan
 * OLDIN kelib ulgurishi kerak.
 */
function isNearBottom({
  layoutMeasurement,
  contentOffset,
  contentSize,
}: NativeScrollEvent): boolean {
  return (
    contentOffset.y + layoutMeasurement.height >=
    contentSize.height - layoutMeasurement.height
  );
}

export default function HomeScreen() {
  const { profile, isSignedIn } = useSession();
  const needsOnboarding = useNeedsOnboarding();
  const app = useAppState();
  const actions = useOrderActions();
  const live = useLive();

  // Rol serverda o'zgargan bo'lishi mumkin — ilova yopiq turganda
  // administrator uni kuryer qilib tayinlagan bo'lsa, bu ekran shuni
  // birinchi bo'lib bilishi kerak.
  useEffect(() => {
    void syncIdentity();
  }, []);

  if (!isSignedIn || !profile) return <Redirect href="/login" />;
  if (!isAppRole(profile.role.role)) return <Redirect href="/unsupported-role" />;

  // Mahallasiz mijoz uchun bu ekranning ma'nosi yo'q — do'konlar
  // ro'yxati baribir 403 qaytaradi.
  if (needsOnboarding) return <Redirect href="/onboarding" />;

  const firstName = profile.user.firstName;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        /*
          Do'konlar ro'yxati cheksiz skroll bilan yuklanadi. `FlatList`
          emas, chunki bu ekranda do'konlardan tashqari sarlavha,
          bannerlar va faol buyurtma ham bor — ularni `ListHeader`
          ichiga tiqish panellarni bir-biriga bog'lab qo'yardi.

          16ms — 60 kadr/soniya. Kamroq hodisa yuborilsa, tez skrollda
          past chegara o'tkazib yuborilardi.
        */
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          if (!app.hasMoreStores || app.loadingMoreStores) return;
          if (isNearBottom(nativeEvent)) app.loadMoreStores();
        }}
        refreshControl={
          <RefreshControl
            refreshing={app.isRefreshing}
            onRefresh={app.refresh}
            tintColor={Colors.brand}
            colors={[Colors.brand]}
          />
        }>
        {/*
          Sarlavhada tugma YO'Q: profilga o'tish pastdagi panelda va
          uni bu yerda takrorlash foydalanuvchini "ikkalasi bir joyga
          olib boradimi?" deb o'ylantirardi.
        */}
        <View style={styles.top}>
          <Text style={styles.greeting}>Salom, {firstName}</Text>
          {profile.role.neighborhoodName ? (
            <Text style={styles.neighborhood}>{profile.role.neighborhoodName.trim()}</Text>
          ) : null}
        </View>

        {/* ── Bannerlar ─────────────────────────────────────────── */}
        <ConnectionBanner status={live.realtimeStatus} />

        {live.notification ? (
          <LiveBanner
            message={live.notification.message}
            sub={live.notification.sub}
            urgent={live.notification.urgent}
            onDismiss={live.dismissNotification}
          />
        ) : null}

        {actions.error ? (
          <ActionErrorBanner message={actions.error} onDismiss={actions.clearError} />
        ) : null}

        {/* ── Rol paneli ────────────────────────────────────────── */}
        {app.initialLoading ? (
          <LoadingState />
        ) : app.loadError ? (
          <ErrorState description={app.loadError} onRetry={app.refresh} />
        ) : app.isStoreOwner ? (
          <StoreDashboard app={app} actions={actions} timers={live.orderTimers} />
        ) : app.isCourier ? (
          <CourierDashboard app={app} actions={actions} timers={live.orderTimers} />
        ) : (
          <CustomerDashboard app={app} actions={actions} timers={live.orderTimers} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.lg,
    paddingBottom: 90,
  },
  top: {
    gap: 2,
  },
  greeting: {
    color: Colors.ink,
    fontSize: FontSize.displayMd,
    fontWeight: '700',
  },
  neighborhood: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
});
