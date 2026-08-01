import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleName, type BalanceTransactionDto, type Page } from '@/api/types';
import { getMyBalance, listMyTransactions } from '@/api/workspace';
import { useSession } from '@/auth/use-session';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { ScreenHeader, SecondaryButton } from '@/components/ui';
import { formatDateTime, formatMoney } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { tapFeedback } from '@/realtime/alert';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Balans va tranzaksiyalar.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Balans MIJOZDA YO'Q.
 *
 *  Tizim mijozdan pul olmaydi — komissiya do'kon va kuryerdan
 *  yechiladi. Shuning uchun bu ekran ularga tegishli va mijoz uni
 *  ochsa bosh ekranga qaytariladi.
 * ══════════════════════════════════════════════════════════════════════
 */

type TxFilter = 'all' | 'in' | 'out';

const TX_FILTERS: { value: TxFilter; label: string }[] = [
  { value: 'all', label: 'Hammasi' },
  { value: 'in', label: 'Kirim' },
  { value: 'out', label: 'Chiqim' },
];

export default function BalanceScreen() {
  const { profile, isSignedIn } = useSession();
  const [filter, setFilter] = useState<TxFilter>('all');

  const hasBalance =
    profile?.role.role === RoleName.STORE_OWNER || profile?.role.role === RoleName.COURIER;

  const balanceQuery = useQuery({
    queryKey: ['app', 'balance'],
    enabled: hasBalance,
    queryFn: () => getMyBalance(),
  });

  const historyQuery = useInfiniteQuery({
    queryKey: ['app', 'transactions'],
    enabled: hasBalance,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => listMyTransactions(pageParam),
    getNextPageParam: (lastPage: Page<BalanceTransactionDto>) => {
      const meta = lastPage.meta;
      if (!meta) return undefined;
      return meta.page < meta.totalPages ? meta.page + 1 : undefined;
    },
  });

  if (!isSignedIn || !profile) return <Redirect href="/login" />;
  if (!hasBalance) return <Redirect href="/home" />;

  const balance = balanceQuery.data;
  const transactions = historyQuery.data?.pages.flatMap((page) => page.data) ?? [];

  /*
    Filtr YUKLANGAN sahifalar ustida ishlaydi, serverga bormaydi.
    Sabab: "chiqim" yozuvlari aksariyat holda ketma-ket keladi va
    server so'rovi bilan filtrlash sahifalash bilan chalkashardi —
    "Yana ko'rsatish" bosilganda qaysi sahifa kelayotgani noaniq
    bo'lib qolardi.
  */
  const visible = transactions.filter((tx) => {
    if (filter === 'in') return tx.direction === 'CREDIT';
    if (filter === 'out') return tx.direction === 'DEBIT';
    return true;
  });

  const refresh = () => {
    void balanceQuery.refetch();
    void historyQuery.refetch();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title="Balans" onBack={goBack} />

      {balanceQuery.isLoading ? (
        <LoadingState />
      ) : balanceQuery.error ? (
        <ErrorState
          description="Balansni yuklab bo'lmadi"
          onRetry={() => void balanceQuery.refetch()}
        />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          onRefresh={refresh}
          refreshing={false}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (historyQuery.hasNextPage && !historyQuery.isFetchingNextPage) {
              void historyQuery.fetchNextPage();
            }
          }}
          ListHeaderComponent={
            <>
              {balance ? (
                <View
                  style={[styles.balanceCard, !balance.isSufficient && styles.balanceCardLow]}>
                  <Text style={styles.balanceLabel}>Joriy balans</Text>
                  <Text style={styles.balanceAmount}>
                    {formatMoney(balance.amount)} <Text style={styles.currency}>so&apos;m</Text>
                  </Text>

                  <ThresholdBar amount={balance.amount} threshold={balance.minThreshold} />

                  {/*
                    Chegara — mavhum raqam emas: undan pastda yangi
                    buyurtma UMUMAN kelmaydi. Shuning uchun u har doim
                    ko'rsatiladi, faqat past bo'lganda emas.
                  */}
                  <Text style={styles.threshold}>
                    Minimal chegara: {formatMoney(balance.minThreshold)} so&apos;m
                  </Text>

                  {!balance.isSufficient ? (
                    <Text style={styles.warning}>
                      Balans chegaradan past — yangi buyurtmalar qabul qilinmaydi.
                      To&apos;ldirish uchun administratorga murojaat qiling.
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.filters}>
                {TX_FILTERS.map((item) => {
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
            </>
          }
          ListEmptyComponent={
            <EmptyState
              icon="🧾"
              title={filter === 'all' ? "Tranzaksiya yo'q" : "Bu filtrga mos yozuv yo'q"}
              description={
                filter === 'all'
                  ? "Buyurtmalar bajarilgach, komissiya yozuvlari shu yerda ko'rinadi."
                  : undefined
              }
              action={
                filter === 'all'
                  ? undefined
                  : { label: 'Filtrni tozalash', onPress: () => setFilter('all') }
              }
            />
          }
          ListFooterComponent={
            historyQuery.isFetchingNextPage ? (
              <LoadingState label="Yana yuklanmoqda…" />
            ) : historyQuery.hasNextPage ? (
              <View style={styles.footer}>
                <SecondaryButton
                  label="Yana ko'rsatish"
                  onPress={() => void historyQuery.fetchNextPage()}
                />
              </View>
            ) : null
          }
          renderItem={({ item }) => <TransactionRow transaction={item} />}
        />
      )}
    </SafeAreaView>
  );
}

/**
 * Chegaraga nisbatan to'ldirilganlik.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  To'liq shkala = chegaraning IKKI BAROBARI.
 *
 *  Bu ataylab: chegara chizig'i shunda har doim o'rtada turadi, ya'ni
 *  "yarmidan past" darhol "muammo" deb o'qiladi. Shkalani balansning
 *  o'ziga moslasak, chiziq har safar boshqa joyda bo'lib, ko'rsatkich
 *  hech narsa anglatmasdi.
 * ══════════════════════════════════════════════════════════════════════
 */
function ThresholdBar({ amount, threshold }: { amount: string; threshold: string }) {
  const value = Number(amount) || 0;
  const min = Number(threshold) || 0;
  // `1` — nolga bo'linishdan himoya: chegara belgilanmagan bo'lsa
  // shkala nolga teng bo'lib, kenglik `NaN%` ga aylanardi.
  const scale = Math.max(min * 2, 1);
  const percent = Math.min(100, Math.round((value / scale) * 100));
  const low = value < min;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Balansning minimal chegaraga nisbati"
      accessibilityValue={{ min: 0, max: scale, now: value }}
      style={styles.bar}>
      <View
        style={[styles.barFill, low && styles.barFillLow, { width: `${percent}%` }]}
      />
      {/* Chegara chizig'i — o'rtada, ya'ni "shu yerdan pastga tushmasin". */}
      <View style={styles.barMark} />
    </View>
  );
}

/**
 * Tranzaksiya qatori.
 *
 * Yo'nalish (`direction`) rang va ishora bilan ko'rsatiladi: raqamning
 * o'zi kirim yoki chiqim ekanini aytmaydi va foydalanuvchi uni matndan
 * qidirib topishga majbur bo'lardi.
 */
function TransactionRow({ transaction }: { transaction: BalanceTransactionDto }) {
  // Server `CREDIT` (kirim) va `DEBIT` (chiqim) qaytaradi —
  // `balance.service.ts` dagi qiymatlar.
  const incoming = transaction.direction === 'CREDIT';
  const color = incoming ? Colors.done : Colors.inkMuted;

  const openOrder = transaction.relatedOrderId
    ? () => router.push(`/orders/${transaction.relatedOrderId}`)
    : undefined;

  // Admin izoh yozmaganida panel avval xom "Admin adjustment" ni yozib
  // qo'ygan. Bu sarlavhaning inglizcha takroriy — ko'rsatilmaydi.
  const note = transaction.note === 'Admin adjustment' ? null : transaction.note;

  return (
    <Pressable
      accessibilityRole={openOrder ? 'button' : undefined}
      disabled={!openOrder}
      onPress={openOrder}
      style={({ pressed }) => [styles.txRow, pressed && openOrder && styles.pressed]}>
      <View style={styles.flex}>
        <Text style={styles.txType}>{transactionLabel(transaction.type, incoming)}</Text>
        <Text style={styles.txTime}>
          {formatDateTime(transaction.createdAt)}
          {transaction.relatedOrderCode ? ` · #${transaction.relatedOrderCode}` : ''}
          {note ? ` · ${note}` : ''}
        </Text>
      </View>

      <View style={styles.txAmountWrap}>
        <Text style={[styles.txAmount, { color }]}>
          {incoming ? '+' : '−'}
          {formatMoney(transaction.amount)}
        </Text>
        <Text style={styles.txAfter}>{formatMoney(transaction.balanceAfter)}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Server kodini o'qiladigan matnga aylantiradi.
 *
 * Qiymatlar `BalanceTransactionType` enum'idan olingan
 * (`packages/database/prisma/schema.prisma`). Tanilmagan kod O'ZI
 * ko'rsatiladi: bo'sh qator yoki "Boshqa" foydalanuvchini ham,
 * xatoni qidirayotgan odamni ham chalg'itardi.
 *
 * Admin tuzatishi uchun yo'nalish ham kerak: "tuzatish" so'zi pul
 * qo'shilganini ham, yechilganini ham anglatib, egasini o'ylantiradi.
 * "Administrator to'ldirdi" / "Administrator yechdi" — bir o'qishda tushunarli.
 */
function transactionLabel(type: string, incoming: boolean): string {
  switch (type) {
    case 'TOPUP':
    case 'CREDIT':
      return "To'ldirish";
    case 'ORDER_FEE':
      return 'Buyurtma komissiyasi';
    case 'COMMISSION_DEDUCTION':
      return 'Komissiya yechildi';
    case 'DEBIT':
      return 'Yechim';
    case 'REFUND':
      return 'Qaytarilgan mablag‘';
    case 'ADMIN_ADJUSTMENT':
    case 'ADJUSTMENT':
      return incoming ? "Administrator to'ldirdi" : 'Administrator yechdi';
    default:
      return type;
  }
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  screen: {
    flex: 1,
    backgroundColor: Colors.surfaceSunken,
  },
  content: {
    padding: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  balanceCard: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  balanceCardLow: {
    borderColor: Colors.stop,
  },
  balanceLabel: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
  balanceAmount: {
    color: Colors.ink,
    fontSize: FontSize.displayLg,
    fontWeight: '700',
  },
  currency: {
    fontSize: FontSize.body,
    fontWeight: '500',
    color: Colors.inkMuted,
  },
  bar: {
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceSunken,
    overflow: 'hidden',
    marginTop: Spacing.md,
    justifyContent: 'center',
  },
  barFill: {
    height: '100%',
    borderRadius: Radius.pill,
    backgroundColor: Colors.done,
  },
  barFillLow: {
    backgroundColor: Colors.stop,
  },
  barMark: {
    position: 'absolute',
    left: '50%',
    width: 2,
    height: '100%',
    backgroundColor: Colors.border,
  },
  threshold: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    marginTop: Spacing.xs,
  },
  filters: {
    flexDirection: 'row',
    gap: Spacing.sm,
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
  warning: {
    color: Colors.stop,
    fontSize: FontSize.caption,
    lineHeight: 18,
    marginTop: Spacing.sm,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.lg,
  },
  txType: {
    color: Colors.ink,
    fontSize: FontSize.label,
  },
  txTime: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  txAmountWrap: {
    alignItems: 'flex-end',
  },
  txAmount: {
    fontSize: FontSize.label,
    fontWeight: '700',
  },
  txAfter: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  footer: {
    paddingTop: Spacing.md,
  },
  pressed: {
    opacity: 0.75,
  },
});
