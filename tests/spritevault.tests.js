// SpriteVault test suite. Runs inside the real app page (see tests/run-tests.mjs), so it calls the
// app's own functions on real <canvas> pixels. Each test gets a freshly loaded page.
(() => {
  const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
  const eq = (a, b, msg) => assert(a === b, `${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const sheet = (w, h, bg, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
    draw(ctx);
    return c;
  };
  // Run the real auto-slicer; only the settings passed in `opts` are changed.
  const slice = (canvas, opts = {}) => {
    const keep = {};
    for (const k of Object.keys(opts)) { keep[k] = state[k]; state[k] = opts[k]; }
    try { return extractSpritesFromImage(canvas, canvas.width, canvas.height, 'test'); } finally { Object.assign(state, keep); }
  };
  const load = (canvas, opts = {}) => {
    state.currentImage = canvas;
    state.imageWidth = canvas.width;
    state.imageHeight = canvas.height;
    state.sprites = slice(canvas, opts);
    state.selectedIds.clear();
    return state.sprites;
  };
  const pixels = (sp) => sp.isolatedCanvas.getContext('2d').getImageData(0, 0, sp.w, sp.h).data;
  const maskCount = (sp) => sp.localMask.reduce((a, b) => a + b, 0);
  const captureDownloads = (fn) => {
    const orig = window.downloadJsonFile;
    const got = [];
    window.downloadJsonFile = (obj, filename) => got.push({ obj, filename });
    try { fn(); } finally { window.downloadJsonFile = orig; }
    return got;
  };
  const consistent = (sp) => sp.localMask.length === sp.w * sp.h && sp.isolatedCanvas instanceof HTMLCanvasElement
    && sp.isolatedCanvas.width === sp.w && sp.isolatedCanvas.height === sp.h;

  // A group picture with three lanterns hanging from its bottom edge on 2px strings, a separate
  // firework 8px to its right (about 9% of the picture group, but 3x+ a typical sprite), a tiny
  // sparkle 8px to its left, and five ordinary sprites (like the demo sheet).
  const hangingSheet = () => sheet(520, 340, null, (ctx) => {
    ctx.fillStyle = '#1f3a93'; ctx.fillRect(40, 20, 300, 150);                    // picture, bottom row y=169
    ctx.fillStyle = '#c0392b';
    for (const cx of [100, 190, 280]) {
      ctx.fillRect(cx - 1, 170, 2, 20);                                             // string touching the picture
      ctx.fillRect(cx - 20, 190, 40, 50);                                           // lantern
    }
    ctx.fillStyle = '#f39c12'; ctx.beginPath(); ctx.arc(386, 95, 38, 0, Math.PI * 2); ctx.fill(); // firework
    ctx.fillStyle = '#f1c40f'; ctx.fillRect(28, 24, 4, 4);                          // sparkle
    ctx.fillStyle = '#16a085'; for (let i = 0; i < 5; i++) ctx.fillRect(30 + i * 70, 290, 36, 36);
  });
  // The previous built-in demo (festive sheet with group pictures, lanterns and fireworks), kept as a
  // fixture because it covers transparent backgrounds, satellites and thin hanging strings.
  const loadFestive = async () => {
    const img = await loadImageElement('tests/fixtures/festive-demo-sheet.png');
    state.currentImage = img;
    state.imageWidth = img.naturalWidth;
    state.imageHeight = img.naturalHeight;
    state.fgCache = null;
    state.sprites = extractSpritesFromImage(img, img.naturalWidth, img.naturalHeight, 'festive');
    state.selectedIds.clear();
    return state.sprites;
  };
  const boxKey = (b) => `${b.w}x${b.h}@${b.x},${b.y}`;
  const sameBoxes = async (fixture) => {
    const base = await (await fetch(`tests/fixtures/${fixture}`)).json();
    const now = new Set(state.sprites.map(boxKey));
    eq(base.filter((b) => !now.has(boxKey(b))).map(boxKey).join('; '), '', `${fixture}: baseline sprites no longer found exactly`);
    eq(state.sprites.length, base.length, `${fixture}: sprite count`);
    return base;
  };
  const lanternsOf = (list) => list.filter((s) => s.w === 40 && s.y >= 170 && s.y < 190);
  const pictureOf = (list) => list.find((s) => s.y <= 24 && s.w >= 280 && s.w <= 320);

  window.SV_TESTS = [
    {
      // animals-v1.1-boxes.json: the built-in demo (70 pixel-art animals on black), reviewed by eye:
      // one box per animal, dark animals keep their outlines.
      name: 'built-in demo (70 animals on black) slices into one sprite per animal',
      async run() {
        await sameBoxes('animals-v1.1-boxes.json');
        assert(state.sprites.every(consistent), 'every sprite has a matching mask and canvas');
        eq(state.detectedBgInfo, 'Solid BG #000000', 'detected background');
        return `${state.sprites.length} sprites`;
      },
    },
    {
      // festive-v1.1-boxes.json is the reviewed v1.1 result on the previous demo sheet (every change
      // against v1.0 was checked by eye: the firework under the friends picture became its own sprite,
      // two tiny sparkles and one faint firework fragment appear, two boxes in an already-fragmented
      // faint firework shifted). A slicer change that moves a box here must be reviewed first.
      name: 'festive sheet slices exactly like the reviewed v1.1 baseline (no slicing regressions)',
      async run() {
        await loadFestive();
        const base = await sameBoxes('festive-v1.1-boxes.json');
        const v10 = await (await fetch('tests/fixtures/festive-v1.0-boxes.json')).json();
        const now = new Set(state.sprites.map(boxKey));
        return `${base.length} sprites match; ${v10.filter((b) => now.has(boxKey(b))).length}/${v10.length} v1.0 boxes unchanged`;
      },
    },
    {
      name: 'curve knife only splits the sprites the stroke crosses',
      async run() {
        const c = sheet(400, 420, '#ffffff', (ctx) => {
          ctx.fillStyle = '#c0392b'; ctx.fillRect(160, 20, 60, 60);
          ctx.fillStyle = '#2c3e50'; ctx.fillRect(110, 170, 80, 70);
          ctx.fillStyle = '#27ae60'; ctx.fillRect(190, 170, 80, 70);
          ctx.fillStyle = '#8e44ad'; ctx.fillRect(160, 330, 60, 60);
        });
        eq(load(c).length, 3, 'sprites before the cut');
        cutSpritesByCurve([{ x: 190, y: 175 }, { x: 190, y: 205 }, { x: 190, y: 235 }]);
        eq(state.sprites.length, 4, 'sprites after the cut');
        const pair = state.sprites.filter((s) => s.y === 170).sort((a, b) => a.x - b.x);
        eq(pair.map((s) => [s.x, s.w].join(':')).join(' '), '110:80 190:80', 'the touching pair is split exactly at the seam');
      },
    },
    {
      name: 'backup then restore keeps every sprite working, even with another image loaded',
      async run() {
        const c = sheet(200, 120, '#ffffff', (ctx) => {
          ctx.fillStyle = '#e67e22'; ctx.fillRect(20, 20, 60, 60);
          ctx.fillStyle = '#16a085'; ctx.fillRect(120, 20, 60, 60);
        });
        load(c);
        state.sprites[0].name = 'orange box';
        const [dl] = captureDownloads(() => backupProjectJson());
        assert(dl && typeof dl.obj.imageDataUrl === 'string' && dl.obj.imageDataUrl.startsWith('data:image/png'), 'backup embeds the sheet image');
        assert(dl.obj.sprites.every((s) => !('isolatedCanvas' in s)), 'backup does not try to store canvas elements');
        // Load something else first, as a user would after reopening the app.
        load(sheet(50, 50, '#000000', () => {}));
        await restoreProjectFromText(JSON.stringify(dl.obj));
        eq(state.imageWidth, 200, 'image width after restore');
        eq(state.sprites.length, 2, 'sprites after restore');
        eq(state.sprites[0].name, 'orange box', 'names survive');
        assert(state.sprites.every(consistent), 'restored sprites have masks and canvases');
        renderCanvas();
        const blob = await getSpriteBlob(state.sprites[0]);
        assert(blob && blob.size > 0, 'restored sprite exports a PNG');
      },
    },
    {
      name: 'restoring a broken or old-format backup fails cleanly without touching the project',
      async run() {
        load(sheet(120, 80, '#ffffff', (ctx) => { ctx.fillStyle = '#333'; ctx.fillRect(20, 20, 40, 40); }));
        const before = state.sprites.length;
        let err1 = null, err2 = null;
        try { await restoreProjectFromText('{ not json'); } catch (e) { err1 = e; }
        // v1.1 backup without an embedded image, for a 999x999 sheet that is not loaded
        try { await restoreProjectFromText(JSON.stringify({ version: '1.1', imageWidth: 999, imageHeight: 999, sprites: [{ id: 'a', x: 0, y: 0, w: 10, h: 10 }] })); } catch (e) { err2 = e; }
        assert(err1 && err2, 'both restores report an error');
        eq(state.sprites.length, before, 'current sprites are left as they were');
        assert(state.sprites.every(consistent), 'current sprites still work');
      },
    },
    {
      name: 'names from a shared backup are shown as text, never run as HTML',
      async run() {
        window.__svXss = 0;
        const payload = '<img src=x onerror="window.__svXss++">';
        await restoreProjectFromText(JSON.stringify({
          version: '1.2', imageWidth: state.imageWidth, imageHeight: state.imageHeight, sprites: [],
          categories: [{ id: 'evil', name: payload, icon: payload, color: 'red;background:url(x)' }, { id: 'misc', name: 'Misc', icon: '✨', color: '#64748b' }],
        }));
        openCategoryManager();
        renderGalleryCategoryTabs();
        showToast(`Renamed to: ${payload}`, 'info');
        await wait(150);
        eq(document.querySelectorAll('img[onerror]').length, 0, 'injected <img> elements');
        eq(window.__svXss, 0, 'handlers run');
        assert(document.getElementById('categoryManagerList').textContent.includes('<img src=x'), 'the name is visible as text');
        assert(categories[0].color === '#64748b' || /^#[0-9a-f]{6}$/i.test(categories[0].color), 'invalid colours are replaced');
      },
    },
    {
      name: 'atlas export packs a PNG and JSON whose frames hold only their own sprite',
      async run() {
        const c = sheet(220, 220, '#ffffff', (ctx) => {
          ctx.fillStyle = '#34495e'; ctx.fillRect(20, 20, 30, 170); ctx.fillRect(20, 160, 170, 30);
          ctx.fillStyle = '#f1c40f'; ctx.fillRect(110, 60, 30, 30);
        });
        load(c);
        const pages = buildAtlasPages(state.sprites, { padding: 2, extrude: 1, maxSize: 2048 });
        eq(pages.length, 1, 'atlas pages');
        const frames = Object.values(pages[0].json.frames).map((f) => f.frame);
        eq(frames.length, 2, 'frames');
        for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
          const a = frames[i], b = frames[j];
          assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'frames do not overlap');
        }
        // The frame pixels must equal the sprite's isolated (background-free) pixels.
        const atlasCtx = pages[0].canvas.getContext('2d');
        for (const sp of state.sprites) {
          const f = pages[0].json.frames[Object.keys(pages[0].json.frames).find((k) => pages[0].json.frames[k].sourceSize.w === sp.w && pages[0].json.frames[k].sourceSize.h === sp.h)].frame;
          const a = atlasCtx.getImageData(f.x, f.y, f.w, f.h).data;
          const b = pixels(sp);
          let diff = 0;
          for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) diff++;
          eq(diff, 0, `atlas pixels of ${sp.w}x${sp.h} differ from the sprite`);
        }
        eq(pages[0].json.meta.image, 'atlas.png', 'meta.image names the exported image');
        const blob = await exportAtlasPackage({ returnBlob: true });
        const zip = await JSZip.loadAsync(blob);
        assert(zip.file('atlas.png') && zip.file('atlas.json'), 'zip holds atlas.png and atlas.json');
      },
    },
    {
      name: 'atlas export spills into extra pages instead of failing when sprites do not fit',
      async run() {
        const c = sheet(600, 300, null, (ctx) => {
          ctx.fillStyle = '#2980b9';
          for (let i = 0; i < 6; i++) ctx.fillRect(10 + i * 98, 20, 90, 90);
        });
        load(c, { bgMode: 'alpha' });
        const pages = buildAtlasPages(state.sprites, { padding: 2, extrude: 0, maxSize: 200 });
        assert(pages.length >= 2, `expected several pages, got ${pages.length}`);
        eq(pages.reduce((s, p) => s + Object.keys(p.json.frames).length, 0), 6, 'every sprite is packed once');
        assert(pages.every((p) => p.canvas.width <= 200 && p.canvas.height <= 200), 'pages respect the size limit');
      },
    },
    {
      name: '16x16 icons are kept with default settings',
      async run() {
        const icons = sheet(160, 40, '#ffffff', (ctx) => {
          for (let i = 0; i < 6; i++) { ctx.fillStyle = ['#e74c3c', '#3498db', '#2ecc71', '#9b59b6', '#f39c12', '#1abc9c'][i]; ctx.fillRect(8 + i * 24, 12, 16, 16); }
        });
        eq(slice(icons).length, 6, '16x16 icons');
      },
    },
    {
      name: 'diagonal 1px pixel-art lines stay in one piece at merge distance 0',
      async run() {
        const diag = sheet(120, 120, null, (ctx) => {
          ctx.fillStyle = '#000';
          for (let i = 0; i < 60; i++) ctx.fillRect(30 + i, 30 + i, 1, 1);
          ctx.fillRect(25, 25, 10, 10);
        });
        const out = slice(diag, { bgMode: 'alpha', dilation: 0 });
        eq(out.length, 1, 'sprites');
        assert(maskCount(out[0]) >= 155, `kept ${maskCount(out[0])} of 160 pixels`);
      },
    },
    {
      name: 'large enclosed background holes become transparent, small ones (eyes) stay',
      async run() {
        const ring = sheet(120, 120, '#ffffff', (ctx) => {
          ctx.fillStyle = '#2c3e50'; ctx.fillRect(30, 30, 60, 60);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(45, 45, 30, 30);
        });
        const [r] = slice(ring);
        eq(pixels(r)[(30 * r.w + 30) * 4 + 3], 0, 'alpha in the middle of the ring');
        const face = sheet(120, 120, '#ffffff', (ctx) => {
          ctx.fillStyle = '#2c3e50'; ctx.fillRect(30, 30, 60, 60);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(45, 45, 4, 4);
        });
        const [f] = slice(face);
        eq(pixels(f)[(16 * f.w + 16) * 4 + 3], 255, 'alpha of a small white eye');
        const [k] = slice(ring, { holeMode: 'keep' });
        eq(pixels(k)[(30 * k.w + 30) * 4 + 3], 255, 'holeMode "keep" keeps the ring filled');
      },
    },
    {
      name: 'white-background edges have no opaque light fringe',
      async run() {
        const circ = sheet(120, 120, '#ffffff', (ctx) => {
          ctx.fillStyle = '#1b2631'; ctx.beginPath(); ctx.arc(60, 60, 35, 0, Math.PI * 2); ctx.fill();
        });
        const [cs] = slice(circ);
        const d = pixels(cs);
        let opaqueLight = 0, soft = 0;
        for (let i = 0; i < cs.w * cs.h; i++) {
          const a = d[i * 4 + 3];
          if (a === 0) continue;
          const lum = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
          if (a === 255 && lum > 90) opaqueLight++;
          if (a > 0 && a < 255) soft++;
        }
        eq(opaqueLight, 0, 'fully opaque light edge pixels');
        assert(soft > 50, `expected soft anti-aliased edge pixels, got ${soft}`);
      },
    },
    {
      name: 'black backgrounds keep dark outlines and dark shading',
      async run() {
        const c = sheet(220, 120, '#000000', (ctx) => {
          // White square with a 1px dark outline (pixel-art style)
          ctx.fillStyle = '#12121c'; ctx.fillRect(20, 30, 60, 60);
          ctx.fillStyle = '#f0f0f0'; ctx.fillRect(21, 31, 58, 58);
          // Dark purple ball whose shading fades almost to black at the rim (common in AI pixel art)
          const g = ctx.createRadialGradient(160, 60, 4, 160, 60, 36);
          g.addColorStop(0, '#6a3fa0'); g.addColorStop(1, '#140c22');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(160, 60, 36, 0, Math.PI * 2); ctx.fill();
        });
        const out = slice(c);
        eq(out.length, 2, 'sprites');
        const box = out.find((s) => s.x < 100), ball = out.find((s) => s.x > 100);
        const d = pixels(box);
        let outlineSoft = 0;
        for (let x = 0; x < box.w; x++) if (d[(0 * box.w + x) * 4 + 3] !== 255) outlineSoft++;
        eq(box.w, 60, 'outlined square keeps its outline (width)');
        eq(outlineSoft, 0, 'top outline pixels that are not fully opaque');
        const kept = maskCount(ball), area = Math.PI * 36 * 36;
        assert(kept >= area * 0.9, `dark ball keeps its shaded rim: ${kept} of ~${Math.round(area)} pixels`);
      },
    },
    {
      name: 'sprites on a gradient or noisy background are found cleanly',
      async run() {
        const grad = sheet(300, 150, null, (ctx) => {
          const g = ctx.createLinearGradient(0, 0, 300, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d2d2d2');
          ctx.fillStyle = g; ctx.fillRect(0, 0, 300, 150);
          ctx.fillStyle = '#c0392b'; for (let i = 0; i < 3; i++) ctx.fillRect(30 + i * 90, 50, 50, 50);
        });
        const e = slice(grad);
        eq(e.map((s) => `${s.w}x${s.h}`).join(','), '50x50,50x50,50x50', 'gradient background');
        // JPEG-like noise on an off-white background
        let seed = 7;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const noisy = sheet(300, 150, null, (ctx) => {
          const img = ctx.createImageData(300, 150);
          for (let i = 0; i < 300 * 150; i++) { const v = 238 + Math.floor(rnd() * 14); img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v - 3; img.data[i * 4 + 3] = 255; }
          ctx.putImageData(img, 0, 0);
          ctx.fillStyle = '#1e8449'; for (let i = 0; i < 3; i++) ctx.fillRect(30 + i * 90, 50, 50, 50);
        });
        const n = slice(noisy);
        eq(n.map((s) => `${s.w}x${s.h}`).join(','), '50x50,50x50,50x50', 'noisy background');
      },
    },
    {
      name: 'importing sheets with different background colours slices each one correctly',
      async run() {
        const mk = (bg) => sheet(160, 100, bg, (ctx) => { ctx.fillStyle = '#2980b9'; ctx.fillRect(30, 25, 50, 50); ctx.fillRect(100, 25, 40, 50); });
        const toFile = (cv, name) => new Promise((res) => cv.toBlob((b) => res(new File([b], name, { type: 'image/png' })), 'image/png'));
        await loadUserImageFiles([await toFile(mk('#ffffff'), 'a.png'), await toFile(mk('#d0d0d0'), 'b.png'), await toFile(mk(null), 'c.png')]);
        await wait(200);
        eq(state.sprites.length, 6, 'sprites from three sheets (white, grey, transparent)');
        assert(state.sprites.every((s) => s.w <= 50 && s.h <= 50), state.sprites.map((s) => `${s.w}x${s.h}`).join(','));
      },
    },
    {
      name: 'a sprite-sized neighbour is not swallowed as a satellite, a tiny sparkle still is',
      async run() {
        const out = load(hangingSheet(), { bgMode: 'alpha' });
        const firework = out.find((s) => s.x >= 346 && s.x <= 350 && s.w >= 74 && s.w <= 78);
        assert(firework, `firework is its own sprite (got ${out.map((s) => `${s.w}x${s.h}@${s.x},${s.y}`).join(' ')})`);
        const pic = pictureOf(out);
        assert(pic && pic.x + pic.w <= 341, 'picture box does not reach over to the firework');
        eq(pic.x, 28, 'the 4x4 sparkle is still merged into the picture (box starts at the sparkle)');
        eq(out.length, 7, 'picture group + firework + 5 sprites');
      },
    },
    {
      name: 'smart split separates lanterns hanging from a picture on thin strings',
      async run() {
        load(hangingSheet(), { bgMode: 'alpha' });
        const pic = pictureOf(state.sprites);
        state.selectedIds.clear(); state.selectedIds.add(pic.id);
        autoSplitSelectedSprite();
        const lanterns = lanternsOf(state.sprites);
        eq(lanterns.length, 3, `separate lanterns (got ${state.sprites.map((s) => `${s.w}x${s.h}@${s.x},${s.y}`).join(' ')})`);
        assert(lanterns.every((l) => l.y === 170 && l.h === 70), 'each lantern keeps its whole string');
        const p = pictureOf(state.sprites);
        assert(p && p.y + p.h === 170, 'the picture ends at its own bottom edge');
        assert(state.sprites.every(consistent), 'pieces have masks and canvases');
      },
    },
    {
      name: 'decouple thin bridges (auto option) separates hanging lanterns without cutting their strings',
      async run() {
        const out = load(hangingSheet(), { bgMode: 'alpha', decoupleBridges: true });
        const lanterns = lanternsOf(out);
        eq(lanterns.length, 3, 'lanterns');
        assert(lanterns.every((l) => l.h === 70), 'strings stay with their lanterns');
        eq(out.length, 10, 'picture + 3 lanterns + firework + 5 sprites');
      },
    },
    {
      name: 'curve knife across the strings gives the picture and each lantern separately',
      async run() {
        load(hangingSheet(), { bgMode: 'alpha' });
        cutSpritesByCurve([{ x: 60, y: 180 }, { x: 190, y: 180 }, { x: 330, y: 180 }]);
        const lanterns = state.sprites.filter((s) => s.w === 40 && s.y >= 180 && s.y < 190);
        eq(lanterns.length, 3, `lanterns after one cut (got ${state.sprites.map((s) => `${s.w}x${s.h}@${s.x},${s.y}`).join(' ')})`);
        eq(state.sprites.length, 10, 'sprites after the cut');
        const p = pictureOf(state.sprites);
        assert(p && p.x === 28, 'the picture keeps its sparkle (small pieces stay attached)');
      },
    },
    {
      name: 'festive sheet: the firework is no longer swallowed and smart split frees the lanterns',
      async run() {
        await loadFestive();
        const fw = state.sprites.find((s) => s.x >= 615 && s.x <= 640 && s.y >= 375 && s.y <= 385 && s.w >= 180 && s.w <= 215);
        assert(fw, 'the firework (with its sparkles) is its own sprite');
        const friends0 = state.sprites.find((s) => s.x === 475 && s.y === 26);
        assert(friends0 && !(fw.x >= friends0.x && fw.x + fw.w <= friends0.x + friends0.w && fw.y + fw.h <= friends0.y + friends0.h &&
          friends0.localMask[(fw.y + (fw.h >> 1) - friends0.y) * friends0.w + (fw.x + (fw.w >> 1) - friends0.x)]), 'the friends picture no longer holds the firework pixels');
        const family = state.sprites.find((s) => s.x === 13 && s.y === 10 && s.w === 479);
        assert(family, 'family picture with lanterns found');
        state.selectedIds.clear(); state.selectedIds.add(family.id);
        autoSplitSelectedSprite();
        const lanterns = state.sprites.filter((s) => s.y >= 280 && s.y <= 380 && s.x < 480 && s.w >= 90 && s.w <= 160 && s.h >= 150);
        eq(lanterns.length, 3, `lantern pieces (got ${state.sprites.filter((s) => s.x < 500 && s.y < 600).map((s) => `${s.w}x${s.h}@${s.x},${s.y}`).join(' ')})`);
        const pic = state.sprites.find((s) => s.y <= 20 && s.x < 100 && s.w > 400);
        assert(pic && pic.y + pic.h <= 380, 'the family picture ends above the lanterns');
        // Friends picture: lanterns come off, the firework already stands alone with its sparkles.
        const friends = state.sprites.find((s) => s.x === 475 && s.y === 26);
        assert(friends, 'friends picture found');
        state.selectedIds.clear(); state.selectedIds.add(friends.id);
        autoSplitSelectedSprite();
        const fp = state.sprites.find((s) => s.y === 26 && s.x >= 475 && s.x <= 500 && s.w > 500);
        assert(fp && fp.y + fp.h <= 400, `friends picture ends above its lanterns (got ${fp ? `${fp.w}x${fp.h}@${fp.x},${fp.y}` : 'none'})`);
        assert(state.sprites.some((s) => s.x === 475 && s.y >= 340 && s.w <= 160), 'its lanterns are a separate sprite');
      },
    },
    {
      name: 'moving, resizing or snapping a box re-cuts the sprite from the new area',
      async run() {
        load(sheet(200, 100, '#ffffff', (ctx) => {
          ctx.fillStyle = '#c0392b'; ctx.fillRect(20, 20, 40, 40);
          ctx.fillStyle = '#2471a3'; ctx.fillRect(120, 20, 40, 40);
        }));
        const sp = state.sprites[0];
        // Drag the box over the blue square, then let go.
        sp.x = 110; sp.y = 10; sp.w = 60; sp.h = 60;
        commitSpriteBoxEdit(sp);
        assert(consistent(sp), 'mask and canvas match the new box');
        const d = pixels(sp);
        const mid = ((sp.h >> 1) * sp.w + (sp.w >> 1)) * 4;
        eq([d[mid], d[mid + 1], d[mid + 2]].join(','), '36,113,163', 'exported pixels come from the new area');
        state.selectedIds.clear(); state.selectedIds.add(sp.id);
        snapSelectedToContent();
        assert(consistent(sp), 'mask and canvas match after snapping');
        eq(maskCount(sp), 40 * 40, 'snapped sprite holds the blue square');
      },
    },
  ];
})();
