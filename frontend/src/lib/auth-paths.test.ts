import { describe, expect, it } from 'vitest';
import { buildLoginPath, normalizeLoginReason, normalizeNextPath } from '@/lib/auth-paths';

describe('normalizeNextPath', () => {
  it('accepts safe relative application paths', () => {
    expect(normalizeNextPath('/todos')).toBe('/todos');
    expect(normalizeNextPath('/admin?tab=pending')).toBe('/admin?tab=pending');
  });

  it('rejects open redirect attempts including double slash and backslash', () => {
    expect(normalizeNextPath('//evil.example.com')).toBe('/todos');
    expect(normalizeNextPath('/\\evil.example.com')).toBe('/todos');
    expect(normalizeNextPath('/todos\\..\\evil')).toBe('/todos');
    expect(normalizeNextPath('https://evil.example.com')).toBe('/todos');
    expect(normalizeNextPath('/todos\r\nSet-Cookie: a=1')).toBe('/todos');
    expect(normalizeNextPath('/auth/login')).toBe('/todos');
    expect(normalizeNextPath('/auth')).toBe('/todos');
    expect(normalizeNextPath('')).toBe('/todos');
    expect(normalizeNextPath(null)).toBe('/todos');
  });

  it('builds a safe login redirect URL with optional session_expired reason', () => {
    expect(buildLoginPath('/admin')).toBe('/auth/login?next=%2Fadmin');
    expect(buildLoginPath('/todos', 'session_expired')).toBe(
      '/auth/login?next=%2Ftodos&reason=session_expired',
    );
    expect(buildLoginPath('/\\evil.com', 'session_expired')).toBe(
      '/auth/login?next=%2Ftodos&reason=session_expired',
    );
  });

  it('normalizes login redirect reason strictly', () => {
    expect(normalizeLoginReason('session_expired')).toBe('session_expired');
    expect(normalizeLoginReason('other')).toBeUndefined();
    expect(normalizeLoginReason(undefined)).toBeUndefined();
  });
});
