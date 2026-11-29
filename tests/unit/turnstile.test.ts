import { describe, expect, it } from 'vitest';
import {
  TURNSTILE_SITEVERIFY_URL,
  TURNSTILE_TOKEN_MAX_LENGTH,
  verifyTurnstile,
  type FetchLike,
} from '../../src/server/turnstile';

const SECRET = 'test-secret';
const TOKEN = 'token-abc';
const IP = '203.0.113.7';

/** `fetch` que registra las llamadas y responde con `body` (JSON) y `status`. */
function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, init });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };
  return { fetch, calls };
}

function collectLogs() {
  const logs: string[] = [];
  return { logs, logError: (m: string) => logs.push(m) };
}

describe('verifyTurnstile', () => {
  it('envía secret, response y remoteip a siteverify y acepta success: true', async () => {
    const { fetch, calls } = fakeFetch({ success: true, hostname: 'puntocloud.com.co', action: 'lead' });
    const result = await verifyTurnstile(TOKEN, { secret: SECRET, remoteIp: IP, fetch });

    expect(result).toEqual({ success: true, hostname: 'puntocloud.com.co', action: 'lead' });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(TURNSTILE_SITEVERIFY_URL);
    expect(calls[0]!.init.method).toBe('POST');
    const sent = new URLSearchParams(String(calls[0]!.init.body));
    expect(Object.fromEntries(sent)).toEqual({ secret: SECRET, response: TOKEN, remoteip: IP });
  });

  it('omite remoteip cuando la IP es desconocida', async () => {
    const { fetch, calls } = fakeFetch({ success: true });
    await verifyTurnstile(TOKEN, { secret: SECRET, remoteIp: 'unknown', fetch });
    expect(new URLSearchParams(String(calls[0]!.init.body)).has('remoteip')).toBe(false);
  });

  it.each([undefined, null, '', '   ', 'x'.repeat(TURNSTILE_TOKEN_MAX_LENGTH + 1)])(
    'rechaza un token ausente o inválido (%#) sin llamar a la API',
    async (token) => {
      const { fetch, calls } = fakeFetch({ success: true });
      const result = await verifyTurnstile(token, { secret: SECRET, fetch });
      expect(result).toEqual({ success: false, reason: 'missing-token', errorCodes: [] });
      expect(calls).toHaveLength(0);
    },
  );

  it('falla cerrado sin secreto configurado y lo registra', async () => {
    const { fetch, calls } = fakeFetch({ success: true });
    const { logs, logError } = collectLogs();
    const result = await verifyTurnstile(TOKEN, { secret: undefined, fetch, logError });
    expect(result).toMatchObject({ success: false, reason: 'missing-secret' });
    expect(calls).toHaveLength(0);
    expect(logs).toHaveLength(1);
  });

  it('rechaza cuando siteverify responde success: false y devuelve los códigos', async () => {
    const { fetch } = fakeFetch({ success: false, 'error-codes': ['invalid-input-response'] });
    const result = await verifyTurnstile(TOKEN, { secret: SECRET, fetch, logError: () => {} });
    expect(result).toEqual({ success: false, reason: 'invalid-token', errorCodes: ['invalid-input-response'] });
  });

  it('falla cerrado ante error de red sin registrar el token, el secreto ni la IP', async () => {
    const { logs, logError } = collectLogs();
    const fetch: FetchLike = async () => {
      throw new TypeError('network down');
    };
    const result = await verifyTurnstile(TOKEN, { secret: SECRET, remoteIp: IP, fetch, logError });
    expect(result).toMatchObject({ success: false, reason: 'network-error' });
    expect(logs).toHaveLength(1);
    for (const sensitive of [TOKEN, SECRET, IP]) {
      expect(logs[0]).not.toContain(sensitive);
    }
  });

  it('falla cerrado ante HTTP no 2xx y cuerpo no JSON', async () => {
    const http500 = await verifyTurnstile(TOKEN, { secret: SECRET, fetch: fakeFetch({}, 500).fetch, logError: () => {} });
    const notJson = await verifyTurnstile(TOKEN, { secret: SECRET, fetch: fakeFetch('<html>').fetch, logError: () => {} });
    const badShape = await verifyTurnstile(TOKEN, { secret: SECRET, fetch: fakeFetch({ ok: 1 }).fetch, logError: () => {} });
    for (const result of [http500, notJson, badShape]) {
      expect(result).toMatchObject({ success: false, reason: 'network-error' });
    }
  });

  it('falla cerrado cuando se agota el tiempo límite', async () => {
    const { logs, logError } = collectLogs();
    const fetch: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    const result = await verifyTurnstile(TOKEN, { secret: SECRET, fetch, timeoutMs: 20, logError });
    expect(result).toMatchObject({ success: false, reason: 'network-error' });
    expect(logs[0]).toContain('tiempo límite');
  });

  it('valida el hostname y la acción cuando se configuran', async () => {
    const { fetch } = fakeFetch({ success: true, hostname: 'evil.example', action: 'lead' });
    expect(
      await verifyTurnstile(TOKEN, { secret: SECRET, fetch, expectedHostnames: ['puntocloud.com.co'] }),
    ).toMatchObject({ success: false, reason: 'hostname-mismatch' });

    const ok = fakeFetch({ success: true, hostname: 'PuntoCloud.com.co', action: 'otra' });
    expect(
      await verifyTurnstile(TOKEN, {
        secret: SECRET,
        fetch: ok.fetch,
        expectedHostnames: ['puntocloud.com.co'],
        expectedAction: 'lead',
      }),
    ).toMatchObject({ success: false, reason: 'action-mismatch' });
  });
});
