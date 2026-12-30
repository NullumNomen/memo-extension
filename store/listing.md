# Chrome Web Store 提交内容

英文部分可以直接复制到开发者后台。

## Store listing

**Category（建议）:** Productivity / Tools
**Language:** English

**Name（来自 manifest）:** MemoDesk – Sticky Notes for Websites

**Summary（来自 manifest）:** Put sticky notes on any website, then find and edit them all in one place. Markdown, Chrome sync, no account.

**Description:**

```
MemoDesk puts sticky notes on any website and keeps them all on one desk, where you can find, read and edit them.

On the page
• Add a note to any regular website with one click
• Drag, resize, collapse and color your notes
• Come back to the site and your notes are still there

On your desk
• See the notes from every site in one list
• Search by text or by site
• Write in a full-size Markdown editor with a formatting toolbar and preview

How it works
Notes belong to a site, so a note made on one page also shows on the site's other pages. MemoDesk saves your notes and the addresses of the pages where you made them in Chrome's extension storage. If Chrome sync is on, they follow you to your other devices.

Private by design
No account, no ads, no tracking. MemoDesk has no server, and the developer never receives your notes.

Good to know
Each note can hold about 8 KB of text. Notes can't be shown on Chrome's own pages or in the Chrome Web Store.
```

**Graphics:** `screenshots/1-manage.png`、`2-notes.png`、`3-popup.png`（1280×800），`screenshots/promo-small.png`（440×280，可选）

## Privacy

**Single purpose:**

```
MemoDesk lets users put sticky notes on websites, shows them again when they return to the site, and lists them on one page for searching and editing.
```

**storage:**

```
Saves the user's notes (text, color, position, size and the address of the page where the note was made) and syncs them between the user's own devices through Chrome sync.
```

**activeTab:**

```
When the user opens the popup, MemoDesk reads the address of the current tab to list the notes for that site and to attach a new note to it.
```

**scripting:**

```
Tabs that were already open when MemoDesk was installed do not have its content script yet. When the user clicks "New Note" or "Restore" in such a tab, MemoDesk injects its own bundled content.js so the note can appear without reloading the page. No other code is injected.
```

**Host permission (content script on <all_urls>):**

```
Users can put notes on any website, and saved notes must appear automatically when they return to it. The content script therefore has to run on all sites. It compares the page's address with the saved notes on the device and displays matching notes. It does not read or collect page content, and nothing is sent to the developer.
```

**Remote code（如果后台询问）:** No, I am not using remote code. All JavaScript is included in the package.

**Data usage（建议勾选）:**

| 类别 | 勾选 | 原因 |
| --- | --- | --- |
| Web history | 是 | 会保存创建便签时所在网页的地址 |
| Website content | 是（保守做法） | 便签是用户自己写的文字，没有完全对应的类别，这一项最接近 |
| 其他类别 | 否 | MemoDesk 不会主动收集 |

MemoDesk 不会把数据发给开发者，但官方要求只在本地处理的数据也要披露，所以建议按上表勾选。

三项声明（不出售数据、不用于无关用途、不用于信贷评估）都符合，可以全部勾选。

**Privacy policy URL:** https://nullumnomen.github.io/memo-extension/store/privacy-policy.html

## Test instructions（给审核员）

```
No account is needed.
1. Open any regular website, for example https://example.com.
2. Click the MemoDesk icon, then "+ New Note". A note appears on the page.
3. Type some Markdown and click "Md" on the note to preview it.
4. Reload the page: the note is still there.
5. Click ✕ to close the note, then use "Restore" in the popup to bring it back.
6. Click "Manage" in the popup to search and edit all notes.
```
