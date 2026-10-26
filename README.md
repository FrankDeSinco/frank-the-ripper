# Frank The Ripper (Chrome Extension)

**Frank The Ripper** is a powerful and lightweight Google Chrome extension (Manifest V3) designed to detect, preview, filter, and download images from any active webpage easily and efficiently.

## 🌟 Key Features

* **Advanced Media Extraction:** Scans and collects images from standard `<img>` tags, CSS background images, HTML5 `<canvas>` elements, inline `<svg>` graphics, Base64 (Data URIs), lazy-loaded images (`data-src`, `srcset`), **Shadow DOM** roots, and **iFrames** across the webpage.
* **Format Filtering:** Toggle visibility between JPG, PNG, WebP and Other image formats with one-click checkboxes.
* **Flexible Sorting Options:** Sort discovered images by **Default Order**, **Name (A–Z)**, or **Resolution (Largest First)**.
* **Image Dimension Badges:** Displays resolution details (e.g., `1920x1080`) directly on each thumbnail preview.
* **Full Preview Modal:** Zoom into images and view their full direct URLs or Data URIs without leaving the extension popup.
* **Multiple Download Options:**
  * **Direct Download:** Save selected images straight to your default downloads directory.
  * **ZIP Archive:** Compress selected images (including decoded Base64, Canvas, and SVG files) into a single `.zip` file archive.
* **Rescan:** Re-read the page after it changes (infinite scroll, lazy loading); your selection is kept for images that are still there.
* **Bulk Copy Links:** Instantly copy all selected image URLs or Data URIs directly to your system clipboard.
* **Expandable Layout:** Open the tool in a full browser tab for higher visibility and larger grid views.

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
2. Open **Frank The Ripper** from your Chrome extension toolbar.
3. Use the **format checkboxes** (JPG, PNG, WebP, Other) or **sort menu** to organize the extracted images.
4. Click on individual image cards to select or deselect them. Use **Select All** or **Deselect** for quick selection.
5. Choose your desired action:
   * **Download Direct:** Downloads all selected files individually.
   * **Download ZIP:** Packages all selected images into a downloadable `.zip` file.
   * **Copy Selected Links:** Copies image URLs or Data URIs to your clipboard.