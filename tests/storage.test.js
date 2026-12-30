const { MEMO_PREFIX, generateId, memoKey, loadMemos, addMemo, updateMemo, deleteMemo } = require('../src/storage');

describe('generateId', () => {
  test('returns a string', () => {
    expect(typeof generateId()).toBe('string');
  });

  test('returns unique values on each call', () => {
    expect(generateId()).not.toBe(generateId());
  });
});

describe('memoKey', () => {
  test('prefixes id with MEMO_PREFIX', () => {
    expect(memoKey('abc')).toBe(`${MEMO_PREFIX}abc`);
  });
});

describe('loadMemos', () => {
  test('returns empty array when storage is empty', (done) => {
    loadMemos((memos) => {
      expect(memos).toEqual([]);
      done();
    });
  });

  test('returns only memo-prefixed entries', (done) => {
    const memo = { id: 'abc', text: 'hello', color: '#f6e05e', x: 0, y: 0, mode: 'edit' };
    global.chrome.storage.sync.get.mockImplementationOnce((key, cb) =>
      cb({ 'memo-abc': memo, 'other-key': { unrelated: true } })
    );
    loadMemos((memos) => {
      expect(memos).toEqual([memo]);
      done();
    });
  });

  test('returns multiple memos', (done) => {
    const m1 = { id: '1', text: 'a', color: '#fff', x: 0, y: 0, mode: 'edit' };
    const m2 = { id: '2', text: 'b', color: '#fff', x: 0, y: 0, mode: 'edit' };
    global.chrome.storage.sync.get.mockImplementationOnce((key, cb) =>
      cb({ 'memo-1': m1, 'memo-2': m2 })
    );
    loadMemos((memos) => {
      expect(memos).toHaveLength(2);
      expect(memos).toContainEqual(m1);
      expect(memos).toContainEqual(m2);
      done();
    });
  });
});

describe('addMemo', () => {
  test('stores memo under memo-<id> key', (done) => {
    const memo = { id: '1', text: 'new', color: '#f6e05e', x: 10, y: 10, mode: 'edit' };
    addMemo(memo, () => {
      expect(global.chrome.storage.sync.set).toHaveBeenCalledWith(
        { 'memo-1': { ...memo, createdAt: expect.any(Number), updatedAt: expect.any(Number) } },
        expect.any(Function)
      );
      done();
    });
  });

  test('memo is retrievable via loadMemos after add', (done) => {
    const memo = { id: '1', text: 'new', color: '#f6e05e', x: 10, y: 10, mode: 'edit' };
    addMemo(memo, () => {
      loadMemos((memos) => {
        expect(memos).toContainEqual(expect.objectContaining(memo));
        done();
      });
    });
  });
});

describe('updatedAt', () => {
  test('only text edits bump updatedAt', (done) => {
    global.chrome.storage.sync.set({ 'memo-1': { id: '1', text: 'a', x: 0, updatedAt: 5 } }, () => {
      updateMemo('1', { x: 9 }, () => {
        global.chrome.storage.sync.get('memo-1', (r) => {
          expect(r['memo-1'].updatedAt).toBe(5);
          updateMemo('1', { text: 'b' }, () => {
            global.chrome.storage.sync.get('memo-1', (r2) => {
              expect(r2['memo-1'].updatedAt).toBeGreaterThan(5);
              done();
            });
          });
        });
      });
    });
  });
});

describe('updateMemo', () => {
  test('merges changes into existing memo', (done) => {
    const memo = { id: 'abc', text: 'original', color: '#f6e05e', x: 0, y: 0, mode: 'edit' };
    global.chrome.storage.sync.get.mockImplementationOnce((key, cb) =>
      cb({ [key]: memo })
    );
    updateMemo('abc', { text: 'updated', mode: 'preview' }, () => {
      expect(global.chrome.storage.sync.set).toHaveBeenCalledWith(
        { 'memo-abc': expect.objectContaining({ text: 'updated', mode: 'preview', id: 'abc' }) },
        expect.any(Function)
      );
      done();
    });
  });

  test('does nothing if memo does not exist', (done) => {
    global.chrome.storage.sync.get.mockImplementationOnce((key, cb) => cb({}));
    updateMemo('missing', { text: 'x' }, () => {
      expect(global.chrome.storage.sync.set).not.toHaveBeenCalled();
      done();
    });
  });
});

describe('deleteMemo', () => {
  test('calls remove with the memo-<id> key', (done) => {
    deleteMemo('del', () => {
      expect(global.chrome.storage.sync.remove).toHaveBeenCalledWith(
        'memo-del',
        expect.any(Function)
      );
      done();
    });
  });

  test('memo is gone after delete', (done) => {
    const memo = { id: 'del', text: 'bye', color: '#fff', x: 0, y: 0, mode: 'edit' };
    addMemo(memo, () => {
      deleteMemo('del', () => {
        loadMemos((memos) => {
          expect(memos.find((m) => m.id === 'del')).toBeUndefined();
          done();
        });
      });
    });
  });
});

describe('siteKey', () => {
  const { siteKey } = require('../src/storage');
  test('collapses subdomains and ignores path/query', () => {
    expect(siteKey('https://meet.google.com/vgy-tuse-zpc?authuser=0')).toBe('google.com');
    expect(siteKey('https://mail.google.com/mail/u/0/#inbox')).toBe('google.com');
  });
  test('handles co.jp style suffixes, ips, localhost and bad input', () => {
    expect(siteKey('https://www.yahoo.co.jp/x')).toBe('yahoo.co.jp');
    expect(siteKey('http://192.168.0.33:3031/a')).toBe('192.168.0.33');
    expect(siteKey('http://localhost:3000/')).toBe('localhost');
    expect(siteKey(undefined)).toBe('');
  });
});

describe('createdAtOf', () => {
  const { createdAtOf, generateId } = require('../src/storage');
  test('prefers createdAt, else decodes the id timestamp', () => {
    expect(createdAtOf({ id: 'x', createdAt: 123 })).toBe(123);
    const before = Date.now();
    const ts = createdAtOf({ id: generateId() });
    expect(ts).toBeGreaterThanOrEqual(before);
    expect(ts).toBeLessThanOrEqual(Date.now());
  });
});
