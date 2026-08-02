import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

/**
 * Ogohlantirish: ovoz va tebranish.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  NEGA OVOZ MUHIM
 *
 *  Do'konchi kassada, kuryer yo'lda — ikkalasi ham ekranga qarab
 *  o'tirmaydi. Yangi buyurtmaning tasdiqlash muddati cheklangan,
 *  ya'ni sezilmagan xabar yo'qotilgan buyurtma degani.
 *
 *  Mini App'da bu Web Audio API bilan tonlar generatsiya qilib
 *  qilingan edi. React Native'da bunday API yo'q, shuning uchun
 *  Mini App'ning O'ZIDAGI chime fayli ishlatiladi — ikkala ilovada
 *  bir xil ovoz eshitiladi va foydalanuvchi uni tanib oladi.
 * ══════════════════════════════════════════════════════════════════════
 */

export type AlertKind = 'new-order' | 'info';

/**
 * Player BIR MARTA yaratiladi va qayta ishlatiladi.
 *
 * Har chaqiruvda yangisini yaratish faylni qaytadan dekodlashni
 * anglatardi — birinchi ovoz kechikardi, aynan eng muhim paytda.
 */
let player: AudioPlayer | null = null;
let audioModeReady = false;

async function ensurePlayer(): Promise<AudioPlayer | null> {
  if (player) return player;

  try {
    if (!audioModeReady) {
      // `playsInSilentMode` — iOS'da telefon "jim" rejimda bo'lsa ham
      // ovoz chiqsin. Bu ataylab: bu bildirishnoma emas, ish signali.
      //
      // `mixWithOthers` — musiqa yoki navigatsiya ovozini TO'XTATMAYMIZ.
      // Kuryer yo'l ko'rsatkichini eshitib turadi; chime uning ustidan
      // qisqa chalinsa yetarli, uni uzib qo'yish esa xavfli bo'lardi.
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      });
      audioModeReady = true;
    }

    // Nisbiy yo'l ATAYLAB: `@/` taxallusi Metro'da ham ishlaydi, lekin
    // asset'lar uchun uni tekshirish qiyin — bundler xatosi faqat ish
    // vaqtida, ovoz kerak bo'lgan paytda ko'rinardi.
    player = createAudioPlayer(require('../../assets/sounds/order_alert.mp3'));
    return player;
  } catch {
    // Ovoz — qo'shimcha kanal, yagona emas: ekranda banner va
    // tebranish baribir bo'ladi. Shuning uchun xato yutiladi.
    return null;
  }
}

/**
 * Ogohlantirish beradi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  OVOZ FAQAT YANGI BUYURTMADA.
 *
 *  Ovoz — "hoziroq ish bor" degan chaqiriq: do'konchi tasdiqlashi,
 *  kuryer taklifni olishi kerak va muddat ketmoqda. Bekor qilish,
 *  rad etish, muddat tugashi kabi hodisalar esa XABAR: ular javob
 *  talab qilmaydi.
 *
 *  Ilgari ikkalasi ham bir xil chalinardi va do'konchi har signalda
 *  telefonga qarashga majbur bo'lardi — natijada ovozning ma'nosi
 *  yo'qolib, haqiqiy buyurtma ham e'tibordan chetda qolardi.
 *
 *  Xabar hodisalarida yengil tebranish qoladi: u shovqin qilmaydi,
 *  lekin ekranga qaramay turgan odamga banner chiqqanini bildiradi.
 * ══════════════════════════════════════════════════════════════════════
 *
 * `await` qilinmaydi: chaqiruvchi hodisani qayta ishlashda davom
 * etishi kerak, ovoz esa o'z vaqtida keladi.
 */
export function playAlert(kind: AlertKind): void {
  if (kind === 'new-order') {
    void (async () => {
      const instance = await ensurePlayer();
      if (!instance) return;

      try {
        // Ketma-ket kelgan buyurtmalarda ovoz boshidan chalinishi kerak —
        // aks holda ikkinchisi tugagan joyidan "davom etib" jim qolardi.
        await instance.seekTo(0);
        instance.play();
      } catch {
        // Ovoz chalinmadi — ekrandagi banner o'z ishini qiladi.
      }
    })();
  }

  void vibrate(kind);
}

/**
 * Javob berilmaguncha UZLUKSIZ jiringlaydi.
 *
 * ══════════════════════════════════════════════════════════════════════
 *  Nega taymer emas, `loop`
 *
 *  Ilgari ovoz har 4,5 soniyada qayta ishga tushirilardi. Ovoz fayli
 *  bir soniyalik bo'lganda bu yetarli edi, lekin oralarda jimlik
 *  qolardi va telefon "jiringlayotgan" emas, "bildirishnoma
 *  berayotgan" kabi eshitilardi.
 *
 *  `loop` esa faylni uzluksiz qaytaradi — telefon qo'ng'iroq kabi
 *  jiringlaydi va buyurtma qabul qilingan zahoti to'xtaydi.
 * ══════════════════════════════════════════════════════════════════════
 */
export function startRinging(): void {
  void (async () => {
    const instance = await ensurePlayer();
    if (!instance) return;

    try {
      instance.loop = true;
      await instance.seekTo(0);
      instance.play();
    } catch {
      // Ovoz chalinmadi — banner va tebranish o'z ishini qiladi.
    }
  })();
}

/** Jiringlashni to'xtatadi — buyurtma qabul qilindi yoki ilova fonga o'tdi. */
export function stopRinging(): void {
  void (async () => {
    const instance = await ensurePlayer();
    if (!instance) return;

    try {
      instance.loop = false;
      instance.pause();
      await instance.seekTo(0);
    } catch {
      // Player allaqachon yo'q qilingan bo'lishi mumkin.
    }
  })();
}

/**
 * Tebranish.
 *
 * Ovozdan KO'RA ishonchli: telefon cho'ntakda va jim rejimda bo'lsa
 * ham seziladi. Yangi buyurtma uchun kuchliroq naqsh ishlatiladi —
 * u qolgan hodisalardan ajralib turishi kerak.
 */
async function vibrate(kind: AlertKind): Promise<void> {
  try {
    if (kind === 'new-order') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Qurilmada tebranish motori yo'q yoki o'chirilgan.
  }
}

/** Tugma bosilganda — yengil javob. */
export function tapFeedback(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** Amal muvaffaqiyatli yakunlandi. */
export function successFeedback(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** Amal rad etildi yoki xato. */
export function warningFeedback(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
}
