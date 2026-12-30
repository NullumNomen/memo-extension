# Memo

Chrome extension that puts floating Markdown sticky notes on the websites you visit.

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
