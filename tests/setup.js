const store = {};

global.chrome = {
  runtime: { lastError: null, id: 'test-extension-id' },
  storage: {
    sync: {
      get: jest.fn(),
      set: jest.fn(),
      remove: jest.fn(),
    },
    onChanged: {
      addListener: jest.fn(),
    },
  },
};

global.marked = { parse: jest.fn() };
global.DOMPurify = { sanitize: jest.fn() };
global.renderMarkdown = jest.fn();

global.ResizeObserver = class {
  constructor(cb) { this.cb = cb; }
  observe() {}
  disconnect() {}
};

beforeEach(() => {
  for (const key of Object.keys(store)) delete store[key];
  jest.clearAllMocks();

  global.chrome.storage.sync.get.mockImplementation((key, cb) => {
    if (key === null) {
      cb({ ...store });
    } else {
      cb({ [key]: store[key] });
    }
  });
  global.chrome.storage.sync.set.mockImplementation((items, cb) => {
    Object.assign(store, items);
    if (cb) cb();
  });
  global.chrome.storage.sync.remove.mockImplementation((key, cb) => {
    delete store[key];
    if (cb) cb();
  });

  global.marked.parse.mockImplementation((text) => `<p>${text}</p>`);
  global.DOMPurify.sanitize.mockImplementation((html) => html);
  global.renderMarkdown.mockImplementation((text) => `<p>${text}</p>`);
});
