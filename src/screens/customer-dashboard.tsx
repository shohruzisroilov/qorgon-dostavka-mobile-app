import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ACTIVE_ORDER_STATUSES, type OrderDto, type StoreDto } from '@/api/types';
import { OrderCard } from '@/components/order';
import { Sheet } from '@/components/sheet';
import { EmptyState } from '@/components/states';
import { DangerButton, Field, PrimaryButton, SecondaryButton } from '@/components/ui';
import { formatPhone } from '@/lib/format';
import { resolveImageUrl } from '@/lib/image-url';
import { canCustomerCancelOrder } from '@/lib/order-rules';
import { tapFeedback } from '@/realtime/alert';
import type { AppState, useOrderActions } from '@/state/use-app-state';
import { Colors, FontSize, Radius, Spacing } from '@/theme/tokens';

/**
 * Mijoz paneli.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  BU SAVAT EMAS.
 *
 *  Mijoz mahsulot tanlamaydi — u DO'KONNI tanlaydi va "aloqa so'rovi"
 *  yuboradi. Do'kon qo'ng'iroq qilib nima kerakligini so'raydi va
 *  summani keyin kiritadi.
 *
 *  Shuning uchun bu yerda narx, savat va miqdor yo'q. Bu ataylab:
 *  mahalladagi do'konlarning aksariyatida raqamlashtirilgan
 *  assortiment yo'q va uni talab qilish ularni tizimdan chiqarardi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function CustomerDashboard({
  app,
  actions,
  timers,
}: {
  app: AppState;
  actions: ReturnType<typeof useOrderActions>;
  /** Tasdiqlash taymerlari — ildizdagi soketdan keladi. */
  timers: Record<string, number>;
}) {
  const [cancelTarget, setCancelTarget] = useState<OrderDto | null>(null);

  /**
   * Mijozda bir vaqtda BITTA faol buyurtma bo'ladi.
   *
   * Bu server qoidasi (`MAX_CONCURRENT_ORDERS`), lekin uni ekranda
   * ham ko'rsatish kerak: aks holda mijoz ikkinchi do'konni bosadi,
   * "tugallanmagan buyurtma bor" xatosini oladi va nima uchunligini
   * tushunmaydi.
   */
  const activeOrder = app.orders.find((order) =>
    ACTIVE_ORDER_STATUSES.includes(order.status),
  );

  /**
   * Buyurtma berishdan oldin tasdiqlash so'raladi.
   *
   * Bexosdan bosilgan tugma do'konchini bekorga qo'ng'iroq qilishga
   * majbur qiladi va mijoz allaqachon "tugallanmagan buyurtma" bilan
   * qulflanadi (bir vaqtda bittadan ortiq bo'lmaydi).
   */
  const confirmAndOrder = (store: StoreDto) => {
    tapFeedback();

    Alert.alert(
      'Buyurtma berish',
      `«${store.name}» do'koniga aloqa so'rovi yuborilsinmi? Do'kon siz bilan bog'lanadi.`,
      [
        { text: 'Bekor qilish', style: 'cancel' },
        {
          text: 'Yuborish',
          onPress: () => void actions.createOrder({ storeId: store.id }),
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {activeOrder ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Jarayondagi buyurtma</Text>
          <OrderCard
            order={activeOrder}
            remainingSeconds={timers[activeOrder.id]}
            onPress={() => router.push(`/orders/${activeOrder.id}`)}>
            {activeOrder.storePhone ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void Linking.openURL(`tel:${activeOrder.storePhone}`).catch(() => undefined)
                }
                style={({ pressed }) => [styles.callStore, pressed && styles.pressed]}>
                <Text style={styles.callStoreLabel}>Do&apos;konga qo&apos;ng&apos;iroq</Text>
                <Text style={styles.callStorePhone} selectable>📞 {formatPhone(activeOrder.storePhone)}</Text>
              </Pressable>
            ) : null}

            {canCustomerCancelOrder(activeOrder) ? (
              <DangerButton
                label="Bekor qilish"
                disabled={actions.loading}
                onPress={() => setCancelTarget(activeOrder)}
              />
            ) : (
              // Tugmani shunchaki yashirish "nega yo'q?" degan savol
              // qoldiradi va mijoz administratorga qo'ng'iroq qiladi.
              <Text style={styles.cancelBlocked}>
                Do&apos;kon buyurtma summasini kiritdi. Bekor qilishni istasangiz
                do&apos;kon bilan bog&apos;laning.
              </Text>
            )}
          </OrderCard>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Mahallangizdagi do&apos;konlar</Text>

        {activeOrder && app.stores.length > 0 ? (
          <Text style={styles.blockedHint}>
            Yangi buyurtma berish uchun avval joriy buyurtmangiz yakunlansin.
          </Text>
        ) : null}

        {app.stores.length === 0 ? (
          <EmptyState
            icon="🏪"
            title="Do'kon topilmadi"
            description="Mahallangizda hali do'kon qo'shilmagan. Administrator qo'shgach shu yerda ko'rinadi."
          />
        ) : (
          app.stores.map((store) => (
            <StoreTile
              key={store.id}
              store={store}
              blocked={Boolean(activeOrder)}
              disabled={actions.loading}
              onPress={() => confirmAndOrder(store)}
            />
          ))
        )}

        {/*
          Keyingi sahifa skroll pastga tushganda O'ZI yuklanadi
          (`home.tsx` dagi `onScroll`). Bu indikator shuni bildiradi —
          usiz ro'yxat tugagandek ko'rinib, foydalanuvchi ortga qaytardi.
        */}
        {app.loadingMoreStores ? (
          <ActivityIndicator color={Colors.brand} style={styles.storesLoader} />
        ) : null}
      </View>

      <CancelSheet
        order={cancelTarget}
        loading={actions.loading}
        onClose={() => setCancelTarget(null)}
        onSubmit={(reason) => {
          const target = cancelTarget;
          setCancelTarget(null);
          if (target) void actions.cancelOrder(target.id, reason);
        }}
      />
    </View>
  );
}

// ── Do'kon plitkasi ────────────────────────────────────────────────

function StoreTile({
  store,
  blocked,
  disabled,
  onPress,
}: {
  store: StoreDto;
  /** Mijozda faol buyurtma bor — yangisini bera olmaydi. */
  blocked: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const closed = !store.isOpen;
  const inactive = closed || blocked || disabled;
  const logo = resolveImageUrl(store.imageUrl);

  const buttonLabel = blocked
    ? 'Joriy buyurtmangiz bor'
    : closed
    ? "Do'kon hozir yopiq"
    : 'Buyurtma berish';

  return (
    <View
      style={[
        styles.storeTile,
        closed && styles.storeTileClosed,
      ]}>
      <View style={styles.storeTileHeader}>
        <View style={styles.storeLogo}>
          {logo ? (
            <Image source={{ uri: logo }} style={styles.storeLogoImage} resizeMode="cover" />
          ) : (
            <Text style={styles.storeLogoFallback}>🏪</Text>
          )}
        </View>

        <View style={styles.flex}>
          <View style={styles.storeTitleRow}>
            <Text style={styles.storeName} numberOfLines={2}>
              {store.name}
            </Text>
            <View style={[styles.storeStatus, closed ? styles.storeClosed : styles.storeOpen]}>
              <Text style={[styles.storeStatusText, { color: closed ? Colors.inkFaint : Colors.done }]}>
                {closed ? 'Yopiq' : 'Ochiq'}
              </Text>
            </View>
          </View>

          {store.category ? (
            <Text style={styles.storeCategory} numberOfLines={1}>
              {store.category}
            </Text>
          ) : null}
          {store.address ? (
            <Text style={styles.storeAddress} numberOfLines={1}>
              {store.address}
            </Text>
          ) : null}
        </View>
      </View>

      {inactive ? (
        <SecondaryButton label={buttonLabel} disabled onPress={() => {}} />
      ) : (
        <PrimaryButton label={buttonLabel} disabled={disabled} onPress={onPress} />
      )}
    </View>
  );
}

// ── Bekor qilish oynasi ────────────────────────────────────────────

/**
 * Sabab MAJBURIY EMAS.
 *
 * Mijoz "fikrim o'zgardi" deb yozishga majbur bo'lmasligi kerak —
 * bu uni bekor qilishdan qaytarmaydi, faqat g'ashiga tegadi. Lekin
 * yozilgan sabab do'konchiga foydali, shuning uchun maydon bor.
 */
function CancelSheet({
  order,
  loading,
  onClose,
  onSubmit,
}: {
  order: OrderDto | null;
  loading: boolean;
  onClose: () => void;
  onSubmit: (reason?: string) => void;
}) {
  const [reason, setReason] = useState('');

  const presets = [
    'Fikrimdan qaytdim',
    'Boshqa narsa buyurtma qilmoqchiman',
    'Manzilda xatolik ketgan',
    'Uzoq vaqt kutib qoldim',
  ];

  return (
    <Sheet
      visible={order !== null}
      title="Buyurtmani bekor qilish"
      subtitle={order ? `Kod: #${order.orderCode} · ${order.storeName}` : undefined}
      onClose={onClose}>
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
        label="Yoki sababni yozing (ixtiyoriy)"
        placeholder="Masalan: kerak emas bo'lib qoldi"
        value={reason}
        multiline
        maxLength={200}
        editable={!loading}
        onChangeText={setReason}
      />

      <DangerButton
        label="Ha, bekor qilinsin"
        loading={loading}
        onPress={() => {
          const trimmed = reason.trim();
          setReason('');
          onSubmit(trimmed || undefined);
        }}
      />
      <SecondaryButton label="Yo'q, qolsin" onPress={onClose} />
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
  storeTile: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  storeTileClosed: {
    opacity: 0.6,
  },
  storeTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  storeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  storeLogo: {
    width: 48,
    height: 48,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeLogoImage: {
    width: '100%',
    height: '100%',
  },
  storeLogoFallback: {
    fontSize: 22,
  },
  blockedHint: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    lineHeight: 18,
  },
  storesLoader: {
    paddingVertical: Spacing.md,
  },
  cancelBlocked: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    lineHeight: 18,
  },
  callStore: {
    backgroundColor: 'rgba(30, 136, 229, 0.12)',
    borderColor: 'rgba(30, 136, 229, 0.3)',
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  callStoreLabel: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    fontWeight: '600',
  },
  callStorePhone: {
    color: Colors.brand,
    fontSize: FontSize.body,
    fontWeight: '700',
    marginTop: 4,
  },
  storeName: {
    color: Colors.ink,
    fontSize: FontSize.body,
    fontWeight: '600',
    flex: 1,
  },
  storeCategory: {
    color: Colors.inkMuted,
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  storeAddress: {
    color: Colors.inkFaint,
    fontSize: FontSize.caption,
    marginTop: 2,
  },
  storeStatus: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    flexShrink: 0,
  },
  storeOpen: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  storeClosed: {
    backgroundColor: Colors.surfaceRaised,
  },
  storeStatusText: {
    fontSize: FontSize.caption,
    fontWeight: '600',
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
