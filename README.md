# MemoDesk

Chrome extension that puts sticky notes on any website and collects them in one page where you can search and edit them in Markdown.

## Development

Requires Node.js 24 LTS (24.15 or later).

```sh
npm install
npm test
npm run build   # type-checks, then bundles into dist/
npm run watch   # rebuilds scripts on change
```

To try it, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `dist/`.

## Layout

| Path | Contents |
| --- | --- |
| `src/content/` | Notes shown on web pages |
| `src/popup/` | Toolbar popup |
| `src/manage/` | Full-page note manager |
| `src/shared/` | Storage, site matching and Markdown |
| `public/` | Manifest and icons, copied as they are |

Notes are kept in `chrome.storage.sync`, which allows about 8 KB per note and 100 KB in total.
