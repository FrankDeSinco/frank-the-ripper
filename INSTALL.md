# 🚀 Install Frank The Ripper from GitHub

Frank The Ripper is not on the Chrome Web Store *(yet)*, so you install it manually in **Developer mode**. It takes about two minutes.

**Requires Chrome 103 or newer** (also works in Edge, Brave and other Chromium browsers).

---

## 📥 Step 1: Download the extension

**Option A: Download as a ZIP (easiest)**

1. Open the extension's GitHub repository page.
2. Click the green **`<> Code`** button.
3. Choose **Download ZIP**.
4. Find the downloaded file (usually in your `Downloads` folder).
5. **Unzip it**:
   * **Windows:** right-click the ZIP → **Extract All…**
   * **macOS:** double-click the ZIP.
   * **Linux:** right-click → **Extract Here**, or run `unzip <file>.zip`.

**Option B: Clone with Git**

```bash
git clone <repository-url>
```

Replace `<repository-url>` with the address shown under the green **Code** button.

---

## 📁 Step 2: Check the folder

Open the unzipped folder and make sure you can see `manifest.json` **directly inside it**. This is the folder Chrome needs.

```
Frank The Ripper/
├── manifest.json     ← must be here
├── popup.html
├── assets/
├── css/
└── js/
```

> ⚠️ **Common mistake:** ZIP files from GitHub often unpack into a folder **inside** another folder (for example `frank-the-ripper-main/frank-the-ripper-main/`). If you do not see `manifest.json` right away, open the inner folder.

> 💡 **Tip:** Move the folder somewhere permanent (for example `Documents/Extensions/`). Chrome loads the extension from this location, so if you delete or move the folder later, the extension stops working.

---

## 🔧 Step 3: Enable Developer mode

1. Open Chrome and go to:
   ```
   chrome://extensions
   ```
2. In the **top-right corner**, switch **Developer mode** **on**.

Three new buttons appear: **Load unpacked**, **Pack extension** and **Update**.

---

## 📦 Step 4: Load the extension

1. Click **Load unpacked**.
2. Select the folder that contains `manifest.json`.
3. Click **Select Folder** (Windows/Linux) or **Open** (macOS).

**Frank The Ripper** now appears in your extensions list with no errors.

---

## 📌 Step 5: Pin it to your toolbar

1. Click the **puzzle-piece icon** 🧩 in the Chrome toolbar.
2. Find **Frank The Ripper**.
3. Click the **pin icon** 📌 next to it.

The icon now stays visible for one-click access.

---

## ✅ Step 6: Try it out

1. Go to any webpage with images.
2. Click the **Frank The Ripper** icon.
3. On first use, read and click **Agree and scan this page**.
4. Select the images you want, then choose **Download direct**, **Download ZIP** or **Copy selected links**.

> 💡 For pages with many images, click **Expand** to work in a full tab. The popup closes when it loses focus, which can interrupt a ZIP that is still starting.

---

## 🔄 Updating to a new version

1. Download the new version from GitHub (or run `git pull` if you cloned).
2. Replace the old folder contents with the new files.
3. Go to `chrome://extensions`.
4. Click the **reload icon** ⟳ on the Frank The Ripper card.
5. Refresh any tabs you want to scan.

---

## 🗑️ Uninstalling

1. Go to `chrome://extensions`.
2. Click **Remove** on the Frank The Ripper card.
3. Confirm. You can then delete the folder.

---

## 🛠️ Troubleshooting

| Problem | Solution |
|---|---|
| **"Manifest file is missing or unreadable"** | You selected the wrong folder. Select the one that directly contains `manifest.json`. |
| **Extension does not appear after loading** | Make sure **Developer mode** is on, then click **Load unpacked** again. |
| **"Cannot scan this page"** | Chrome blocks extensions on pages like `chrome://…` and the Chrome Web Store. Try a normal website. |
| **No images found / list looks outdated** | Click **Rescan**, or refresh the page and reopen the extension. |
| **Extension stopped working after a Chrome restart** | Check that the folder was not moved or deleted, and that it is still enabled on `chrome://extensions`. |
| **Chrome shows a "Disable developer mode extensions" warning** | This is normal for unpacked extensions. Dismiss it or keep the extension enabled. |
| **Does not load on an older Chrome** | Update Chrome. Version **103 or newer** is required. |

---

## 🔐 What permissions does it ask for?

| Permission | Why it is needed |
|---|---|
| `scripting` | Runs the image scanner in the current tab when you open the extension. |
| `downloads` | Saves images and ZIP files to your downloads directory, with an `ftrYYYYMMDD_` filename prefix. |
| `host_permissions: <all_urls>` | Lets the scanner read pages and fetch images from any site you choose to scan. |

Everything runs on your device. There is no analytics and no remote code. The only thing stored is a flag that remembers you accepted the in-product disclosure.
