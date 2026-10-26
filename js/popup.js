// Frank The Ripper — popup / expanded-tab logic.
// createZip() is loaded as a global by popup.html (js/zip.js).

const FORMATS = ['jpg', 'png', 'webp', 'other'];
// Scanned URLs come from the page and are untrusted: only these schemes may be
// fetched or downloaded with the extension's privileges (never file:, ftp:, javascript:, data:text/*).
const ALLOWED_SRC = /^(?:https?:\/\/|data:image\/)/i;
const DOWNLOAD_DIR = 'FrankTheRipper';

// ---------------------------------------------------------------------------
// Page scanner. Serialized by chrome.scripting.executeScript and run inside
// every frame, so it must be fully self-contained (no references to popup scope).
// ---------------------------------------------------------------------------
function scanFrame() {
  const found = new Map();
  let skipped = 0; // tainted canvases and blob: URLs the popup cannot read

  const add = (src, kind) => {
    if (!src) return;
    if (src.startsWith('blob:')) { skipped++; return; }
    if (!found.has(src)) found.set(src, { src, kind });
  };
  // Page-controlled strings: one malformed URL must not abort the whole scan.
  const absolute = (url) => {
    if (!url) return '';
    try { return new URL(url, document.baseURI).href; } catch { skipped++; return ''; }
  };

  // Largest candidate of a srcset: 'w' descriptors by width, 'x' by density.
  const largestOfSrcset = (srcset) => {
    let best = null;
    let bestScore = -1;
    for (const candidate of srcset.split(/,\s+/)) {
      const [url, descriptor = ''] = candidate.trim().split(/\s+/);
      if (!url) continue;
      const n = parseFloat(descriptor) || 1;
      const score = descriptor.endsWith('x') ? n * 1000 : n;
      if (score > bestScore) { best = url; bestScore = score; }
    }
    return best;
  };

  const walk = (root) => {
    for (const el of root.querySelectorAll('*')) {
      const tag = el.localName;

      if (tag === 'img') {
        const lazy = el.getAttribute('data-src');
        const lazySet = el.getAttribute('data-srcset');
        const set = el.getAttribute('srcset');
        const own = (set && largestOfSrcset(set)) || el.currentSrc || el.getAttribute('src');
        // A data: src next to data-src is a lazy-load placeholder, not content.
        if (own && !(lazy && own.startsWith('data:'))) {
          add(own.startsWith('data:') ? own : absolute(own), 'img');
        }
        if (lazy) add(absolute(lazy), 'lazy');
        if (lazySet) add(absolute(largestOfSrcset(lazySet)), 'lazy');
      } else if (tag === 'source') {
        const set = el.getAttribute('srcset');
        if (set) add(absolute(largestOfSrcset(set)), 'picture');
      } else if (tag === 'canvas') {
        if (el.width > 0 && el.height > 0) {
          try { add(el.toDataURL('image/png'), 'canvas'); } catch { skipped++; }
        }
      } else if (tag === 'svg' && !(el.parentElement && el.parentElement.closest('svg'))) {
        const xml = new XMLSerializer().serializeToString(el);
        add('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml), 'svg');
      }

      const bg = getComputedStyle(el).backgroundImage;
      if (bg && bg !== 'none') {
        for (const m of bg.matchAll(/url\((['"]?)(.*?)\1\)/g)) {
          add(m[2].startsWith('data:') ? m[2] : absolute(m[2]), 'css');
        }
      }

      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };

  walk(document);
  return { images: [...found.values()], skipped };
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------
const MIME_EXT = { 'svg+xml': 'svg', jpeg: 'jpg' };
const extFromMime = (mime) => {
  const sub = /^image\/([a-z0-9.+-]+)/i.exec(mime)?.[1].toLowerCase();
  return sub ? (MIME_EXT[sub] ?? sub) : '';
};

function extOf(src) {
  const data = /^data:image\/([a-z0-9.+-]+)/i.exec(src);
  if (data) return extFromMime('image/' + data[1]);
  return /\.([a-z0-9]{2,5})$/i.exec(new URL(src).pathname)?.[1].toLowerCase() ?? '';
}

function formatOf(src) {
  const ext = extOf(src);
  return ext === 'jpg' || ext === 'jpeg' ? 'jpg' : FORMATS.includes(ext) ? ext : 'other';
}

// Display name: last URL path segment, sanitized; data URIs have no name.
function baseNameOf(src) {
  if (src.startsWith('data:')) return 'image';
  const last = new URL(src).pathname.split('/').pop();
  return last.replace(/[^\w.-]+/g, '_').slice(0, 100) || 'image';
}

// Unique, ordered file name. mimeType is only known after fetching (ZIP path).
function fileNameOf(img, index, mimeType = '') {
  let name = baseNameOf(img.src);
  if (!/\.[a-z0-9]{2,5}$/i.test(name)) {
    const ext = extOf(img.src) || extFromMime(mimeType);
    if (ext) name += '.' + ext;
  }
  return `${String(index + 1).padStart(3, '0')}-${name}`;
}

// ---------------------------------------------------------------------------
// State and DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const state = {
  images: [],              // [{ src, kind, format }]
  selected: new Set(),     // src values
  formats: new Set(FORMATS),
  sort: 'default',
  dims: new Map(),         // src -> { w, h }, filled when thumbnails load
  cards: new Map(),        // src -> card element
};

function setStatus(text, isError = false) {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('error', isError);
}

const visible = () => state.images.filter((i) => state.formats.has(i.format));
const targets = () => visible().filter((i) => state.selected.has(i.src));

function sorted(list) {
  const copy = [...list];
  if (state.sort === 'name') {
    copy.sort((a, b) => baseNameOf(a.src).localeCompare(baseNameOf(b.src)));
  } else if (state.sort === 'resolution') {
    const area = (i) => { const d = state.dims.get(i.src); return d ? d.w * d.h : 0; };
    copy.sort((a, b) => area(b) - area(a));
  }
  return copy;
}

function buildCard(img) {
  const card = document.createElement('div');
  card.className = 'card';
  card.tabIndex = 0;
  card.setAttribute('role', 'checkbox');
  card.setAttribute('aria-checked', 'false');

  const thumb = document.createElement('img');
  thumb.alt = baseNameOf(img.src);
  thumb.loading = 'lazy';
  thumb.src = img.src;

  const kind = document.createElement('span');
  kind.className = 'kind';
  kind.textContent = img.kind;

  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = '…';

  const preview = document.createElement('button');
  preview.type = 'button';
  preview.className = 'preview';
  preview.textContent = '🔍';
  preview.title = 'Preview';
  preview.setAttribute('aria-label', 'Preview ' + baseNameOf(img.src));
  preview.addEventListener('click', (e) => { e.stopPropagation(); openModal(img); });

  thumb.addEventListener('load', () => {
    state.dims.set(img.src, { w: thumb.naturalWidth, h: thumb.naturalHeight });
    badge.textContent = `${thumb.naturalWidth}x${thumb.naturalHeight}`;
    if (state.sort === 'resolution') scheduleRender();
  });
  thumb.addEventListener('error', () => { badge.textContent = 'failed'; });

  const toggle = () => {
    if (!state.selected.delete(img.src)) state.selected.add(img.src);
    syncCard(img.src);
    updateActions();
  };
  card.addEventListener('click', toggle);
  card.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); }
  });

  card.append(thumb, kind, badge, preview);
  return card;
}

function syncCard(src) {
  const on = state.selected.has(src);
  const card = state.cards.get(src);
  card.classList.toggle('selected', on);
  card.setAttribute('aria-checked', String(on));
}

// Cards are built once; filtering/sorting only hides and reorders them,
// so thumbnails are never reloaded.
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

function render() {
  const grid = $('grid');
  const shown = new Set(visible().map((i) => i.src));
  for (const img of sorted(state.images)) {
    const card = state.cards.get(img.src);
    card.hidden = !shown.has(img.src);
    grid.appendChild(card); // moves the existing node into sorted position
  }
  for (const f of FORMATS) {
    document.querySelector(`[data-count="${f}"]`).textContent =
      state.images.filter((i) => i.format === f).length;
  }
  updateActions();
}

function updateActions() {
  const n = targets().length;
  for (const id of ['download-direct', 'download-zip', 'copy-links']) $(id).disabled = n === 0;
  $('download-direct').textContent = `Download direct (${n})`;
  $('download-zip').textContent = `Download ZIP (${n})`;
  $('copy-links').textContent = `Copy selected links (${n})`;
}

// ---------------------------------------------------------------------------
// Preview modal
// ---------------------------------------------------------------------------
function openModal(img) {
  $('modal-img').src = img.src;
  $('modal-url').value = img.src;
  $('modal').hidden = false;
  $('modal-close').focus();
}
function closeModal() {
  $('modal').hidden = true;
  $('modal-img').removeAttribute('src');
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
async function run(label, action) {
  const buttons = ['download-direct', 'download-zip', 'copy-links'].map($);
  buttons.forEach((b) => { b.disabled = true; });
  setStatus(label);
  try {
    setStatus(await action());
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    updateActions();
  }
}

async function downloadDirect() {
  const list = targets();
  const results = await Promise.allSettled(list.map((img, i) =>
    chrome.downloads.download({
      url: img.src,
      filename: `${DOWNLOAD_DIR}/${fileNameOf(img, i)}`,
      conflictAction: 'uniquify',
    })));
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) throw new Error(`${failed.length} of ${list.length} downloads failed: ${failed[0].reason.message}`);
  return `Started ${list.length} download(s).`;
}

async function downloadZip() {
  const list = targets();
  const fetched = await Promise.allSettled(list.map(async (img) => {
    const res = await fetch(img.src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.blob();
  }));

  const entries = [];
  fetched.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    entries.push({ name: fileNameOf(list[i], i, r.value.type), blob: r.value });
  });
  const added = entries.length;
  if (added === 0) throw new Error(`Could not fetch any of the ${list.length} images.`);

  const blob = await createZip(entries);
  await chrome.downloads.download({
    url: URL.createObjectURL(blob),
    filename: `${DOWNLOAD_DIR}/images.zip`,
    conflictAction: 'uniquify',
  });
  const failed = list.length - added;
  return failed ? `ZIP started with ${added} image(s); ${failed} could not be fetched.` : `ZIP started with ${added} image(s).`;
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (err) {
      // Fall back to the legacy copy path when the browser blocks the async API.
    }
  }

  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('Clipboard access is unavailable in this browser context.');
}

async function copyLinks() {
  const list = targets();
  await copyTextToClipboard(list.map((i) => i.src).join('\n'));
  return `Copied ${list.length} link(s).`;
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
async function resolveTabId() {
  const param = new URLSearchParams(location.search).get('tabId');
  if (param) return Number(param);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || typeof tab.id !== 'number') {
    throw new Error('No active tab is available to scan.');
  }
  return tab.id;
}

async function scan(tabId) {
  const frames = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: scanFrame,
  });
  const merged = new Map();
  let skipped = 0;
  for (const { result } of frames) {
    if (!result) continue;
    skipped += result.skipped;
    for (const img of result.images) {
      if (!ALLOWED_SRC.test(img.src)) { skipped++; continue; }
      if (!merged.has(img.src)) merged.set(img.src, { ...img, format: formatOf(img.src) });
    }
  }
  return { images: [...merged.values()], skipped };
}

function bindControls(tabId) {
  const expanded = new URLSearchParams(location.search).has('tabId');
  document.body.classList.toggle('expanded', expanded);
  $('expand').hidden = expanded;
  $('expand').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?tabId=${tabId}`) });
  });

  $('formats').addEventListener('change', (e) => {
    const { format } = e.target.dataset;
    if (e.target.checked) state.formats.add(format); else state.formats.delete(format);
    render();
  });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
  $('select-all').addEventListener('click', () => {
    visible().forEach((i) => { state.selected.add(i.src); syncCard(i.src); });
    updateActions();
  });
  $('deselect').addEventListener('click', () => {
    state.selected.clear();
    state.images.forEach((i) => syncCard(i.src));
    updateActions();
  });

  $('download-direct').addEventListener('click', () => run('Starting downloads…', downloadDirect));
  $('download-zip').addEventListener('click', () => run('Building ZIP…', downloadZip));
  $('copy-links').addEventListener('click', () => run('Copying…', copyLinks));

  $('modal-close').addEventListener('click', closeModal);
  $('modal').addEventListener('click', (e) => { if (e.target === $('modal')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('modal').hidden) closeModal(); });
}

// In-product disclosure, shown once before the first scan. Consent is remembered
// in this extension page's localStorage (no extra permission needed).
const CONSENT_KEY = 'disclosure-accepted-v1';
function awaitConsent() {
  if (localStorage.getItem(CONSENT_KEY) === 'yes') return Promise.resolve();
  document.body.classList.add('consenting');
  $('consent').hidden = false;
  return new Promise((resolve) => {
    $('consent-accept').addEventListener('click', () => {
      localStorage.setItem(CONSENT_KEY, 'yes');
      $('consent').hidden = true;
      document.body.classList.remove('consenting');
      resolve();
    }, { once: true });
  });
}

async function init() {
  const tabId = await resolveTabId();
  bindControls(tabId);
  updateActions();
  await awaitConsent();
  setStatus('Scanning page…');

  const { images, skipped } = await scan(tabId);
  state.images = images;
  const grid = $('grid');
  if (images.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No images found on this page.';
    grid.append(empty);
  }
  for (const img of images) {
    const card = buildCard(img);
    state.cards.set(img.src, card);
    grid.append(card);
  }
  render();
  setStatus(`Found ${images.length} image(s).` + (skipped ? ` ${skipped} item(s) skipped (tainted canvas, blob:, malformed or non-image URL).` : ''));
}

init().catch((err) => setStatus(`Cannot scan this page: ${err.message}`, true));
