# MemoDesk

Chrome extension that puts sticky notes on any website and collects them in one page where you can search and edit them in Markdown.

## Install

1. Download `MemoDesk-v….zip` from the [latest release](https://github.com/NullumNomen/memo-extension/releases/latest) and unzip it to a folder you will keep. Chrome runs the extension from there.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the `MemoDesk` folder.

To update, replace the files in that folder and press the reload button on the MemoDesk card.

## Development

Requires Node.js 24 LTS (24.15 or later).

```sh
npm install
npm test
npm run build   # type-checks, then bundles into dist/
npm run package # builds the zip for a release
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

## License

Copyright (C) 2026 NullumNomen

MemoDesk is free software: you can redistribute it and/or modify it under the terms of the [GNU General Public License](LICENSE) as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It comes without any warranty.

Licenses of the bundled libraries (marked, DOMPurify, tldts) are in `THIRD_PARTY_LICENSES.txt` in each release.
