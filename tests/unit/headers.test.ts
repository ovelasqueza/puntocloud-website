import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Req. 26.1, 26.2, 25.4: cabeceras de seguridad y redirecciones de ruta.

function parseHeaders(text: string): Map<string, Map<string, string>> {
  const rules = new Map<string, Map<string, string>>();
  let current: Map<string, string> | null = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (!/^\s/.test(raw)) {
      current = new Map();
      rules.set(raw.trim(), current);
    } else if (current) {
      const i = raw.indexOf(':');
      current.set(raw.slice(0, i).trim().toLowerCase(), raw.slice(i + 1).trim());
    }
  }
  return rules;
}

const headers = parseHeaders(readFileSync('public/_headers', 'utf8'));
const all = headers.get('/*')!;

describe('public/_headers', () => {
  it('declara las cabeceras de seguridad requeridas', () => {
    for (const name of [
      'strict-transport-security',
      'content-security-policy',
      'x-content-type-options',
      'referrer-policy',
      'permissions-policy',
    ]) {
      expect(all.has(name), name).toBe(true);
    }
    expect(all.get('x-content-type-options')).toBe('nosniff');
    expect(all.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });

  it('limita la CSP a orígenes propios y a Turnstile', () => {
    const csp = all.get('content-security-policy')!;
    const directives = new Map(
      csp.split(';').map((d) => {
        const [name, ...values] = d.trim().split(/\s+/);
        return [name, values] as const;
      }),
    );
    expect(directives.get('default-src')).toEqual(["'self'"]);
    expect(directives.get('script-src')).toContain('https://challenges.cloudflare.com');
    expect(directives.get('frame-src')).toEqual(['https://challenges.cloudflare.com']);
    expect(directives.get('connect-src')).toContain("'self'");
    expect(directives.get('frame-ancestors')).toEqual(["'none'"]);
    expect(directives.get('object-src')).toEqual(["'none'"]);
    expect(csp).not.toMatch(/\*(?!\.)/);
  });

  it('no define Cache-Control en /* (evita mezclar con /_astro/* inmutable)', () => {
    expect(all.has('cache-control')).toBe(false);
  });

  it('cachea las fuentes de forma inmutable', () => {
    expect(headers.get('/fonts/*')?.get('cache-control')).toContain('immutable');
  });
});

describe('public/_redirects', () => {
  const rules = readFileSync('public/_redirects', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('#'))
    .map((l) => l.trim().split(/\s+/));

  it('redirige con 301 los niveles intermedios sin página', () => {
    // Blog oculto: sin regla `/blog/categoria` (ver src/config/site.ts).
    expect(rules.find((r) => r[0] === '/blog/categoria')).toBeUndefined();
    expect(rules.find((r) => r[0] === '/legal')?.[2]).toBe('301');
  });
});
