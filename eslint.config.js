// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    files: ['src/api/types.ts'],
    rules: {
      /**
       * `export const RoleName = {...} as const` + `export type RoleName`
       * — ataylab tanlangan naqsh, xato emas.
       *
       * TypeScript qiymat va tip nomlarini ALOHIDA fazoda saqlaydi,
       * shuning uchun bitta nom ikkalasi ham bo'la oladi. Bu `enum`
       * o'rniga ishlatiladi: `enum` runtime'da qo'shimcha obyekt
       * yaratadi va `isolatedModules` bilan muammo beradi.
       *
       * Backend ham (`@qorgon/types`) aynan shu naqshni ishlatadi —
       * kontrakt ikki tomonda bir xil ko'rinishi uchun shu yerda ham
       * saqlanadi.
       */
      '@typescript-eslint/no-redeclare': 'off',
    },
  },
]);
