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

export function StatusBadge({ status }: { status: OrderStatus }) {
  const color = TONE_COLOR[statusTone(status)];

  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]} numberOfLines={1}>
        {statusLabel(status)}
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
export function RelayStrip({ status }: { status: OrderStatus }) {
  const cancelled = status === OrderStatus.CANCELLED;
  const active = cancelled ? 0 : activeSegment(status);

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
          <StatusBadge status={order.status} />
        </View>

        <Text style={styles.storeName} numberOfLines={2}>
          {order.storeName}
        </Text>

        <RelayStrip status={order.status} />

        <View style={styles.cardMeta}>
          <Text style={styles.metaText}>{formatTime(order.createdAt)}</Text>
          {/*
            Summa faqat KIRITILGAN bo'lsa ko'rsatiladi. Do'kon uni
            keyinroq belgilaydi va nol summa "bepul" degan noto'g'ri
            taassurot qoldirardi.
          */}
          {hasAmount ? (
            <Text style={styles.metaAmount}>{formatMoney(order.totalAmount)} so&apos;m</Text>
          ) : (
            <Text style={styles.metaText}>Narx kelishilmoqda</Text>
          )}
        </View>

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
  metaAmount: {
    color: Colors.ink,
    fontSize: FontSize.label,
    fontWeight: '600',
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
