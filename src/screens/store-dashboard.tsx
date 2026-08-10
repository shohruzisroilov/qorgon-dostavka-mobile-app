import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { OrderStatus, type OrderDto } from '@/api/types';
import { OrderCard } from '@/components/order';
import { Sheet } from '@/components/sheet';
import { EmptyState } from '@/components/states';
import { DangerButton, Field, PrimaryButton, SecondaryButton } from '@/components/ui';
import { formatMoney, formatMoneyInput, formatPhone, normalizeMoneyInput } from '@/lib/format';
import { canStoreCancelOrder, hasStoreSetAmount } from '@/lib/order-rules';
import { tapFeedback } from '@/realtime/alert';
import { useAlertLoop } from '@/realtime/use-alert-loop';
import type { AppState, useOrderActions } from '@/state/use-app-state';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Do'kon paneli.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  DO'KONCHINING OQIMI
 *
 *    1. Buyurtma keldi          → «Qabul qilish» (summasiz, DARHOL)
 *    2. Mijozga qo'ng'iroq, mahsulot tayyor → «Kuryer chaqirish» + summa
 *    3. Kuryer topilmasa        → «Qayta chaqirish»
 *
 *  1-qadam summasiz bo'lishi MUHIM: tasdiqlash taymeri ketayotgan
 *  bo'ladi va do'konchi summani o'ylab o'tirsa muddat tugab ketardi.
 *  Summa 2-qadamda, mijoz bilan gaplashib bo'lgach kiritiladi.
 *
 *  Do'konchi kuryerni QO'LDA TANLAMAYDI. Tanlash imkoni bo'lsa u har
 *  safar "o'zim biladigan" kuryerni qo'yardi va navbat mexanizmi
 *  ma'nosini yo'qotardi. Qidiruvni server boshqaradi, do'konchi esa
 *  faqat uni qaytadan boshlay oladi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function StoreDashboard({
  app,
  actions,
  timers,
}: {
  app: AppState;
  actions: ReturnType<typeof useOrderActions>;
  /** Tasdiqlash taymerlari — ildizdagi soketdan keladi. */
  timers: Record<string, number>;
}) {
  const [readyTarget, setReadyTarget] = useState<OrderDto | null>(null);
  const [editSubtotalTarget, setEditSubtotalTarget] = useState<OrderDto | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OrderDto | null>(null);

  const store = app.storeData;
  const balance = app.balance;

  const waiting = app.orders.filter((o) => o.status === OrderStatus.WAITING_FOR_STORE);

  // Javob kutayotgan buyurtma bor ekan, ovoz takrorlanadi —
  // do'konchi kassada va ekranga qarab o'tirmaydi.
  useAlertLoop(waiting.length);
  const inWork = app.orders.filter(
    (o) =>
      o.status === OrderStatus.STORE_ACCEPTED ||
      o.status === OrderStatus.COURIER_SEARCHING ||
      o.status === OrderStatus.COURIER_ASSIGNED ||
      o.status === OrderStatus.IN_PROGRESS,
  );

  return (
    <View style={styles.container}>
      {/* ── Smena ─────────────────────────────────────────────── */}
      <View style={styles.shiftCard}>
        <View style={styles.flex}>
          <Text style={styles.shiftTitle}>{store?.isOpen ? 'Ish boshlandi' : 'Yopiq'}</Text>
          <Text style={styles.shiftHint}>
            {store?.isOpen
              ? "Mijozlar buyurtma bera oladi"
              : "Yopiq do'konga buyurtma kelmaydi"}
          </Text>
        </View>

        <Switch
          value={Boolean(store?.isOpen)}
          disabled={actions.loading || !store}
          onValueChange={(next) => {
            tapFeedback();
            void actions.setStoreOpen(next);
          }}
          trackColor={{ false: Colors.border, true: Colors.brandSolid }}
          thumbColor={store?.isOpen ? Colors.brand : Colors.inkFaint}
        />
      </View>

      {/*
        Balans past bo'lsa yangi buyurtma UMUMAN kelmaydi. Buni
        ko'rsatmasak, do'konchi "nega buyurtma yo'q?" deb o'ylab
        yuradi va aybni ilovaga to'nkaydi.
      */}
      {balance && !balance.isSufficient ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/balance')}
          style={({ pressed }) => [styles.lowBalance, pressed && styles.pressed]}>
          <Text style={styles.lowBalanceTitle}>Balans chegaradan past</Text>
          <Text style={styles.lowBalanceText}>
            {formatMoney(balance.amount)} so&apos;m · yangi buyurtmalar qabul qilinmaydi.
            To&apos;ldirish uchun administratorga murojaat qiling.
          </Text>
        </Pressable>
      ) : null}

      {/* ── Buyurtmalar ro'yxati ───────────────────────────────── */}
      {waiting.length === 0 && inWork.length === 0 ? (
        <View style={styles.section}>
          <EmptyState
            icon="📦"
            title="Hozircha buyurtma yo'q"
            description={
              store?.isOpen
                ? 'Yangi buyurtmalar kelishi bilan xabar beramiz.'
                : "Buyurtma qabul qilish uchun do'konni ochiq holatga o'tkazing."
            }
          />
        </View>
      ) : (
        <>
          {/* ── Javob kutilmoqda ──────────────────────────────── */}
          {waiting.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Javob kutilmoqda ({waiting.length})</Text>
              {waiting.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  remainingSeconds={timers[order.id]}
                  onPress={() => router.push(`/orders/${order.id}`)}>
                  <CustomerRow order={order} />
                  <OrderBrief order={order} />
                  <PrimaryButton
                    label="Qabul qilish"
                    loading={actions.loading}
                    onPress={() => {
                      tapFeedback();
                      void actions.confirmOrder(order.id);
                    }}
                  />
                  <DangerButton
                    label="Rad etish"
                    disabled={actions.loading}
                    onPress={() => setRejectTarget(order)}
                  />
                </OrderCard>
              ))}
            </View>
          ) : null}

          {/* ── Jarayonda ──────────────────────────────────────── */}
          {inWork.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Jarayonda ({inWork.length})</Text>
              {inWork.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onPress={() => router.push(`/orders/${order.id}`)}>
                  <CustomerRow order={order} />
                  <StoreOrderActions
                    order={order}
                    loading={actions.loading}
                    onMarkReady={() => setReadyTarget(order)}
                    onEditSubtotal={() => setEditSubtotalTarget(order)}
                    onRecall={() => {
                      tapFeedback();
                      void actions.markOrderReady(order.id);
                    }}
                  />
                  {canStoreCancelOrder(order) ? (
                    <DangerButton
                      label="Buyurtmani bekor qilish"
                      disabled={actions.loading}
                      onPress={() => setRejectTarget(order)}
                    />
                  ) : null}
                </OrderCard>
              ))}
            </View>
          ) : null}
        </>
      )}

      <ReadySheet
        order={readyTarget}
        loading={actions.loading}
        onClose={() => setReadyTarget(null)}
        onSubmit={(amount) => {
          const target = readyTarget;
          setReadyTarget(null);
          if (target) void actions.markOrderReady(target.id, amount);
        }}
      />

      <EditSubtotalSheet
        order={editSubtotalTarget}
        loading={actions.loading}
        onClose={() => setEditSubtotalTarget(null)}
        onSubmit={(amount) => {
          const target = editSubtotalTarget;
          setEditSubtotalTarget(null);
          if (target) void actions.updateOrderSubtotal(target.id, amount);
        }}
      />

      <RejectSheet
        order={rejectTarget}
        loading={actions.loading}
        onClose={() => setRejectTarget(null)}
        onSubmit={(reason) => {
          const target = rejectTarget;
          setRejectTarget(null);
          if (target) void actions.rejectOrder(target.id, reason);
        }}
      />
    </View>
  );
}

// ── Buyurtma ustidagi amallar ──────────────────────────────────────

/**
 * Qaysi tugma ko'rinishi STATUSGA emas, SUMMAGA ham bog'liq.
 *
 * Kuryer topilmay buyurtma `STORE_ACCEPTED` ga qaytganda summa
 * allaqachon kiritilgan bo'ladi — o'shanda "Kuryer chaqirish"
 * summasiz yuboriladi va do'konchidan uni qayta kiritish
 * so'ralmaydi.
 */
function StoreOrderActions({
  order,
  loading,
  onMarkReady,
  onEditSubtotal,
  onRecall,
}: {
  order: OrderDto;
  loading: boolean;
  onMarkReady: () => void;
  onEditSubtotal: () => void;
  /** Summa allaqachon kiritilgan — oynasiz, to'g'ridan-to'g'ri chaqirish. */
  onRecall: () => void;
}) {
  if (order.status === OrderStatus.STORE_ACCEPTED) {
    /*
      `courierSearchFailedAt` — oldingi qidiruv hech kim javob
      bermay tugagan. Do'konchi buni BILISHI kerak: aks holda u
      buyurtma nega turib qolganini tushunmaydi va kutaveradi.
      Summa esa allaqachon kiritilgan, ya'ni uni qayta so'rash
      ortiqcha qadam bo'lardi.
    */
    if (order.courierSearchFailedAt) {
      return (
        <>
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>Kuryer topilmadi — hech kim javob bermadi.</Text>
          </View>
          <PrimaryButton label="Qayta chaqirish" loading={loading} onPress={onRecall} />
        </>
      );
    }

    return (
      <PrimaryButton
        label={
          hasStoreSetAmount(order.subtotalAmount)
            ? 'Kuryer chaqirish'
            : 'Tayyor — summa kiritish'
        }
        loading={loading}
        onPress={onMarkReady}
      />
    );
  }

  if (order.status === OrderStatus.COURIER_SEARCHING) {
    // Bu yerda tugma YO'Q va bo'lmasligi ham kerak: qidiruv ketyapti,
    // do'konchidan hech narsa talab qilinmaydi. Bo'sh joy qoldirish
    // esa "ilova qotib qoldimi?" degan shubha uyg'otardi.
    return <Text style={styles.searching}>Kuryer qidirilmoqda…</Text>;
  }

  const canEditAmount = !order.pickedUpAt && (order.status !== OrderStatus.STORE_ACCEPTED || order.courierSearchFailedAt);

  if (order.courierName) {
    return (
      <View style={{ gap: Spacing.xs, marginTop: Spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: Spacing.xs }}>
          <Text style={[styles.hint, { flex: 1 }]} numberOfLines={2}>
            Kuryer: {order.courierName}
          </Text>
          {order.courierPhone ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => {
                tapFeedback();
                void Linking.openURL(`tel:${order.courierPhone}`).catch(() => undefined);
              }}
              style={({ pressed }) => [styles.phoneButton, pressed && styles.pressed]}>
              <Text style={styles.phoneButtonText} selectable>
                📞 {formatPhone(order.courierPhone)}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {canEditAmount ? (
          <SecondaryButton label="Summani o'zgartirish" loading={loading} onPress={onEditSubtotal} />
        ) : null}
      </View>
    );
  }

  if (canEditAmount) {
    return <SecondaryButton label="Summani o'zgartirish" loading={loading} onPress={onEditSubtotal} />;
  }

  return null;
}

/** Mijoz kontakti — do'konchi aynan shu raqamga qo'ng'iroq qiladi. */
function CustomerRow({ order }: { order: OrderDto }) {
  if (!order.customerName && !order.customerPhone) return null;

  return (
    <View style={[styles.customerRow, { flexWrap: 'wrap' }]}>
      <Text style={[styles.customerName, { flex: 1 }]} numberOfLines={2}>
        {order.customerName ?? 'Mijoz'}
      </Text>
      {order.customerPhone ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => {
            tapFeedback();
            void Linking.openURL(`tel:${order.customerPhone}`).catch(() => undefined);
          }}
          style={({ pressed }) => [styles.phoneButton, pressed && styles.pressed]}>
          <Text style={styles.phoneButtonText} selectable>
            📞 {formatPhone(order.customerPhone)}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Manzil va mijoz izohi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Bular «Qabul qilish» dan OLDIN ko'rinishi kerak.
 *
 *  Izohda "muzlatilgan bo'lsin" yoki "kechqurun keltiring" degan shart
 *  bo'lishi mumkin, manzil esa umuman yetkazib bo'lmaydigan joy
 *  bo'lishi mumkin. Do'konchi buyurtmani qabul qilib bo'lgach buni
 *  ko'rsa, u endi rad eta olmaydi — faqat bekor qiladi va mijoz
 *  bekorga kutgan bo'ladi.
 * ══════════════════════════════════════════════════════════════════════
 */
function OrderBrief({ order }: { order: OrderDto }) {
  if (!order.deliveryAddress && !order.customerNote) return null;

  return (
    <View style={styles.brief}>
      {order.deliveryAddress ? (
        <Text style={styles.briefText}>
          <Text style={styles.briefLabel}>Manzil: </Text>
          {order.deliveryAddress}
        </Text>
      ) : null}

      {order.customerNote ? (
        <Text style={styles.briefText}>
          <Text style={styles.briefLabel}>Mijoz izohi: </Text>
          {order.customerNote}
        </Text>
      ) : null}
    </View>
  );
}

// ── Summa oynasi ───────────────────────────────────────────────────

/**
 * Mahsulot summasi.
 *
 * Yetkazib berish narxi bu yerda EMAS — uni tizim mahalla tarifi
 * bo'yicha o'zi qo'shadi. Do'konchi faqat o'z mahsulotining narxini
 * biladi va faqat shuni kiritishi kerak.
 */
function ReadySheet({
  order,
  loading,
  onClose,
  onSubmit,
}: {
  order: OrderDto | null;
  loading: boolean;
  onClose: () => void;
  onSubmit: (amount?: string) => void;
}) {
  const [amount, setAmount] = useState('');

  // Summa allaqachon kiritilgan (kuryer topilmay qaytgan buyurtma) —
  // qayta so'ramaymiz, darhol chaqirish tugmasi.
  const alreadySet = order ? hasStoreSetAmount(order.subtotalAmount) : false;
  const normalized = normalizeMoneyInput(amount);
  const canSubmit = alreadySet || Number(normalized) > 0;

  const close = () => {
    setAmount('');
    onClose();
  };

  return (
    <Sheet
      visible={order !== null}
      title="Kuryer chaqirish"
      subtitle={order ? `Kod: #${order.orderCode}` : undefined}
      onClose={close}>
      {alreadySet ? (
        <Text style={styles.sheetText}>
          Mahsulot summasi allaqachon kiritilgan:{' '}
          {formatMoney(order?.subtotalAmount)} so&apos;m. Kuryer qidiruvi qaytadan
          boshlanadi.
        </Text>
      ) : (
        <Field
          label="Mahsulot summasi"
          placeholder="0"
          value={amount}
          keyboardType="number-pad"
          editable={!loading}
          hint="Yetkazib berish narxi avtomatik qo'shiladi"
          onChangeText={(value) => setAmount(formatMoneyInput(value))}
        />
      )}

      <PrimaryButton
        label="Kuryer chaqirish"
        loading={loading}
        disabled={!canSubmit}
        onPress={() => {
          const value = alreadySet ? undefined : normalized;
          setAmount('');
          onSubmit(value);
        }}
      />
      <SecondaryButton label="Bekor qilish" onPress={close} />
    </Sheet>
  );
}

/** Summani to'g'rilash oynasi (kuryer mahsulotni olgunga qadar). */
function EditSubtotalSheet({
  order,
  loading,
  onClose,
  onSubmit,
}: {
  order: OrderDto | null;
  loading: boolean;
  onClose: () => void;
  onSubmit: (amount: string) => void;
}) {
  const [amount, setAmount] = useState('');

  const currentSubtotal = order?.subtotalAmount ? formatMoneyInput(String(order.subtotalAmount)) : '';
  const normalized = normalizeMoneyInput(amount || currentSubtotal);
  const canSubmit = Number(normalized) > 0;

  const close = () => {
    setAmount('');
    onClose();
  };

  return (
    <Sheet
      visible={order !== null}
      title="Summani o'zgartirish"
      subtitle={order ? `Kod: #${order.orderCode} · Joriy: ${formatMoney(order.subtotalAmount)} so'm` : undefined}
      onClose={close}>
      <Field
        label="Yangi mahsulot summasi"
        placeholder={currentSubtotal || '0'}
        value={amount}
        keyboardType="number-pad"
        editable={!loading}
        hint="Kuryer mahsulotni olgunga qadar summani to'g'rilashingiz mumkin"
        onChangeText={(value) => setAmount(formatMoneyInput(value))}
      />

      <PrimaryButton
        label="Saqlash va yangilash"
        loading={loading}
        disabled={!canSubmit}
        onPress={() => {
          const value = normalized;
          setAmount('');
          onSubmit(value);
        }}
      />
      <SecondaryButton label="Bekor qilish" onPress={close} />
    </Sheet>
  );
}

// ── Rad etish oynasi ───────────────────────────────────────────────

/**
 * Sabab MAJBURIY.
 *
 * Mijoz "bekor qilindi" xabarini oladi va sababsiz u baribir
 * qo'ng'iroq qiladi — ya'ni sababni yozmaslik do'konchining o'z
 * vaqtini yeydi.
 */
function RejectSheet({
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

  // Hali javob berilmagan buyurtma "rad etiladi", ishga olingani esa
  // "bekor qilinadi". Server uchun ikkalasi bir amal, lekin do'konchi
  // uchun bular boshqa-boshqa vaziyat.
  const isNew = order?.status === OrderStatus.WAITING_FOR_STORE;
  const title = isNew ? 'Buyurtmani rad etish' : 'Buyurtmani bekor qilish';

  const presets = isNew
    ? [
        'Mahsulot zaxirada tugagan',
        "Do'kon hozir o'ta band",
        'Yetkazib berish hududimizdan tashqarida',
        "Buyurtma ma'lumotida xatolik bor",
      ]
    : [
        "Mahsulotni tayyorlash imkonsiz bo'ldi",
        "Mijoz bekor qilishni so'radi",
        "Mijoz bilan bog'lanib bo'lmadi",
        'Kuryer uzoq vaqt topilmadi',
      ];

  return (
    <Sheet
      visible={order !== null}
      title={title}
      subtitle={order ? `Kod: #${order.orderCode}` : undefined}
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
        placeholder="Masalan: mahsulot tugadi"
        value={reason}
        multiline
        maxLength={200}
        editable={!loading}
        hint="Mijoz shu matnni ko'radi"
        onChangeText={setReason}
      />

      <DangerButton
        label={isNew ? 'Rad etish' : 'Bekor qilish'}
        loading={loading}
        disabled={trimmed.length === 0}
        onPress={() => {
          setReason('');
          onSubmit(trimmed);
        }}
      />
      <SecondaryButton label="Bekor qilish" onPress={close} />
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
  hint: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    lineHeight: 18,
  },
  searching: {
    color: Colors.brand,
    fontSize: FontSize.label,
    fontWeight: '600',
  },
  brief: {
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.sm,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  briefLabel: {
    color: Colors.inkFaint,
  },
  briefText: {
    color: Colors.ink,
    fontSize: FontSize.caption,
    lineHeight: 18,
  },
  sheetText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
    lineHeight: 20,
  },
  warnBox: {
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  warnText: {
    color: Colors.wait,
    fontSize: FontSize.caption,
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

  customerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  customerName: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '500',
  },
  customerPhone: {
    color: Colors.brand,
    fontSize: FontSize.body,
    fontWeight: '700',
  },
  phoneButton: {
    backgroundColor: 'rgba(30, 136, 229, 0.12)',
    borderColor: 'rgba(30, 136, 229, 0.3)',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  phoneButtonText: {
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
