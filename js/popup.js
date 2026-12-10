// Frank The Ripper — popup / expanded-tab logic.
// createZip() is loaded as a global by popup.html (js/zip.js).

const FORMATS = ['jpg', 'png', 'webp', 'other'];
// Scanned URLs come from the page and are untrusted: only these schemes may be
// fetched or downloaded with the extension's privileges (never file:, ftp:, javascript:, data:text/*).
const ALLOWED_SRC = /^(?:https?:\/\/|data:image\/)/i;
// Marks saved files in the Downloads folder, e.g. 'ftr20261210_'.
function filePrefix(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `ftr${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_`;
}

// ---------------------------------------------------------------------------
// Page scanner. Serialized by chrome.scripting.executeScript and run inside
// every frame, so it must be fully self-contained (no references to popup scope).
// ---------------------------------------------------------------------------
function scanFrame() {
  const found = new Map();
  let skipped = 0; // tainted canvases and blob: URLs the popup cannot read
  // Attributes zoom/lightbox/lazy-load plugins use to point at the full-size file.
  const ORIGINAL_ATTRS = ['data-original', 'data-orig-file', 'data-large_image', 'data-zoom-image', 'data-full-url', 'data-hires'];
  const IMAGE_PATH = /\.(?:jpe?g|png|webp|gif|avif|bmp|tiff?)$/i;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const add = (src, kind, hints = []) => {
    if (!src) return;
    if (src.startsWith('blob:')) { skipped++; return; }
    const entry = found.get(src);
    if (entry) entry.hints.push(...hints);
    else found.set(src, { src, kind, hints });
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
      // Only HTML elements and the outer <svg> can have a CSS background; skipping the
      // path/g/... inside inline SVGs saves a getComputedStyle call per node on icon-heavy pages.
      if (el.namespaceURI === SVG_NS && tag !== 'svg') continue;

      if (tag === 'img') {
        const hints = ORIGINAL_ATTRS.map((a) => absolute(el.getAttribute(a))).filter(Boolean);
        const link = el.closest('a[href]');
        if (link && IMAGE_PATH.test(link.pathname)) hints.push(link.href);

        const lazy = el.getAttribute('data-src');
        const lazySet = el.getAttribute('data-srcset');
        const set = el.getAttribute('srcset');
        const own = (set && largestOfSrcset(set)) || el.currentSrc || el.getAttribute('src');
        // A data: src next to data-src is a lazy-load placeholder, not content.
        if (own && !(lazy && own.startsWith('data:'))) {
          add(own.startsWith('data:') ? own : absolute(own), 'img', hints);
        }
        if (lazy) add(absolute(lazy), 'lazy', hints);
        if (lazySet) add(absolute(largestOfSrcset(lazySet)), 'lazy', hints);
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
const MIME_EXT = { 'svg+xml': 'svg', jpeg: 'jpg', 'x-icon': 'ico', 'vnd.microsoft.icon': 'ico' };
const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp', 'svg', 'tif', 'tiff', 'ico']);
// Servers often label images application/octet-stream; anything else (text/html, JSON, ...) is not an image.
const isImageType = (type) => type === '' || type.startsWith('image/') || type === 'application/octet-stream';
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
// The page controls the URL, so it must not decide the saved file type (e.g. 'x.exe'):
// an extension is kept only if it is an image one; otherwise it comes from the MIME
// type or the data: URI, and as a last resort the name gets '.img'.
function fileNameOf(img, index, mimeType = '') {
  const src = originalUrl(img.src);
  let name = baseNameOf(src);
  const current = /\.([a-z0-9]{2,5})$/i.exec(name)?.[1].toLowerCase();
  if (!IMAGE_EXTS.has(current)) {
    const fromData = src.startsWith('data:') ? extOf(src) : '';
    const ext = [extFromMime(mimeType), fromData].find((e) => IMAGE_EXTS.has(e)) ?? 'img';
    name += '.' + ext;
  }
  return `${String(index + 1).padStart(3, '0')}-${name}`;
}

// ---------------------------------------------------------------------------
// Original-image resolution. Rewrite rules are guesses; findOriginal() only
// keeps a candidate that loads and is larger than the scanned image.
// ---------------------------------------------------------------------------
const PROBE_CONCURRENCY = 4;
const RESIZE_PARAMS = ['w', 'h', 'width', 'height', 'resize', 'fit', 'crop'];
const PATH_RULES = [
  [/-\d+x\d+(\.[a-z0-9]+)$/i, '$1'],                                                              // WordPress: name-300x200.jpg
  [/_(?:\d+x\d*|x\d+|pico|icon|thumb|small|compact|medium|large|grande)(\.[a-z0-9]+)$/i, '$1'], // Shopify: name_300x.jpg
  [/\/thumb\/(.+\.\w+)\/\d+px-[^/]+$/, '/$1'],                                                    // Wikimedia: /thumb/a/ab/F.jpg/300px-F.jpg
  [/\._[^./]+_(\.[a-z0-9]+)$/i, '$1'],                                                            // Amazon: id._SX300_.jpg
  [/=[swh]\d+[\w-]*$/, '=s0'],                                                                    // Google image hosts: id=w300-h200
  [/^\/\d+x\//, '/originals/'],                                                                   // Pinterest: /236x/ab/id.jpg
];

function derivedUrl(src) {
  if (src.startsWith('data:')) return src;
  const u = new URL(src);
  for (const [pattern, replacement] of PATH_RULES) u.pathname = u.pathname.replace(pattern, replacement);
  for (const param of RESIZE_PARAMS) u.searchParams.delete(param);
  if (u.hostname === 'pbs.twimg.com' && u.searchParams.has('name')) u.searchParams.set('name', 'orig');
  return u.href;
}

function measure(url) {
  return new Promise((resolve, reject) => {
    const probe = new Image();
    probe.onload = () => resolve({ w: probe.naturalWidth, h: probe.naturalHeight });
    probe.onerror = () => reject(new Error('load failed'));
    probe.src = url;
  });
}

// Largest of {scanned src, page hints, derived URL} that actually loads.
// A candidate that fails to load is a wrong guess, not an error, and so is
// a URL the rewrite rules cannot handle.
async function findOriginal(img) {
  let best;
  try { best = { url: img.src, ...(await measure(img.src)) }; } catch { return { url: img.src }; }
  const candidates = new Set(img.hints);
  try { candidates.add(derivedUrl(img.src)); } catch { /* unparsable URL: no derived guess */ }
  for (const url of candidates) {
    if (url === img.src || !ALLOWED_SRC.test(url)) continue;
    try {
      const size = await measure(url);
      if (size.w * size.h > best.w * best.h) best = { url, ...size };
    } catch { /* wrong guess */ }
  }
  return best;
}

async function resolveOriginals(images) {
  const queue = images.filter((i) => !state.originals.has(i.src));
  const worker = async () => {
    for (let img = queue.shift(); img; img = queue.shift()) {
      const original = await findOriginal(img);
      if (!state.cards.has(img.src)) continue; // removed by a rescan meanwhile
      state.originals.set(img.src, original);
      updateBadge(img.src);
      if (needsRerender()) scheduleRender();
    }
  };
  await Promise.all(Array.from({ length: PROBE_CONCURRENCY }, worker));
}

// ---------------------------------------------------------------------------
// State and DOM
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const state = {
  images: [],              // [{ src, kind, format, hints }]
  selected: new Set(),     // src values
  formats: new Set(FORMATS),
  sort: 'default',
  minSize: 0,              // px; hides images whose shorter side is smaller
  dims: new Map(),         // src -> { w, h }, filled when thumbnails load
  cards: new Map(),        // src -> cell element (.cell wraps the .card and its preview button)
  originals: new Map(),    // src -> { url, w, h } (url === src when no larger original was found)
  order: [],               // src values in the order the cells currently sit in the grid
  resolving: Promise.resolve(),
};

const originalUrl = (src) => state.originals.get(src)?.url ?? src;
const sizeOf = (src) => { const o = state.originals.get(src); return o?.w ? o : state.dims.get(src); };

function updateBadge(src) {
  const size = sizeOf(src);
  if (!size) return;
  const upgraded = originalUrl(src) !== src;
  const badge = state.cards.get(src).querySelector('.badge');
  badge.textContent = `${size.w}x${size.h}` + (upgraded ? ' ↑' : '');
  badge.title = upgraded ? 'Larger original found' : '';
}

function setStatus(text, isError = false) {
  const el = $('status');
  el.textContent = text;
  el.classList.toggle('error', isError);
}

// Images with no known size (failed or intrinsically unsized, e.g. some SVGs) stay visible.
const bigEnough = (src) => {
  const size = sizeOf(src);
  return !size?.w || Math.min(size.w, size.h) >= state.minSize;
};
const visible = () => state.images.filter((i) => state.formats.has(i.format) && bigEnough(i.src));
// Sort or size filter depends on dimensions that arrive after the first render.
const needsRerender = () => state.sort === 'resolution' || state.minSize > 0;
const targets = () => visible().filter((i) => state.selected.has(i.src));

async function resolvedTargets() {
  await state.resolving;
  return targets();
}

function sorted(list) {
  const copy = [...list];
  if (state.sort === 'name') {
    const names = new Map(copy.map((i) => [i.src, baseNameOf(i.src)]));
    copy.sort((a, b) => names.get(a.src).localeCompare(names.get(b.src)));
  } else if (state.sort === 'resolution') {
    const area = (i) => { const d = sizeOf(i.src); return d ? d.w * d.h : 0; };
    copy.sort((a, b) => area(b) - area(a));
  }
  return copy;
}

// A cell holds the selectable card (role=checkbox) and, as its sibling, the
// preview button: interactive elements must not be nested inside a checkbox.
function buildCell(img) {
  const cell = document.createElement('div');
  cell.className = 'cell';

  const card = document.createElement('div');
  card.className = 'card';
  card.tabIndex = 0;
  card.setAttribute('role', 'checkbox');
  card.setAttribute('aria-checked', 'false');
  card.setAttribute('aria-label', baseNameOf(img.src));

  const thumb = document.createElement('img');
  thumb.alt = '';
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
  preview.addEventListener('click', () => openModal(img));

  thumb.addEventListener('load', () => {
    state.dims.set(img.src, { w: thumb.naturalWidth, h: thumb.naturalHeight });
    updateBadge(img.src);
    if (needsRerender()) scheduleRender();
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

  card.append(thumb, kind, badge);
  cell.append(card, preview);
  return cell;
}

function syncCard(src) {
  const on = state.selected.has(src);
  const card = state.cards.get(src).querySelector('.card');
  card.classList.toggle('selected', on);
  card.setAttribute('aria-checked', String(on));
}

// Cells are built once; filtering/sorting only hides and reorders them,
// so thumbnails are never reloaded.
// Late results (thumbnail loads, original probes) re-render at most a few times per
// second: large pages are not re-laid-out on every result and cards do not jump
// under the pointer while sizes are still arriving.
const RENDER_THROTTLE_MS = 400;
let renderTimer = 0;
function scheduleRender() {
  if (renderTimer) return;
  renderTimer = setTimeout(() => { renderTimer = 0; render(); }, RENDER_THROTTLE_MS);
}

function render() {
  const grid = $('grid');
  const shown = new Set(visible().map((i) => i.src));
  const order = sorted(state.images).map((i) => i.src);
  for (const src of order) state.cards.get(src).hidden = !shown.has(src);
  // Moving every cell is the expensive part, so only do it when the order changed.
  if (order.length !== state.order.length || order.some((src, i) => src !== state.order[i])) {
    for (const src of order) grid.appendChild(state.cards.get(src)); // moves the existing node
    state.order = order;
  }
  const counts = Object.fromEntries(FORMATS.map((f) => [f, 0]));
  for (const i of state.images) counts[i.format]++;
  for (const f of FORMATS) document.querySelector(`[data-count="${f}"]`).textContent = counts[f];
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
// Preview modal (role=dialog: focus moves in, is trapped, and returns on close)
// ---------------------------------------------------------------------------
let modalOpener = null;

function openModal(img) {
  const url = originalUrl(img.src);
  modalOpener = document.activeElement;
  $('modal-img').src = url;
  $('modal-url').value = url;
  $('modal').hidden = false;
  $('modal-close').focus();
}

function closeModal() {
  $('modal').hidden = true;
  $('modal-img').removeAttribute('src');
  modalOpener?.focus();
  modalOpener = null;
}

function trapFocus(e) {
  const first = $('modal-close');
  const last = $('modal-url');
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
const ZIP_FETCH_CONCURRENCY = 6;
const ZIP_FETCH_TIMEOUT_MS = 30000; // per image, includes reading the body

async function run(label, action) {
  const buttons = ['download-direct', 'download-zip', 'copy-links', 'rescan'].map($);
  buttons.forEach((b) => { b.disabled = true; });
  setStatus(label);
  try {
    setStatus(await action());
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    $('rescan').disabled = false;
    updateActions();
  }
}

// A blob: URL lives as long as this page; release it once Chrome has finished with it.
function revokeWhenDone(downloadId, url) {
  const onChanged = (delta) => {
    if (delta.id !== downloadId || !delta.state || delta.state.current === 'in_progress') return;
    chrome.downloads.onChanged.removeListener(onChanged);
    URL.revokeObjectURL(url);
  };
  chrome.downloads.onChanged.addListener(onChanged);
}

// Starts one download. With revoke, `url` is a blob: URL this page created and is released afterwards.
async function startDownload(url, filename, revoke = false) {
  let id;
  try {
    id = await chrome.downloads.download({ url, filename: filePrefix() + filename, conflictAction: 'uniquify' });
  } catch (err) {
    if (revoke) URL.revokeObjectURL(url);
    throw err;
  }
  if (revoke) revokeWhenDone(id, url);
  return id;
}

// Chrome limits URL length (about 2 MB), which a large canvas data: URI can exceed,
// so data: URIs are handed over as blob: URLs.
async function downloadImage(url, filename) {
  if (!url.startsWith('data:')) return startDownload(url, filename);
  const blob = await (await fetch(url)).blob();
  return startDownload(URL.createObjectURL(blob), filename, true);
}

async function downloadDirect() {
  const list = await resolvedTargets();
  const results = await Promise.allSettled(list.map((img, i) =>
    downloadImage(originalUrl(img.src), fileNameOf(img, i))));
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) throw new Error(`${failed.length} of ${list.length} downloads failed: ${failed[0].reason.message}`);
  return `Started ${list.length} download(s).`;
}

// Fetches with a small worker pool and a per-image timeout, so neither a large
// selection nor one unresponsive host can exhaust memory or block the ZIP forever.
// Cookies are sent (credentials: 'include') so a ZIP can fetch what Direct download and the
// thumbnails already get. Responses that are not images are rejected.
// Returns, per image, either { blob } or { error }.
async function fetchAll(list) {
  const results = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      try {
        const res = await fetch(originalUrl(list[i].src), {
          credentials: 'include',
          signal: AbortSignal.timeout(ZIP_FETCH_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (!isImageType(blob.type)) throw new Error(`not an image (${blob.type})`);
        results[i] = { blob };
      } catch (error) {
        results[i] = { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(ZIP_FETCH_CONCURRENCY, list.length) }, worker));
  return results;
}

async function downloadZip() {
  const list = await resolvedTargets();
  const fetched = await fetchAll(list);

  const entries = [];
  fetched.forEach((r, i) => {
    if (!r.blob) return;
    entries.push({ name: fileNameOf(list[i], i, r.blob.type), blob: r.blob });
  });
  const added = entries.length;
  if (added === 0) throw new Error(`Could not fetch any of the ${list.length} images.`);

  const url = URL.createObjectURL(await createZip(entries));
  await startDownload(url, 'images.zip', true);
  const failed = list.length - added;
  return failed ? `ZIP started with ${added} image(s); ${failed} could not be fetched as images.` : `ZIP started with ${added} image(s).`;
}

async function copyLinks() {
  const list = await resolvedTargets();
  await navigator.clipboard.writeText(list.map((i) => originalUrl(i.src)).join('\n'));
  return `Copied ${list.length} link(s).`;
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
async function resolveTabId() {
  const param = new URLSearchParams(location.search).get('tabId');
  if (param) return Number(param);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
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
  // Slider and number box edit the same value; each updates the other, never itself
  // (rewriting the box mid-typing would fight the user).
  const setMinSize = (value, mirror) => {
    state.minSize = Math.max(0, Number(value) || 0);
    $(mirror).value = state.minSize;
    render();
  };
  $('min-size').addEventListener('input', (e) => setMinSize(e.target.value, 'min-size-value'));
  $('min-size-value').addEventListener('input', (e) => setMinSize(e.target.value, 'min-size'));
  $('select-all').addEventListener('click', () => {
    visible().forEach((i) => { state.selected.add(i.src); syncCard(i.src); });
    updateActions();
  });
  $('deselect').addEventListener('click', () => {
    state.selected.clear();
    state.images.forEach((i) => syncCard(i.src));
    updateActions();
  });

  $('rescan').addEventListener('click', () => run('Scanning page…', () => refresh(tabId)));
  $('download-direct').addEventListener('click', () => run('Starting downloads…', downloadDirect));
  $('download-zip').addEventListener('click', () => run('Building ZIP…', downloadZip));
  $('copy-links').addEventListener('click', () => run('Copying…', copyLinks));

  $('modal-close').addEventListener('click', closeModal);
  $('modal').addEventListener('click', (e) => { if (e.target === $('modal')) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if ($('modal').hidden) return;
    if (e.key === 'Escape') closeModal();
    else if (e.key === 'Tab') trapFocus(e);
  });
}

// Scan the tab and sync the grid. Cells for images that are still present are
// kept (no thumbnail reload, selection preserved); gone ones are removed, new ones added.
async function refresh(tabId) {
  const { images, skipped } = await scan(tabId);
  const grid = $('grid');
  const present = new Set(images.map((i) => i.src));
  for (const [src, cell] of state.cards) {
    if (present.has(src)) continue;
    cell.remove();
    state.cards.delete(src);
    state.selected.delete(src);
    state.dims.delete(src);
    state.originals.delete(src);
  }
  for (const img of images) {
    if (state.cards.has(img.src)) continue;
    const cell = buildCell(img);
    state.cards.set(img.src, cell);
    grid.append(cell);
  }
  state.images = images;

  grid.querySelector('.empty')?.remove();
  if (images.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No images found on this page.';
    grid.append(empty);
  }
  render();
  state.resolving = state.resolving.then(() => resolveOriginals(images));
  return `Found ${images.length} image(s).` + (skipped ? ` ${skipped} item(s) skipped (tainted canvas, blob:, malformed or non-image URL).` : '');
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
  $('rescan').disabled = false;
  setStatus('Scanning page…');
  setStatus(await refresh(tabId));
}

init().catch((err) => setStatus(`Cannot scan this page: ${err.message}`, true));
