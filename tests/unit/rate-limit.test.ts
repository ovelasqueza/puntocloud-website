import { describe, expect, it } from 'vitest';
import {
  checkLeadRateLimit,
  clientIpFromHeaders,
  rateLimitKey,
  type BurstLimiter,
  type RateLimitKV,
} from '../../src/server/rate-limit';

/** KV en memoria que registra el último TTL de cada escritura. */
function memoryKV() {
  const store = new Map<string, string>();
  const ttls: number[] = [];
  const kv: RateLimitKV = {
    async get(key) {
      return store.get(key) ?? null;
    },
    async put(key, value, options) {
      store.set(key, value);
      ttls.push(options?.expirationTtl ?? -1);
    },
  };
  return { kv, store, ttls };
}

const IP = '203.0.113.7';
const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);

describe('checkLeadRateLimit', () => {
  it('acepta cinco envíos y rechaza el sexto con 429 de ventana', async () => {
    const { kv, store } = memoryKV();
    const deps = { kv, now: () => T0 };
    for (let i = 0; i < 5; i++) {
      expect(await checkLeadRateLimit(IP, deps)).toEqual({ allowed: true });
    }
    const sixth = await checkLeadRateLimit(IP, deps);
    expect(sixth).toMatchObject({ allowed: false, reason: 'window', retryAfterSeconds: 600 });
    expect(JSON.parse(store.get('rl:lead:203.0.113.7')!)).toEqual({ count: 5, windowStart: T0 });
  });

  it('cuenta cada IP por separado', async () => {
    const { kv } = memoryKV();
    const deps = { kv, now: () => T0 };
    for (let i = 0; i < 5; i++) await checkLeadRateLimit(IP, deps);
    expect(await checkLeadRateLimit('198.51.100.1', deps)).toEqual({ allowed: true });
  });

  it('abre una ventana nueva a los 600 s aunque la clave siga en KV', async () => {
    const { kv } = memoryKV();
    let now = T0;
    const deps = { kv, now: () => now };
    for (let i = 0; i < 5; i++) await checkLeadRateLimit(IP, deps);
    now = T0 + 599_000;
    expect((await checkLeadRateLimit(IP, deps)).allowed).toBe(false);
    now = T0 + 600_000;
    expect(await checkLeadRateLimit(IP, deps)).toEqual({ allowed: true });
  });

  it('usa el tiempo restante como TTL, con el mínimo de 60 s de KV', async () => {
    const { kv, ttls } = memoryKV();
    let now = T0;
    const deps = { kv, now: () => now };
    await checkLeadRateLimit(IP, deps);
    now = T0 + 300_000;
    await checkLeadRateLimit(IP, deps);
    now = T0 + 590_000;
    await checkLeadRateLimit(IP, deps);
    expect(ttls).toEqual([600, 300, 60]);
  });

  it('trata un valor corrupto como ventana nueva', async () => {
    const { kv, store } = memoryKV();
    store.set(rateLimitKey(IP), 'no-es-json');
    expect(await checkLeadRateLimit(IP, { kv, now: () => T0 })).toEqual({ allowed: true });
    expect(JSON.parse(store.get(rateLimitKey(IP))!)).toEqual({ count: 1, windowStart: T0 });
  });

  it('rechaza por ráfaga sin tocar KV cuando el binding nativo lo indica', async () => {
    const { kv, store } = memoryKV();
    const keys: string[] = [];
    const burstLimiter: BurstLimiter = {
      async limit({ key }) {
        keys.push(key);
        return { success: false };
      },
    };
    const result = await checkLeadRateLimit(IP, { kv, burstLimiter, now: () => T0 });
    expect(result).toMatchObject({ allowed: false, reason: 'burst' });
    expect(keys).toEqual(['rl:lead:203.0.113.7']);
    expect(store.size).toBe(0);
  });

  it('falla abierto y registra el error sin la IP si KV o el binding fallan', async () => {
    const logs: string[] = [];
    const brokenKV: RateLimitKV = {
      async get() {
        throw new TypeError('KV no disponible');
      },
      async put() {},
    };
    const brokenLimiter: BurstLimiter = {
      async limit() {
        throw new Error('binding');
      },
    };
    const result = await checkLeadRateLimit(IP, {
      kv: brokenKV,
      burstLimiter: brokenLimiter,
      logError: (m) => logs.push(m),
    });
    expect(result).toEqual({ allowed: true });
    expect(logs).toHaveLength(2);
    expect(logs.join('\n')).not.toContain(IP);
  });
});

describe('clientIpFromHeaders', () => {
  it('lee CF-Connecting-IP y usa "unknown" si falta', () => {
    expect(clientIpFromHeaders(new Headers({ 'CF-Connecting-IP': ' 2001:DB8::1 ' }))).toBe('2001:DB8::1');
    expect(clientIpFromHeaders(new Headers())).toBe('unknown');
    expect(rateLimitKey('2001:DB8::1')).toBe('rl:lead:2001:db8::1');
  });
});
