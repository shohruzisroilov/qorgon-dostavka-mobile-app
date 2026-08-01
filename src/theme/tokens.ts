/**
 * Dizayn tokenlari.
 *
 * Qiymatlar Mini App'ning `@qorgon/design` paketidan ko'chirilgan
 * (`tokens.css`) — ikkala ilova bir xil ko'rinishi uchun. Ular QO'LDA
 * sinxronlanadi: ilova monorepo'dan mustaqil turadi va CSS o'zgaruvchilarini
 * React Native baribir o'qiy olmasdi.
 *
 * Mini App qat'iy qorong'i rejimda ishlaydi — bu yerda ham shunday.
 * Yorug' tema yo'q: yetkazib berish ilovasi ko'pincha kechqurun va
 * ko'chada ishlatiladi.
 */

export const Colors = {
  /** Asosiy brend rangi — harakat tugmalari, faol holatlar. */
  brand: '#1e88e5',
  brandSolid: '#1565c0',
  brandContrast: '#ffffff',

  /** Matn. */
  ink: '#f8fafc',
  inkMuted: '#94a3b8',
  inkFaint: '#7a8699',

  /** Fonlar — eng chuqurdan eng yuqoriga. */
  surfaceSunken: '#090a0f',
  surface: '#12151e',
  surfaceRaised: '#181c28',

  border: '#232838',
  borderStrong: '#343c54',

  /** Holat ranglari. */
  wait: '#fbbf24',
  done: '#10b981',
  stop: '#ef4444',
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const FontSize = {
  displayLg: 30,
  displayMd: 24,
  title: 19,
  body: 16,
  label: 14,
  caption: 13,
} as const;
