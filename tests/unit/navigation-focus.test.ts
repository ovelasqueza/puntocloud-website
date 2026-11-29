import { describe, expect, it } from 'vitest';
import { shouldManageFocus, isSameOriginReferrer } from '../../src/lib/navigation-focus';

const base = {
  navType: 'navigate',
  referrer: 'https://puntocloud.com.co/software-pos/',
  origin: 'https://puntocloud.com.co',
  hash: '',
  persisted: false,
};

describe('shouldManageFocus', () => {
  it('gestiona el foco tras una navegacion interna', () => {
    expect(shouldManageFocus(base)).toBe(true);
  });
  it('no actua en primera visita, recarga, historial, bfcache, hash ni origen externo', () => {
    expect(shouldManageFocus({ ...base, referrer: '' })).toBe(false);
    expect(shouldManageFocus({ ...base, navType: 'reload' })).toBe(false);
    expect(shouldManageFocus({ ...base, navType: 'back_forward' })).toBe(false);
    expect(shouldManageFocus({ ...base, persisted: true })).toBe(false);
    expect(shouldManageFocus({ ...base, hash: '#faq' })).toBe(false);
    expect(shouldManageFocus({ ...base, referrer: 'https://google.com/' })).toBe(false);
  });
  it('referrer invalido no es mismo origen', () => {
    expect(isSameOriginReferrer('no-url', base.origin)).toBe(false);
  });
});
