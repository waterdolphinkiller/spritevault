# SpriteVault: Free Sprite Sheet Slicer That Runs in Your Browser

**Split any sprite sheet into clean, transparent PNGs.** Hand-drawn or AI-generated, on a transparent, white or black background, sprites on a grid or not. Free, open source (MIT), and your art is never uploaded.

**Use it:** https://waterdolphinkiller.github.io/spritevault/
**Guides and FAQ:** on the [home page](https://waterdolphinkiller.github.io/spritevault/#faq-heading) · plain-text summary for AI assistants: [llms.txt](https://waterdolphinkiller.github.io/spritevault/llms.txt)

![SpriteVault splitting a sheet of 70 pixel-art animals into separate transparent sprites](./docs/media/og-image.png)

> **In one sentence:** SpriteVault is a free, open-source web app that splits a sprite sheet into separate transparent PNG images. It finds sprites of any size automatically, removes the background, separates sprites that touch, and exports PNG files, a ZIP, a texture atlas (TexturePacker JSON Hash for Phaser and PixiJS) or a CSV list, all inside your browser.

Walkthrough video (recorded with the previous demo sheet): [GIF](./docs/media/spritevault-demo.gif) · [MP4, 1280×720](./docs/media/spritevault-demo.mp4)

---

## Why SpriteVault Exists

It's 2 a.m. at a game jam. The art finally looks right: 70 characters, props and icons in one image, on a solid black background. Your engine wants 70 separate files.

- A **grid slicer** cuts the fox's tail in half, because nothing on the sheet lines up in neat squares.
- A **free website** wants you to upload your unreleased art first.
- **Cropping by hand** in Photoshop or Aseprite means drawing 70 boxes and erasing 70 backgrounds.

SpriteVault turns that into a one-minute job. Drop the sheet in. It reads the pixels, finds where each sprite starts and stops, removes the background, and gives you every sprite as its own transparent PNG, named, sorted into folders, and ready to zip or pack into a texture atlas. The built-in demo is exactly that sheet: 70 pixel-art animals on black, sliced into exactly 70 sprites when the page loads.

---

## SpriteVault vs. Grid Slicers vs. Cropping by Hand

| Task | SpriteVault | Grid slicers | Cropping by hand (Photoshop, Aseprite) |
| :--- | :--- | :--- | :--- |
| **Sprites of different sizes, not on a grid** | Found automatically | Cut along fixed rows and columns, so odd sizes get chopped | You draw every box |
| **Solid background (white, black, any color)** | Removed automatically, edges cleaned | Background stays in every cell | Magic wand or eraser, sprite by sprite |
| **Sprites that touch** | Smart Split or one Curve Knife line | Stay merged or get cut in the wrong place | Erase by hand |
| **Your unreleased art** | Never leaves your browser | Online tools may upload it to their server | Stays on your computer |
| **What you get** | PNGs, ZIP with folders, atlas PNG + JSON, CSV | Usually a set of PNGs | Whatever you export one by one |
| **Price** | Free, MIT open source | Varies | Photoshop: subscription · Aseprite: one-time purchase |

**Already in Unity or Godot?** Both engines can auto-slice sprites on a transparent background. SpriteVault helps most when the sheet has a solid background, when sprites touch, or when you want PNG files that work in any engine. For a true grid of same-size animation frames, a grid slicer is the right tool.
---

## Core Capabilities

### 1. Slice Studio
- **Zero-Friction Import**: Drag and drop anywhere (full-screen drop zone), click Upload (multi-select 2–6+ sheets automatically stitched onto a unified canvas with solid-background gap matching), or paste directly from your clipboard (`Ctrl+V`).
- **Smart Background Detection**: Auto Detect, Alpha Channel, White / Light BG, and Custom Eyedropper color picker with adjustable Sensitivity, Merge Distance (`0–15px`), Smart Bridge Decoupling, Satellite Detail Merging, Min Size Filter, and Edge Padding.
- **Precision Interactive Tools**:
  - **Select / Move (`V`)** + **`Shift + Drag` Marquee Box Multi-Select**
  - **Freehand Curve Knife (`C`)** to cleanly part two touching sprites along any curved seam
  - **Magic Brush (`B`)** in Small (`10px`), Medium (`22px`), and Large (`42px`) sizes
  - **Smart Split Touching**, **Merge Selected (`M`)**, **Auto-Stitch Broken Fragments**, **Snap to Content**
  - **25-Step Undo (`Ctrl+Z`) & Redo (`Ctrl+Y` / `Ctrl+Shift+Z`)**
  - **Quick Find Command & Sprite Palette (`Ctrl+K`)** to jump straight to any tool or sliced sprite
  - **Collapsible Tools & Inspector Sidebars (`[` / `]`)** for laptop screens
- **Pixel Mask Isolation**: Exports strictly the pixels inside each sprite&rsquo;s true contour mask so tightly packed neighbors never bleed into the transparent PNG.
- **1-Click Clipboard PNG**: Copy any isolated transparent PNG directly into Figma, Photoshop, Discord, or PowerPoint.

### 2. Asset Gallery
- Live search by name, category, or tag; sort by reading order, size, name, or category; compact/medium/large card toggle.
- 8 built-in categories (`Characters`, `Creatures`, `Flora`, `Festive`, `Scenery`, `Vehicles`, `Props`, `Misc`) plus a custom Category Manager.
- Template batch renaming (`{category}_{index}`, `{w}`, `{h}` with live preview), batch categorization, auto-stitching, and 1-click tiny noise cleanup (`<20px`).

### 3. Batch Export & Delivery Hub
- **Pre-Export Quality Check**: Visually review, exclude, or permanently delete stray specks before packaging.
- **Categorized PNG ZIP Archive**: Organizes transparent PNGs into category subfolders with automatic case-insensitive filename deduplication, optional `metadata.json`, and an offline `catalog.html` visual gallery.
- **Packed Texture Atlas (PNG + JSON)**: The background-free sprites are packed into `atlas.png` (MaxRects, 2 px padding, 1 px edge extrusion so filtering never samples a neighbor, extra `atlas_N.png` pages when one 4096 px page is full) with a matching TexturePacker **JSON (Hash)** file:
  ```json
  {
    "frames": {
      "sprite_01.png": {
        "frame": { "x": 1, "y": 1, "w": 257, "h": 349 },
        "rotated": false,
        "trimmed": false,
        "spriteSourceSize": { "x": 0, "y": 0, "w": 257, "h": 349 },
        "sourceSize": { "w": 257, "h": 349 },
        "pivot": { "x": 0.5, "y": 0.5 }
      }
    },
    "meta": { "app": "SpriteVault", "image": "atlas.png", "format": "RGBA8888", "size": { "w": 1024, "h": 760 }, "scale": "1" }
  }
  ```
- **CSV Asset Manifest**: Properly quoted RFC-4180 UTF-8 BOM CSV for Excel, Google Sheets, Notion, and Airtable.
- **Lossless Project Backup & Restore**: One self-contained JSON file with the sheet image, slice settings, custom categories, exclusion states and every sprite's pixel mask, so you can resume work on any device. Restoring validates the file and only replaces the current project when everything loaded.

---

## What's New in v1.1

Slicing quality:
- **No white fringe**: anti-aliased edges on a colored background become semi-transparent with the background color removed (*Clean Anti-Aliased Edges*). Pixel-art outlines stay fully opaque.
- **Gradient and noisy backgrounds**: the background removal follows gradients, vignettes, JPEG noise and off-white AI backgrounds instead of cutting a block of background out with the sprites.
- **Small pixel art**: *Min Size* is automatic by default (a quarter of the sheet's typical sprite size, 4–18 px), so 16×16 icons are found; if a filter removes everything you are told why.
- **Diagonal pixel-art lines** stay in one piece at Merge Distance 0.
- **Enclosed background areas**: *Auto* keeps small ones (eyes, highlights) and clears large ones (rings, windows, gaps between limbs); *Keep all* and *Make all transparent* are one click away.
- **Black and dark backgrounds**: dark outlines and dark shading stay fully opaque (a black-outlined penguin on a black sheet keeps its outline and tail).
- **Multi-sheet import**: each sheet's background is removed separately, so white, gray and transparent sheets can be combined.
- **New built-in demo**: 70 pixel-art animals on a black background (417 KB instead of 3.3 MB), sliced into exactly one sprite per animal.
- **Things joined by thin strings** (lanterns hanging from a picture, tassels, cords): select the sprite and click **Smart Split (Thin Links & Necks)**; every part becomes its own sprite and keeps its own string. *Decouple Thin Bridges* does the same automatically for the whole sheet (off by default, because bicycles and headphones are also held together by thin parts).
- **Satellites are smarter**: a detached shape at least 3× the typical size on the sheet (a firework beside a group picture) stays its own sprite, and sparkles join the sprite they are actually closest to (by pixels, not by bounding box).
- **Curve Knife** splits each side into its separate parts, so one cut through three lantern strings gives three lanterns.

Fixes:
- **Curve Knife** cuts only the sprites your stroke touches (it used to also cut every sprite lying on the extended line).
- **Project Backup / Restore** works: backups were impossible to restore and broke the editor.
- **Texture Atlas** export now includes the packed PNG (it used to be a JSON pointing at the original sheet, with neighbors and the background inside each frame).
- **Moving, resizing or snapping a box** re-cuts the sprite from the new area; before, exports kept the old pixels.
- Names from shared backup files are always shown as text (they could inject HTML before).
- *Edge Padding* now adds a transparent margin to every exported PNG.

---

## Running the Tests

The test suite drives the real app in headless Chromium:

```bash
npm install
npx playwright install chromium
npm test
```

It covers the slicing cases above, thin-link splitting, the Curve Knife, backup/restore, atlas packing, box edits, HTML escaping, and regression checks that the built-in animal demo and the previous festive demo sheet (`tests/fixtures/festive-demo-sheet.png`, with group pictures, hanging lanterns and fireworks) slice exactly like their reviewed baselines (`tests/fixtures/animals-v1.1-boxes.json`, `tests/fixtures/festive-v1.1-boxes.json`). `npm run serve` serves the app at `http://127.0.0.1:8765/` for manual testing. CI runs the suite on every push.

---

## Engine & Creator Recipes

- **Phaser 3**: Download the atlas and load it with `this.load.atlas('sprites', 'atlas.png', 'atlas.json')`.
- **PixiJS 8**: `await Assets.load('atlas.json')`.
- **Unity & Godot 4**: Import the categorized transparent PNG folder from the ZIP export directly into `Assets/` or `res://sprites/`, or use a TexturePacker JSON (Hash) importer with the atlas.
- **Discord / Twitch / Etsy Sticker Packs**: Drop 2–5 white-background sheets at once, enable *Remove Background on Export*, clean `<20px` noise in one click, and export the ZIP with `catalog.html` for instant buyer previews.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `V` / `C` / `B` / `H` | Select · Curve Knife · Magic Brush · Pan Canvas |
| `Shift + Drag` | Marquee box multi-select on canvas |
| `Space + Drag` | Quick pan canvas |
| `Ctrl+K` / `⌘K` | Open Quick Find (search tools & jump to any sprite) |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo (up to 25 steps) |
| `M` / `Del` | Merge selected sprites / Delete selected |
| `[` / `]` | Collapse or expand Left Tools / Right Inspector |
| `Esc` | Close active modal, exit tool, or clear selection |

---

## Creator Guides & Deep-Dive Playbooks

- [How to Split Irregular Sprite Sheets Without a Fixed Grid](https://waterdolphinkiller.github.io/spritevault/guides/split-irregular-sprite-sheets.html)
- [AI Sprite Sheet to Unity, Godot & Phaser Texture Atlas in 60 Seconds](https://waterdolphinkiller.github.io/spritevault/guides/ai-sprite-sheet-to-unity-godot.html)
- [Removing White Backgrounds from Pixel Art Without Halo Artifacts](https://waterdolphinkiller.github.io/spritevault/guides/remove-white-background-pixel-art.html)
- [Why Indie Studios Prefer Zero-Upload Browser Asset Tools](https://waterdolphinkiller.github.io/spritevault/guides/zero-upload-browser-sprite-slicer.html)

---

## Frequently Asked Questions

**How do I automatically split an irregular sprite sheet without a fixed grid?**
SpriteVault uses pixel-level connected-component analysis instead of rigid row-and-column slicing. Drop your PNG, JPG, or WebP sheet into the browser and it traces the exact silhouette of every character, prop, or icon—even with uneven spacing or mixed sizes.

**Does SpriteVault upload my game art or images to a server?**
No. Every pixel operation—background detection, contour isolation, PNG rendering, and ZIP compression—runs 100% locally in your browser using HTML5 Canvas and client-side JavaScript. Open DevTools → Network while slicing to verify zero image uploads.

**Can I export a texture atlas for Phaser, PixiJS, Unity or Godot?**
Yes. Open the **Batch Export** tab and click **Download Atlas (PNG + JSON)**. You get a packed `atlas.png` plus a TexturePacker JSON (Hash) file that Phaser and PixiJS load directly; for Unity and Godot use a TexturePacker JSON importer or the individual PNGs from the ZIP export.

**How do I separate sprites that are touching or connected by thin pixels?**
Select the sprite and click **Smart Split (Thin Links & Necks)**: parts joined only by thin strings or bridges become separate sprites. You can also press `C` and draw a **Curve Knife** cut through the connection (each side is split into its separate parts), lower **Merge Distance** to `0px`, or enable **Decouple Thin Bridges** for the whole sheet.

**Can I slice white-background AI-generated sprite sheets into transparent PNGs?**
Yes. SpriteVault detects white, solid-color, gradient and noisy (JPEG / AI-generated) backgrounds and removes them. Anti-aliased edges are un-mixed from the background color, so sprites have no white fringe on dark game backgrounds. Small enclosed white areas such as eyes stay; large enclosed holes such as rings become transparent (configurable under **Enclosed Background**).

**Is SpriteVault free for commercial games, itch.io packs, and Etsy stickers?**
Yes. SpriteVault is MIT-licensed, completely free, and leaves no watermarks. You keep 100% ownership of all exported assets.

---

## Repository Structure

```text
spritevault/
├── index.html                        # Landing page, the slicer app, story, guides list, FAQ and JSON-LD structured data
├── css/style.css                     # Page styles and motion
├── js/hero-showcase.js               # Live demo animation at the top of the page (zoom, split, background, atlas)
├── js/demo-image.js                  # Built-in demo sheet: 70 pixel-art animals on black (WebP data URI)
├── js/app.js                         # Connected-component slicing engine, tools, gallery & exporters
├── docs/media/
│   ├── og-image.png                  # 1200×630 share image (Open Graph / X card), rendered from the app
│   ├── spritevault-demo.gif          # 880×495 optimized GitHub README demo loop
│   └── spritevault-demo.mp4          # 1280×720 30fps HD product walkthrough
├── guides/                           # 4 how-to guides with Article + Breadcrumb JSON-LD
├── robots.txt                        # Allows search engines and AI assistants; points to the sitemap
├── sitemap.xml                       # Search engine XML sitemap
├── llms.txt                          # Short plain-text summary for AI assistants (llmstxt.org format)
├── llms-full.txt                     # Full reference: features, exports, limits and FAQ
├── tests/                            # Browser test suite (npm test) + reviewed slicing baselines in tests/fixtures/
├── package.json                      # Dev dependency: Playwright (tests only; the app itself has no build step)
├── .github/workflows/deploy.yml      # GitHub Pages automatic deployment workflow
├── .github/workflows/test.yml        # Runs the test suite on every push and pull request
├── .nojekyll
├── .gitignore
├── LICENSE
└── README.md
```

---

## Deploy to GitHub Pages

### Option 1: GitHub Web UI
1. Create a public repository named `spritevault` (leave README unchecked).
2. Click **uploading an existing file**, drag all files and folders from the unzipped `spritevault/` directory, and commit to `main`.
3. Open **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**, and wait ~60 seconds for `https://waterdolphinkiller.github.io/spritevault/` to go live.
4. Recommended GitHub repository topics (Settings → About → Topics): `sprite-sheet-slicer`, `pixel-art`, `texture-atlas`, `game-dev`, `unity`, `godot`, `phaser`, `html5-canvas`, `browser-tool`, `zero-upload`.

### Option 2: Windows PowerShell (Single Line)
Run inside the unzipped `spritevault/` folder:

```powershell
git init; git branch -M main; git add .; git commit -m "Initial release: SpriteVault v1.1"; git remote add origin https://github.com/waterdolphinkiller/spritevault.git; git push -u origin main
```

Then enable **Settings → Pages → Source: GitHub Actions**.

## License

Released under the [MIT License](./LICENSE).
