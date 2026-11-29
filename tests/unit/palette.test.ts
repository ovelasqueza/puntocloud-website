import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  backdropColor,
  backdrops,
  colorTokens,
  contrastPairs,
  contrastRatio,
  cssVarName,
  glowStrength,
  hexToRgb,
  markerStrength,
  minContrast,
  mixHex,
  palette,
  type ThemeMode,
} from '../../src/styles/palette';

const globalCss = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8');
const modes: ThemeMode[] = ['light', 'dark'];

/** Valor declarado en global.css para una variable CSS (primera aparición). */
function declaredValue(name: string): string | undefined {
  const escaped = name.replace(/[-]/g, '\\-');
  return new RegExp(`${escaped}\\s*:\\s*([^;]+);`).exec(globalCss)?.[1]?.trim();
}

describe('contrastRatio', () => {
  it('da 21:1 entre blanco y negro y 1:1 entre colores iguales', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#1a56f0', '#1a56f0')).toBe(1);
  });

  it('coincide con un valor de referencia de WCAG (#767676 sobre blanco ≈ 4,54:1)', () => {
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it('rechaza colores que no son hexadecimales', () => {
    expect(() => hexToRgb('rgb(0 0 0)')).toThrow(/inválido/);
  });
});

describe('paleta de la marca', () => {
  it('define todos los tokens en ambos modos con colores hexadecimales', () => {
    for (const mode of modes) {
      for (const token of colorTokens) {
        expect(palette[mode][token], `${mode}/${token}`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it.each(modes)('cumple el contraste mínimo de WCAG AA en modo %s', (mode) => {
    const fallos = contrastPairs
      .map((par) => ({
        ...par,
        ratio: contrastRatio(palette[mode][par.foreground], palette[mode][par.background]),
      }))
      .filter(({ ratio, kind }) => ratio < minContrast[kind])
      .map(({ foreground, background, ratio }) => `${foreground}/${background}: ${ratio.toFixed(2)}`);
    expect(fallos).toEqual([]);
  });
});

describe('global.css', () => {
  it('replica los valores crudos de palette.ts', () => {
    for (const mode of modes) {
      for (const token of colorTokens) {
        const name = cssVarName(token, mode);
        expect(declaredValue(name), name).toBe(palette[mode][token]);
      }
    }
  });

  it('resuelve cada token con light-dark() y lo mapea en el tema de Tailwind', () => {
    for (const token of colorTokens) {
      expect(globalCss).toContain(
        `${cssVarName(token)}: light-dark(var(${cssVarName(token, 'light')}), var(${cssVarName(token, 'dark')}));`,
      );
      expect(globalCss).toContain(`--color-${token}: var(${cssVarName(token)});`);
    }
  });

  it('sigue el meta color-scheme, incluye colores forzados y el área táctil de 44 px', () => {
    // Claro por defecto: la base NO sigue la preferencia del SO.
    expect(globalCss).not.toContain('color-scheme: light dark;');
    expect(globalCss).not.toContain('prefers-color-scheme');
    expect(globalCss).toMatch(/--pc-touch-target: 44px;[\s\S]*color-scheme: light;/);
    expect(globalCss).toContain('meta[name="color-scheme"][content="dark"]');
    expect(globalCss).not.toContain('meta[name="color-scheme"][content="light"]');
    expect(globalCss).toContain('@media (forced-colors: active)');
    expect(globalCss).toContain('--pc-touch-target: 44px;');
    expect(globalCss).toMatch(/:focus-visible\s*\{\s*outline: var\(--pc-focus-width\) solid var\(--pc-focus\);/);
  });
});

describe('degradados y resplandores', () => {
  it('declara las intensidades de resplandor de palette.ts (claro en :root, oscuro bajo el meta dark)', () => {
    for (const [nivel, porcentaje] of Object.entries(glowStrength.light)) {
      expect(declaredValue(`--pc-glow-${nivel}`), `light/${nivel}`).toBe(`${porcentaje}%`);
    }
    const bloqueOscuro = /color-scheme: dark;([^}]*)\}/.exec(globalCss)?.[1] ?? '';
    for (const [nivel, porcentaje] of Object.entries(glowStrength.dark)) {
      expect(bloqueOscuro, `dark/${nivel}`).toContain(`--pc-glow-${nivel}: ${porcentaje}%;`);
    }
  });
  it('el marcador de texto (.pc-mark) deja el texto fg legible sobre cada fondo (4,5:1)', () => {
    expect(declaredValue('--pc-mark')).toBe(`${markerStrength}%`);
    for (const mode of modes) {
      for (const base of ['canvas', 'surface', 'surface-alt'] as const) {
        const marcador = mixHex(palette[mode].accent, palette[mode][base], markerStrength);
        expect(contrastRatio(palette[mode].fg, marcador), `/`).toBeGreaterThanOrEqual(minContrast.text);
      }
    }
  });

  it('define los tokens de degradado y los anula en colores forzados', () => {
    for (const nombre of ['brand', 'tint', 'band', 'border', 'edge', 'ambient']) {
      expect(globalCss, nombre).toContain(`--pc-grad-${nombre}:`);
      expect(globalCss, nombre).toMatch(new RegExp(`forced-colors: active\\)[\\s\\S]*--pc-grad-${nombre}: none;`));
    }
  });

  it.each(modes)('el texto cumple su contraste mínimo sobre el peor caso de cada fondo con degradado (%s)', (mode) => {
    const fallos: string[] = [];
    for (const fondo of backdrops) {
      const apilado = backdropColor(mode, fondo);
      for (const { token, kind, scope } of fondo.text) {
        // `stack`: todas las capas superpuestas. `single`: cada capa por separado.
        const colores =
          scope === 'stack' ? [apilado] : fondo.layers.map((capa) => backdropColor(mode, fondo, [capa]));
        for (const color of colores) {
          const ratio = contrastRatio(palette[mode][token], color);
          if (ratio < minContrast[kind]) fallos.push(`${fondo.id}/${token} (${kind}, ${scope}): ${ratio.toFixed(2)} sobre ${color}`);
        }
      }
    }
    expect(fallos).toEqual([]);
  });
  it.each(modes)('el texto sobre el degradado de marca cumple 4,5:1 en toda su extensión (%s)', (mode) => {
    const { primary, accent } = palette[mode];
    const onPrimary = palette[mode]['on-primary'];
    for (const paso of [0, 25, 50, 75, 100]) {
      const fondo = mixHex(accent, primary, paso);
      expect(contrastRatio(onPrimary, fondo), `${mode} ${paso}% ${fondo}`).toBeGreaterThanOrEqual(minContrast.text);
    }
  });

  it('ningún degradado de fondo de src/ supera la intensidad máxima de resplandor', () => {
    const maximo = Math.max(glowStrength.light.strong, glowStrength.dark.strong);
    const excesos: string[] = [];
    for (const archivo of sourceFiles(fileURLToPath(new URL('../../src', import.meta.url)))) {
      readFileSync(archivo, 'utf8')
        .split(/\r?\n/)
        .forEach((linea, i) => {
          // Los bordes degradados (mezcla con --pc-border) no son fondo de texto.
          if (!/(radial|linear)-gradient/.test(linea) || linea.includes('var(--pc-border')) return;
          for (const m of linea.matchAll(/var\(--pc-(?:primary|accent|secondary)\)\s+(\d+)%/g)) {
            if (Number(m[1]) > maximo) excesos.push(`${archivo}:${i + 1} (${m[1]}%)`);
          }
        });
    }
    expect(excesos).toEqual([]);
  });
});

/** Archivos `.astro` y `.css` bajo `src/`. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return sourceFiles(ruta);
    return /\.(astro|css)$/.test(nombre) ? [ruta] : [];
  });
}
