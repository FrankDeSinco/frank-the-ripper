<a id="readme-top"></a>

[![Contributors][contributors-shield]][contributors-url]
[![Forks][forks-shield]][forks-url]
[![Stargazers][stars-shield]][stars-url]
[![Issues][issues-shield]][issues-url]
[![MIT License][license-shield]][license-url]

<br />
<div align="center">
  <a href="https://github.com/FrankDeSinco/frank-the-ripper">
    <img src="assets/icon-128.png" alt="Frank The Ripper logo" width="128" height="128">
  </a>

  <h3 align="center">Frank The Ripper</h3>

  <p align="center">
    A fast, lightweight Chrome extension that finds, previews, filters, and downloads images from any webpage.
    <br />
    <a href="https://github.com/FrankDeSinco/frank-the-ripper/issues/new?labels=bug"><strong>Report Bug</strong></a>
    &middot;
    <a href="https://github.com/FrankDeSinco/frank-the-ripper/issues/new?labels=enhancement"><strong>Request Feature</strong></a>
  </p>
</div>

<details>
  <summary>Table of Contents</summary>
  <ol>
    <li>
      <a href="#about-the-project">About The Project</a>
      <ul>
        <li><a href="#built-with">Built With</a></li>
        <li><a href="#key-features">Key Features</a></li>
      </ul>
    </li>
    <li><a href="#project-folder-structure">Project Folder Structure</a></li>
    <li>
      <a href="#getting-started">Getting Started</a>
      <ul>
        <li><a href="#prerequisites">Prerequisites</a></li>
        <li><a href="#installation">Installation</a></li>
      </ul>
    </li>
    <li><a href="#usage">Usage</a></li>
    <li><a href="#permissions-and-privacy">Permissions and Privacy</a></li>
    <li><a href="#notes-and-limitations">Notes and Limitations</a></li>
    <li><a href="#contributing">Contributing</a></li>
    <li><a href="#license">License</a></li>
    <li><a href="#contact">Contact</a></li>
    <li><a href="#acknowledgments">Acknowledgments</a></li>
  </ol>
</details>

## About The Project

Frank The Ripper scans the active webpage, collects available image sources, and turns them into a filterable, downloadable grid. It works across common image elements and page structures, including CSS backgrounds, canvases, inline SVGs, lazy-loaded images, shadow DOM roots, and frames.

The extension requires **Chrome 103 or newer** and is designed to run entirely in the browser.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Built With

- HTML
- CSS
- JavaScript
- Chrome Extension Manifest V3
- AI-assisted development using Claude for the majority of the implementation alongside GitHub Copilot.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

### Key Features

- **Broad page scanning:** Finds images in `<img>` tags, CSS backgrounds, canvases, inline SVGs, Data URIs, lazy-loaded attributes, shadow DOM roots, and frames.
- **Original-image recovery:** Looks for full-size originals through wrapping links, common data attributes, and known thumbnail URL patterns.
- **Resolution verification:** Uses a larger original only after it successfully loads and exceeds the scanned image's resolution.
- **Format filtering:** Show or hide JPG, PNG, WebP, and other formats.
- **Minimum-size filtering:** Filter images by their shorter side, with synchronized slider and exact-value controls.
- **Flexible sorting:** Sort by default order, name, or largest resolution first.
- **Image previews:** Inspect a zoomable image and its direct URL or Data URI in an accessible modal.
- **Multiple downloads:** Save selections directly or bundle them into a ZIP archive.
- **Link copying:** Copy selected image URLs or Data URIs to the clipboard.
- **Rescanning:** Refresh results after the page changes without losing selections for images that remain.
- **Expanded view:** Open the extension in a full browser tab for larger grids.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Project Folder Structure

```
Frank The Ripper/
├── manifest.json         # Extension Manifest V3 metadata and permissions
├── popup.html            # Main popup UI markup
├── README.md             # Project documentation
├── LICENSE               # MIT License
├── INSTALL.md            # Unpacked-extension installation guide
├── assets/               # Icon graphics
│   ├── icon-16.png       # 16x16 icon
│   ├── icon-32.png       # 32x32 icon
│   ├── icon-48.png       # 48x48 icon
│   └── icon-128.png      # 128x128 icon
├── css/                  # Styling assets
│   └── style.css         # Popup stylesheet
└── js/                   # JavaScript files
    ├── popup.js          # Core extension logic and DOM handler
    └── zip.js            # Small stored-ZIP writer
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Getting Started

Frank The Ripper is currently distributed from GitHub and can be loaded as an unpacked Chrome extension.

### Prerequisites

- Chrome 103 or newer
- A Chromium-based browser such as Edge or Brave should also work
- Git or a downloaded ZIP archive

### Installation

For the complete setup and troubleshooting guide, see [INSTALL.md](INSTALL.md).

1. Download or clone the repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the folder containing `manifest.json`.
5. Pin **Frank The Ripper** to the browser toolbar.

```sh
git clone https://github.com/FrankDeSinco/frank-the-ripper.git
```

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Usage

1. Open a webpage containing images.
2. Open Frank The Ripper from the browser toolbar.
3. Accept the in-product disclosure on first use.
4. Filter formats and minimum size, or sort the available images.
5. Select individual cards or use **Select all**.
6. Choose **Download Direct**, **Download ZIP**, or **Copy Selected Links**.

Click **Expand** to open the extension in a full tab for larger selections and more reliable downloads.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Permissions and Privacy

| Permission | Purpose |
|---|---|
| `scripting` | Inject the scanner into the current tab and readable frames. |
| `downloads` | Save files and ZIP archives to your downloads folder, with an `ftrYYYYMMDD_` filename prefix. |
| `host_permissions: <all_urls>` | Read pages and fetch images across origins on sites the user chooses to scan. |

There is no background script, remote code, analytics service, or server submission. Page data is processed on the device. The only stored preference is a flag recording acceptance of the in-product disclosure.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Notes and Limitations

- Original-image detection is heuristic and does not cover every CDN or image implementation.
- Looking for originals may add extra image requests and bandwidth usage.
- ZIP downloads fetch up to six images concurrently and allow 30 seconds per image.
- The popup closes when it loses focus; use the expanded tab for large selections or long downloads.
- Download and copy actions may wait briefly for original-image checks to finish.
- Hotlink protection or cross-origin restrictions can prevent an original from loading.
- Large or animated pages can scan slowly because styles and canvas content may need repeated processing.
- Matching images are not de-duplicated, so one original represented twice may appear twice.
- Closed shadow roots, CSS pseudo-element backgrounds, video posters, and mask or border images are not currently scanned.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contributing

Contributions are welcome. To contribute:

1. Fork the project.
2. Create a feature branch (`git checkout -b feature/YourFeature`).
3. Commit your changes.
4. Push the branch.
5. Open a pull request.

Please use the issue tracker for reproducible bugs and clearly scoped feature requests.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for details.

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Contact

Frank DeSinco

Project: [https://github.com/FrankDeSinco/frank-the-ripper](https://github.com/FrankDeSinco/frank-the-ripper)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

## Acknowledgments

- [othneildrew/Best-README-Template](https://github.com/othneildrew/Best-README-Template) for the README structure
- [Shields.io](https://shields.io) for repository badges
- [Choose an Open Source License](https://choosealicense.com)

<p align="right">(<a href="#readme-top">back to top</a>)</p>

[contributors-shield]: https://img.shields.io/github/contributors/FrankDeSinco/frank-the-ripper.svg?style=for-the-badge
[contributors-url]: https://github.com/FrankDeSinco/frank-the-ripper/graphs/contributors
[forks-shield]: https://img.shields.io/github/forks/FrankDeSinco/frank-the-ripper.svg?style=for-the-badge
[forks-url]: https://github.com/FrankDeSinco/frank-the-ripper/network/members
[stars-shield]: https://img.shields.io/github/stars/FrankDeSinco/frank-the-ripper.svg?style=for-the-badge
[stars-url]: https://github.com/FrankDeSinco/frank-the-ripper/stargazers
[issues-shield]: https://img.shields.io/github/issues/FrankDeSinco/frank-the-ripper.svg?style=for-the-badge
[issues-url]: https://github.com/FrankDeSinco/frank-the-ripper/issues
[license-shield]: https://img.shields.io/github/license/FrankDeSinco/frank-the-ripper.svg?style=for-the-badge
[license-url]: https://github.com/FrankDeSinco/frank-the-ripper/blob/main/LICENSE
