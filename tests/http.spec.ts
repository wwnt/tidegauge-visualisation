import { describe, expect, it } from 'vitest';
import { extractProblemDetail, isPublicEndpointUrl } from '@/api/http';

describe('extractProblemDetail (RFC 9457)', () => {
  it('extracts structured problem fields', () => {
    expect(
      extractProblemDetail({
        type: 'about:blank',
        title: 'Conflict',
        status: 409,
        detail: 'station identifier already exists',
        code: 'station_identifier_exists',
      }),
    ).toEqual({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'station identifier already exists',
      code: 'station_identifier_exists',
    });
  });

  it('returns null for non-problem payloads', () => {
    expect(extractProblemDetail(null)).toBeNull();
    expect(extractProblemDetail('plain text')).toBeNull();
    expect(extractProblemDetail([])).toBeNull();
    expect(extractProblemDetail({})).toBeNull();
  });
});

describe('isPublicEndpointUrl', () => {
  it('identifies unauthenticated endpoints that should skip auth headers and 401 redirect', () => {
    expect(isPublicEndpointUrl('auth/login')).toBe(true);
    expect(isPublicEndpointUrl('auth/register')).toBe(true);
    expect(isPublicEndpointUrl('stations/public')).toBe(true);
    expect(isPublicEndpointUrl('stations')).toBe(false);
    expect(isPublicEndpointUrl('auth/me')).toBe(false);
  });
});
