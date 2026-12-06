# Frank The Ripper (Chrome Extension)

**Frank The Ripper** is a powerful and lightweight Google Chrome extension (Manifest V3) designed to detect, preview, filter, and download images from any active webpage easily and efficiently.

Requires Chrome 103 or newer.

## 🌟 Key Features

* **Advanced Media Extraction:** Scans and collects images from standard `<img>` tags, CSS background images, HTML5 `<canvas>` elements, inline `<svg>` graphics, Base64 (Data URIs), lazy-loaded images (`data-src`, `srcset`), **Shadow DOM** roots, and **iFrames** across the webpage.
* **Original Image Detection:** When a scanned image looks like a preview or thumbnail, the extension looks for the full-size original and uses it instead. Candidates come from:
  * a wrapping `<a href>` that points at an image file (the classic lightbox pattern),
  * zoom and lazy-load attributes such as `data-original`, `data-orig-file`, `data-large_image`, `data-zoom-image`, `data-full-url` and `data-hires`,
  * known CDN thumbnail URL patterns (WordPress, Shopify, Wikimedia, Amazon, Google image hosts, Pinterest, Twitter/X) and common resize query parameters (`w`, `h`, `width`, `height`, `resize`, `fit`, `crop`).

  A candidate is only used if it actually loads **and** has a larger resolution than the scanned image, so a wrong guess is harmless. Images with a larger original found are marked with **↑** on the resolution badge. The preview, **Download Direct**, **Download ZIP**, **Copy Selected Links** and the **Resolution** sort all use the original.
* **Format Filtering:** Toggle visibility between JPG, PNG, WebP and Other image formats with one-click checkboxes.
* **Minimum Size Filter:** A slider (0–5000 px, in steps of 10) hides small images such as icons and tracking pixels. Type an exact value in the number box next to it when the slider is not precise enough; both controls stay in sync.
  * An image passes when its **shorter side** is at least the chosen value, so a very wide, very thin banner is filtered out too.
  * The original's size is used when one was found, so a small thumbnail with a large original stays visible.
  * Images with no known size (failed to load, or SVGs without intrinsic dimensions) stay visible.
  * Hidden images are excluded from **Select all** and from every download or copy action.
* **Flexible Sorting Options:** Sort discovered images by **Default Order**, **Name (A–Z)**, or **Resolution (Largest First)**.
* **Image Dimension Badges:** Displays resolution details (e.g., `1920x1080`) directly on each thumbnail preview.
* **Full Preview Modal:** Zoom into images and view their full direct URLs or Data URIs without leaving the extension popup. For images with a larger original, the original is shown. The modal is keyboard accessible: focus moves into it, stays inside it, and returns to the preview button on close (Esc closes it).
* **Multiple Download Options:**
  * **Direct Download:** Save selected images straight to your default downloads directory. File names keep the image extension from the page's URL only if it is an image extension; otherwise it is derived from the file type or set to `.img`.
  * **ZIP Archive:** Compress selected images (including decoded Base64, Canvas, and SVG files) into a single `.zip` file archive. Images are fetched six at a time with a 30-second limit each, with your cookies for that site (the same as Direct download). An image that fails, times out or is not served as an image is skipped and reported.
* **Rescan:** Re-read the page after it changes (infinite scroll, lazy loading); your selection is kept for images that are still there.
* **Bulk Copy Links:** Instantly copy all selected image URLs or Data URIs directly to your system clipboard.
* **Expandable Layout:** Open the tool in a full browser tab for higher visibility and larger grid views.

## 🔐 Permissions

| Permission | Why it is needed |
|---|---|
| `scripting` | Injects the scanner into the current tab and its frames when you open the extension. |
| `downloads` | Saves images and the ZIP into a `FrankTheRipper` folder in your downloads directory. |
| `host_permissions: <all_urls>` | The scanner must run in the page and in cross-origin iframes on any site you choose to scan, and ZIP creation fetches image files from their hosts, which the browser only allows across origins with host permission. |

The extension has no background script, no remote code, and no analytics. Page data is processed on your device; the only thing stored is a flag that records that you accepted the in-product disclosure.

## 📁 Project Folder Structure

```
Frank The Ripper/
├── manifest.json         # Extension Manifest V3 metadata and permissions
├── popup.html            # Main popup UI markup
├── README.md             # Project documentation
├── LICENSE               # MIT License
├── assets/               # Icon graphics
│   ├── icon-16.png       # 16x16 icon
│   ├── icon-32.png       # 32x32 icon
│   ├── icon-48.png       # 48x48 icon
│   └── icon-128.png      # 128x128 icon (Chrome Web Store)
├── css/                  # Styling assets
│   └── style.css         # Popup stylesheet
└── js/                   # JavaScript files
    ├── popup.js          # Core extension logic and DOM handler
    └── zip.js            # Small stored-ZIP writer (no third-party code)
```

## 📋 How to Use

1. Navigate to any webpage containing images. On first use, read and accept the short in-product disclosure.
2. Open **Frank The Ripper** from your Chrome extension toolbar. For pages with many images, click **Expand** to work in a full tab.
3. Use the **format checkboxes** (JPG, PNG, WebP, Other), the **sort menu** and the **Min size** slider (or number box) to organize the extracted images and hide small ones.
4. Click on individual image cards to select or deselect them (with the keyboard: Tab to a card, then Space or Enter). Use **Select all** or **Deselect** for quick selection.
5. Choose your desired action:
   * **Download Direct:** Downloads all selected files individually.
   * **Download ZIP:** Packages all selected images into a downloadable `.zip` file.
   * **Copy Selected Links:** Copies image URLs or Data URIs to your clipboard.

## ⚠️ Notes and Limitations

* **Original detection is heuristic.** The attribute names and CDN rewrite rules cover common cases, not every site. If no larger original loads, the scanned image is kept.
* **Extra requests.** To look for originals, the extension requests guessed variants of image addresses (for example with size suffixes removed) in addition to the images the page uses. This is disclosed on first use.
* **Bandwidth.** Verifying an original loads each candidate in full, four at a time. Pages with many multi-megabyte originals use real bandwidth.
* **Popup lifetime.** The popup closes when it loses focus, which cancels original detection in progress and may interrupt a ZIP download that is still starting. Use **Expand** for reliable results, especially for large selections.
* **Short waits before actions.** Download and copy actions wait for original detection to finish, so a click right after a scan can pause briefly.
* **Hotlink protection.** An original on a site that blocks hotlinking fails to load and the scanned URL is kept.
* **Many images.** Sorting by resolution or filtering by size while sizes are still arriving refreshes the grid a few times per second, not on every result. Scanning reads the style of every element in every frame and re-encodes every canvas on each scan, so very large or animated pages scan slowly.
* **No de-duplication.** Two thumbnails that resolve to the same original are both listed and would be downloaded twice.
* **Coverage gaps.** Closed shadow roots, CSS pseudo-element backgrounds (`::before`/`::after`), `<video poster>`, and `mask-image`/`border-image` are not scanned.
