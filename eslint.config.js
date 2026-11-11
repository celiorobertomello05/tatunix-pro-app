// ESLint: regras recomendadas do Expo. Edge functions (Deno), scripts e testes Node ficam de fora.
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  { ignores: ["dist/*", ".expo/*", "supabase/functions/**", "tests/**", "scripts/**"] },
]);
