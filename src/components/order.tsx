import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OrderStatus, type OrderDto } from '@/api/types';
import { formatCountdown, formatMoney, formatTime } from '@/lib/format';
import {
  RELAY_LABELS,
  activeSegment,
  statusLabel,
  statusTone,
  TONE_COLOR,
} from '@/lib/order-status';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Buyurtmaga oid komponentlar.
 *
 * Bular Mini App bilan BIR XIL ko'rinishi kerak — do'konchi ikkala
 * ekranda ishlaydi va status rangi farq qilsa xato o'qiydi.
 */

// ── Status ─────────────────────────────────────────────────────────

export function StatusBadge({ status, pickedUpAt }: { status: OrderStatus; pickedUpAt?: string | null }) {
  const color = TONE_COLOR[statusTone(status, pickedUpAt)];

  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]} numberOfLines={1}>
        {statusLabel(status, pickedUpAt)}
      </Text>
    </View>
  );
}

/** Buyurtma kodi — mijoz do'konga aynan shuni aytadi. */
export function OrderCode({ code }: { code: string }) {
  return <Text style={styles.orderCode}>#{code}</Text>;
}

// ── Bosqich chizig'i ───────────────────────────────────────────────

/**
 * Buyurtma qo'ldan qo'lga o'tishini ko'rsatadi.
 *
 * Status matni yolg'iz yetarli emas: "COURIER_SEARCHING" foydalanuvchiga
 * jarayonning QAYSI QISMIDA turganini aytmaydi. Chiziq esa buni bir
 * qarashda beradi — nechta bosqich o'tildi, nechtasi qoldi.
 */
export function RelayStrip({ status, pickedUpAt }: { status: OrderStatus; pickedUpAt?: string | null }) {
  const cancelled = status === OrderStatus.CANCELLED;
  const active = cancelled ? 0 : activeSegment(status, pickedUpAt);

  return (
    <View style={styles.relay}>
      {RELAY_LABELS.map((label, index) => {
        const passed = index < active;
        const current = index === active - 1 && !cancelled;

        return (
          <View key={label} style={styles.relaySegment}>
            <View
              style={[
                styles.relayBar,
                passed && styles.relayBarPassed,
                current && styles.relayBarCurrent,
                cancelled && styles.relayBarCancelled,
              ]}
            />
            <Text style={[styles.relayLabel, passed && styles.relayLabelPassed]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

// ── Taymer ─────────────────────────────────────────────────────────

/**
 * Tasdiqlash muddati.
 *
 * Oxirgi daqiqada rang qizaradi — bu shunchaki bezak emas: do'konchi
 * ekranga qarab turmaydi va vaqt tugayotganini periferik ko'rish
 * bilan sezishi kerak.
 */
export function Countdown({ seconds }: { seconds: number }) {
  const urgent = seconds <= 60;

  return (
    <View style={[styles.countdown, urgent && styles.countdownUrgent]}>
      <Text style={[styles.countdownText, urgent && styles.countdownTextUrgent]}>
        {formatCountdown(seconds)}
      </Text>
    </View>
  );
}

// ── Summa taqsimoti ────────────────────────────────────────────────

/**
 * Mahsulot / yetkazish / jami — UCHALA qatori ham.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Nega yagona summa yetarli emas
 *
 *  "251 000 so'm" uchala rol uchun ham boshqa ma'noni bildiradi:
 *  mijoz qo'lida qancha pul tayyorlashini, do'kon mahsulot uchun
 *  qancha olishini, kuryer esa o'ziga nima qolishini bilishi kerak.
 *  Yagona raqamda bu farq yo'qoladi va odam har safar telefon qilib
 *  aniqlashtiradi.
 *
 *  Shu sababli taqsimot ROLGA QARAB o'zgarmaydi — uchalasi ham AYNI
 *  raqamlarni ko'radi. Aks holda nizoda kim nimani ko'rganini
 *  isbotlab bo'lmasdi. Mini App'da ham shunday (`shared.tsx`).
 * ══════════════════════════════════════════════════════════════════════
 */
export function MoneyBreakdown({ order }: { order: OrderDto }) {
  return (
    <View style={styles.money}>
      <MoneyRow icon="bag-handle-outline" label="Mahsulotlar" value={order.subtotalAmount} />
      <MoneyRow icon="bicycle-outline" label="Dastavka haqqi" value={order.deliveryFee} />
      <View style={styles.moneyDivider} />
      <MoneyRow icon="wallet-outline" label="Jami to'lov" value={order.totalAmount} emphasis />
    </View>
  );
}

function MoneyRow({
  icon,
  label,
  value,
  emphasis,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  const tint = emphasis ? Colors.brand : Colors.inkMuted;

  return (
    <View style={styles.moneyRow}>
      <View style={styles.moneyLabel}>
        <Ionicons name={icon} size={14} color={tint} />
        <Text style={[styles.moneyLabelText, emphasis && styles.moneyEmphasis]}>{label}:</Text>
      </View>
      <Text style={[styles.moneyValue, emphasis && styles.moneyEmphasis]}>
        {formatMoney(value)} so&apos;m
      </Text>
    </View>
  );
}

// ── Buyurtma kartasi ───────────────────────────────────────────────

export interface OrderCardProps {
  order: OrderDto;
  /** Serverdan kelgan taymer — faqat kutish bosqichida bo'ladi. */
  remainingSeconds?: number;
  onPress?: () => void;
  /** Kartaning tagida ko'rsatiladigan amal tugmalari. */
  children?: React.ReactNode;
}

export function OrderCard({ order, remainingSeconds, onPress, children }: OrderCardProps) {
  const showTimer = remainingSeconds !== undefined && remainingSeconds > 0;
  const hasAmount = Number(order.totalAmount) > 0;

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [styles.cardTop, pressed && onPress && styles.pressed]}>
        <View style={styles.cardHeader}>
          <OrderCode code={order.orderCode} />
          {showTimer ? <Countdown seconds={remainingSeconds} /> : null}
          <View style={styles.flex} />
          <StatusBadge status={order.status} pickedUpAt={order.pickedUpAt} />
        </View>

        <Text style={styles.storeName} numberOfLines={2}>
          {order.storeName}
        </Text>

        <RelayStrip status={order.status} pickedUpAt={order.pickedUpAt} />

        <View style={styles.cardMeta}>
          <Text style={styles.metaText}>{formatTime(order.createdAt)}</Text>
          {/*
            Summa faqat KIRITILGAN bo'lsa ko'rsatiladi. Do'kon uni
            keyinroq belgilaydi va nol summa "bepul" degan noto'g'ri
            taassurot qoldirardi.
          */}
          {hasAmount ? null : <Text style={styles.metaText}>Narx kelishilmoqda</Text>}
        </View>

        {hasAmount ? <MoneyBreakdown order={order} /> : null}

        {order.cancelReason ? (
          <Text style={styles.cancelReason} numberOfLines={2}>
            Sabab: {order.cancelReason}
          </Text>
        ) : null}
      </Pressable>

      {children ? <View style={styles.cardActions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  // Badge
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    maxWidth: 190,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: FontSize.caption,
    fontWeight: '600',
    flexShrink: 1,
  },

  orderCode: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  // Relay
  relay: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.md,
  },
  relaySegment: {
    flex: 1,
    gap: Spacing.xs,
  },
  relayBar: {
    height: 3,
    borderRadius: Radius.pill,
    backgroundColor: Colors.border,
  },
  relayBarPassed: {
    backgroundColor: Colors.brand,
  },
  relayBarCurrent: {
    backgroundColor: Colors.wait,
  },
  relayBarCancelled: {
    backgroundColor: Colors.border,
  },
  relayLabel: {
    color: Colors.inkFaint,
    fontSize: 10,
  },
  relayLabelPassed: {
    color: Colors.inkMuted,
  },

  // Countdown
  countdown: {
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  countdownUrgent: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  countdownText: {
    color: Colors.wait,
    fontSize: FontSize.caption,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  countdownTextUrgent: {
    color: Colors.stop,
  },

  // Card
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  cardTop: {
    padding: Spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  storeName: {
    color: Colors.ink,
    fontSize: FontSize.body,
    fontWeight: '600',
    marginTop: Spacing.sm,
  },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  metaText: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
  },

  // Summa taqsimoti
  money: {
    backgroundColor: Colors.surfaceSunken,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.sm,
  },
  moneyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  moneyLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexShrink: 1,
  },
  moneyLabelText: {
    color: Colors.inkMuted,
    fontSize: FontSize.label,
  },
  moneyValue: {
    color: Colors.ink,
    fontSize: FontSize.label,
    // Uch qator raqam ustma-ust turadi — bir xil kenglik bo'lmasa
    // ko'z ularni solishtira olmaydi.
    fontVariant: ['tabular-nums'],
  },
  moneyEmphasis: {
    color: Colors.brand,
    fontWeight: '700',
  },
  moneyDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  cancelReason: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    marginTop: Spacing.sm,
    lineHeight: 18,
  },
  cardActions: {
    borderTopColor: Colors.border,
    borderTopWidth: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
