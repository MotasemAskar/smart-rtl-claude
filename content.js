/**
 * Smart RTL for Claude — Content Script
 *
 * Strategy:
 *   1. Walk every text-bearing block element (p, li, h1..h6, blockquote, td, dd, dt).
 *   2. Count strong-RTL vs strong-LTR characters INSIDE that element (excluding nested code).
 *   3. Set the HTML `dir` attribute on the element itself.
 *   4. Separately set `dir` on <ul>/<ol> based on the majority of their <li> children,
 *      so the bullet/number marker renders on the correct side.
 *   5. Observe the DOM for new or mutated nodes (streaming) and re-process with rAF batching.
 *
 * Why `dir` attribute (not CSS `direction`)?
 *   `dir` triggers the browser's Unicode Bidirectional Algorithm natively, which handles
 *   mixed content, nested punctuation, and list markers correctly. CSS `direction` alone
 *   does NOT move list markers to the correct side — that's why other extensions break bullets.
 */

(() => {
  'use strict';

  // ───────────────────────── Unicode ranges ─────────────────────────
  // Arabic + Arabic Supplement + Arabic Extended-A + Arabic Presentation Forms
  // Hebrew, Syriac, Thaana, N'Ko, Samaritan, Mandaic
  const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u0780-\u07BF\u07C0-\u07FF\u0800-\u083F\u0840-\u085F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
  const LTR_RE = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/g;

  // ───────────────────────── Selectors ──────────────────────────────
  // Block-level text elements we analyze and mark with `dir`
  const TEXT_SEL = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dd, dt, figcaption, summary';

  // Anything inside these is skipped — code must stay LTR
  const SKIP_SEL = 'pre, code, kbd, samp, script, style, svg, [data-rtl-skip]';

  // Marker attribute so we don't fight React on every render
  const MARK = 'data-rtl-mark';

  let enabled = true;

  // ───────────────────────── Core detection ─────────────────────────
  function detectDir(text) {
    if (!text) return null;
    const rtl = text.match(RTL_RE);
    const ltr = text.match(LTR_RE);
    const r = rtl ? rtl.length : 0;
    const l = ltr ? ltr.length : 0;
    if (r === 0 && l === 0) return null;   // numbers/symbols only — leave alone
    return r > l ? 'rtl' : 'ltr';
  }

  function getMeaningfulText(el) {
    // Walk text nodes, skipping anything inside a code/pre/etc.
    let text = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest(SKIP_SEL)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = walker.nextNode())) {
      text += n.nodeValue;
      if (text.length > 200) break; // 200 chars is plenty to determine direction
    }
    return text;
  }

  function processBlock(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest(SKIP_SEL)) return;

    const dir = detectDir(getMeaningfulText(el));
    if (!dir) return;

    if (el.getAttribute('dir') !== dir) {
      el.setAttribute('dir', dir);
    }
    el.setAttribute(MARK, '1');
  }

  function processListParents(root) {
    // For each <ul>/<ol>: pick majority direction of its direct <li> children.
    // This is THE fix for the bullet-on-wrong-side bug.
    const scope = (root.nodeType === 1 && root.matches?.('ul, ol')) ? [root] : [];
    if (root.querySelectorAll) {
      root.querySelectorAll('ul, ol').forEach(l => scope.push(l));
    }

    for (const list of scope) {
      if (list.closest(SKIP_SEL)) continue;
      let r = 0, l = 0;
      for (const li of list.children) {
        const d = li.getAttribute('dir');
        if (d === 'rtl') r++;
        else if (d === 'ltr') l++;
      }
      const newDir = r > l && r > 0 ? 'rtl' : (l > 0 ? 'ltr' : null);
      if (newDir && list.getAttribute('dir') !== newDir) {
        list.setAttribute('dir', newDir);
      }
    }
  }

  function processSubtree(root) {
    if (!enabled || !root || root.nodeType !== 1) return;

    // Process the root itself if it's a text block
    if (root.matches?.(TEXT_SEL)) processBlock(root);

    // Process descendants
    if (root.querySelectorAll) {
      root.querySelectorAll(TEXT_SEL).forEach(processBlock);
    }

    // Fix list markers
    processListParents(root);
  }

  // ───────────────────────── Batched observer ────────────────────────
  const pending = new Set();
  let scheduled = false;

  function flush() {
    scheduled = false;
    const batch = Array.from(pending);
    pending.clear();
    for (const node of batch) {
      if (node.isConnected) processSubtree(node);
    }
  }

  function schedule(node) {
    pending.add(node);
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(flush);
  }

  const observer = new MutationObserver(mutations => {
    if (!enabled) return;
    for (const m of mutations) {
      if (m.type === 'childList') {
        for (const node of m.addedNodes) {
          if (node.nodeType === 1) schedule(node);
        }
      } else if (m.type === 'characterData') {
        // Streaming text update — find the nearest block and re-evaluate it
        const block = m.target.parentElement?.closest(TEXT_SEL);
        if (block) schedule(block);
      }
    }
  });

  function start() {
    if (!document.body) {
      requestAnimationFrame(start);
      return;
    }
    processSubtree(document.body);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function clearAll() {
    document.querySelectorAll(`[${MARK}]`).forEach(el => {
      el.removeAttribute('dir');
      el.removeAttribute(MARK);
    });
    document.querySelectorAll('ul[dir], ol[dir]').forEach(el => {
      el.removeAttribute('dir');
    });
  }

  // ───────────────────────── Storage + toggle ────────────────────────
  function applyEnabled(state) {
    enabled = !!state;
    document.documentElement.setAttribute('data-rtl-ext', enabled ? 'on' : 'off');
    if (enabled) {
      processSubtree(document.body || document.documentElement);
    } else {
      clearAll();
    }
  }

  chrome.storage?.sync.get({ rtlEnabled: true }, res => {
    applyEnabled(res.rtlEnabled);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  });

  chrome.storage?.onChanged.addListener(changes => {
    if (changes.rtlEnabled) applyEnabled(changes.rtlEnabled.newValue);
  });

  // Listen for toggle command from background (keyboard shortcut)
  chrome.runtime?.onMessage.addListener(msg => {
    if (msg?.type === 'toggle') {
      chrome.storage.sync.set({ rtlEnabled: !enabled });
    }
  });
})();
