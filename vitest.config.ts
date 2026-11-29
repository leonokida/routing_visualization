import { defineConfig } from 'vitest/config'

// Config de testes (não interfere no build do produto).
// Os testes das Fases 1–4 são lógica pura (sem React); ambiente node.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
