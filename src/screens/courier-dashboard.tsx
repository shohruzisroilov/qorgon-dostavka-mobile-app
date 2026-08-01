import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { OrderStatus, type OrderDto } from '@/api/types';
import { OrderCard } from '@/components/order';
import { Sheet } from '@/components/sheet';
import { EmptyState } from '@/components/states';
import { DangerButton, Field, PrimaryButton, SecondaryButton } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { formatMoney, formatPhone } from '@/lib/format';
import { tapFeedback } from '@/realtime/alert';
import { useAlertLoop } from '@/realtime/use-alert-loop';
import type { AppState, useOrderActions } from '@/state/use-app-state';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Kuryer paneli.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  KURYERNING OQIMI
 *
 *    1. Onlayn bo'ladi                → takliflar kela boshlaydi
 *    2. Taklif keldi                  → «Qabul qilaman» / «Rad etish»
 *    3. Do'konga bordi, mahsulot oldi → «Mahsulotni oldim»
 *    4. Mijozga yetkazdi              → «Yetkazdim»
 *
 *  3-qadam CHEGARA: undan keyin voz kechish yopiladi. Aks holda
 *  kuryer mahsulotni olib, keyin tashlab ketishi mumkin bo'lardi va
 *  do'kon zarar ko'rardi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function CourierDashboard({
  app,
  actions,
  timers,
}: {
  app: AppState;
  actions: ReturnType<typeof useOrderActions>;
  /** Tasdiqlash taymerlari — ildizdagi soketdan keladi. */
  timers: Record<string, number>;
}) {
  const [releaseTarget, setReleaseTarget] = useState<OrderDto | null>(null);

  const courier = app.courierData;
  const balance = app.balance;

  /**
   * Javob kutayotgan takliflar.
   *
   * ══════════════════════════════════════════════════════════════════
   *  `courierId` BO'YICHA FILTRLAMAYMIZ.
   *
   *  `COURIER_SEARCHING` — mahalladagi OCHIQ taklif va unda
   *  `courierId` hali `null`. Uni "menga biriktirilganmi?" deb
   *  tekshirsak, kuryer bironta ham taklif ko'rmasdi.
   *
   *  Qamrov server ishi: `order.scope` kuryerga faqat unga tegishli
   *  va mahallasidagi bo'sh takliflarni beradi. Bu yerda ikkinchi
   *  filtr qo'shish uni takrorlash emas — unga ZID bo'lish demakdir.
   * ══════════════════════════════════════════════════════════════════
   */
  const offers = app.orders.filter(
    (order) =>
      order.status === OrderStatus.COURIER_SEARCHING ||
      order.status === OrderStatus.COURIER_ASSIGNED,
  );

  // Qabul qilgan va hozir bajarayotganim.
  const active = app.orders.filter((order) => order.status === OrderStatus.IN_PROGRESS);

  // Javob kutayotgan taklif bor ekan, ovoz takrorlanadi — kuryer
  // yo'lda va ekranga qaramaydi.
  useAlertLoop(offers.length);

  return (
    <View style={styles.container}>
      {/* ── Onlayn holati ─────────────────────────────────────── */}
      <View style={styles.shiftCard}>
        <View style={styles.flex}>
          <Text style={styles.shiftTitle}>{courier?.isOnline ? 'Onlaynsiz' : 'Oflaynsiz'}</Text>
          <Text style={styles.shiftHint}>
            {courier?.isOnline
              ? 'Yangi takliflar kelishi mumkin'
              : 'Oflayn holatda taklif kelmaydi'}
          </Text>
        </View>

        <Switch
          value={Boolean(courier?.isOnline)}
          disabled={actions.loading || !courier}
          onValueChange={(next) => {
            tapFeedback();
            void actions.setCourierOnline(next);
          }}
          trackColor={{ false: Colors.border, true: Colors.brandSolid }}
          thumbColor={courier?.isOnline ? Colors.brand : Colors.inkFaint}
        />
      </View>

      {balance && !balance.isSufficient ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/balance')}
          style={({ pressed }) => [styles.lowBalance, pressed && styles.pressed]}>
          <Text style={styles.lowBalanceTitle}>Balans chegaradan past</Text>
          <Text style={styles.lowBalanceText}>
            {formatMoney(balance.amount)} so&apos;m · yangi takliflar kelmasligi mumkin.
          </Text>
        </Pressable>
      ) : null}

      {/* ── Faol yetkazish ────────────────────────────────────── */}
      {active.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Jarayonda ({active.length})</Text>
          {active.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onPress={() => router.push(`/orders/${order.id}`)}>
              <ContactRow order={order} />
              <ActiveDeliveryActions
                order={order}
                loading={actions.loading}
                // Ikkalasi ham QAYTARIB BO'LMAYDI: "oldim" bosilgach
                // voz kechish yopiladi, "yetkazdim" esa buyurtmani
                // yakunlaydi. Bir qo'l bilan telefon ushlab yurgan
                // kuryerda bexosdan bosish oson.
                onPickup={() =>
                  confirm(
                    'Mahsulotni oldingizmi?',
                    "Tasdiqlagandan keyin buyurtmadan voz kechib bo'lmaydi.",
                    () => void actions.pickupOrder(order.id),
                  )
                }
                onDeliver={() =>
                  confirm('Yetkazildi deb belgilansinmi?', 'Buyurtma yakunlanadi.', () =>
                    void actions.deliverOrder(order.id),
                  )
                }
                onRelease={() => setReleaseTarget(order)}
              />
            </OrderCard>
          ))}
        </View>
      ) : null}

      {/* ── Takliflar ─────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Takliflar ({offers.length})</Text>

        {offers.length === 0 ? (
          <EmptyState
            icon="🛵"
            title="Hozircha taklif yo'q"
            description={
              courier?.isOnline
                ? "Yangi buyurtma paydo bo'lganda ovoz bilan xabar beramiz."
                : 'Taklif olish uchun onlayn holatga o‘ting.'
            }
          />
        ) : (
          offers.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              remainingSeconds={timers[order.id]}
              onPress={() => router.push(`/orders/${order.id}`)}>
              <Text style={styles.offerStore}>
                {order.storeName}
                {order.deliveryAddress ? ` → ${order.deliveryAddress}` : ''}
              </Text>
              <PrimaryButton
                label="Qabul qilaman"
                loading={actions.loading}
                onPress={() => {
                  tapFeedback();
                  void actions.acceptOrder(order.id);
                }}
              />
              <DangerButton
                label="Rad etish"
                disabled={actions.loading}
                onPress={() =>
                  confirm(
                    'Taklif rad etilsinmi?',
                    "Buyurtma boshqa kuryerga o'tadi.",
                    () => void actions.rejectAssignment(order.id),
                  )
                }
              />
            </OrderCard>
          ))
        )}
      </View>

      <ReleaseSheet
        order={releaseTarget}
        loading={actions.loading}
        onClose={() => setReleaseTarget(null)}
        onSubmit={(reason) => {
          const target = releaseTarget;
          setReleaseTarget(null);
          if (target) void actions.releaseOrder(target.id, reason);
        }}
      />
    </View>
  );
}

// ── Faol yetkazish amallari ────────────────────────────────────────

/**
 * `pickedUpAt` — CHEGARA.
 *
 * `null` bo'lsa kuryer hali do'konga ketyapti va voz kechishi mumkin.
 * To'ldirilgan bo'lsa mahsulot uning qo'lida: endi faqat yetkazadi.
 * Bu qoida serverda ham bor — bu yerda tugmani yashirish shunchaki
 * foydalanuvchini keraksiz xatodan asraydi.
 */
function ActiveDeliveryActions({
  order,
  loading,
  onPickup,
  onDeliver,
  onRelease,
}: {
  order: OrderDto;
  loading: boolean;
  onPickup: () => void;
  onDeliver: () => void;
  onRelease: () => void;
}) {
  const pickedUp = order.pickedUpAt !== null;

  return (
    <>
      {pickedUp ? (
        <PrimaryButton label="Yetkazdim" loading={loading} onPress={onDeliver} />
      ) : (
        <>
          <PrimaryButton label="Mahsulotni oldim" loading={loading} onPress={onPickup} />
          <DangerButton label="Voz kechish" disabled={loading} onPress={onRelease} />
        </>
      )}
    </>
  );
}

/**
 * Do'kon va mijoz kontaktlari.
 *
 * Kuryer yo'lda va telefonini bir qo'l bilan ushlab turadi — raqamni
 * qo'lda ko'chirish emas, bosib qo'ng'iroq qilish kerak.
 *
 * KETMA-KET, yonma-yon EMAS: ikkiga bo'lingan kenglikda raqam ikki
 * qatorga sinib ("+998 94 / 008 04 73") o'qilmay qolardi. Butun
 * kenglikda esa nom chapda, raqam o'ngda — bir qarashda ko'rinadi.
 */
function ContactRow({ order }: { order: OrderDto }) {
  const call = (phone: string) => {
    void Linking.openURL(`tel:${phone}`).catch(() => undefined);
  };

  return (
    <View style={styles.contacts}>
      {order.storePhone ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => call(order.storePhone!)}
          style={({ pressed }) => [styles.contact, pressed && styles.pressed]}>
          <Text style={styles.contactLabel} numberOfLines={1}>
            Do&apos;kon
          </Text>
          <Text style={styles.contactPhone} selectable>📞 {formatPhone(order.storePhone)}</Text>
        </Pressable>
      ) : null}

      {order.customerPhone ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => call(order.customerPhone!)}
          style={({ pressed }) => [styles.contact, pressed && styles.pressed]}>
          <Text style={styles.contactLabel} numberOfLines={1}>
            {order.customerName ?? 'Mijoz'}
          </Text>
          <Text style={styles.contactPhone} selectable>📞 {formatPhone(order.customerPhone)}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ── Voz kechish oynasi ─────────────────────────────────────────────

/**
 * Sabab MAJBURIY.
 *
 * Buyurtma boshqa kuryerga o'tadi va kechikadi — do'konchi nima
 * bo'lganini bilishi kerak. Sababsiz voz kechish esa tizimda
 * javobgarlikni yo'q qiladi.
 */
function ReleaseSheet({
  order,
  loading,
  onClose,
  onSubmit,
}: {
  order: OrderDto | null;
  loading: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    onClose();
  };

  const trimmed = reason.trim();

  const presets = [
    'Transportda texnik muammo yuz berdi',
    "Do'kongacha borishga ulgurmayman",
    'Shoshilinch shaxsiy sabab',
    "Do'kon uzoq, boshqa kuryer olsin",
  ];

  return (
    <Sheet
      visible={order !== null}
      title="Buyurtmadan voz kechish"
      subtitle={order ? `Kod: #${order.orderCode} · ${order.storeName}` : undefined}
      onClose={close}>
      <Text style={styles.presetsLabel}>Tezkor sababni tanlang:</Text>
      <View style={styles.presetsRow}>
        {presets.map((p) => {
          const selected = reason === p;
          return (
            <Pressable
              key={p}
              accessibilityRole="button"
              onPress={() => {
                tapFeedback();
                setReason(p);
              }}
              style={({ pressed }) => [
                styles.presetChip,
                selected && styles.presetChipSelected,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.presetChipText, selected && styles.presetChipTextSelected]}>
                {p}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Field
        label="Yoki sababni yozing"
        placeholder="Masalan: mototsikl buzildi"
        value={reason}
        multiline
        maxLength={200}
        editable={!loading}
        hint="Do'kon shu matnni ko'radi"
        onChangeText={setReason}
      />

      <DangerButton
        label="Voz kechaman"
        loading={loading}
        disabled={trimmed.length === 0}
        onPress={() => {
          setReason('');
          onSubmit(trimmed);
        }}
      />
      <SecondaryButton label="Yo'q, davom etaman" onPress={close} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.md,
  },
  sectionTitle: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    fontWeight: '600',
  },

  shiftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  shiftTitle: {
    color: Colors.ink,
    fontSize: FontSize.body,
    fontWeight: '600',
  },
  shiftHint: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    marginTop: 2,
  },

  lowBalance: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: Colors.stop,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  lowBalanceTitle: {
    color: Colors.stop,
    fontSize: FontSize.label,
    fontWeight: '600',
  },
  lowBalanceText: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    lineHeight: 18,
  },

  offerStore: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    paddingBottom: Spacing.xs,
  },

  contacts: {
    gap: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  contact: {
    // Nom chapda, raqam o'ngda — bitta qatorda.
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: 'rgba(30, 136, 229, 0.12)',
    borderColor: 'rgba(30, 136, 229, 0.3)',
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  contactLabel: {
    // Uzun ism raqamni siqib chiqarmasligi uchun qisqaradi: raqam —
    // shu qatordagi asosiy narsa.
    flexShrink: 1,
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    fontWeight: '600',
  },
  contactPhone: {
    color: Colors.brand,
    fontSize: 15,
    fontWeight: '700',
  },

  presetsLabel: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  presetChip: {
    backgroundColor: Colors.surfaceRaised,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  presetChipSelected: {
    backgroundColor: 'rgba(30, 136, 229, 0.15)',
    borderColor: Colors.brand,
  },
  presetChipText: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    fontWeight: '500',
  },
  presetChipTextSelected: {
    color: Colors.brand,
    fontWeight: '600',
  },

  pressed: {
    opacity: 0.75,
  },
});
