# Qo'rg'on Dostavka — mobil ilova

Telegram Mini App'ning native ko'rinishi. Expo (SDK 57) + React Native + expo-router.

## Mavjud loyihadan mustaqil

Ilova `qorgon-dostavka` monorepo'siga **bog'lanmagan**: alohida `package.json`,
alohida `node_modules`, workspace havolasi yo'q.

Buning narxi — API kontrakti [`src/api/types.ts`](src/api/types.ts) da qo'lda
takrorlanadi. Backend `AuthSessionDto` yoki `DeviceAuthStatus` ni o'zgartirsa,
u yerda ham yangilash kerak. Fayl boshida shu haqda ogohlantirish bor.

## Ishga tushirish

```bash
npm install
npm start
```

Keyin telefonda **Expo Go** ilovasi bilan QR kodni skanerlang, yoki
`a` bosib Android emulyatorda oching.

Ilova **production API** ga ulanadi: `https://api.qorgondastavka.uz/api/v1`.
Manzil [`src/api/config.ts`](src/api/config.ts) da — `.env` fayli yo'q va
kerak emas.

Ya'ni kirganingizda **haqiqiy hisobingiz** bilan kirasiz va haqiqiy
ma'lumotlarni ko'rasiz.

> iOS: macOS kerak. Linux/Windows'da faqat Expo Go orqali sinash mumkin,
> haqiqiy build esa EAS Build orqali.

## Buyruqlar

| Buyruq | Vazifasi |
|---|---|
| `npm start` | Dev server |
| `npm run android` | Android emulyator/qurilma |
| `npm run typecheck` | TypeScript tekshiruvi |
| `npm run lint` | ESLint |

## Auth qanday ishlaydi

Native ilovada Telegram `initData` **yo'q** — u faqat Telegram WebView
ichida mavjud. Shuning uchun kimlik Telegram botining o'zidan olinadi:

```
1. Ilova  → POST /auth/device/start
            ← nonce (oshkora) + pollSecret (qurilmada qoladi) + deep-link

2. Ilova  → Telegram ochiladi: t.me/<bot>?start=auth_<nonce>

3. User   → "Start" bosadi
   Bot    → tasdiqlash savolini yuboradi:  ✅ Ha, bu men  /  ❌ Bu men emas

4. User   → "Ha, bu men"
   Ilova  → POST /auth/device/poll  →  CONFIRMED + sessiya
```

**Nega tasdiqlash bosqichi bor.** `/start` ning o'zi sessiya bermaydi.
Aks holda hujumchi o'z qurilmasida so'rov ochib, deep-link'ni qurbonga
begona bahona bilan yuborardi ("bonusni olish uchun bosing") — qurbon
Start bosishi bilan hujumchining qurilmasi uning hisobiga kirib olardi.

**Nega ikkita sir.** `nonce` deep-link ichida ketadi va oshkora joylardan
o'tadi (chat tarixi, clipboard). `pollSecret` esa qurilmadan chiqmaydi —
havolani ko'rgan odam sessiyani ololmaydi.

## Tuzilma

```
src/
├── api/
│   ├── types.ts        Backend kontrakti (qo'lda sinxronlanadi)
│   ├── config.ts       API manzili, timeout
│   ├── http.ts         Xom fetch, ApiError, envelope
│   ├── client.ts       Autentifikatsiyalangan so'rovlar + 401 refresh
│   └── auth.ts         Auth endpoint'lari
├── auth/
│   ├── secure-storage.ts   SecureStore (web'da localStorage)
│   ├── session-store.ts    Tokenlarga egalik, refresh, saqlash
│   ├── use-session.ts      React bog'lanishi + signOut
│   └── use-device-login.ts Login oqimi (start → deep-link → poll)
├── theme/tokens.ts     Mini App palitrasidan ko'chirilgan
└── app/
    ├── _layout.tsx     Splash + Stack
    ├── index.tsx       Auth darvozasi
    ├── login.tsx       Kirish ekrani
    └── home.tsx        VAQTINCHALIK — sessiyani ko'rsatadi
```

Qatlamlar bir tomonlama: `http` → `session-store` → `client`. Aylanma
bog'liqlik yo'q.

## Keyingi bosqich

`home.tsx` — vaqtinchalik ekran. Uning o'rniga rol dashboardlari keladi:
mijoz, do'kon egasi va kuryer uchun alohida.
