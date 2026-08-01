import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OrderStatus, type OrderDto } from '@/api/types';
import { useSession } from '@/auth/use-session';
import { OrderCard } from '@/components/order';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { ScreenHeader, SecondaryButton } from '@/components/ui';
import { goBack } from '@/lib/navigation';
import { tapFeedback } from '@/realtime/alert';
import { useLive } from '@/realtime/realtime-provider';
import { useAppState } from '@/state/use-app-state';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Buyurtmalar tarixi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Bosh ekranda faqat FAOL buyurtmalar turadi — u ish maydoni, arxiv
 *  emas. Tugagan buyurtmalar u yerda joy egallab, hozir muhim bo'lgan
 *  narsani pastga surib yuborardi.
 *
 *  Bu yerda hammasi — SANA bo'yicha guruhlangan. Foydalanuvchi
 *  tarixni "qachon" bo'yicha eslaydi ("o'tgan payshanba bergan
 *  edim"), "qaysi status" bo'yicha emas.
 * ══════════════════════════════════════════════════════════════════════
 */

type Filter = 'all' | 'completed' | 'cancelled';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Hammasi' },
  { value: 'completed', label: 'Yetkazilgan' },
  { value: 'cancelled', label: 'Bekor' },
];

export default function HistoryScreen() {
  const { isSignedIn } = useSession();
  const app = useAppState();
  const { orderTimers: timers } = useLive();

  const [filter, setFilter] = useState<Filter>('all');

  const sections = useMemo(() => groupByDate(app.orders, filter), [app.orders, filter]);

  if (!isSignedIn) return <Redirect href="/login" />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Buyurtmalar tarixi" />

      <View style={styles.filters}>
        {FILTERS.map((item) => {
          const active = item.value === filter;

          return (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (active) return;
                tapFeedback();
                setFilter(item.value);
              }}
              style={({ pressed }) => [
                styles.filterChip,
                active && styles.filterChipActive,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {app.initialLoading ? (
        <LoadingState />
      ) : app.loadError ? (
        <ErrorState description={app.loadError} onRetry={app.refresh} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(order) => order.id}
          contentContainerStyle={styles.content}
          onRefresh={app.refresh}
          refreshing={app.isRefreshing}
          stickySectionHeadersEnabled={false}
          // `0.4` — ekranning 40% qolganda: foydalanuvchi bo'sh joyga
          // yetib borgunicha keyingi sahifa allaqachon kelgan bo'ladi.
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (app.hasMoreOrders && !app.loadingMoreOrders) app.loadMoreOrders();
          }}
          renderSectionHeader={({ section }) => (
            <Text style={styles.dateHeader}>{section.title}</Text>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="📭"
              title={filter === 'all' ? "Buyurtma yo'q" : "Bu filtrga mos buyurtma yo'q"}
              description={
                filter === 'all'
                  ? 'Birinchi buyurtmangizni bergach, u shu yerda saqlanadi.'
                  : undefined
              }
              action={
                filter === 'all'
                  ? undefined
                  : { label: 'Hammasini ko\'rsatish', onPress: () => setFilter('all') }
              }
            />
          }
          ListFooterComponent={
            app.loadingMoreOrders ? (
              <LoadingState label="Yana yuklanmoqda…" />
            ) : app.hasMoreOrders ? (
              <View style={styles.footer}>
                <SecondaryButton label="Yana ko'rsatish" onPress={app.loadMoreOrders} />
              </View>
            ) : sections.length > 0 ? (
              <Text style={styles.end}>Hammasi shu</Text>
            ) : null
          }
          renderItem={({ item }) => (
            <View style={styles.itemWrap}>
              <OrderCard
                order={item}
                remainingSeconds={timers[item.id]}
                onPress={() => router.push(`/orders/${item.id}`)}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

/**
 * Buyurtmalarni sana bo'yicha guruhlaydi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Server ro'yxatni allaqachon yangisidan eskisiga tartiblab beradi,
 *  shuning uchun bu yerda QAYTA TARTIBLASH yo'q — faqat ketma-ket
 *  bo'lish. Qayta saralash sahifalash bilan to'qnashardi: ikkinchi
 *  sahifa kelganda tartib butunlay o'zgarib ketardi.
 * ══════════════════════════════════════════════════════════════════════
 */
function groupByDate(
  orders: OrderDto[],
  filter: Filter,
): { title: string; data: OrderDto[] }[] {
  const filtered = orders.filter((order) => {
    if (filter === 'completed') return order.status === OrderStatus.COMPLETED;
    if (filter === 'cancelled') return order.status === OrderStatus.CANCELLED;
    return true;
  });

  const sections: { title: string; data: OrderDto[] }[] = [];

  for (const order of filtered) {
    const title = dateLabel(order.createdAt);
    const last = sections[sections.length - 1];

    if (last && last.title === title) last.data.push(order);
    else sections.push({ title, data: [order] });
  }

  return sections;
}

/** "Bugun" va "Kecha" — sanadan ko'ra tezroq o'qiladi. */
function dateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(date, today)) return 'Bugun';
  if (sameDay(date, yesterday)) return 'Kecha';

  return date.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' });
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  filters: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  filterChip: {
    borderRadius: Radius.pill,
    borderColor: Colors.border,
    borderWidth: 1,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  filterChipActive: {
    backgroundColor: Colors.brandSolid,
    borderColor: Colors.brand,
  },
  filterText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
  filterTextActive: {
    color: Colors.brandContrast,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: 90,
  },
  dateHeader: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    fontWeight: '600',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  itemWrap: {
    paddingBottom: Spacing.md,
  },
  footer: {
    paddingTop: Spacing.md,
  },
  end: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    textAlign: 'center',
    paddingVertical: Spacing.lg,
  },
  pressed: {
    opacity: 0.75,
  },
});
