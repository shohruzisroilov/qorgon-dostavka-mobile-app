import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleName, type AnalyticsPeriod } from '@/api/types';
import { getAnalytics } from '@/api/workspace';
import { useSession } from '@/auth/use-session';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { ScreenHeader } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Daromad / savdo statistikasi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Do'kon va kuryer uchun BIR XIL ekran — faqat sarlavha farq qiladi.
 *
 *  Server ikkalasiga turli kalit qaytaradi (`revenue` va `earnings`),
 *  lekin bu farq `api/workspace.ts` da yopilgan. Bu yerda ikkalasi
 *  ham `amount`.
 * ══════════════════════════════════════════════════════════════════════
 */
export default function EarningsScreen() {
  const { profile, isSignedIn } = useSession();

  const isStoreOwner = profile?.role.role === RoleName.STORE_OWNER;
  const isCourier = profile?.role.role === RoleName.COURIER;
  const enabled = isStoreOwner || isCourier;

  const query = useQuery({
    queryKey: ['app', 'analytics', profile?.role.role],
    enabled,
    queryFn: () => getAnalytics(Boolean(isStoreOwner)),
  });

  if (!isSignedIn || !profile) return <Redirect href="/login" />;
  // Mijozda savdo statistikasi yo'q — u sotmaydi va yetkazmaydi.
  if (!enabled) return <Redirect href="/home" />;

  const stats = query.data;
  const unit = isStoreOwner ? 'buyurtma' : 'yetkazish';

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader
        title={isStoreOwner ? 'Savdo statistikasi' : 'Daromadim'}
        onBack={goBack}
      />

      {query.isLoading ? (
        <LoadingState />
      ) : query.error ? (
        <ErrorState
          description="Statistikani yuklab bo'lmadi"
          onRetry={() => void query.refetch()}
        />
      ) : !stats ? (
        <EmptyState
          icon="📊"
          title="Ma'lumot yo'q"
          description="Birinchi buyurtma yakunlangach, natijalar shu yerda ko'rinadi."
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/*
            Do'kon uchun "buyurtma", kuryer uchun "yetkazish" —
            ikkalasi ham son, lekin kuryer bergan emas, BAJARGAN
            ishini sanaydi.
          */}
          <PeriodCard label="Bugun" period={stats.today} unit={unit} highlight />
          <PeriodCard label="Shu oy" period={stats.month} unit={unit} />
          <PeriodCard label="Shu yil" period={stats.year} unit={unit} />

          <Text style={styles.note}>
            {isStoreOwner
              ? "Summalar yakunlangan buyurtmalar bo'yicha, komissiya yechilgunga qadar."
              : 'Summalar yetkazilgan buyurtmalar bo\'yicha hisoblanadi.'}
          </Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

/**
 * Davr natijasi.
 *
 * Buyurtmalar SONI summa bilan birga turadi: yolg'iz summa "ko'pmi
 * yoki ozmi?" savoliga javob bermaydi, soni esa uni kontekstga
 * soladi.
 */
function PeriodCard({
  label,
  period,
  unit,
  highlight,
}: {
  label: string;
  period: AnalyticsPeriod;
  /** "buyurtma" yoki "yetkazish" — rolga qarab. */
  unit: string;
  highlight?: boolean;
}) {
  return (
    <View style={[styles.card, highlight && styles.cardHighlight]}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={styles.cardAmount}>
        {formatMoney(period.amount)} <Text style={styles.currency}>so&apos;m</Text>
      </Text>
      <Text style={styles.cardCount}>
        {period.count} ta {unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    padding: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.xs,
  },
  cardHighlight: {
    borderColor: Colors.brand,
  },
  cardLabel: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
  cardAmount: {
    color: Colors.ink,
    fontSize: FontSize.displayMd,
    fontWeight: '700',
  },
  currency: {
    fontSize: FontSize.label,
    fontWeight: '500',
    color: Colors.inkMuted,
  },
  cardCount: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
  },
  note: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    lineHeight: 18,
    marginTop: Spacing.sm,
  },
});
