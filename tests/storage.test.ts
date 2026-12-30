import { describe, expect, test, vi } from 'vitest';
import { siteKey } from '../src/shared/site';
import {
  addMemo, createdAtOf, deleteMemo, generateId, loadMemos, memoKey, saveErrorMessage, updateMemo,
} from '../src/shared/storage';
import type { Memo } from '../src/shared/types';
import { store } from './setup';

const memo: Memo = { id: 'a', pageUrl: 'https://e.com/', text: 'hi', color: '#fff', x: 1, y: 2, mode: 'edit' };

describe('memos', () => {
  test('ids are unique', () => {
    expect(generateId()).not.toBe(generateId());
  });

  test('add, load and delete', async () => {
    await addMemo(memo);
    store.other = { unrelated: true };
    expect(await loadMemos()).toEqual([
      { ...memo, createdAt: expect.any(Number), updatedAt: expect.any(Number) },
    ]);
    await deleteMemo('a');
    expect(await loadMemos()).toEqual([]);
  });

  test('update merges, and only text edits bump updatedAt', async () => {
    store[memoKey('a')] = { ...memo, updatedAt: 5 };
    await updateMemo('a', { x: 9 });
    expect(store[memoKey('a')]).toEqual({ ...memo, x: 9, updatedAt: 5 });
    await updateMemo('a', { text: 'new' });
    expect(store[memoKey('a')].updatedAt).toBeGreaterThan(5);
  });

  test('update does not bring back a deleted memo', async () => {
    await updateMemo('missing', { text: 'x' });
    expect(chrome.storage.sync.set).not.toHaveBeenCalled();
  });

  test('simultaneous updates do not overwrite each other', async () => {
    store[memoKey('a')] = { ...memo };
    await Promise.all([updateMemo('a', { text: 'new' }), updateMemo('a', { mode: 'preview' })]);
    expect(store[memoKey('a')]).toMatchObject({ text: 'new', mode: 'preview' });
  });

  test('a note over the size limit is reported, and later updates still work', async () => {
    store[memoKey('a')] = { ...memo };
    const error = await updateMemo('a', { text: '字'.repeat(3000) }).catch((e) => e);
    expect(saveErrorMessage(error)).toContain('too long');
    await updateMemo('a', { text: 'short' });
    expect(store[memoKey('a')].text).toBe('short');
  });

  test('error message after an extension update', () => {
    const { runtime } = chrome;
    vi.stubGlobal('chrome', { ...chrome, runtime: undefined });
    expect(saveErrorMessage(new Error('x'))).toContain('reload this page');
    vi.stubGlobal('chrome', { ...chrome, runtime });
  });

  test('createdAtOf prefers createdAt, else decodes the id', () => {
    expect(createdAtOf({ id: 'x', createdAt: 123 })).toBe(123);
    const before = Date.now();
    expect(createdAtOf({ id: generateId() })).toBeGreaterThanOrEqual(before);
  });
});

describe('siteKey', () => {
  test.each([
    ['https://meet.google.com/vgy-tuse-zpc?authuser=0', 'google.com'],
    ['https://mail.google.com/mail/u/0/#inbox', 'google.com'],
    ['https://www.yahoo.co.jp/x', 'yahoo.co.jp'],
    ['http://192.168.0.33:3031/a', '192.168.0.33'],
    ['http://localhost:3000/', 'localhost'],
    ['https://a.github.io/x', 'a.github.io'],
    ['https://b.github.io/x', 'b.github.io'],
    ['https://foo.vercel.app/', 'foo.vercel.app'],
    ['file:///C:/a.html', ''],
    [undefined, ''],
    ['not a url', 'not a url'],
  ])('%s -> %s', (url, expected) => {
    expect(siteKey(url)).toBe(expected);
  });
});

test.each([
  ['Resource::kQuotaBytesPerItem quota exceeded', 'too long'],
  ['QUOTA_BYTES_PER_ITEM quota exceeded', 'too long'],
  ['Resource::kQuotaBytes quota exceeded', 'storage is full'],
  ['Resource::kMaxItems quota exceeded', 'too many notes'],
  ['This request exceeds the MAX_WRITE_OPERATIONS_PER_MINUTE quota.', 'too many changes'],
])('explains "%s"', (raw, expected) => {
  expect(saveErrorMessage(new Error(raw))).toContain(expected);
});
