import { describe, expect, it } from 'vitest';
import {
  LEAD_RESPONSE_ETA,
  classifyLeadResponse,
  clientFieldErrors,
  failureMessage,
  parseRetryAfter,
  readServerStatus,
  serverStatusMessage,
  stripStatusParams,
  successMessage,
  validationSummary,
} from '../../src/lib/contact-form';
import { leadFromFormData } from '../../src/lib/lead-validation';

const valido = (extra: Record<string, string> = {}) => {
  const params = new URLSearchParams({
    nombre: 'Ana',
    celular: '3001234567',
    interes: 'software-pos',
    autorizacionDatos: 'on',
    ...extra,
  });
  return leadFromFormData(params);
};

describe('clientFieldErrors', () => {
  it('no devuelve errores para un lead válido', () => {
    expect(clientFieldErrors(valido()).size).toBe(0);
  });

  it('marca el contacto faltante en correo y celular', () => {
    const errores = clientFieldErrors(valido({ celular: '' }));
    expect([...errores.keys()]).toEqual(['email', 'celular']);
  });

  it('marca la autorización no marcada', () => {
    const errores = clientFieldErrors(valido({ autorizacionDatos: '' }));
    expect([...errores.keys()]).toEqual(['autorizacionDatos']);
  });
});

describe('classifyLeadResponse', () => {
  it('200 con ok es éxito y usa la ETA por defecto', () => {
    expect(classifyLeadResponse(200, { ok: true })).toEqual({ tipo: 'exito', eta: LEAD_RESPONSE_ETA });
  });

  it('200 sin ok es fallo', () => {
    expect(classifyLeadResponse(200, null)).toEqual({ tipo: 'fallo' });
  });

  it('400 conserva solo errores de campos conocidos', () => {
    const r = classifyLeadResponse(400, {
      ok: false,
      errores: [
        { campo: 'nombre', motivo: 'Escribe tu nombre.' },
        { campo: 'inventado', motivo: 'x' },
      ],
    });
    expect(r).toEqual({ tipo: 'invalido', errores: [{ campo: 'nombre', motivo: 'Escribe tu nombre.' }] });
  });

  it('clasifica 403, 429 y 502', () => {
    expect(classifyLeadResponse(403, {})).toEqual({ tipo: 'bloqueado' });
    expect(classifyLeadResponse(429, {}, '120')).toEqual({ tipo: 'limite', reintentarEnSegundos: 120 });
    expect(classifyLeadResponse(502, {})).toEqual({ tipo: 'fallo' });
  });
});

describe('mensajes', () => {
  it('parseRetryAfter solo acepta segundos', () => {
    expect(parseRetryAfter('30')).toBe(30);
    expect(parseRetryAfter('Wed, 21 Oct')).toBeUndefined();
  });

  it('el mensaje de límite indica los minutos', () => {
    expect(failureMessage({ tipo: 'limite', reintentarEnSegundos: 90 })).toContain('2 minutos');
  });

  it('todos los fallos ofrecen WhatsApp', () => {
    for (const tipo of ['bloqueado', 'limite', 'tiempo', 'red', 'fallo'] as const) {
      expect(failureMessage({ tipo })).toContain('WhatsApp');
    }
  });

  it('resume los campos con error', () => {
    expect(validationSummary(['celular', 'nombre'])).toContain('«Nombre» y «Celular»');
    expect(validationSummary([])).toContain('Revisa');
  });

  it('la confirmación incluye el tiempo estimado', () => {
    expect(successMessage()).toContain(LEAD_RESPONSE_ETA);
  });
});

describe('estado tras la redirección sin JavaScript', () => {
  it('lee estado de error y campos conocidos', () => {
    expect(readServerStatus('?estado=error&campos=nombre,xx,email')).toEqual({
      estado: 'error',
      campos: ['nombre', 'email'],
    });
  });

  it('lee estados simples e ignora los desconocidos', () => {
    expect(readServerStatus('?estado=limite')).toEqual({ estado: 'limite' });
    expect(readServerStatus('?estado=otro')).toBeNull();
    expect(readServerStatus('')).toBeNull();
  });

  it('genera mensajes y limpia los parámetros de estado', () => {
    expect(serverStatusMessage({ estado: 'error', campos: ['nombre'] })).toContain('«Nombre»');
    expect(stripStatusParams('?estado=error&campos=nombre&interes=otro')).toBe('?interes=otro');
    expect(stripStatusParams('?estado=fallo')).toBe('');
  });
});
