/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// Usa la configuración de Vite de Astro para que las pruebas puedan importar
// módulos de `src/` y renderizar componentes `.astro` con la Container API.
export default getViteConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/properties/**/*.test.ts'],
    environment: 'node',
    // Permite ejecutar `npm test` antes de que existan pruebas.
    passWithNoTests: true,
    // Las pruebas de propiedades (fast-check, numRuns ≥ 100) pueden tardar más.
    testTimeout: 30_000,
  },
});
