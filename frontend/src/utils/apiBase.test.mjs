import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveApiBase } from './apiBase.js';

test('default is same-origin in dev (Vite proxy) and prod - never a hardcoded localhost', () => {
  assert.equal(resolveApiBase({ DEV: true }), '');
  assert.equal(resolveApiBase({ DEV: false }), '');
  assert.equal(resolveApiBase({}), '');
  assert.equal(resolveApiBase(), '');
});

test('VITE_API_BASE_URL overrides the default in dev and prod', () => {
  assert.equal(resolveApiBase({ DEV: true, VITE_API_BASE_URL: 'https://api.example.com' }), 'https://api.example.com');
  assert.equal(resolveApiBase({ DEV: false, VITE_API_BASE_URL: 'https://api.example.com' }), 'https://api.example.com');
});

test('trailing slashes and whitespace are stripped', () => {
  assert.equal(resolveApiBase({ VITE_API_BASE_URL: '  https://api.example.com/// ' }), 'https://api.example.com');
});

test('path-style base for reverse proxies is accepted', () => {
  assert.equal(resolveApiBase({ VITE_API_BASE_URL: '/backend/' }), '/backend');
});

test('blank value falls back to the default', () => {
  assert.equal(resolveApiBase({ DEV: false, VITE_API_BASE_URL: '   ' }), '');
});

test('malformed value fails loudly instead of building a broken app', () => {
  assert.throws(() => resolveApiBase({ VITE_API_BASE_URL: 'api.example.com' }), /must start with/);
  assert.throws(() => resolveApiBase({ VITE_API_BASE_URL: 'ftp://x.com' }), /must start with/);
});
