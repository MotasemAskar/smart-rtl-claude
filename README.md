# Smart RTL for Claude

> A lightweight Chrome extension that fixes right-to-left text rendering on Claude.ai — the right way.

<div align="center">

[![Manifest V3](https://img.shields.io/badge/manifest-v3-blue)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Privacy](https://img.shields.io/badge/data_collection-none-brightgreen)]()
![Size](https://img.shields.io/badge/size-~25KB-lightgrey)

**Arabic · Hebrew · Persian · Urdu**

</div>

---

## 🧭 Table of Contents

- [Why this exists](#-why-this-exists)
- [Features](#-features)
- [Installation](#-installation)
- [How it works](#-how-it-works)
- [File structure](#-file-structure)
- [النسخة العربية](#-النسخة-العربية)
- [License](#-license)

---

## 🎯 Why this exists

Claude.ai is an amazing tool, but its interface is built LTR-first. If you write in Arabic, Hebrew, Persian, or Urdu, you hit three painful problems:

1. **Text aligns to the left** even though your language reads right-to-left.
2. **Bullet points and numbered lists render on the wrong side**, making them hard to scan.
3. **Code blocks get flipped too**, which breaks syntax visually.

Existing RTL extensions solve #1 but break #2 or #3. This extension fixes all three — per paragraph, in real time, without touching Claude's UI chrome.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔍 **Per-paragraph detection** | Each paragraph is analyzed independently. Arabic goes RTL, English stays LTR — even in the same message. |
| 🎯 **Fixed list markers** | Bullets and numbers render on the correct side. This is the #1 bug in other RTL extensions. |
| 💻 **Protected code blocks** | `pre`, `code`, and syntax highlighting always stay LTR, regardless of surrounding text. |
| ⚡ **Streaming-aware** | Uses `MutationObserver` + `requestAnimationFrame` batching to handle token-by-token streaming smoothly. |
| ✍️ **Smart input box** | The chat textarea auto-detects direction per paragraph using `unicode-bidi: plaintext`. |
| 🎨 **UI-preserving** | Navigation, buttons, menus, and sidebars stay exactly where they were designed to be. |
| 🔐 **Zero data collection** | Runs 100% locally. No network requests, no analytics, no telemetry. |
| ⌨️ **Keyboard shortcut** | `Ctrl + Shift + R` (or `Cmd + Shift + R` on Mac) toggles RTL support instantly. |
| 🪶 **Lightweight** | ~25KB total. No dependencies, no frameworks, no bloat. |

---

## 📦 Installation

### Option A — From source (developer mode)

1. Clone or download this repo:
   ```bash
   git clone https://github.com/<your-username>/smart-rtl-claude.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `smart-rtl-claude` folder.
5. Open [claude.ai](https://claude.ai) — it's live.

### Option B — From a packaged ZIP

1. Download the latest `smart-rtl-claude.zip` from [Releases](../../releases).
2. Unzip it anywhere.
3. Follow steps 2–5 from Option A.

> **Note:** This extension is not on the Chrome Web Store yet. When it is, this section will update with a one-click install link.

---

## 🛠 How it works

The extension runs two coordinated passes on every message.

### Pass 1 — Paragraph direction

For every text-bearing block (`<p>`, `<li>`, `<h1..h6>`, `<blockquote>`, table cells):

1. Walk the text nodes inside, skipping any nested `<pre>` / `<code>`.
2. Count characters in RTL Unicode ranges vs. LTR letter ranges.
3. Set the HTML `dir` attribute based on the majority.

```js
const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
const LTR_RE = /[A-Za-z\u00C0-\u024F]/g;
// majority wins → el.setAttribute('dir', 'rtl' | 'ltr')
```

### Pass 2 — List containers

For every `<ul>` and `<ol>`:

1. Count how many `<li>` children were tagged `rtl` vs. `ltr`.
2. Set `dir` on the list itself based on the majority.

**This is the fix for the broken bullets problem.** CSS `direction` alone does *not* move list markers to the correct side — the HTML `dir` attribute is what triggers the browser's Unicode Bidirectional Algorithm for marker positioning.

### Streaming

A `MutationObserver` watches `childList` and `characterData` changes on `document.body`. Mutations are batched into a `Set` and flushed once per animation frame, so streaming responses don't cause layout thrashing.

### Why `dir` (HTML) and not `direction` (CSS)?

| | CSS `direction: rtl` | HTML `dir="rtl"` |
|---|---|---|
| Flips text alignment | ✅ | ✅ |
| Moves list markers | ❌ | ✅ |
| Triggers bidi algorithm | ⚠️ partial | ✅ full |
| Inherits properly | ⚠️ | ✅ |

---

## 📁 File structure

```
smart-rtl-claude/
├── manifest.json       # Extension config (Manifest V3)
├── content.js          # Core logic: detection + MutationObserver
├── content.css         # List markers, code protection, UI guards
├── background.js       # Keyboard shortcut handler
├── popup.html          # Toggle UI
├── popup.js            # Toggle persistence (chrome.storage.sync)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## 🪄 النسخة العربية

### ليش هاد الاكستنشن؟

موقع Claude.ai مبني أساساً LTR. لمّا تحكي فيه بالعربي، بتواجه ٣ مشاكل:

1. النص بينحاذى يسار رغم إنو لغتك بتقرأ يمين-لشمال.
2. **النقاط والترقيم بتطلع على الجهة الغلط** وبتصير صعبة القراءة.
3. بلوكات الكود كمان بتتقلب، وهاد بيكسر الشكل.

الاكستنشنات الثانية بتحل المشكلة الأولى بس بتكسر الثانية أو الثالثة. هاد الاكستنشن بيحلهم الثلاثة — فقرة فقرة، بالوقت الحقيقي، بدون ما يلمس واجهة Claude.

### الميزات

- **كشف لكل فقرة لحالها**: العربي بيروح RTL والإنجليزي بيضل LTR — حتى بنفس الرسالة.
- **النقاط بتطلع على الجهة الصحيحة** — هاي أكبر مشكلة بالاكستنشنات الثانية.
- **الكود محمي**: `pre` و `code` بيضلوا LTR دايماً.
- **بيدعم الستريمنج**: بيشتغل على الرسائل الجديدة وقت ما Claude يولّدها.
- **صندوق الإدخال ذكي**: بيكتشف اتجاه كل فقرة لحاله.
- **ما بيكسر الـUI**: الأزرار والقوائم بتضل مكانها.
- **زيرو جمع بيانات**: كله محلي بالمتصفح.
- **اختصار كيبورد**: `Ctrl + Shift + R` للتبديل السريع.

### التثبيت

١. نزّل/clone الريبو على جهازك
٢. افتح كروم على `chrome://extensions`
٣. فعّل **Developer mode** (يمين فوق)
٤. اضغط **Load unpacked** واختار مجلد `smart-rtl-claude`
٥. افتح [claude.ai](https://claude.ai) — شغّال 🎉

---

## 🤝 Contributing

Issues and pull requests are welcome. If you find a site update that breaks detection, please open an issue with a screenshot and a message example.

## 📜 License

MIT — see [LICENSE](LICENSE).

This extension is **not affiliated with Anthropic**. "Claude" is a trademark of Anthropic PBC. This is an independent community tool.
