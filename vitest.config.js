import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['backend/tests/**/*.test.js'],
    setupFiles: ['./backend/tests/vitest.setup.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['backend/src/**/*.js'],
      exclude: ['backend/src/data/**', 'backend/src/routes/events.js'],
    },
  },
})
