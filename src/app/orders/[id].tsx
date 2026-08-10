import { useQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getOrder } from '@/api/orders';
import { OrderStatus, RoleName } from '@/api/types';
import { useSession } from '@/auth/use-session';
import { RelayStrip, StatusBadge } from '@/components/order';
import { ErrorState, LoadingState } from '@/components/states';
import { ScreenHeader } from '@/components/ui';
import { formatDateTime, formatMoney, formatPhone } from '@/lib/format';
import { goBack } from '@/lib/navigation';
import { canCustomerCancelOrder } from '@/lib/order-rules';
import { cleanNote, statusLabel } from '@/lib/order-status';
import { tapFeedback } from '@/realtime/alert';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Buyurtma tafsiloti.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Ro'yxatdagi karta qisqacha ma'lumot beradi; bu ekran esa BUTUN
 *  tarixni ko'rsatadi — kim, qachon, nima qildi.
 *
 *  Bu asosan nizolarni hal qilish uchun: "kuryer kech keldi" degan
 *  da'voda haqiqiy vaqtlar shu yerda turadi.
 *
 *  Ma'lumot ALOHIDA kalitda (`order-detail`) saqlanadi va ro'yxat
 *  bilan birga yangilanadi — amal shu ekranda bajarilsa, u eski
 *  holatni ko'rsatib turmasligi kerak.
 * ══════════════════════════════════════════════════════════════════════
 */
export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, isSignedIn } = useSession();

  const query = useQuery({
    queryKey: ['order-detail', id],
    enabled: Boolean(id),
    queryFn: () => getOrder(id),
  });

  if (!isSignedIn || !profile) return <Redirect href="/login" />;

  const order = query.data;

  /*
    Ishora faqat amal MUMKIN bo'lganda ko'rsatiladi. Yakunlangan
    buyurtmada "amallar bosh ekranda" deyish foydalanuvchini u yerda
    yo'q tugmani qidirishga jo'natardi.
  */
  const isCustomer = profile.role.role === RoleName.CUSTOMER;
  const isCourier = profile.role.role === RoleName.COURIER;
  const isStoreOwner = profile.role.role === RoleName.STORE_OWNER;
  const showActionsHint = order
    ? (isCustomer && canCustomerCancelOrder(order)) ||
      (isCourier && order.status === OrderStatus.IN_PROGRESS)
    : false;

  return (
    <SafeAreaView style={styles.screen}>
      <ScreenHeader title={order ? `Buyurtma #${order.orderCode}` : 'Buyurtma'} onBack={goBack} />

      {query.isLoading ? (
        <LoadingState />
      ) : query.error || !order ? (
        <ErrorState
          title="Buyurtma topilmadi"
          description="U o'chirilgan bo'lishi yoki sizga tegishli bo'lmasligi mumkin."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.status}>{statusLabel(order.status, order.pickedUpAt)}</Text>
              <StatusBadge status={order.status} pickedUpAt={order.pickedUpAt} />
            </View>
            <RelayStrip status={order.status} pickedUpAt={order.pickedUpAt} />
          </View>

          {order.cancelReason ? (
            <View style={styles.reasonCard}>
              <Text style={styles.reasonTitle}>Bekor qilish sababi</Text>
              <Text style={styles.reasonText}>{order.cancelReason}</Text>
            </View>
          ) : null}

          {/* ── Ishtirokchilar ─────────────────────────────────── */}
          <View style={styles.card}>
            {/*
              Mijoz kontakti SERVER tomonidan filtrlanadi: ko'rish
              huquqi bo'lmaganda `null` keladi. Ya'ni bu yerdagi
              shart yashirish emas, shunchaki bo'sh qatorni
              chizmaslik.
            */}
            <Participants
              items={[
                {
                  role: "Do'kon",
                  name: order.storeName,
                  // O'ZINGNING raqamingni ko'rsatish ortiqcha: uni
                  // bosgan odam o'ziga qo'ng'iroq qilardi. Mini App'da
                  // ham shu qoida (`OrderDetails.tsx`).
                  phone: isStoreOwner ? null : order.storePhone,
                },
                {
                  role: 'Kuryer',
                  name: order.courierName,
                  phone: isCourier ? null : order.courierPhone,
                },
                {
                  role: 'Mijoz',
                  name: order.customerName,
                  phone: isCustomer ? null : order.customerPhone,
                },
              ]}
            />

            {order.deliveryAddress || order.customerNote ? (
              <View style={styles.cardSection}>
                {order.deliveryAddress ? (
                  <Row label="Manzil" value={order.deliveryAddress} />
                ) : null}
                {order.customerNote ? <Row label="Izoh" value={order.customerNote} /> : null}
              </View>
            ) : null}
          </View>

          {/* ── Summa ──────────────────────────────────────────── */}
          <View style={styles.card}>
            <Row label="Mahsulotlar" value={`${formatMoney(order.subtotalAmount)} so'm`} />
            <Row label="Dastavka haqqi" value={`${formatMoney(order.deliveryFee)} so'm`} />
            <View style={styles.divider} />
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Jami to&apos;lov</Text>
              <Text style={styles.totalValue}>{formatMoney(order.totalAmount)} so&apos;m</Text>
            </View>
          </View>

          {/* ── Tarix ──────────────────────────────────────────── */}
          <Text style={styles.sectionTitle}>Bosqichlar</Text>
          <View style={styles.card}>
            {order.statusHistory.length === 0 ? (
              <Text style={styles.historyEmpty}>Hozircha yozuv yo&apos;q</Text>
            ) : (
              order.statusHistory.map((entry) => (
                <View key={entry.id} style={styles.historyRow}>
                  <View style={styles.historyDot} />
                  <View style={styles.flex}>
                    <Text style={styles.historyStatus}>{statusLabel(entry.toStatus)}</Text>
                    <Text style={styles.historyTime}>{formatDateTime(entry.createdAt)}</Text>
                    {entry.note && cleanNote(entry.note) ? (
                      <Text style={styles.historyNote}>{cleanNote(entry.note)}</Text>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>

          {/*
            ══════════════════════════════════════════════════════════
             BU EKRAN FAQAT O'QISH UCHUN.

             Amallar bosh ekranda — va faqat o'sha yerda. Ikkinchi
             nusxa muqarrar ravishda birinchisidan farq qila
             boshlaydi: bu yerda "bekor qilish" sababsiz ishlab
             turgan edi, panelda esa sabab so'ralardi. Bir amal, ikki
             xil xulq — mijoz qaysi biriga ishonishini bilmaydi.
            ══════════════════════════════════════════════════════════
          */}
          {showActionsHint ? (
            <Text style={styles.hint}>
              Buyurtma ustidagi amallar bosh ekranda — u yerda tugmalar bir qo&apos;l bilan
              yetadigan joyda turadi.
            </Text>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

interface Participant {
  role: string;
  name: string | null;
  phone: string | null;
}

/**
 * Buyurtma ishtirokchilari.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  HAR BIR ODAM — BITTA BLOK.
 *
 *  Ilgari har bir ishtirokchi ikkita mustaqil qatorga bo'lingan edi:
 *  «Do'kon — Test», keyin «Do'kon telefoni — raqam». Yorliq takrorlanar,
 *  qatorlar orasida ajratuvchi yo'q edi va uchta ishtirokchi olti
 *  qatorga aylanib, qaysi raqam kimniki ekani ko'z bilan izlanardi.
 *
 *  Endi rol va ism bir qatorda, raqam esa BEVOSITA ularning tagida
 *  turadi. «...telefoni» so'zi olib tashlandi — raqam ko'rinib turgach,
 *  uni nomlash ortiqcha.
 * ══════════════════════════════════════════════════════════════════════
 *
 * Ishtirokchi ro'yxati BOSQICH TARTIBIDA: do'kon → kuryer → mijoz.
 * Rolga qarab ba'zilari tushib qoladi (mijoz o'z raqamini ko'rmaydi,
 * kuryer hali biriktirilmagan bo'lishi mumkin) — shuning uchun
 * ajratuvchi chiziq faqat HAQIQATAN chizilganlar orasida bo'ladi.
 */
function Participants({ items }: { items: Participant[] }) {
  const visible = items.filter((item) => item.name || item.phone);

  return (
    <>
      {visible.map((item, index) => (
        <View
          key={item.role}
          style={[styles.participant, index > 0 && styles.participantDivided]}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{item.role}</Text>
            {item.name ? (
              <Text style={styles.rowValue} numberOfLines={1}>
                {item.name}
              </Text>
            ) : null}
          </View>

          {item.phone ? <CallPill phone={item.phone} /> : null}
        </View>
      ))}
    </>
  );
}

/** Bosiladigan raqam — qo'lda ko'chirish emas, bosib qo'ng'iroq qilish. */
function CallPill({ phone }: { phone: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Qo'ng'iroq qilish: ${formatPhone(phone)}`}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      onPress={() => {
        tapFeedback();
        void Linking.openURL(`tel:${phone}`).catch(() => undefined);
      }}
      style={({ pressed }) => [styles.phonePill, pressed && styles.pressed]}>
      <Text style={styles.phonePillText} selectable>
        📞 {formatPhone(phone)}
      </Text>
    </Pressable>
  );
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
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  status: {
    color: Colors.ink,
    fontSize: FontSize.body,
    fontWeight: '600',
    flexShrink: 1,
  },
  sectionTitle: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    fontWeight: '600',
    marginTop: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 2,
  },
  rowLabel: {
    color: Colors.inkFaint,
    fontSize: FontSize.label,
  },
  rowValue: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  participant: {
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  /*
    Ajratuvchi chiziq — faqat ikkinchi ishtirokchidan boshlab. Bloklar
    orasidagi bo'shliq yolg'iz yetarli emas: rol yorlig'i va raqam
    orasidagi masofa ham shunga yaqin bo'lib, qaysi raqam kimniki
    ekani ko'z bilan ajratilmasdi.
  */
  participantDivided: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: Spacing.xs,
    paddingTop: Spacing.md,
  },
  /* Manzil va izoh — ishtirokchilar emas, shuning uchun ajratilgan. */
  cardSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: Spacing.xs,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  phonePill: {
    // Kenglik matnga qarab qisqaradi: butun qatorni egallagan tugma
    // «asosiy amal» bo'lib ko'rinib, «Mahsulotni oldim» kabi haqiqiy
    // tugmalar bilan bir darajaga chiqib qolardi.
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(30, 136, 229, 0.12)',
    borderColor: 'rgba(30, 136, 229, 0.3)',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  phonePillText: {
    color: Colors.brand,
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.xs,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    color: Colors.ink,
    fontSize: FontSize.body,
    fontWeight: '600',
  },
  totalValue: {
    color: Colors.ink,
    fontSize: FontSize.title,
    fontWeight: '700',
  },
  reasonCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: Colors.stop,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  reasonTitle: {
    color: Colors.stop,
    fontSize: FontSize.label,
    fontWeight: '600',
  },
  reasonText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    lineHeight: 20,
  },
  historyRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  historyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.brand,
    marginTop: 6,
  },
  historyStatus: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '500',
  },
  historyTime: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  historyNote: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    marginTop: 2,
    lineHeight: 18,
  },
  historyEmpty: {
    color: Colors.inkFaint,
    fontSize: FontSize.label,
  },
  hint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    lineHeight: 18,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
