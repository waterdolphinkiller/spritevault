// SpriteVault — Main Application Logic
    // Modernized Universal Categories tailored for rich sprite sheets
    let categories = [
      { id: 'char', name: 'Characters', icon: '👥', color: '#6366f1' }, // indigo (少年、少女、老人等立绘角色)
      { id: 'pet', name: 'Creatures', icon: '🐾', color: '#38bdf8' },  // sky (柴犬、猫咪、小羊、小鸟、蝴蝶)
      { id: 'deco', name: 'Flora', icon: '🌸', color: '#10b981' }, // emerald (樱花树、盛开花枝、花束、盆栽)
      { id: 'fest', name: 'Festive', icon: '🏮', color: '#ef4444' }, // red (灯笼、红包、醒狮、庆典气球、烟花)
      { id: 'scene', name: 'Scenery', icon: '🏙️', color: '#f59e0b' }, // amber (公园长椅、夕阳晚霞、山门、房屋、窗户)
      { id: 'vehicle', name: 'Vehicles', icon: '🛵', color: '#0ea5e9' }, // cyan (踏板摩托、自行车、小巴士、火车、飞机)
      { id: 'item', name: 'Props', icon: '📦', color: '#ec4899' }, // pink (耳机、吉他、唱片、相机、信封、纸飞机、书本、咖啡)
      { id: 'misc', name: 'Misc', icon: '✨', color: '#64748b' }   // slate (微小点缀、未分类素材)
    ];

    // Global Application State
    const state = {
      activeTab: 'editor', // 'editor' | 'gallery' | 'export'
      currentImage: null,
      imageWidth: 0,
      imageHeight: 0,
      imageName: 'pixel_demo_sheet.png',
      sprites: [], // Array of sprite objects
      selectedIds: new Set(),
      exportExcludedIds: new Set(), // Set of sprite IDs to EXCLUDE from export
      gallerySelectedIds: new Set(), // Set of sprite IDs selected in Gallery for batch actions
      exportSearchQuery: '',
      exportCategoryFilter: 'all',

      hoveredId: null,
      
      // Editor Canvas Transform
      scale: 1,
      panX: 0,
      panY: 0,
      isPanning: false,
      startPanX: 0,
      startPanY: 0,
      spacePressed: false,
      activeTool: 'select', // 'select' | 'pan' | 'draw'
      
      // Magic brush drawing / resizing state
      isDrawing: false,
      drawStartX: 0,
      drawStartY: 0,
      drawCurrentX: 0,
      drawCurrentY: 0,
      brushSizeMode: 'md', // 'sm' | 'md' | 'lg'
      brushRadiusMap: { sm: 10, md: 22, lg: 42 },
      brushPoints: [],
      brushCursorPos: null,
      
      dragHandle: null, // null or 'move', 'nw', 'ne', 'sw', 'se'
      dragSpriteId: null,
      dragStartX: 0,
      dragStartY: 0,
      originalSpriteBox: null,

      // Detection Parameters
      bgMode: 'auto', // 'auto' | 'alpha' | 'white' | 'custom'
      customBgColor: { r: 255, g: 255, b: 255 },
      threshold: 25,
      dilation: 2,
      minSize: 18,
      mergeSatellites: true, // merge small detached fragments into the nearest main sprite
      detectedBgInfo: '',
      decoupleBridges: false, // Default to FALSE to prevent splitting intact bicycles, scooters, headphones
      minSizeAuto: true,      // derive the min size from the sheet's own sprite sizes (keeps 16x16 pixel art)
      holeMode: 'auto',       // enclosed background areas: 'auto' (large -> transparent) | 'keep' | 'clear'
      edgeCleanup: true,      // un-mix the background colour from anti-aliased edges (no white fringe)
      adaptiveBg: true,       // follow gradients / JPEG noise when removing a colour background
      skipHaloTrim: false,    // stitched sheets whose colour backgrounds were already peeled to alpha
      lastBg: null,           // { mode, color } used by the most recent slice (for edge cleanup)
      fgCache: null,          // cached full-image foreground mask for box edits / snapping
      isKnifing: false,
      knifePoints: [],
      undoStack: [],
      redoStack: [],
      isMarqueeSelecting: false,
      marqueeStart: null,
      marqueeCurrent: null,
      padding: 2,
      removeWhiteBg: false,
      pixelated: true,
      showLabels: true,
      contourMode: 'contour', // 'contour' | 'box' | 'both'
      maskIsolation: true,

      // Gallery State
      galleryCategoryFilter: 'all',
      gallerySearchQuery: '',
      gallerySort: 'default',
      galleryCardSize: 'md' // 'sm' | 'md' | 'lg'
    };

    // DOM Elements Cache
    const mainCanvas = document.getElementById('mainCanvas');
    const mainCtx = mainCanvas.getContext('2d', { willReadFrequently: true });
    const canvasViewport = document.getElementById('canvasViewport');
    const inspectorCanvas = document.getElementById('inspectorCanvas');
    const inspectorCtx = inspectorCanvas.getContext('2d');

    // --- TOAST UTILITY ---
    function showToast(message, type = 'info') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      toast.className = `animate-toast pointer-events-auto px-4 py-2.5 rounded-xl border text-xs font-medium shadow-2xl flex items-center space-x-2 transition ${
        type === 'success' ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200' :
        type === 'error' ? 'bg-rose-950/90 border-rose-500/40 text-rose-200' :
        'bg-slate-900/90 border-slate-700 text-slate-100'
      }`;
      // Plain text: messages often contain sprite and category names, which users (or shared backups) control.
      const span = document.createElement('span');
      span.textContent = String(message);
      toast.appendChild(span);
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => toast.remove(), 250);
      }, 3200);
    }

    // --- APPLICATION INITIALIZATION ---
    window.addEventListener('DOMContentLoaded', () => {
      initEventListeners();
      renderCategorySelects();
      loadDefaultImage();
    });

    // Load initial festive sprite sheet
    function loadDefaultImage() {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        state.currentImage = img;
        state.imageWidth = img.naturalWidth || img.width;
        state.imageHeight = img.naturalHeight || img.height;
        state.imageName = 'pixel_demo_sheet.png';

        mainCanvas.width = state.imageWidth;
        mainCanvas.height = state.imageHeight;

        resetCanvasView();
        runAutoSegmentation();


        updateUI();
        showToast('🎉 Demo sprite sheet loaded and auto-sliced!', 'success');
      };
      img.onerror = () => {
        // Fallback placeholder if image load fails
        createFallbackDemo();
      };
      img.src = DEFAULT_IMAGE_PATH;
    }

    function createFallbackDemo() {
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 600;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 800, 600);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(50, 50, 100, 100);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(200, 50, 120, 120);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(50, 200, 150, 80);
      const img = new Image();
      img.onload = () => {
        state.currentImage = img;
        state.imageWidth = 800;
        state.imageHeight = 600;
        mainCanvas.width = 800;
        mainCanvas.height = 600;
        resetCanvasView();
        runAutoSegmentation();
        updateUI();
      };
      img.src = c.toDataURL();
    }

    // --- SMART SEGMENTATION ENGINE v2 ---
    // 1) Auto background detection from the image border (any flat colour or transparency)
    // 2) Edge-connected background flood fill (keeps white eyes / belly / paper INSIDE sprites)
    // 3) Dilation bridging + connected components
    // 4) Satellite fragment merging (sparkles, loose strands, detached details -> parent sprite)
    // 5) Row-aware reading order

    function detectBackground(data, w, h) {
      let total = 0, transp = 0;
      const bins = new Map();
      const sample = (x, y) => {
        const i = (y * w + x) * 4;
        total++;
        if (data[i + 3] < 30) { transp++; return; }
        const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
        let e = bins.get(key);
        if (!e) { e = { c: 0, r: 0, g: 0, b: 0 }; bins.set(key, e); }
        e.c++; e.r += data[i]; e.g += data[i + 1]; e.b += data[i + 2];
      };
      for (let x = 0; x < w; x++) { sample(x, 0); sample(x, h - 1); }
      for (let y = 1; y < h - 1; y++) { sample(0, y); sample(w - 1, y); }

      const cornerTransparent = [0, (w - 1), (h - 1) * w, h * w - 1].some(p => data[p * 4 + 3] < 30);
      if (cornerTransparent || transp / total >= 0.3) return { mode: 'alpha', desc: 'Alpha Channel' };

      let best = null;
      bins.forEach(e => { if (!best || e.c > best.c) best = e; });
      if (!best) return { mode: 'alpha', desc: 'Alpha Channel' };
      const color = { r: Math.round(best.r / best.c), g: Math.round(best.g / best.c), b: Math.round(best.b / best.c) };
      const hex = '#' + [color.r, color.g, color.b].map(v => v.toString(16).padStart(2, '0')).join('');
      return { mode: 'color', color, coverage: best.c / total, desc: `Solid BG ${hex}` };
    }

    // Returns { raw: Uint8Array fg mask, info }
    function buildForegroundMask(data, w, h, mode, customBg, threshold) {
      const n = w * h;
      const raw = new Uint8Array(n);
      let activeMode = mode, bg = null, desc = '';

      if (mode === 'auto') {
        const d = detectBackground(data, w, h);
        activeMode = d.mode; bg = d.color; desc = d.desc;
      } else if (mode === 'white') {
        activeMode = 'color'; bg = { r: 255, g: 255, b: 255 }; desc = 'White BG';
      } else if (mode === 'custom') {
        activeMode = 'color'; bg = customBg; desc = 'Custom BG';
      } else {
        activeMode = 'alpha'; desc = 'Alpha Channel';
      }

      if (activeMode === 'alpha') {
        // Adaptive alpha cut: glow / soft-shadow halos (low alpha) are separated from the solid sprite body with Otsu
        const hist = new Int32Array(256);
        let nz = 0, semi = 0;
        for (let i = 0; i < n; i++) {
          const a = data[i * 4 + 3];
          if (a > 0) { hist[a]++; nz++; if (a >= 8 && a < 200) semi++; }
        }
        let cut = threshold;
        if (nz > 0 && semi / nz >= 0.04 && !state.skipHaloTrim) {
          let sumAll = 0;
          for (let t = 1; t < 256; t++) sumAll += t * hist[t];
          let wB = 0, sumB = 0, bestVar = -1, otsu = threshold;
          for (let t = 1; t < 256; t++) {
            wB += hist[t]; if (!wB) continue;
            const wF = nz - wB; if (!wF) break;
            sumB += t * hist[t];
            const mB = sumB / wB, mF = (sumAll - sumB) / wF;
            const v = wB * wF * (mB - mF) * (mB - mF);
            if (v > bestVar) { bestVar = v; otsu = t; }
          }
          cut = Math.min(200, Math.max(threshold, otsu));
          desc += ` (auto halo trim, α>${cut})`;
        }
        for (let i = 0; i < n; i++) raw[i] = data[i * 4 + 3] > cut ? 1 : 0;
        if (cut > threshold) {
          // recover 1px of anti-aliased edge around the solid body
          const low = Math.max(threshold, Math.floor(cut * 0.5));
          const core = raw.slice();
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = y * w + x;
              if (core[i] || data[i * 4 + 3] < low) continue;
              if ((x > 0 && core[i - 1]) || (x < w - 1 && core[i + 1]) || (y > 0 && core[i - w]) || (y < h - 1 && core[i + w])) raw[i] = 1;
            }
          }
        }
        return { raw, info: desc, mode: 'alpha', bg: null };
      }

      // Colour background: mark bg-like pixels, flood from the border so only the OUTER background is removed
      const bgLike = new Uint8Array(n);
      const thr2 = threshold * threshold;
      for (let i = 0; i < n; i++) {
        const p = i * 4;
        if (data[p + 3] <= 20) { bgLike[i] = 1; continue; }
        const dr = data[p] - bg.r, dg = data[p + 1] - bg.g, db = data[p + 2] - bg.b;
        if (dr * dr + dg * dg + db * db <= thr2) bgLike[i] = 1;
      }

      // Adaptive flood: besides pixels close to the main background colour, also follow the background
      // where it drifts slowly (gradients, vignettes, JPEG noise). A step is accepted only if it is a
      // small change from the neighbouring background pixel and still within a wider band of the
      // background colour, so a real sprite edge (a sharp change) stops the flood.
      const adaptive = state.adaptiveBg !== false;
      const step = Math.max(6, threshold * 0.45), step2 = step * step;
      // On dark backgrounds sprites are often shaded down to near-black at their edges (and outlined in
      // near-black), so following a "slow drift" there would eat into them. Only noise-level drift is
      // followed on dark backgrounds; light backgrounds (white / off-white AI sheets) follow gradients.
      const bgLuma = 0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b;
      const drift = bgLuma < 96 ? threshold * 1.25 : threshold * 4, drift2 = drift * drift;
      const near = (a, b) => {
        const pa = a * 4, pb = b * 4;
        if (data[pb + 3] <= 20) return true;
        const dr = data[pa] - data[pb], dg = data[pa + 1] - data[pb + 1], db = data[pa + 2] - data[pb + 2];
        if (dr * dr + dg * dg + db * db > step2) return false;
        const er = data[pb] - bg.r, eg = data[pb + 1] - bg.g, eb = data[pb + 2] - bg.b;
        return er * er + eg * eg + eb * eb <= drift2;
      };

      const outer = new Uint8Array(n);
      const queue = new Int32Array(n);
      let qh = 0, qt = 0;
      const seed = (i) => { if (bgLike[i] && !outer[i]) { outer[i] = 1; queue[qt++] = i; } };
      const grow = (from, i) => {
        if (outer[i]) return;
        if (bgLike[i] || (adaptive && near(from, i))) { outer[i] = 1; queue[qt++] = i; }
      };
      for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
      while (qh < qt) {
        const c = queue[qh++];
        const cx = c % w;
        if (cx > 0) grow(c, c - 1);
        if (cx < w - 1) grow(c, c + 1);
        if (c >= w) grow(c, c - w);
        if (c < n - w) grow(c, c + w);
      }

      for (let i = 0; i < n; i++) raw[i] = outer[i] ? 0 : 1;

      // Enclosed bg-coloured pockets. 'auto': small ones are part of the sprite (eyes, belly, highlights) and
      // stay; pockets that are a large share of the sprite around them (rings, frames, gaps between limbs)
      // become transparent. 'keep' keeps all but huge ones; 'clear' makes every pocket transparent.
      const holeMode = state.holeMode || 'auto';
      const holeMax = Math.max(2500, Math.floor(n * 0.01));
      const compSize = holeMode === 'auto' ? (() => {
        const { labels, count } = labelMask(raw, w, h, true);
        const sizes = new Int32Array(count + 1);
        for (let i = 0; i < n; i++) sizes[labels[i]]++;
        return (i) => sizes[labels[i]];
      })() : null;
      const seen = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (!bgLike[i] || outer[i] || seen[i]) continue;
        // pocket BFS (these pixels currently have raw=1 already). Count size.
        let h0 = 0, t0 = 0;
        queue[t0++] = i; seen[i] = 1;
        while (h0 < t0) {
          const c = queue[h0++];
          const cx = c % w;
          if (cx > 0 && bgLike[c - 1] && !outer[c - 1] && !seen[c - 1]) { seen[c - 1] = 1; queue[t0++] = c - 1; }
          if (cx < w - 1 && bgLike[c + 1] && !outer[c + 1] && !seen[c + 1]) { seen[c + 1] = 1; queue[t0++] = c + 1; }
          if (c >= w && bgLike[c - w] && !outer[c - w] && !seen[c - w]) { seen[c - w] = 1; queue[t0++] = c - w; }
          if (c < n - w && bgLike[c + w] && !outer[c + w] && !seen[c + w]) { seen[c + w] = 1; queue[t0++] = c + w; }
        }
        const clear = holeMode === 'clear' || t0 > holeMax || (holeMode === 'auto' && t0 >= 0.15 * compSize(i));
        if (clear) {
          for (let k = 0; k < t0; k++) raw[queue[k]] = 0;
        }
      }
      return { raw, info: desc, mode: 'color', bg };
    }

    // O(w*h) separable square dilation
    function boxDilate(mask, w, h, r) {
      if (r <= 0) return mask;
      const tmp = new Uint8Array(w * h);
      const out = new Uint8Array(w * h);
      const ps = new Int32Array(Math.max(w, h) + 1);
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) ps[x + 1] = ps[x] + mask[row + x];
        for (let x = 0; x < w; x++) {
          const a = x - r < 0 ? 0 : x - r;
          const b = x + r + 1 > w ? w : x + r + 1;
          tmp[row + x] = ps[b] - ps[a] > 0 ? 1 : 0;
        }
      }
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) ps[y + 1] = ps[y] + tmp[y * w + x];
        for (let y = 0; y < h; y++) {
          const a = y - r < 0 ? 0 : y - r;
          const b = y + r + 1 > h ? h : y + r + 1;
          out[y * w + x] = ps[b] - ps[a] > 0 ? 1 : 0;
        }
      }
      return out;
    }

    // Diamond (4-neighbour) dilation by r iterations - gentle bridging
    function diamondDilate(mask, w, h, r) {
      if (r <= 0) return mask;
      let cur = mask;
      for (let it = 0; it < r; it++) {
        const next = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) {
          const yw = y * w;
          for (let x = 0; x < w; x++) {
            if (cur[yw + x]) {
              next[yw + x] = 1;
              if (x > 0) next[yw + x - 1] = 1;
              if (x < w - 1) next[yw + x + 1] = 1;
              if (y > 0) next[yw - w + x] = 1;
              if (y < h - 1) next[yw + w + x] = 1;
            }
          }
        }
        cur = next;
      }
      return cur;
    }

    // Connected-component labelling. 4-connected by default. With diag=true it is 8-connected: pixel art
    // often joins pixels only at a corner (1px diagonal lines). Use diag only on un-dilated masks: after
    // Merge Distance dilation diagonal neighbours are already joined, and 8-connectivity there would also
    // join separate sprites that merely come close (a cloud below a branch).
    function labelMask(mask, w, h, diag = false) {
      const n = w * h;
      const labels = new Int32Array(n);
      const queue = new Int32Array(n);
      let count = 0;
      for (let s = 0; s < n; s++) {
        if (!mask[s] || labels[s]) continue;
        count++;
        let qh = 0, qt = 0;
        queue[qt++] = s; labels[s] = count;
        while (qh < qt) {
          const c = queue[qh++];
          const cx = c % w;
          const left = cx > 0, right = cx < w - 1, up = c >= w, down = c < n - w;
          if (left && mask[c - 1] && !labels[c - 1]) { labels[c - 1] = count; queue[qt++] = c - 1; }
          if (right && mask[c + 1] && !labels[c + 1]) { labels[c + 1] = count; queue[qt++] = c + 1; }
          if (up && mask[c - w] && !labels[c - w]) { labels[c - w] = count; queue[qt++] = c - w; }
          if (down && mask[c + w] && !labels[c + w]) { labels[c + w] = count; queue[qt++] = c + w; }
          if (!diag) continue;
          if (up && left && mask[c - w - 1] && !labels[c - w - 1]) { labels[c - w - 1] = count; queue[qt++] = c - w - 1; }
          if (up && right && mask[c - w + 1] && !labels[c - w + 1]) { labels[c - w + 1] = count; queue[qt++] = c - w + 1; }
          if (down && left && mask[c + w - 1] && !labels[c + w - 1]) { labels[c + w - 1] = count; queue[qt++] = c + w - 1; }
          if (down && right && mask[c + w + 1] && !labels[c + w + 1]) { labels[c + w + 1] = count; queue[qt++] = c + w + 1; }
        }
      }
      return { labels, count };
    }

    // --- SHARED SPRITE BUILDING HELPERS (slicer, knife, brush, merge, box edits, restore) ---
    function traceContourSegments(mask, sw, sh) {
      const segments = [];
      for (let ly = 0; ly < sh; ly++) {
        const row = ly * sw;
        for (let lx = 0; lx < sw; lx++) {
          if (!mask[row + lx]) continue;
          if (ly === 0 || !mask[row - sw + lx]) segments.push(lx, ly, lx + 1, ly);
          if (ly === sh - 1 || !mask[row + sw + lx]) segments.push(lx, ly + 1, lx + 1, ly + 1);
          if (lx === 0 || !mask[row + lx - 1]) segments.push(lx, ly, lx, ly + 1);
          if (lx === sw - 1 || !mask[row + lx + 1]) segments.push(lx + 1, ly, lx + 1, ly + 1);
        }
      }
      return segments;
    }

    // Anti-aliased edge pixels on a colour background are a blend of the sprite and the background
    // (e.g. light grey around a dark shape on white). For each edge pixel, compare it with the solid
    // pixel just inside: if it lies on the line between the background colour and that pixel, it is a
    // blend, so give it the matching transparency and the un-mixed colour. Pixel-art outlines are not
    // blends (they sit beyond the inner colour), so they stay fully opaque.
    function cleanEdgeFringe(d, mask, sw, sh, bg) {
      // Only for light/mid backgrounds. On a dark background a dark outline is indistinguishable from an
      // anti-aliased blend towards the background, and pixel art is usually outlined in near-black.
      if (0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b < 96) return;
      const isEdge = (i, lx, ly) => {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = lx + dx, ny = ly + dy;
          if (nx < 0 || ny < 0 || nx >= sw || ny >= sh || !mask[ny * sw + nx]) return true;
        }
        return false;
      };
      const edge = new Uint8Array(sw * sh);
      for (let ly = 0; ly < sh; ly++) for (let lx = 0; lx < sw; lx++) {
        const i = ly * sw + lx;
        if (mask[i] && isEdge(i, lx, ly)) edge[i] = 1;
      }
      const updates = [];
      for (let ly = 0; ly < sh; ly++) for (let lx = 0; lx < sw; lx++) {
        const i = ly * sw + lx;
        if (!edge[i]) continue;
        const p = i * 4;
        const pr = d[p] - bg.r, pg = d[p + 1] - bg.g, pb = d[p + 2] - bg.b;
        // Inner reference: the neighbouring solid (non-edge) pixel furthest from the background colour.
        let best = -1, bestDist = -1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = lx + dx, ny = ly + dy;
          if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= sw || ny >= sh) continue;
          const j = ny * sw + nx;
          if (!mask[j] || edge[j]) continue;
          const q = j * 4;
          const qr = d[q] - bg.r, qg = d[q + 1] - bg.g, qb = d[q + 2] - bg.b;
          const dist = qr * qr + qg * qg + qb * qb;
          if (dist > bestDist) { bestDist = dist; best = q; }
        }
        if (best < 0 || bestDist < 400) continue; // no solid neighbour, or it is background-coloured itself
        const qr = d[best] - bg.r, qg = d[best + 1] - bg.g, qb = d[best + 2] - bg.b;
        const a = (pr * qr + pg * qg + pb * qb) / bestDist; // projection onto background -> inner colour
        if (a <= 0.03 || a >= 0.97) continue;
        const er = pr - a * qr, eg = pg - a * qg, eb = pb - a * qb;
        if (er * er + eg * eg + eb * eb > 24 * 24) continue; // not a blend of these two colours
        updates.push(p, Math.round(a * d[p + 3]), d[best], d[best + 1], d[best + 2]);
      }
      for (let k = 0; k < updates.length; k += 5) {
        const p = updates[k];
        d[p + 3] = updates[k + 1];
        d[p] = updates[k + 2]; d[p + 1] = updates[k + 3]; d[p + 2] = updates[k + 4];
      }
    }

    // Transparent, background-free canvas for a sprite: source pixels inside its mask only.
    function buildIsolatedCanvas(img, x, y, sw, sh, mask, bg = state.lastBg) {
      const c = document.createElement('canvas');
      c.width = sw;
      c.height = sh;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, x, y, sw, sh, 0, 0, sw, sh);
      const id = ctx.getImageData(0, 0, sw, sh);
      const d = id.data;
      for (let k = 0; k < sw * sh; k++) if (!mask[k]) d[k * 4 + 3] = 0;
      if (state.edgeCleanup !== false && bg && bg.mode === 'color' && bg.color) cleanEdgeFringe(d, mask, sw, sh, bg.color);
      ctx.putImageData(id, 0, 0);
      return c;
    }

    // Full-image foreground mask for the current image and settings, cached between box edits.
    let svImageSeq = 0;
    function getForegroundMaskCached() {
      const img = state.currentImage;
      if (!img) return null;
      if (!img.__svId) img.__svId = ++svImageSeq;
      const key = [img.__svId, state.imageWidth, state.imageHeight, state.bgMode, state.threshold, JSON.stringify(state.customBgColor), state.adaptiveBg, state.holeMode].join('|');
      if (state.fgCache && state.fgCache.key === key) return state.fgCache;
      const c = document.createElement('canvas');
      c.width = state.imageWidth;
      c.height = state.imageHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const fm = buildForegroundMask(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, state.bgMode, state.customBgColor, state.threshold);
      state.fgCache = { key, raw: fm.raw, bg: { mode: fm.mode, color: fm.bg } };
      return state.fgCache;
    }

    // After the user moves/resizes a box (or snaps it), re-cut the sprite from the foreground pixels now
    // inside the box so the outline, the preview and every export match what the box shows.
    function commitSpriteBoxEdit(sp) {
      if (!sp || !state.currentImage) return sp;
      sp.x = Math.max(0, Math.min(state.imageWidth - 1, Math.round(sp.x)));
      sp.y = Math.max(0, Math.min(state.imageHeight - 1, Math.round(sp.y)));
      sp.w = Math.max(1, Math.min(state.imageWidth - sp.x, Math.round(sp.w)));
      sp.h = Math.max(1, Math.min(state.imageHeight - sp.y, Math.round(sp.h)));
      const fg = getForegroundMaskCached();
      const W = state.imageWidth;
      const mask = new Uint8Array(sp.w * sp.h);
      for (let ly = 0; ly < sp.h; ly++) {
        const row = (sp.y + ly) * W + sp.x;
        for (let lx = 0; lx < sp.w; lx++) mask[ly * sp.w + lx] = fg.raw[row + lx];
      }
      sp.localMask = mask;
      sp.contourSegments = traceContourSegments(mask, sp.w, sp.h);
      sp.isolatedCanvas = buildIsolatedCanvas(state.currentImage, sp.x, sp.y, sp.w, sp.h, mask, fg.bg);
      return sp;
    }

    // Row-aware reading order (top->bottom rows, left->right inside a row)
    function sortReadingOrder(list) {
      const arr = list.slice().sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2));
      const rows = [];
      arr.forEach(sp => {
        const cy = sp.y + sp.h / 2;
        let row = null;
        for (let i = rows.length - 1; i >= 0 && i >= rows.length - 3; i--) {
          const r = rows[i];
          const tol = 0.5 * Math.max(8, Math.min(sp.h, r.minH));
          if (Math.abs(cy - r.cy) <= tol) { row = r; break; }
        }
        if (!row) { row = { items: [], cy, minH: sp.h }; rows.push(row); }
        row.items.push(sp);
        row.cy = row.items.reduce((s, q) => s + q.y + q.h / 2, 0) / row.items.length;
        row.minH = Math.min(row.minH, sp.h);
      });
      rows.sort((a, b) => a.cy - b.cy);
      const out = [];
      rows.forEach(r => { r.items.sort((a, b) => a.x - b.x); out.push(...r.items); });
      return out;
    }

    function extractSpritesFromImage(targetImg, w, h, baseName = 'sprite') {
      if (!targetImg || !w || !h) return [];

      const offCanvas = document.createElement('canvas');
      offCanvas.width = w;
      offCanvas.height = h;
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      offCtx.drawImage(targetImg, 0, 0);
      const data = offCtx.getImageData(0, 0, w, h).data;

      // 1+2. Foreground mask (auto background detection + edge flood fill)
      const fm = buildForegroundMask(data, w, h, state.bgMode, state.customBgColor, state.threshold);
      const rawMask = fm.raw;
      state.lastBg = { mode: fm.mode, color: fm.bg };
      state.detectedBgInfo = fm.info;
      const infoEl = document.getElementById('detectedBgInfo');
      if (infoEl) infoEl.textContent = `Detected: ${fm.info}`;

      // 3. Dilation bridging + CCL
      const D = Math.min(15, Math.max(0, state.dilation));
      const clusterMask = diamondDilate(rawMask, w, h, D);
      // At Merge Distance 0 corner-touching pixels (1px diagonal pixel-art lines) must still form one sprite.
      const { labels: visited, count: compCount } = labelMask(clusterMask, w, h, D === 0);
      if (compCount === 0) return [];

      const cMinX = new Int32Array(compCount + 1).fill(w), cMaxX = new Int32Array(compCount + 1).fill(-1);
      const cMinY = new Int32Array(compCount + 1).fill(h), cMaxY = new Int32Array(compCount + 1).fill(-1);
      const cCount = new Int32Array(compCount + 1);
      const cSeed = new Int32Array(compCount + 1).fill(-1);
      for (let y = 0; y < h; y++) {
        const yw = y * w;
        for (let x = 0; x < w; x++) {
          const i = yw + x;
          if (!rawMask[i]) continue;
          const c = visited[i];
          cCount[c]++;
          if (cSeed[c] < 0) cSeed[c] = i;
          if (x < cMinX[c]) cMinX[c] = x;
          if (x > cMaxX[c]) cMaxX[c] = x;
          if (y < cMinY[c]) cMinY[c] = y;
          if (y > cMaxY[c]) cMaxY[c] = y;
        }
      }

      // 4. Merge satellite fragments into their nearest major sprite
      const parent = new Int32Array(compCount + 1);
      for (let i = 0; i <= compCount; i++) parent[i] = i;
      const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };

      // Typical shape size on this sheet: median pixel count of the non-speck shapes. A detached shape at
      // least 3x that size is a sprite in its own right (a firework next to a group picture), never a
      // "satellite" sparkle, even when it is small compared with the big sprite beside it. Detached
      // details such as tassels and sparkles are smaller than that and still join their sprite.
      const typical = [];
      for (let c = 1; c <= compCount; c++) if (cCount[c] >= 64) typical.push(cCount[c]);
      typical.sort((a, b) => a - b);
      const standaloneMin = typical.length >= 3 ? 3 * typical[Math.floor(typical.length / 2)] : Infinity;
      state.standaloneMin = standaloneMin;

      if (state.mergeSatellites && D > 0 && compCount > 1) {
        const G = Math.min(20, D + 3);
        const wide = boxDilate(rawMask, w, h, G);
        const lab2 = labelMask(wide, w, h).labels;
        const groups = new Map();
        for (let c = 1; c <= compCount; c++) {
          if (cCount[c] === 0) continue;
          const g = lab2[cSeed[c]];
          if (!groups.has(g)) groups.set(g, []);
          groups.get(g).push(c);
        }
        const satellites = []; // [satellite, majors of its group]
        groups.forEach(list => {
          if (list.length < 2) return;
          let maxCnt = 0;
          list.forEach(c => { if (cCount[c] > maxCnt) maxCnt = cCount[c]; });
          const isSatellite = (c) => cCount[c] <= maxCnt * 0.12 && cCount[c] < standaloneMin;
          const majors = list.filter(c => !isSatellite(c));
          list.filter(isSatellite).forEach(s => satellites.push([s, majors]));
        });
        if (satellites.length) {
          // Nearest major by real pixel distance (8-neighbour BFS through the empty space around the
          // majors), not by bounding boxes: a sparkle that lies inside a big picture's box but right next
          // to a firework belongs to the firework.
          const isMajor = new Uint8Array(compCount + 1);
          satellites.forEach(([, majors]) => majors.forEach(m => { isMajor[m] = 1; }));
          const owner = new Int32Array(w * h);
          const dist = new Uint8Array(w * h);
          const q = new Int32Array(w * h);
          let qh = 0, qt = 0;
          for (let i = 0; i < w * h; i++) {
            if (rawMask[i] && isMajor[visited[i]]) { owner[i] = visited[i]; q[qt++] = i; }
          }
          const L = 255; // far enough for every satellite of the group (grouping can chain through other satellites)
          while (qh < qt) {
            const c = q[qh++];
            const d = dist[c];
            if (d >= L) continue;
            const cx = c % w, cy = (c - cx) / w;
            for (let dy = -1; dy <= 1; dy++) {
              const ny = cy + dy;
              if (ny < 0 || ny >= h) continue;
              for (let dx = -1; dx <= 1; dx++) {
                const nx = cx + dx;
                if ((!dx && !dy) || nx < 0 || nx >= w) continue;
                const j = ny * w + nx;
                if (owner[j]) continue;
                owner[j] = owner[c]; dist[j] = d + 1; q[qt++] = j;
              }
            }
          }
          satellites.forEach(([s, majors]) => {
            const o = owner[cSeed[s]];
            if (o && majors.includes(o)) { parent[s] = o; return; }
            let bestM = -1, bestD = Infinity;
            majors.forEach(m => {
              const dx = Math.max(0, cMinX[m] - cMaxX[s], cMinX[s] - cMaxX[m]);
              const dy = Math.max(0, cMinY[m] - cMaxY[s], cMinY[s] - cMaxY[m]);
              const dd = dx * dx + dy * dy;
              if (dd < bestD) { bestD = dd; bestM = m; }
            });
            if (bestM > 0) parent[s] = bestM;
          });
        }
      }

      // Aggregate stats per root
      const rMinX = new Int32Array(compCount + 1).fill(w), rMaxX = new Int32Array(compCount + 1).fill(-1);
      const rMinY = new Int32Array(compCount + 1).fill(h), rMaxY = new Int32Array(compCount + 1).fill(-1);
      const rCount = new Int32Array(compCount + 1);
      const rootOf = new Int32Array(compCount + 1);
      for (let c = 1; c <= compCount; c++) {
        if (cCount[c] === 0) continue;
        const r = find(c);
        rootOf[c] = r;
        rCount[r] += cCount[c];
        if (cMinX[c] < rMinX[r]) rMinX[r] = cMinX[c];
        if (cMaxX[c] > rMaxX[r]) rMaxX[r] = cMaxX[c];
        if (cMinY[c] < rMinY[r]) rMinY[r] = cMinY[c];
        if (cMaxY[c] > rMaxY[r]) rMaxY[r] = cMaxY[c];
      }

      // Min size: by default derived from the sheet itself (a quarter of the typical sprite's longest
      // side, 4..18 px), so 16x16 pixel art survives while specks on large sheets are still dropped.
      // A shape is kept when its longest side reaches the min size (thin swords and beams count).
      const roots = [];
      for (let r = 1; r <= compCount; r++) {
        if (rCount[r] === 0 || find(r) !== r) continue;
        roots.push({ r, bw: rMaxX[r] - rMinX[r] + 1, bh: rMaxY[r] - rMinY[r] + 1 });
      }
      let minSide = state.minSize;
      if (state.minSizeAuto !== false) {
        const sides = roots.filter(o => rCount[o.r] >= 12).map(o => Math.max(o.bw, o.bh)).sort((a, b) => a - b);
        const median = sides.length ? sides[Math.floor(sides.length / 2)] : 16;
        minSide = Math.max(4, Math.min(18, Math.round(median * 0.25)));
      }
      state.effectiveMinSize = minSide;
      const compBoxes = [];
      roots.forEach(({ r, bw, bh }) => {
        if (Math.max(bw, bh) >= minSide && rCount[r] >= 12) {
          compBoxes.push({ compId: r, x: rMinX[r], y: rMinY[r], w: bw, h: bh, pixelCount: rCount[r] });
        }
      });
      if (compBoxes.length === 0 && roots.length > 0 && typeof showToast === 'function') {
        showToast(`No sprites passed the Min Size filter (${roots.length} shapes were smaller than ${minSide} px). Lower Min Size in Advanced Slice Sliders.`, 'info');
      }

      // 5. Exact silhouette mask, contour segments & isolated canvas per sprite
      const extractedSprites = [];
      compBoxes.forEach((cb, i) => {
        const sw = cb.w;
        const sh = cb.h;
        const localMask = new Uint8Array(sw * sh);

        for (let ly = 0; ly < sh; ly++) {
          const gy = cb.y + ly;
          for (let lx = 0; lx < sw; lx++) {
            const gIdx = gy * w + cb.x + lx;
            if (rawMask[gIdx] && rootOf[visited[gIdx]] === cb.compId) {
              localMask[ly * sw + lx] = 1;
            }
          }
        }

        const segments = traceContourSegments(localMask, sw, sh);
        const isoCanvas = buildIsolatedCanvas(targetImg, cb.x, cb.y, sw, sh, localMask, state.lastBg);

        extractedSprites.push({
          id: 'sp_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 4),
          x: cb.x, y: cb.y, w: sw, h: sh,
          localMask: localMask,
          contourSegments: segments,
          isolatedCanvas: isoCanvas,
          name: '', category: 'misc', tags: [], starred: false
        });
      });

      // 6. Optional thin-bridge decoupling: split sprites whose big parts are joined only by threads
      // (hanging strings, tassel cords). Off by default because bicycles, headphones and similar
      // objects are legitimately held together by thin parts.
      let finalSprites = extractedSprites;
      if (state.decoupleBridges) {
        const refined = [];
        extractedSprites.forEach(sp => {
          const pieces = splitThinLinkedPieces(sp, 5); // opt-in: threads up to ~10px (outlined hanging strings)
          const made = pieces && pieces.length >= 2
            ? pieces.map((px, k) => createSpriteFromPixelCluster(px, sp, `_${k + 1}`, targetImg)).filter(Boolean)
            : [];
          if (made.length >= 2) refined.push(...made);
          else refined.push(sp);
        });
        finalSprites = refined;
      }

      finalSprites = sortReadingOrder(finalSprites);

      // 7. Classification (with sheet context)
      classifyAllSprites(finalSprites, w, h);
      return finalSprites;
    }

    // --- FEATURE-BASED SEMANTIC CLASSIFIER ---
    const COLOR_CN = { dark: 'Dark', white: 'White', gray: 'Gray', cream: 'Cream', brown: 'Brown', red: 'Red', orange: 'Orange', yellow: 'Gold', green: 'Green', cyan: 'Cyan', blue: 'Blue', purple: 'Purple', pink: 'Pink' };

    function colorBucket(r, g, b) {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      const v = mx / 255, s = mx ? d / mx : 0;
      if (v < 0.22) return 'dark';
      if (s < 0.10) return v > 0.86 ? 'white' : (v > 0.34 ? 'gray' : 'dark');
      let hue;
      if (mx === r) hue = ((g - b) / d) % 6; else if (mx === g) hue = (b - r) / d + 2; else hue = (r - g) / d + 4;
      hue *= 60; if (hue < 0) hue += 360;
      if (s < 0.16) return v > 0.86 ? 'white' : 'gray';
      if (hue >= 15 && hue < 65 && s < 0.38 && v >= 0.70) return 'cream';
      if (hue >= 8 && hue < 50 && v < 0.65 && s >= 0.25) return 'brown';
      if (hue < 15 || hue >= 345) return (s < 0.55 && v >= 0.68) ? 'pink' : 'red';
      if (hue < 40) return 'orange';
      if (hue < 70) return 'yellow';
      if (hue < 165) return 'green';
      if (hue < 200) return 'cyan';
      if (hue < 255) return 'blue';
      if (hue < 300) return 'purple';
      return 'pink';
    }

    function isSkinTone(r, g, b) {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (!d) return false;
      const v = mx / 255, s = d / mx;
      let hue;
      if (mx === r) hue = ((g - b) / d) % 6; else if (mx === g) hue = (b - r) / d + 2; else hue = (r - g) / d + 4;
      hue *= 60; if (hue < 0) hue += 360;
      return hue >= 8 && hue <= 42 && s >= 0.16 && s <= 0.62 && v >= 0.62 && r > g && g >= b;
    }

    function extractSpriteFeatures(imgData, w, h) {
      const data = imgData.data;
      const A = w * h;
      const fgMask = new Uint8Array(A);
      const counts = {};
      Object.keys(COLOR_CN).forEach(k => counts[k] = 0);
      let fg = 0, skin = 0, skinTop = 0, fgTop = 0, eyeDark = 0;
      let darkBL = 0, darkBR = 0, darkBM = 0;
      const topLimit = Math.floor(h * 0.45), wheelY = Math.floor(h * 0.60);
      const rowW = new Int32Array(h);
      let brownBottom = 0, fgBottom = 0;
      const bottomStart = Math.floor(h * 0.70);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (data[i + 3] < 30) continue;
          fgMask[y * w + x] = 1;
          fg++; rowW[y]++;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const bk = colorBucket(r, g, b);
          counts[bk]++;
          const sk = isSkinTone(r, g, b);
          if (sk) skin++;
          if (y < topLimit) { fgTop++; if (sk) skinTop++; }
          if (y >= bottomStart) { fgBottom++; if (bk === 'brown') brownBottom++; }
          if (bk === 'dark' && y >= wheelY) {
            if (x < w * 0.38) darkBL++; else if (x > w * 0.62) darkBR++; else darkBM++;
          }
        }
      }
      if (fg === 0) return null;

      // symmetry + boundary + eye-like interior dark spots
      let symBoth = 0, symEither = 0, boundary = 0;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const m = fgMask[row + x];
          const mm = fgMask[row + (w - 1 - x)];
          if (m || mm) { symEither++; if (m && mm) symBoth++; }
          if (!m) continue;
          const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
            !fgMask[row + x - 1] || !fgMask[row + x + 1] || !fgMask[row - w + x] || !fgMask[row + w + x];
          if (edge) boundary++;
          else if (x >= 2 && y >= 2 && x < w - 2 && y < h - 2) {
            const i = (row + x) * 4;
            if (colorBucket(data[i], data[i + 1], data[i + 2]) === 'dark') {
              const nb = [row + x - 2, row + x + 2, row - 2 * w + x, row + 2 * w + x];
              let ok = 0;
              for (const q of nb) {
                if (!fgMask[q]) { ok = -9; break; }
                const j = q * 4;
                if (colorBucket(data[j], data[j + 1], data[j + 2]) !== 'dark') ok++;
              }
              if (ok >= 3) eyeDark++;
            }
          }
        }
      }

      const third = Math.max(1, Math.floor(h / 3));
      let topW = 0, botW = 0, topN = 0, botN = 0;
      for (let y = 0; y < third; y++) if (rowW[y]) { topW += rowW[y]; topN++; }
      for (let y = h - third; y < h; y++) if (rowW[y]) { botW += rowW[y]; botN++; }
      const topHeavy = (topN && botN) ? (topW / topN) / Math.max(1, botW / botN) : 1;

      const ratio = {};
      Object.keys(counts).forEach(k => ratio[k] = counts[k] / fg);
      let domKey = 'gray', domVal = -1;
      const neutral = ratio.dark + ratio.white + ratio.gray;
      Object.keys(counts).forEach(k => {
        const isNeutral = (k === 'dark' || k === 'white' || k === 'gray');
        if (isNeutral && neutral < 0.55) return;
        if (!isNeutral && neutral >= 0.55 && ratio[k] < 0.2) return;
        if (counts[k] > domVal) { domVal = counts[k]; domKey = k; }
      });

      return {
        fg, ratio, domKey,
        fill: fg / A,
        sym: symEither ? symBoth / symEither : 0,
        irregular: boundary / (4 * Math.sqrt(fg)),
        topHeavy,
        skin: skin / fg,
        skinTop: fgTop ? skinTop / fgTop : 0,
        eyeDark: eyeDark / fg,
        brownBottom: fgBottom ? brownBottom / fgBottom : 0,
        darkBL, darkBR, darkBM,
        neutral
      };
    }

    // ctx (optional): { sheetArea }
    function inferSpriteSemanticProps(imgData, w, h, gx, gy, idx = 1, ctx = null) {
      const fallback = { name: `sprite_${idx}`, category: 'misc', tags: ['sprite'], conf: 0 };
      if (!imgData) return fallback;
      const f = extractSpriteFeatures(imgData, w, h);
      if (!f) return fallback;

      const R = f.ratio;
      const aspect = w / (h || 1);
      const maxSide = Math.max(w, h);
      const relArea = ctx && ctx.sheetArea ? (w * h) / ctx.sheetArea : 0;
      const colorCn = COLOR_CN[f.domKey];
      const S = { char: 0, pet: 0, deco: 0, fest: 0, scene: 0, vehicle: 0, item: 0 };

      // Vehicles: two dark wheel blobs at the lower left/right with a gap between
      const wheelMin = Math.max(14, 0.018 * w * h);
      const hasWheels = aspect >= 0.95 && aspect <= 2.5 && w >= 50 && f.darkBL >= wheelMin && f.darkBR >= wheelMin && f.darkBM < Math.min(f.darkBL, f.darkBR) * 0.8 && R.red < 0.3;
      if (hasWheels) S.vehicle = 0.85;

      // Characters: portrait + skin tone around the head area
      if (aspect >= 0.28 && (aspect <= 0.95 || (aspect <= 1.3 && f.skinTop >= 0.04 && h >= 80)) && h >= 40) {
        S.char = 0.18;
        if (f.skinTop >= 0.04) S.char += 0.38; else if (f.skin >= 0.03) S.char += 0.12;
        if (h >= 80) S.char += 0.08;
        if (f.eyeDark >= 0.003) S.char += 0.06;
        if (R.green >= 0.35) S.char -= 0.25;
        if (hasWheels) S.char -= 0.4;
      }

      // Plants / flowers
      const lowSkin = f.skin < 0.04;
      if (R.green >= 0.22) S.deco += 0.55; else if (R.green >= 0.12) S.deco += 0.30;
      if (R.pink >= 0.18 && lowSkin) S.deco += 0.45;
      if (R.purple >= 0.25 && lowSkin) S.deco += 0.20;
      if (S.deco > 0 && f.irregular >= 1.35) S.deco += 0.12;
      if (S.deco > 0 && f.topHeavy >= 1.25 && f.brownBottom >= 0.15) S.deco += 0.12;

      // Festive / lucky items
      if (R.red >= 0.30) S.fest += 0.50;
      if (R.red + R.yellow >= 0.45) S.fest += 0.10;
      if (R.red >= 0.25 && f.sym >= 0.80) S.fest += 0.20;
      if (S.fest > 0 && aspect >= 0.5 && aspect <= 1.4) S.fest += 0.05;
      if (R.yellow >= 0.35 && f.fill >= 0.65 && maxSide <= 130) S.fest = Math.max(S.fest, 0.46);

      // Butterfly-like small symmetric colourful shapes -> animals
      const isButterfly = maxSide <= 110 && f.sym >= 0.82 && f.fill < 0.78 && aspect >= 0.7 && aspect <= 1.6 &&
        (R.yellow + R.pink + R.blue + R.orange + R.purple) >= 0.4 && f.skin < 0.05;
      if (isButterfly) S.pet = Math.max(S.pet, 0.55);

      // Animals: fur colours + eye-like dark spots + compact silhouette
      const fur = R.brown + R.orange + R.cream + R.white + R.gray + R.yellow;
      if ((fur >= 0.6 || (fur >= 0.45 && f.eyeDark >= 0.003)) && f.skinTop < 0.05 && f.fill >= 0.40 && aspect >= 0.55 && aspect <= 1.8 && !hasWheels) {
        S.pet = Math.max(S.pet, 0.30 + (f.eyeDark >= 0.003 ? 0.25 : 0) + ((R.brown + R.orange + R.cream) >= 0.4 ? 0.08 : 0) + (f.irregular >= 1.25 ? 0.04 : 0));
      }

      // Scenery: wide panoramas or very large blocks
      if (aspect >= 1.8 && w >= 120) S.scene += 0.55;
      if (relArea >= 0.10) S.scene += 0.50; else if (relArea >= 0.04) S.scene += 0.20;
      if (maxSide >= 260) S.scene += 0.15;
      if (f.fill >= 0.85 && w >= 100 && h >= 100) S.scene += 0.20;

      // Props: small compact items (default for small objects)
      if (maxSide <= 200) {
        S.item = 0.36;
        if (maxSide <= 96) S.item += 0.04;
        if (f.fill >= 0.55) S.item += 0.03;
        if (f.neutral >= 0.5) S.item += 0.06;
      }

      let best = 'misc', bestScore = 0, second = 0;
      Object.keys(S).forEach(k => {
        if (S[k] > bestScore) { second = bestScore; bestScore = S[k]; best = k; }
        else if (S[k] > second) second = S[k];
      });
      if (bestScore < 0.34) best = 'misc';

      // Sub-type, noun & tags
      const sizeTag = maxSide <= 48 ? 'icon' : maxSide <= 96 ? 'small' : maxSide <= 200 ? 'medium' : 'large';
      let noun = 'Sprite', tags = [];
      switch (best) {
        case 'char':
          noun = R.pink >= 0.15 ? 'Character_A' : 'Character';
          tags = ['character', 'portrait']; break;
        case 'deco':
          if (w >= 150 && h >= 150 && f.topHeavy >= 1.2) { noun = 'Tree'; tags = ['flora', 'tree']; }
          else if (f.brownBottom >= 0.25 && f.topHeavy >= 1.1) { noun = 'PottedPlant'; tags = ['flora', 'plant']; }
          else if (aspect >= 1.1) { noun = 'Branch'; tags = ['flora', 'blossom']; }
          else { noun = 'Flower'; tags = ['flora', 'plant']; }
          break;
        case 'fest':
          if (R.red >= 0.30 && f.sym >= 0.80 && aspect <= 0.95) { noun = 'Lantern'; tags = ['festive', 'lantern']; }
          else if (R.yellow >= 0.35) { noun = 'GoldCharm'; tags = ['festive', 'gold']; }
          else { noun = 'FestiveProp'; tags = ['festive', 'decor']; }
          break;
        case 'vehicle':
          noun = 'Vehicle'; tags = ['vehicle', 'transport']; break;
        case 'pet':
          if (isButterfly) { noun = 'Butterfly'; tags = ['creature', 'insect']; }
          else { noun = 'Creature'; tags = ['creature', 'pet']; }
          break;
        case 'scene':
          noun = aspect >= 1.8 ? 'Panorama' : 'Scenery'; tags = ['scenery', 'building']; break;
        case 'item':
          noun = 'Prop'; tags = ['prop', 'item']; break;
        default:
          noun = 'Sprite'; tags = ['sprite'];
      }
      tags.push(colorCn, sizeTag);
      return {
        name: `${colorCn}${noun}_${idx}`,
        category: best,
        tags,
        conf: Math.min(1, Math.round(bestScore * 100) / 100)
      };
    }

    function getSpriteImageData(sp) {
      if (sp.isolatedCanvas) {
        return sp.isolatedCanvas.getContext('2d').getImageData(0, 0, sp.w, sp.h);
      }
      if (!state.currentImage) return null;
      const c = document.createElement('canvas');
      c.width = sp.w; c.height = sp.h;
      const cx = c.getContext('2d', { willReadFrequently: true });
      cx.drawImage(state.currentImage, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);
      const id = cx.getImageData(0, 0, sp.w, sp.h);
      const fm = buildForegroundMask(id.data, sp.w, sp.h, state.bgMode, state.customBgColor, state.threshold);
      for (let k = 0; k < sp.w * sp.h; k++) if (!fm.raw[k]) id.data[k * 4 + 3] = 0;
      return id;
    }

    function classifyAllSprites(list, sheetW, sheetH) {
      const ctx = { sheetArea: (sheetW || state.imageWidth) * (sheetH || state.imageHeight) };
      const valid = (id) => categories.some(c => c.id === id);
      list.forEach((sp, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        let props = null;
        try {
          const imgData = getSpriteImageData(sp);
          props = imgData ? inferSpriteSemanticProps(imgData, sp.w, sp.h, sp.x, sp.y, num, ctx) : null;
        } catch (e) { console.warn('classify failed', e); }
        if (props) {
          sp.name = props.name;
          sp.category = valid(props.category) ? props.category : (valid('misc') ? 'misc' : (categories[0] ? categories[0].id : 'misc'));
          sp.tags = props.tags;
          sp.conf = props.conf;
        } else {
          sp.name = `sprite_${num}`;
          sp.category = 'misc';
          sp.tags = ['sprite'];
        }
      });
    }

    function runAutoSegmentation() {
      if (!state.currentImage) return;
      const sprites = extractSpritesFromImage(state.currentImage, state.imageWidth, state.imageHeight, state.imageName);
      state.sprites = sprites;
      state.exportExcludedIds.clear();
      state.fgCache = null;
      if (state.minSizeAuto !== false) syncSettingsControls(); // show the auto min size that was used

      state.selectedIds.clear();
      if (state.sprites.length > 0) {
        state.selectedIds.add(state.sprites[0].id);
      }

      renderCanvas();
      renderGallery();
      updateUI();
    }

    // --- CANVAS RENDERING & VIEWPORT ---
    function renderCanvas() {
      if (!state.currentImage) return;

      mainCtx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
      mainCtx.imageSmoothingEnabled = !state.pixelated;

      // 1. Draw source image
      mainCtx.drawImage(state.currentImage, 0, 0);

      // 2. Dim background slightly if drawing box
      if (state.isDrawing) {
        mainCtx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        mainCtx.fillRect(0, 0, mainCanvas.width, mainCanvas.height);
      }

      const showContour = state.contourMode === 'contour' || state.contourMode === 'both';
      const showBox = state.contourMode === 'box' || state.contourMode === 'both';

      // 3. Draw Slices (Exact Organic Contour and/or Bounding Box)
      state.sprites.forEach(sp => {
        const isSelected = state.selectedIds.has(sp.id);
        const isHovered = state.hoveredId === sp.id;
        const cat = categories.find(c => c.id === sp.category) || categories[categories.length - 1];
        const color = cat ? cat.color : '#f43f5e';

        mainCtx.save();

        // Mode A: Draw Organic Exact Contour
        if (showContour && sp.contourSegments && sp.contourSegments.length > 0) {
          mainCtx.beginPath();
          const segs = sp.contourSegments;
          for (let i = 0; i < segs.length; i += 4) {
            mainCtx.moveTo(sp.x + segs[i], sp.y + segs[i + 1]);
            mainCtx.lineTo(sp.x + segs[i + 2], sp.y + segs[i + 3]);
          }

          if (isSelected) {
            // Highlighted organic glow & stroke
            mainCtx.strokeStyle = '#ffffff';
            mainCtx.lineWidth = 3;
            mainCtx.stroke();

            mainCtx.strokeStyle = color;
            mainCtx.lineWidth = 1.8;
            mainCtx.stroke();

            // Translucent shape silhouette tint
            if (sp.isolatedCanvas) {
              mainCtx.save();
              mainCtx.globalAlpha = 0.28;
              mainCtx.drawImage(sp.isolatedCanvas, sp.x, sp.y);
              mainCtx.restore();
            }
          } else if (isHovered) {
            mainCtx.strokeStyle = color;
            mainCtx.lineWidth = 2.2;
            mainCtx.stroke();

            if (sp.isolatedCanvas) {
              mainCtx.save();
              mainCtx.globalAlpha = 0.16;
              mainCtx.drawImage(sp.isolatedCanvas, sp.x, sp.y);
              mainCtx.restore();
            }
          } else {
            // Default organic contour trace
            mainCtx.strokeStyle = color + 'dd';
            mainCtx.lineWidth = 1.4;
            mainCtx.stroke();
          }
        }

        // Mode B: Draw Rectangular Bounding Box
        if (showBox) {
          if (isSelected) {
            mainCtx.strokeStyle = '#ffffff';
            mainCtx.lineWidth = 2;
            mainCtx.setLineDash([]);
            mainCtx.strokeRect(sp.x, sp.y, sp.w, sp.h);

            mainCtx.strokeStyle = color;
            mainCtx.lineWidth = 1.2;
            mainCtx.strokeRect(sp.x + 1, sp.y + 1, sp.w - 2, sp.h - 2);

            if (!showContour) {
              mainCtx.fillStyle = color + '22';
              mainCtx.fillRect(sp.x, sp.y, sp.w, sp.h);
            }
          } else if (isHovered) {
            mainCtx.strokeStyle = color;
            mainCtx.lineWidth = 1.8;
            mainCtx.setLineDash([4, 2]);
            mainCtx.strokeRect(sp.x, sp.y, sp.w, sp.h);
            if (!showContour) {
              mainCtx.fillStyle = color + '15';
              mainCtx.fillRect(sp.x, sp.y, sp.w, sp.h);
            }
          } else {
            mainCtx.strokeStyle = color + '88';
            mainCtx.lineWidth = 1;
            mainCtx.setLineDash([3, 3]);
            mainCtx.strokeRect(sp.x, sp.y, sp.w, sp.h);
          }
        }

        // Draw Handles if selected (always show corner anchor handles so user can adjust bounds)
        if (isSelected) {
          drawHandle(sp.x, sp.y);
          drawHandle(sp.x + sp.w, sp.y);
          drawHandle(sp.x, sp.y + sp.h);
          drawHandle(sp.x + sp.w, sp.y + sp.h);
          drawHandle(sp.x + sp.w / 2, sp.y);
          drawHandle(sp.x + sp.w / 2, sp.y + sp.h);
          drawHandle(sp.x, sp.y + sp.h / 2);
          drawHandle(sp.x + sp.w, sp.y + sp.h / 2);
        }

        // Draw Badge (Category Icon + Name or ID)
        if (state.showLabels && (isSelected || isHovered || sp.w >= 40)) {
          mainCtx.setLineDash([]);
          const labelText = sp.name ? `${cat.icon} ${sp.name}` : `#${sp.id.split('_').pop()}`;
          mainCtx.font = 'bold 11px system-ui, -apple-system, sans-serif';
          const textMetrics = mainCtx.measureText(labelText);
          const badgeWidth = textMetrics.width + 12;
          const badgeHeight = 18;

          const badgeX = sp.x;
          const badgeY = sp.y > 22 ? sp.y - 20 : sp.y + 2;

          mainCtx.fillStyle = isSelected ? color : '#0f172aee';
          mainCtx.beginPath();
          mainCtx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, 4);
          mainCtx.fill();

          mainCtx.fillStyle = '#ffffff';
          mainCtx.fillText(labelText, badgeX + 6, badgeY + 13);
        }

        mainCtx.restore();
      });

      // 4. Draw Freehand Curved Knife Cutting Line (Red Curve)
      if (state.isKnifing && state.knifePoints && state.knifePoints.length > 1) {
        mainCtx.save();
        // Outer soft red glow
        mainCtx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
        mainCtx.lineWidth = 7 / state.scale;
        mainCtx.lineCap = 'round';
        mainCtx.lineJoin = 'round';
        mainCtx.beginPath();
        mainCtx.moveTo(state.knifePoints[0].x, state.knifePoints[0].y);
        for (let i = 1; i < state.knifePoints.length; i++) {
          mainCtx.lineTo(state.knifePoints[i].x, state.knifePoints[i].y);
        }
        mainCtx.stroke();

        // Core vivid red cutting line
        mainCtx.strokeStyle = '#ef4444';
        mainCtx.lineWidth = 3 / state.scale;
        mainCtx.stroke();

        // Animated scissors badge at cursor tip
        const lastPt = state.knifePoints[state.knifePoints.length - 1];
        mainCtx.font = `${16 / state.scale}px system-ui, sans-serif`;
        mainCtx.fillText('✂️', lastPt.x + 4 / state.scale, lastPt.y - 4 / state.scale);
        mainCtx.restore();
      }

      // 4. Draw Current Magic Brush Stroke & Live Brush Preview Circle
      if (state.activeTool === 'draw') {
        const radius = (state.brushRadiusMap && state.brushRadiusMap[state.brushSizeMode]) || 22;

        if (state.isDrawing && state.brushPoints && state.brushPoints.length > 0) {
          mainCtx.save();
          mainCtx.lineCap = 'round';
          mainCtx.lineJoin = 'round';

          // Translucent magic brush塗抹轨迹 (outer soft aura)
          mainCtx.strokeStyle = 'rgba(99, 102, 241, 0.38)';
          mainCtx.lineWidth = radius * 2;
          mainCtx.beginPath();
          mainCtx.moveTo(state.brushPoints[0].x, state.brushPoints[0].y);
          if (state.brushPoints.length === 1) {
            mainCtx.lineTo(state.brushPoints[0].x + 0.1, state.brushPoints[0].y + 0.1);
          } else {
            for (let i = 1; i < state.brushPoints.length; i++) {
              mainCtx.lineTo(state.brushPoints[i].x, state.brushPoints[i].y);
            }
          }
          mainCtx.stroke();

          // Inner bright magic core highlight
          mainCtx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
          mainCtx.lineWidth = Math.max(4, radius * 1.1);
          mainCtx.stroke();
          mainCtx.restore();
        }

        // Live brush tip indicator on canvas
        if (state.brushCursorPos) {
          const cx = state.brushCursorPos.x;
          const cy = state.brushCursorPos.y;
          mainCtx.save();
          mainCtx.beginPath();
          mainCtx.arc(cx, cy, radius, 0, Math.PI * 2);
          mainCtx.fillStyle = state.isDrawing ? 'rgba(244, 63, 94, 0.22)' : 'rgba(99, 102, 241, 0.18)';
          mainCtx.fill();
          mainCtx.lineWidth = Math.max(1.2, 2 / state.scale);
          mainCtx.strokeStyle = state.isDrawing ? '#f43f5e' : '#818cf8';
          mainCtx.setLineDash([4 / state.scale, 3 / state.scale]);
          mainCtx.stroke();

          // Center crosshair dot
          mainCtx.beginPath();
          mainCtx.arc(cx, cy, Math.max(1.5, 2.5 / state.scale), 0, Math.PI * 2);
          mainCtx.fillStyle = '#ffffff';
          mainCtx.fill();
          mainCtx.restore();
        }
      }

      // 5. Draw Shift+Drag Marquee Multi-Selection Box
      if (state.isMarqueeSelecting && state.marqueeStart && state.marqueeCurrent) {
        const mx = Math.min(state.marqueeStart.x, state.marqueeCurrent.x);
        const my = Math.min(state.marqueeStart.y, state.marqueeCurrent.y);
        const mw = Math.abs(state.marqueeCurrent.x - state.marqueeStart.x);
        const mh = Math.abs(state.marqueeCurrent.y - state.marqueeStart.y);
        mainCtx.save();
        mainCtx.fillStyle = 'rgba(244, 63, 94, 0.16)';
        mainCtx.fillRect(mx, my, mw, mh);
        mainCtx.lineWidth = Math.max(1.2, 2 / state.scale);
        mainCtx.strokeStyle = '#fb7185';
        mainCtx.setLineDash([6 / state.scale, 4 / state.scale]);
        mainCtx.strokeRect(mx, my, mw, mh);
        mainCtx.restore();
      }

      // Sync transform to canvas element
      updateCanvasTransform();
    }

    function drawHandle(x, y) {
      const size = 7;
      mainCtx.fillStyle = '#ffffff';
      mainCtx.strokeStyle = '#0f172a';
      mainCtx.lineWidth = 1.5;
      mainCtx.fillRect(x - size / 2, y - size / 2, size, size);
      mainCtx.strokeRect(x - size / 2, y - size / 2, size, size);
    }

    function updateCanvasTransform() {
      mainCanvas.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.scale})`;
      document.getElementById('zoomPercentText').innerText = Math.round(state.scale * 100) + '%';
    }

    function resetCanvasView() {
      if (!state.currentImage) return;
      const rect = canvasViewport.getBoundingClientRect();
      const margin = 40;
      const availW = rect.width - margin * 2;
      const availH = rect.height - margin * 2;

      const scaleX = availW / state.imageWidth;
      const scaleY = availH / state.imageHeight;
      state.scale = Math.min(1.5, Math.max(0.2, Math.min(scaleX, scaleY)));

      state.panX = (rect.width - state.imageWidth * state.scale) / 2;
      state.panY = (rect.height - state.imageHeight * state.scale) / 2;
      updateCanvasTransform();
    }

    // --- CANVAS INTERACTION & HIT TESTING (PIXEL-EXACT SILHOUETTE) ---
    function getCanvasCoordinates(e) {
      const rect = mainCanvas.getBoundingClientRect();
      const clientX = e.clientX;
      const clientY = e.clientY;
      const x = (clientX - rect.left) / state.scale;
      const y = (clientY - rect.top) / state.scale;
      return { x: Math.round(x), y: Math.round(y) };
    }

    function hitTest(x, y) {
      // 1. Check resize handles on currently selected sprite first
      if (state.selectedIds.size === 1) {
        const id = Array.from(state.selectedIds)[0];
        const sp = state.sprites.find(s => s.id === id);
        if (sp) {
          const handleSize = 10 / state.scale;
          const handles = [
            { type: 'nw', x: sp.x, y: sp.y },
            { type: 'ne', x: sp.x + sp.w, y: sp.y },
            { type: 'sw', x: sp.x, y: sp.y + sp.h },
            { type: 'se', x: sp.x + sp.w, y: sp.y + sp.h },
            { type: 'n', x: sp.x + sp.w / 2, y: sp.y },
            { type: 's', x: sp.x + sp.w / 2, y: sp.y + sp.h },
            { type: 'w', x: sp.x, y: sp.y + sp.h / 2 },
            { type: 'e', x: sp.x + sp.w, y: sp.y + sp.h / 2 }
          ];
          for (const h of handles) {
            if (Math.abs(x - h.x) <= handleSize && Math.abs(y - h.y) <= handleSize) {
              return { type: 'handle', handle: h.type, sprite: sp };
            }
          }
        }
      }

      // 2. Exact Pixel-Silhouette Hit Test (Prevents clicking empty rectangular space of neighbor)
      const sorted = [...state.sprites].sort((a, b) => (a.w * a.h) - (b.w * b.h));
      for (const sp of sorted) {
        if (x >= sp.x && x < sp.x + sp.w && y >= sp.y && y < sp.y + sp.h) {
          if (sp.localMask) {
            const lx = x - sp.x;
            const ly = y - sp.y;
            if (sp.localMask[ly * sp.w + lx]) {
              return { type: 'sprite', sprite: sp };
            }
          }
        }
      }

      // 3. Fallback to bounding box (if clicked slightly outside pixel contour)
      for (const sp of sorted) {
        if (x >= sp.x && x <= sp.x + sp.w && y >= sp.y && y <= sp.y + sp.h) {
          return { type: 'sprite', sprite: sp };
        }
      }
      return null;
    }

    // --- EVENT LISTENERS ---
    function initEventListeners() {
      // Tab Navigation
      document.getElementById('tabBtnEditor').addEventListener('click', () => switchTab('editor'));
      document.getElementById('tabBtnGallery').addEventListener('click', () => switchTab('gallery'));
      document.getElementById('tabBtnExport').addEventListener('click', () => switchTab('export'));

      // File Input Change
      document.getElementById('fileInput').addEventListener('change', handleFileSelect);

      // Window Drag & Drop upload with visual full-screen overlay
      let dragDepth = 0;
      const dropOverlay = document.getElementById('dropZoneOverlay');
      window.addEventListener('dragenter', (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
          dragDepth++;
          if (dropOverlay) dropOverlay.classList.remove('hidden');
        }
      });
      window.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (dropOverlay && e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
          dropOverlay.classList.remove('hidden');
        }
      });
      window.addEventListener('dragleave', (e) => {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0 && dropOverlay) dropOverlay.classList.add('hidden');
      });
      window.addEventListener('drop', (e) => {
        dragDepth = 0;
        if (dropOverlay) dropOverlay.classList.add('hidden');
        handleFileDrop(e);
      });

      // Sidebar Collapse Toggles
      document.getElementById('btnToggleLeftSidebar')?.addEventListener('click', toggleLeftSidebar);
      document.getElementById('btnToggleRightSidebar')?.addEventListener('click', toggleRightSidebar);

      // Redo Button
      document.getElementById('btnRedoAction')?.addEventListener('click', redoLastAction);

      // Quick Search / Command Palette (Ctrl+K)
      document.getElementById('btnOpenQuickSearch')?.addEventListener('click', openQuickSearch);
      const modalQS = document.getElementById('modalQuickSearch');
      modalQS?.addEventListener('click', (e) => { if (e.target === modalQS) closeQuickSearch(); });
      const inputQS = document.getElementById('inputQuickSearch');
      inputQS?.addEventListener('input', () => renderQuickSearchResults(inputQS.value));
      inputQS?.addEventListener('keydown', handleQuickSearchKeyDown);

      // Clipboard Paste anywhere (Ctrl+V)
      window.addEventListener('paste', handleClipboardPaste);

      // Zoom Controls & New Zoom Presets
      document.getElementById('btnZoomIn').addEventListener('click', () => zoomBy(1.2));
      document.getElementById('btnZoomOut').addEventListener('click', () => zoomBy(0.8));
      document.getElementById('btnZoomFit').addEventListener('click', resetCanvasView);
      document.getElementById('btnZoomReset').addEventListener('click', () => setZoomLevel(1));
      document.getElementById('zoomPercentText').addEventListener('click', () => setZoomLevel(1));
      
      const bZ200 = document.getElementById('btnZoom200');
      if (bZ200) bZ200.addEventListener('click', () => setZoomLevel(2));
      const bZ400 = document.getElementById('btnZoom400');
      if (bZ400) bZ400.addEventListener('click', () => setZoomLevel(4));

      const bTogglePan = document.getElementById('btnTogglePanMode');
      if (bTogglePan) {
        bTogglePan.addEventListener('click', () => {
          if (state.activeTool === 'pan') {
            setTool('select');
            bTogglePan.classList.remove('bg-rose-600', 'text-white');
            bTogglePan.classList.add('bg-slate-800', 'text-slate-300');
          } else {
            setTool('pan');
            bTogglePan.classList.add('bg-rose-600', 'text-white');
            bTogglePan.classList.remove('bg-slate-800', 'text-slate-300');
          }
        });
      }

      // Inspector Delete Single and Multi buttons
      const bInspDelSingle = document.getElementById('btnInspectorDeleteSingle');
      if (bInspDelSingle) {
        bInspDelSingle.addEventListener('click', deleteSelectedBoxes);
      }
      const bInspDelMulti = document.getElementById('btnInspectorDeleteMulti');
      if (bInspDelMulti) {
        bInspDelMulti.addEventListener('click', deleteSelectedBoxes);
      }

      // Gallery Batch Actions
      const bGalSelAll = document.getElementById('btnGallerySelectAll');
      if (bGalSelAll) {
        bGalSelAll.addEventListener('click', () => {
          state.sprites.forEach(s => state.gallerySelectedIds.add(s.id));
          renderGallery();
        });
      }
      const bGalInvSel = document.getElementById('btnGalleryInvertSelect');
      if (bGalInvSel) {
        bGalInvSel.addEventListener('click', () => {
          state.sprites.forEach(s => {
            if (state.gallerySelectedIds.has(s.id)) state.gallerySelectedIds.delete(s.id);
            else state.gallerySelectedIds.add(s.id);
          });
          renderGallery();
        });
      }
      const bGalCleanNoise = document.getElementById('btnGalleryCleanNoise');
      if (bGalCleanNoise) {
        bGalCleanNoise.addEventListener('click', () => {
          const noise = state.sprites.filter(s => s.w < 20 || s.h < 20);
          if (noise.length === 0) {
            showToast('No noise specks under 20px found.', 'info');
            return;
          }
          noise.forEach(s => state.gallerySelectedIds.add(s.id));
          renderGallery();
          showToast(`Selected ${noise.length} tiny noise specks — click Delete Selected to remove.`, 'warning');
        });
      }
      const bGalDelSel = document.getElementById('btnGalleryDeleteSelected');
      if (bGalDelSel) {
        bGalDelSel.addEventListener('click', () => {
          if (state.gallerySelectedIds.size === 0) return;
          const ids = Array.from(state.gallerySelectedIds);
          deleteMultipleSprites(ids, `🗑️ Deleted ${ids.length} sprites (Ctrl+Z to undo)`);
        });
      }

      // Batch Category Application Handler
      const bGalApplyCat = document.getElementById('btnGalleryApplyBatchCategory');
      if (bGalApplyCat) {
        bGalApplyCat.addEventListener('click', () => {
          if (state.gallerySelectedIds.size === 0) return;
          const targetCat = document.getElementById('selectGalleryBatchCategory').value;
          const catObj = categories.find(c => c.id === targetCat) || categories[0];
          const count = state.gallerySelectedIds.size;
          
          state.sprites.forEach(sp => {
            if (state.gallerySelectedIds.has(sp.id)) {
              sp.category = targetCat;
            }
          });

          showToast(`✅ Moved ${count} sprites to [${catObj.icon} ${catObj.name}]`, 'success');
          renderCanvas();
          renderGallery();
          renderExportList();
          updateUI();
        });
      }

      // Export Hub Batch Actions
      const bExpSelAll = document.getElementById('btnExportSelectAll');
      if (bExpSelAll) {
        bExpSelAll.addEventListener('click', () => {
          state.exportExcludedIds.clear();
          renderExportList();
          showToast('All sprites included for export.', 'success');
        });
      }
      const bExpDeselAll = document.getElementById('btnExportDeselectAll');
      if (bExpDeselAll) {
        bExpDeselAll.addEventListener('click', () => {
          state.sprites.forEach(s => state.exportExcludedIds.add(s.id));
          renderExportList();
          showToast('All sprites excluded from export.', 'info');
        });
      }
      const bExpInvSel = document.getElementById('btnExportInvertSelect');
      if (bExpInvSel) {
        bExpInvSel.addEventListener('click', () => {
          state.sprites.forEach(s => {
            if (state.exportExcludedIds.has(s.id)) state.exportExcludedIds.delete(s.id);
            else state.exportExcludedIds.add(s.id);
          });
          renderExportList();
        });
      }
      const bExpExcNoise = document.getElementById('btnExportExcludeNoise');
      if (bExpExcNoise) {
        bExpExcNoise.addEventListener('click', () => {
          const noise = state.sprites.filter(s => s.w < 20 || s.h < 20);
          if (noise.length === 0) {
            showToast('No noise specks under 20px found.', 'info');
            return;
          }
          noise.forEach(s => state.exportExcludedIds.add(s.id));
          renderExportList();
          showToast(`🧹 Excluded ${noise.length} tiny noise specks from export.`, 'success');
        });
      }
      const bExpDelExc = document.getElementById('btnExportDeleteExcluded');
      if (bExpDelExc) {
        bExpDelExc.addEventListener('click', () => {
          if (state.exportExcludedIds.size === 0) {
            showToast('No excluded sprites to delete.', 'info');
            return;
          }
          const ids = Array.from(state.exportExcludedIds);
          deleteMultipleSprites(ids, `🗑️ Permanently deleted ${ids.length} excluded sprites`);
        });
      }

      // Prevent browser context menu on canvas so Right-Click Drag is smooth
      canvasViewport.addEventListener('contextmenu', (e) => e.preventDefault());

      // Mouse Wheel Zoom & Trackpad Pan
      canvasViewport.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          // Trackpad pinch-to-zoom or Ctrl+Wheel: smooth exponential
          const factor = Math.exp(-e.deltaY * 0.005);
          zoomAtPoint(e.clientX, e.clientY, factor);
        } else if (e.altKey) {
          const factor = e.deltaY < 0 ? 1.15 : 0.87;
          zoomAtPoint(e.clientX, e.clientY, factor);
        } else if (Math.abs(e.deltaX) > 0 && Math.abs(e.deltaY) < 40) {
          // Trackpad two-finger pan
          state.panX -= e.deltaX;
          state.panY -= e.deltaY;
          updateCanvasTransform();
        } else {
          // Standard mouse wheel: smooth step zoom
          const factor = e.deltaY < 0 ? 1.15 : 0.85;
          zoomAtPoint(e.clientX, e.clientY, factor);
        }
      }, { passive: false });

      // Canvas Pointer Events
      canvasViewport.addEventListener('mousedown', onCanvasMouseDown);
      window.addEventListener('mousemove', onCanvasMouseMove);
      window.addEventListener('mouseup', onCanvasMouseUp);

      // Keyboard Shortcuts
      window.addEventListener('keydown', onKeyDown);

      // Gallery Merge Selected Button
      const bGalMerge = document.getElementById('btnGalleryMergeSelected');
      if (bGalMerge) {
        bGalMerge.addEventListener('click', () => {
          if (state.gallerySelectedIds.size < 2) return;
          mergeSelectedBoxes(Array.from(state.gallerySelectedIds));
        });
      }

      // Gallery Auto-Stitch Button
      const bGalAutoStitch = document.getElementById('btnGalleryAutoStitch');
      if (bGalAutoStitch) {
        bGalAutoStitch.addEventListener('click', autoStitchBrokenSprites);
      }

      // Workbench Auto-Stitch Button
      const bWbAutoStitch = document.getElementById('btnAutoStitchWorkbench');
      if (bWbAutoStitch) {
        bWbAutoStitch.addEventListener('click', autoStitchBrokenSprites);
      }
      window.addEventListener('keyup', onKeyUp);

      // Background Mode Switchers
      document.getElementById('bgModeAuto').addEventListener('click', () => setBgMode('auto'));
      document.getElementById('bgModeAlpha').addEventListener('click', () => setBgMode('alpha'));
      document.getElementById('bgModeWhite').addEventListener('click', () => setBgMode('white'));
      document.getElementById('bgModeCustom').addEventListener('click', () => setBgMode('custom'));

      document.getElementById('inputCustomBgColor').addEventListener('input', (e) => {
        const hex = e.target.value;
        document.getElementById('labelCustomBgHex').innerText = hex;
        const num = parseInt(hex.slice(1), 16);
        state.customBgColor = { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
      });

      // Detection Sliders
      bindSlider('sliderThreshold', 'valThreshold', '', (v) => state.threshold = v);
      bindSlider('sliderDilation', 'valDilation', ' px', (v) => state.dilation = v);
      bindSlider('sliderMinSize', 'valMinSize', ' px', (v) => {
        state.minSize = v;
        state.minSizeAuto = false; // moving the slider switches Min Size to manual
        const auto = document.getElementById('checkMinSizeAuto');
        if (auto) auto.checked = false;
      });
      bindSlider('sliderPadding', 'valPadding', ' px', (v) => state.padding = v);

      const onChange = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('change', fn); };
      onChange('checkMinSizeAuto', (e) => {
        state.minSizeAuto = e.target.checked;
        runAutoSegmentation();
        syncSettingsControls();
      });
      onChange('selectHoleMode', (e) => {
        state.holeMode = e.target.value;
        runAutoSegmentation();
        showToast('Re-sliced with the new enclosed-background setting.', 'success');
      });
      onChange('checkEdgeCleanup', (e) => {
        state.edgeCleanup = e.target.checked;
        runAutoSegmentation();
        showToast(state.edgeCleanup ? 'Edge cleanup on: anti-aliased edges are un-mixed from the background.' : 'Edge cleanup off.');
      });
      onChange('checkAdaptiveBg', (e) => {
        state.adaptiveBg = e.target.checked;
        runAutoSegmentation();
        showToast(state.adaptiveBg ? 'Following gradient and noisy backgrounds.' : 'Using one flat background color.');
      });

      document.getElementById('checkRemoveBg').addEventListener('change', (e) => {
        state.removeWhiteBg = e.target.checked;
        updateInspectorPreview();
      });

      document.getElementById('checkPixelated').addEventListener('change', (e) => {
        state.pixelated = e.target.checked;
        if (state.pixelated) {
          mainCanvas.classList.add('pixelated');
          inspectorCanvas.classList.add('pixelated');
        } else {
          mainCanvas.classList.remove('pixelated');
          inspectorCanvas.classList.remove('pixelated');
        }
        renderCanvas();
      });

      document.getElementById('checkShowLabels').addEventListener('change', (e) => {
        state.showLabels = e.target.checked;
        renderCanvas();
      });

      // Auto-detect Button
      document.getElementById('btnAutoDetect').addEventListener('click', () => {
        runAutoSegmentation();
        showToast('⚡ Re-sliced sprite sheet with current settings!', 'success');
      });

      document.getElementById('checkMergeSat').addEventListener('change', (e) => {
        state.mergeSatellites = e.target.checked;
        runAutoSegmentation();
        showToast(state.mergeSatellites ? 'Satellite detail merging enabled' : 'Satellite detail merging disabled');
      });

      document.getElementById('btnReclassify').addEventListener('click', () => {
        if (state.sprites.length === 0) return;
        saveUndoState();
        classifyAllSprites(state.sprites);
        renderGallery(); renderCanvas(); updateUI();
        showToast(`🏷️ Auto-categorized ${state.sprites.length} sprites (Ctrl+Z to undo)`, 'success');
      });

      document.getElementById('selectDecouple').addEventListener('change', (e) => {
        state.decoupleBridges = e.target.value === 'auto';
        runAutoSegmentation();
        showToast(state.decoupleBridges ? '⚡ Smart bridge decoupling enabled!' : 'Smart bridge decoupling disabled');
      });

      // Canvas Tools
      document.getElementById('toolSelect').addEventListener('click', () => setTool('select'));
      document.getElementById('toolKnife').addEventListener('click', () => setTool('knife'));
      document.getElementById('toolPan').addEventListener('click', () => setTool('pan'));
      document.getElementById('toolDraw').addEventListener('click', () => setTool('draw'));

      // Magic Brush Size Buttons (Small / Medium / Large)
      const btnBrushSm = document.getElementById('btnBrushSizeSm');
      if (btnBrushSm) btnBrushSm.addEventListener('click', () => setBrushSizeMode('sm'));
      const btnBrushMd = document.getElementById('btnBrushSizeMd');
      if (btnBrushMd) btnBrushMd.addEventListener('click', () => setBrushSizeMode('md'));
      const btnBrushLg = document.getElementById('btnBrushSizeLg');
      if (btnBrushLg) btnBrushLg.addEventListener('click', () => setBrushSizeMode('lg'));

      // Selection actions
      document.getElementById('btnAutoSplit').addEventListener('click', autoSplitSelectedSprite);
      const btnUndo = document.getElementById('btnUndoAction');
      if (btnUndo) btnUndo.addEventListener('click', undoLastAction);
      document.getElementById('btnMergeBoxes').addEventListener('click', mergeSelectedBoxes);
      document.getElementById('btnMergeSelectedMulti').addEventListener('click', mergeSelectedBoxes);
      document.getElementById('btnSnapBox').addEventListener('click', snapSelectedToContent);
      document.getElementById('btnDeleteBoxes').addEventListener('click', deleteSelectedBoxes);

      // Inspector Inputs
      document.getElementById('inputSpriteName').addEventListener('input', (e) => {
        const id = Array.from(state.selectedIds)[0];
        const sp = state.sprites.find(s => s.id === id);
        if (sp) {
          sp.name = e.target.value;
          renderCanvas();
          renderGallery();
        }
      });

      document.getElementById('selectCategory').addEventListener('change', (e) => {
        const id = Array.from(state.selectedIds)[0];
        const sp = state.sprites.find(s => s.id === id);
        if (sp) {
          sp.category = e.target.value;
          renderCanvas();
          renderGallery();
          updateUI();
        }
      });

      document.getElementById('inputSpriteTags').addEventListener('change', (e) => {
        const id = Array.from(state.selectedIds)[0];
        const sp = state.sprites.find(s => s.id === id);
        if (sp) {
          sp.tags = e.target.value.split(/[,，]/).map(t => t.trim()).filter(Boolean);
          renderGallery();
        }
      });

      document.getElementById('btnInspectorStar').addEventListener('click', () => {
        const id = Array.from(state.selectedIds)[0];
        const sp = state.sprites.find(s => s.id === id);
        if (sp) {
          sp.starred = !sp.starred;
          updateUI();
          renderGallery();
          showToast(sp.starred ? '⭐ Starred sprite' : 'Removed star');
        }
      });

      // Copy PNG to Clipboard
      document.getElementById('btnCopyClipboard').addEventListener('click', copySelectedToClipboard);
      document.getElementById('btnDownloadSingle').addEventListener('click', downloadSelectedSingle);

      // Inspector Background Preview Switchers
      document.getElementById('prevBgChecker').addEventListener('click', () => setInspectorBg('bg-checker'));
      document.getElementById('prevBgWhite').addEventListener('click', () => setInspectorBg('bg-white'));
      document.getElementById('prevBgDark').addEventListener('click', () => setInspectorBg('bg-slate-950'));
      document.getElementById('prevBgRed').addEventListener('click', () => setInspectorBg('bg-red-800'));

      // Multi Selection Batch Actions
      document.getElementById('btnApplyMultiCategory').addEventListener('click', () => {
        const cat = document.getElementById('selectMultiCategory').value;
        state.selectedIds.forEach(id => {
          const sp = state.sprites.find(s => s.id === id);
          if (sp) sp.category = cat;
        });
        showToast(`Assigned category: ${getCategoryName(cat)}`, 'success');
        renderCanvas();
        renderGallery();
        updateUI();
      });

      // Gallery Controls
      document.getElementById('inputGallerySearch').addEventListener('input', (e) => {
        state.gallerySearchQuery = e.target.value.trim().toLowerCase();
        document.getElementById('btnClearSearch').classList.toggle('hidden', !state.gallerySearchQuery);
        renderGallery();
      });

      document.getElementById('btnClearSearch').addEventListener('click', () => {
        state.gallerySearchQuery = '';
        document.getElementById('inputGallerySearch').value = '';
        document.getElementById('btnClearSearch').classList.add('hidden');
        renderGallery();
      });

      document.getElementById('selectGallerySort').addEventListener('change', (e) => {
        state.gallerySort = e.target.value;
        renderGallery();
      });

      document.getElementById('btnCardSizeSm').addEventListener('click', () => setCardSize('sm'));
      document.getElementById('btnCardSizeMd').addEventListener('click', () => setCardSize('md'));
      document.getElementById('btnCardSizeLg').addEventListener('click', () => setCardSize('lg'));

      // Modals
      document.getElementById('btnOpenBatchRenameModal').addEventListener('click', openBatchRenameModal);
      document.getElementById('btnCloseBatchRenameModal').addEventListener('click', closeBatchRenameModal);
      document.getElementById('btnCancelBatchRename').addEventListener('click', closeBatchRenameModal);
      document.getElementById('btnConfirmBatchRename').addEventListener('click', applyBatchRename);
      document.getElementById('inputRenamePattern').addEventListener('input', updateRenamePreview);
      document.getElementById('inputRenameStartIndex').addEventListener('input', updateRenamePreview);
      document.getElementById('selectRenameDigits').addEventListener('change', updateRenamePreview);

      document.getElementById('btnOpenCategoryManager').addEventListener('click', openCategoryManager);
      document.getElementById('btnCloseCategoryModal').addEventListener('click', closeCategoryManager);
      document.getElementById('btnDoneCategoryModal').addEventListener('click', closeCategoryManager);
      document.getElementById('btnAddCategory').addEventListener('click', addNewCategory);

      document.getElementById('btnHelp').addEventListener('click', () => document.getElementById('modalHelp').classList.remove('hidden'));
      document.getElementById('btnCloseHelpModal').addEventListener('click', () => document.getElementById('modalHelp').classList.add('hidden'));
      document.getElementById('btnDoneHelpModal').addEventListener('click', () => document.getElementById('modalHelp').classList.add('hidden'));


      // Explicit Upload Button Trigger
      const btnUpload = document.getElementById('btnUpload');
      if (btnUpload) btnUpload.addEventListener('click', () => document.getElementById('fileInput').click());

      const btnSidebarUpload = document.getElementById('btnSidebarUpload');
      if (btnSidebarUpload) btnSidebarUpload.addEventListener('click', () => document.getElementById('fileInput').click());

      // Contour Display Mode Buttons
      const btnContour = document.getElementById('btnContourModeContour');
      if (btnContour) btnContour.addEventListener('click', () => setContourMode('contour'));
      const btnBox = document.getElementById('btnContourModeBox');
      if (btnBox) btnBox.addEventListener('click', () => setContourMode('box'));
      const btnBoth = document.getElementById('btnContourModeBoth');
      if (btnBoth) btnBoth.addEventListener('click', () => setContourMode('both'));

      const chkMask = document.getElementById('checkMaskIsolation');
      if (chkMask) chkMask.addEventListener('change', (e) => {
        state.maskIsolation = e.target.checked;
        updateInspectorPreview();
        renderGallery();
        showToast(state.maskIsolation ? '🛡️ Pixel mask isolation ON: crops never include pieces of neighboring sprites' : 'Mask isolation OFF (rectangular crop)');
      });

      // Export Actions
      document.getElementById('btnQuickZip').addEventListener('click', exportZipPackage);
      document.getElementById('btnExportZipDetailed').addEventListener('click', exportZipPackage);
      document.getElementById('btnExportAtlasJson').addEventListener('click', exportAtlasJson);
      document.getElementById('btnExportCsv').addEventListener('click', exportCsvManifest);
      document.getElementById('btnBackupProject').addEventListener('click', backupProjectJson);
      document.getElementById('inputRestoreProject').addEventListener('change', restoreProjectJson);
    }

    // Push the current state into the settings controls (after a restore or an auto value change).
    function syncSettingsControls() {
      const set = (id, prop, value) => { const el = document.getElementById(id); if (el) el[prop] = value; };
      const text = (id, value) => { const el = document.getElementById(id); if (el) el.innerText = value; };
      set('sliderThreshold', 'value', state.threshold); text('valThreshold', String(state.threshold));
      set('sliderDilation', 'value', state.dilation); text('valDilation', `${state.dilation} px`);
      set('sliderMinSize', 'value', state.minSizeAuto !== false ? (state.effectiveMinSize || state.minSize) : state.minSize);
      text('valMinSize', state.minSizeAuto !== false ? `Auto · ${state.effectiveMinSize || '–'} px` : `${state.minSize} px`);
      set('checkMinSizeAuto', 'checked', state.minSizeAuto !== false);
      set('sliderPadding', 'value', state.padding); text('valPadding', `${state.padding} px`);
      set('checkMergeSat', 'checked', !!state.mergeSatellites);
      set('selectDecouple', 'value', state.decoupleBridges ? 'auto' : 'off');
      set('selectHoleMode', 'value', state.holeMode || 'auto');
      set('checkEdgeCleanup', 'checked', state.edgeCleanup !== false);
      set('checkAdaptiveBg', 'checked', state.adaptiveBg !== false);
    }

    function bindSlider(sliderId, labelId, suffix, callback) {
      const slider = document.getElementById(sliderId);
      const label = document.getElementById(labelId);
      slider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        label.innerText = val + suffix;
        callback(val);
      });
    }


    // --- CONTOUR DISPLAY MODE SWITCHER ---
    function setContourMode(mode) {
      state.contourMode = mode;
      ['btnContourModeContour', 'btnContourModeBox', 'btnContourModeBoth'].forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const active = (mode === 'contour' && id === 'btnContourModeContour') ||
                       (mode === 'box' && id === 'btnContourModeBox') ||
                       (mode === 'both' && id === 'btnContourModeBoth');
        if (active) {
          btn.className = 'contour-mode-btn py-1.5 px-1 rounded-lg bg-rose-600 text-white font-medium flex items-center justify-center space-x-1 text-center shadow-sm';
        } else {
          btn.className = 'contour-mode-btn py-1.5 px-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 flex items-center justify-center space-x-1 text-center';
        }
      });
      renderCanvas();
      const modeNames = { contour: '✨ True Contour Mode', box: '🔲 Bounding Box Mode', both: '🌟 Contour + Box Mode' };
      showToast('Switched to: ' + (modeNames[mode] || mode));
    }

    // --- VIEW / TAB SWITCHING ---
    function switchTab(tab) {
      state.activeTab = tab;
      const tabs = ['editor', 'gallery', 'export'];
      tabs.forEach(t => {
        const view = document.getElementById('view' + capitalize(t));
        const btn = document.getElementById('tabBtn' + capitalize(t));
        if (t === tab) {
          view.classList.remove('hidden');
          if (t === 'editor') view.classList.add('flex');
          else if (t === 'gallery') view.classList.add('flex');
          btn.className = 'tab-btn px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center space-x-1.5 bg-rose-600 text-white shadow-sm';
        } else {
          view.classList.add('hidden');
          view.classList.remove('flex');
          btn.className = 'tab-btn px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center space-x-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60';
        }
      });

      if (tab === 'editor') {
        renderCanvas();
      } else if (tab === 'gallery') {
        renderGallery();
      } else if (tab === 'export') {
        renderExportList();
      }
    }

    function capitalize(s) {
      return s.charAt(0).toUpperCase() + s.slice(1);
    }

    function setTool(tool) {
      state.activeTool = tool;
      ['toolSelect', 'toolKnife', 'toolPan', 'toolDraw'].forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        const isActive = (tool === 'select' && id === 'toolSelect') ||
                         (tool === 'knife' && id === 'toolKnife') ||
                         (tool === 'pan' && id === 'toolPan') ||
                         (tool === 'draw' && id === 'toolDraw');
        if (isActive) {
          btn.className = 'tool-btn py-2 px-2 rounded-lg bg-rose-600 text-white font-medium flex items-center space-x-1.5 justify-center border border-rose-500/50 shadow-sm';
        } else {
          btn.className = 'tool-btn py-2 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 flex items-center space-x-1.5 justify-center';
        }
      });

      const brushPanel = document.getElementById('magicBrushOptionsPanel');
      if (brushPanel) {
        brushPanel.classList.toggle('hidden', tool !== 'draw');
      }

      if (tool === 'pan') {
        canvasViewport.style.cursor = 'grab';
      } else if (tool === 'draw' || tool === 'knife') {
        canvasViewport.style.cursor = 'crosshair';
      } else {
        canvasViewport.style.cursor = 'default';
      }
      if (tool === 'knife') {
        showToast('✂️ Curve Knife active: draw a red line through any gap to split touching sprites (Ctrl+Z to undo).', 'info');
      } else if (tool === 'draw') {
        showToast('🪄 Magic Brush active: paint over any sprite to extract it cleanly.', 'info');
      }
      renderCanvas();
    }

    function setBrushSizeMode(sizeMode) {
      state.brushSizeMode = sizeMode;
      const labels = { sm: 'Small (10px)', md: 'Medium (22px)', lg: 'Large (42px)' };
      const labelEl = document.getElementById('magicBrushRadiusLabel');
      if (labelEl) labelEl.innerText = labels[sizeMode] || labels.md;

      const btnMap = { sm: 'btnBrushSizeSm', md: 'btnBrushSizeMd', lg: 'btnBrushSizeLg' };
      const dotClasses = { sm: 'w-1.5 h-1.5', md: 'w-2.5 h-2.5', lg: 'w-3.5 h-3.5' };
      ['sm', 'md', 'lg'].forEach(k => {
        const btn = document.getElementById(btnMap[k]);
        if (!btn) return;
        const active = k === sizeMode;
        btn.className = active
          ? 'brush-size-btn py-1.5 px-2 rounded-lg bg-indigo-600 text-white font-medium border border-indigo-400/50 shadow-sm flex items-center justify-center space-x-1.5 transition'
          : 'brush-size-btn py-1.5 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center space-x-1.5 transition';
        const dot = btn.querySelector('span:first-child');
        if (dot) {
          dot.className = `${dotClasses[k]} rounded-full ${active ? 'bg-white' : 'bg-indigo-400'} inline-block`;
        }
      });
      renderCanvas();
    }

    function setBgMode(mode) {
      state.bgMode = mode;
      ['bgModeAuto', 'bgModeAlpha', 'bgModeWhite', 'bgModeCustom'].forEach(id => {
        const btn = document.getElementById(id);
        const isCur = (mode === 'auto' && id === 'bgModeAuto') ||
                      (mode === 'alpha' && id === 'bgModeAlpha') ||
                      (mode === 'white' && id === 'bgModeWhite') ||
                      (mode === 'custom' && id === 'bgModeCustom');
        if (isCur) {
          btn.className = 'bg-mode-btn py-1.5 px-2 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 font-medium flex items-center justify-center space-x-1 text-center';
        } else {
          btn.className = 'bg-mode-btn py-1.5 px-2 rounded-lg bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-slate-200 flex items-center justify-center space-x-1 text-center';
        }
      });

      const customRow = document.getElementById('customColorPickerRow');
      customRow.classList.toggle('hidden', mode !== 'custom');
      customRow.classList.toggle('flex', mode === 'custom');

      runAutoSegmentation();
    }


    // --- CANVAS ZOOM & PAN ---
    function zoomBy(factor) {
      const rect = canvasViewport.getBoundingClientRect();
      zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
    }

    function setZoomLevel(targetScale) {
      const rect = canvasViewport.getBoundingClientRect();
      const factor = targetScale / state.scale;
      zoomAtPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
    }

    function zoomAtPoint(clientX, clientY, factor) {
      const rect = canvasViewport.getBoundingClientRect();
      const mouseX = clientX - rect.left;
      const mouseY = clientY - rect.top;

      const newScale = Math.min(10, Math.max(0.05, state.scale * factor));
      const scaleChange = newScale / state.scale;

      state.panX = mouseX - (mouseX - state.panX) * scaleChange;
      state.panY = mouseY - (mouseY - state.panY) * scaleChange;
      state.scale = newScale;

      updateCanvasTransform();
    }

    // --- CANVAS POINTER EVENT HANDLERS ---
    function onCanvasMouseDown(e) {
      if (!state.currentImage) return;

      const pos = getCanvasCoordinates(e);

      // Pan Mode: Spacebar, Middle click (1), Right click (2), or Pan tool (H)
      if (state.spacePressed || e.button === 1 || e.button === 2 || state.activeTool === 'pan') {
        state.isPanning = true;
        state.startPanX = e.clientX - state.panX;
        state.startPanY = e.clientY - state.panY;
        canvasViewport.style.cursor = 'grabbing';
        return;
      }

      if (e.button !== 0) return; // Only left click for editing / canvas drag

      // Knife Tool (Freehand Curve)
      if (state.activeTool === 'knife') {
        state.isKnifing = true;
        state.knifePoints = [pos];
        return;
      }

      // Magic Brush Tool (涂抹选区)
      if (state.activeTool === 'draw') {
        state.isDrawing = true;
        const clampedPos = {
          x: Math.max(0, Math.min(state.imageWidth - 1, pos.x)),
          y: Math.max(0, Math.min(state.imageHeight - 1, pos.y))
        };
        state.brushPoints = [clampedPos];
        state.brushCursorPos = clampedPos;
        state.drawStartX = clampedPos.x;
        state.drawStartY = clampedPos.y;
        state.drawCurrentX = clampedPos.x;
        state.drawCurrentY = clampedPos.y;
        renderCanvas();
        return;
      }

      // Select Tool
      const hit = hitTest(pos.x, pos.y);

      if (hit && hit.type === 'handle') {
        // Start Resizing
        state.dragHandle = hit.handle;
        state.dragSpriteId = hit.sprite.id;
        state.dragStartX = pos.x;
        state.dragStartY = pos.y;
        state.originalSpriteBox = { ...hit.sprite };
      } else if (hit && hit.type === 'sprite') {
        if (e.shiftKey) {
          // Toggle Multi Selection
          if (state.selectedIds.has(hit.sprite.id)) {
            state.selectedIds.delete(hit.sprite.id);
          } else {
            state.selectedIds.add(hit.sprite.id);
          }
        } else {
          if (!state.selectedIds.has(hit.sprite.id)) {
            state.selectedIds.clear();
            state.selectedIds.add(hit.sprite.id);
          }
          // Start Moving
          state.dragHandle = 'move';
          state.dragSpriteId = hit.sprite.id;
          state.dragStartX = pos.x;
          state.dragStartY = pos.y;
          state.originalSpriteBox = { ...hit.sprite };
        }
        updateUI();
        renderCanvas();
      } else {
        if (e.shiftKey) {
          // Shift + Drag on empty space: start Marquee Box Multi-Select
          state.isMarqueeSelecting = true;
          state.marqueeStart = { x: pos.x, y: pos.y };
          state.marqueeCurrent = { x: pos.x, y: pos.y };
          canvasViewport.style.cursor = 'crosshair';
          renderCanvas();
          return;
        }
        // Normal drag on empty space: clear selection and immediately PAN the canvas
        state.selectedIds.clear();
        updateUI();
        renderCanvas();
        state.isPanning = true;
        state.startPanX = e.clientX - state.panX;
        state.startPanY = e.clientY - state.panY;
        canvasViewport.style.cursor = 'grabbing';
      }
    }

    function onCanvasMouseMove(e) {
      if (!state.currentImage) return;

      if (state.isPanning) {
        state.panX = e.clientX - state.startPanX;
        state.panY = e.clientY - state.startPanY;
        updateCanvasTransform();
        return;
      }

      const pos = getCanvasCoordinates(e);

      if (state.isMarqueeSelecting) {
        state.marqueeCurrent = { x: pos.x, y: pos.y };
        renderCanvas();
        return;
      }

      if (state.isKnifing) {
        const lastP = state.knifePoints[state.knifePoints.length - 1];
        if (!lastP || Math.hypot(pos.x - lastP.x, pos.y - lastP.y) >= 2) {
          state.knifePoints.push(pos);
          renderCanvas();
        }
        return;
      }

      if (state.activeTool === 'draw') {
        state.brushCursorPos = {
          x: Math.max(0, Math.min(state.imageWidth, pos.x)),
          y: Math.max(0, Math.min(state.imageHeight, pos.y))
        };
      } else if (state.brushCursorPos) {
        state.brushCursorPos = null;
      }

      if (state.isDrawing) {
        const cx = Math.max(0, Math.min(state.imageWidth - 1, pos.x));
        const cy = Math.max(0, Math.min(state.imageHeight - 1, pos.y));
        state.drawCurrentX = cx;
        state.drawCurrentY = cy;
        const lastPt = state.brushPoints[state.brushPoints.length - 1];
        if (!lastPt || Math.hypot(cx - lastPt.x, cy - lastPt.y) >= 2) {
          state.brushPoints.push({ x: cx, y: cy });
        }
        renderCanvas();
        return;
      }

      if (state.activeTool === 'draw') {
        renderCanvas();
        return;
      }

      if (state.dragHandle && state.dragSpriteId) {
        const sp = state.sprites.find(s => s.id === state.dragSpriteId);
        if (!sp || !state.originalSpriteBox) return;

        const orig = state.originalSpriteBox;
        const dx = pos.x - state.dragStartX;
        const dy = pos.y - state.dragStartY;

        if (state.dragHandle === 'move') {
          sp.x = Math.max(0, Math.min(state.imageWidth - orig.w, orig.x + dx));
          sp.y = Math.max(0, Math.min(state.imageHeight - orig.h, orig.y + dy));
        } else {
          // Handle individual corner resizing
          if (state.dragHandle.includes('e')) {
            sp.w = Math.max(10, orig.w + dx);
          }
          if (state.dragHandle.includes('s')) {
            sp.h = Math.max(10, orig.h + dy);
          }
          if (state.dragHandle.includes('w')) {
            const newW = Math.max(10, orig.w - dx);
            sp.x = orig.x + (orig.w - newW);
            sp.w = newW;
          }
          if (state.dragHandle.includes('n')) {
            const newH = Math.max(10, orig.h - dy);
            sp.y = orig.y + (orig.h - newH);
            sp.h = newH;
          }
        }
        renderCanvas();
        updateInspectorFields();
        return;
      }

      // Update Hover hit test
      const hit = hitTest(pos.x, pos.y);
      if (hit && hit.type === 'sprite') {
        if (state.hoveredId !== hit.sprite.id) {
          state.hoveredId = hit.sprite.id;
          renderCanvas();
        }
        if (state.activeTool === 'select') {
          canvasViewport.style.cursor = 'pointer';
        }
      } else if (hit && hit.type === 'handle') {
        canvasViewport.style.cursor = hit.handle + '-resize';
      } else {
        if (state.hoveredId !== null) {
          state.hoveredId = null;
          renderCanvas();
        }
        if (state.activeTool === 'select') {
          canvasViewport.style.cursor = 'default';
        }
      }
    }

    function onCanvasMouseUp() {
      if (state.isMarqueeSelecting) {
        state.isMarqueeSelecting = false;
        if (state.marqueeStart && state.marqueeCurrent) {
          const x1 = Math.min(state.marqueeStart.x, state.marqueeCurrent.x);
          const y1 = Math.min(state.marqueeStart.y, state.marqueeCurrent.y);
          const x2 = Math.max(state.marqueeStart.x, state.marqueeCurrent.x);
          const y2 = Math.max(state.marqueeStart.y, state.marqueeCurrent.y);
          if (Math.hypot(x2 - x1, y2 - y1) >= 4) {
            let added = 0;
            state.sprites.forEach(sp => {
              const intersects = !(sp.x + sp.w < x1 || sp.x > x2 || sp.y + sp.h < y1 || sp.y > y2);
              if (intersects) {
                state.selectedIds.add(sp.id);
                added++;
              }
            });
            if (added > 0) showToast(`Selected ${state.selectedIds.size} sprites via box-select`, 'info');
          }
        }
        state.marqueeStart = null;
        state.marqueeCurrent = null;
        canvasViewport.style.cursor = 'default';
        updateUI();
        renderCanvas();
        return;
      }

      if (state.isKnifing) {
        state.isKnifing = false;
        const pts = state.knifePoints;
        state.knifePoints = [];
        if (pts && pts.length >= 2) {
          cutSpritesByCurve(pts);
        }
        renderCanvas();
        return;
      }

      if (state.isPanning) {
        state.isPanning = false;
        canvasViewport.style.cursor = (state.activeTool === 'pan' || state.spacePressed) ? 'grab' : (state.activeTool === 'draw' ? 'crosshair' : 'default');
      }

      if (state.isDrawing) {
        state.isDrawing = false;
        const pts = state.brushPoints || [];
        state.brushPoints = [];
        if (pts.length > 0) {
          createSpriteFromMagicBrush(pts);
        }
        renderCanvas();
        renderGallery();
        updateUI();
      }

      if (state.dragHandle) {
        const sp = state.sprites.find(s => s.id === state.dragSpriteId);
        const o = state.originalSpriteBox;
        if (sp && o && (sp.x !== o.x || sp.y !== o.y || sp.w !== o.w || sp.h !== o.h)) {
          commitSpriteBoxEdit(sp); // re-cut from the new area so the outline and exports match the box
          renderCanvas();
        }
        state.dragHandle = null;
        state.dragSpriteId = null;
        state.originalSpriteBox = null;
        updateInspectorPreview();
        renderGallery();
      }
    }

    function onKeyDown(e) {
      // Ctrl+K / Cmd+K toggles Quick Search & Command Palette from anywhere
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        const qs = document.getElementById('modalQuickSearch');
        if (qs && !qs.classList.contains('hidden')) closeQuickSearch();
        else openQuickSearch();
        return;
      }

      // Esc closes open modals first, otherwise clears selection or resets tool to Select
      if (e.key === 'Escape') {
        const modals = ['modalQuickSearch', 'modalBatchRename', 'modalCategoryManager', 'modalHelp'];
        let closedAny = false;
        modals.forEach(id => {
          const el = document.getElementById(id);
          if (el && !el.classList.contains('hidden')) {
            el.classList.add('hidden');
            closedAny = true;
          }
        });
        if (closedAny) return;
        if (state.activeTool !== 'select') {
          setTool('select');
          return;
        }
        if (state.selectedIds.size > 0) {
          state.selectedIds.clear();
          updateUI();
          renderCanvas();
        }
        return;
      }

      const isTyping = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable;
      if (e.code === 'Space' && !isTyping) {
        e.preventDefault();
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
          document.activeElement.blur();
        }
        if (!state.spacePressed) {
          state.spacePressed = true;
          canvasViewport.style.cursor = 'grab';
        }
        return;
      }
      if (isTyping) return;

      // Redo: Ctrl+Shift+Z or Ctrl+Y
      if ((e.ctrlKey || e.metaKey) && ((e.shiftKey && (e.key === 'z' || e.key === 'Z')) || e.key === 'y' || e.key === 'Y')) {
        e.preventDefault();
        redoLastAction();
        return;
      }

      // Undo: Ctrl+Z
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        undoLastAction();
        return;
      }

      if (e.key === '[') { toggleLeftSidebar(); return; }
      if (e.key === ']') { toggleRightSidebar(); return; }

      if (e.key === 'm' || e.key === 'M') {
        if (state.selectedIds.size >= 2) {
          mergeSelectedBoxes();
          return;
        }
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelectedBoxes();
      } else if (e.key === 'v' || e.key === 'V') {
        setTool('select');
      } else if (e.key === 'h' || e.key === 'H') {
        setTool('pan');
      } else if (e.key === 'b' || e.key === 'B') {
        setTool('draw');
      } else if (e.key === 'c' || e.key === 'C') {
        setTool('knife');
      }
    }

    function onKeyUp(e) {
      if (e.code === 'Space') {
        state.spacePressed = false;
        state.isPanning = false;
        canvasViewport.style.cursor = state.activeTool === 'pan' ? 'grab' : (state.activeTool === 'draw' ? 'crosshair' : 'default');
      }
    }

    // Helper to extract a sprite from user's Magic Brush stroke (supports Small / Medium / Large brush)
    function createSpriteFromMagicBrush(pts) {
      if (!state.currentImage || !pts || pts.length === 0) return;
      const w = state.imageWidth;
      const h = state.imageHeight;
      const radius = (state.brushRadiusMap && state.brushRadiusMap[state.brushSizeMode]) || 22;

      // Compute bounding box of painted brush stroke
      let bMinX = w, bMaxX = 0, bMinY = h, bMaxY = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.x - radius < bMinX) bMinX = p.x - radius;
        if (p.x + radius > bMaxX) bMaxX = p.x + radius;
        if (p.y - radius < bMinY) bMinY = p.y - radius;
        if (p.y + radius > bMaxY) bMaxY = p.y + radius;
      }
      bMinX = Math.max(0, Math.floor(bMinX));
      bMinY = Math.max(0, Math.floor(bMinY));
      bMaxX = Math.min(w - 1, Math.ceil(bMaxX));
      bMaxY = Math.min(h - 1, Math.ceil(bMaxY));

      const bw = bMaxX - bMinX + 1;
      const bh = bMaxY - bMinY + 1;
      if (bw < 4 || bh < 4) return;

      // Rasterize the user's brush stroke in local sub-canvas coordinates
      const brushCanvas = document.createElement('canvas');
      brushCanvas.width = bw;
      brushCanvas.height = bh;
      const bCtx = brushCanvas.getContext('2d');
      bCtx.fillStyle = '#ffffff';
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineCap = 'round';
      bCtx.lineJoin = 'round';
      bCtx.lineWidth = radius * 2;

      bCtx.beginPath();
      bCtx.moveTo(pts[0].x - bMinX, pts[0].y - bMinY);
      if (pts.length === 1) {
        bCtx.arc(pts[0].x - bMinX, pts[0].y - bMinY, radius, 0, Math.PI * 2);
        bCtx.fill();
      } else {
        for (let i = 1; i < pts.length; i++) {
          bCtx.lineTo(pts[i].x - bMinX, pts[i].y - bMinY);
        }
        bCtx.stroke();
      }

      const bData = bCtx.getImageData(0, 0, bw, bh).data;
      const strokeMask = new Uint8Array(bw * bh);
      for (let i = 0; i < bw * bh; i++) {
        if (bData[i * 4 + 3] > 64) strokeMask[i] = 1;
      }

      // Build foreground mask to snap painted stroke tightly to real pattern pixels
      const offCanvas = document.createElement('canvas');
      offCanvas.width = w;
      offCanvas.height = h;
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      offCtx.drawImage(state.currentImage, 0, 0);
      const imgData = offCtx.getImageData(0, 0, w, h).data;
      const fg = buildForegroundMask(imgData, w, h, state.bgMode, state.customBgColor, state.threshold).raw;

      const fgPixels = [];
      const allBrushPixels = [];
      for (let ly = 0; ly < bh; ly++) {
        const gy = bMinY + ly;
        const row = ly * bw;
        for (let lx = 0; lx < bw; lx++) {
          if (strokeMask[row + lx]) {
            const gx = bMinX + lx;
            allBrushPixels.push(gx, gy);
            if (fg[gy * w + gx]) {
              fgPixels.push(gx, gy);
            }
          }
        }
      }

      // Use foreground pixels under the magic brush if enough exist; otherwise use painted brush mask
      const chosenPixels = fgPixels.length >= 24 ? fgPixels : allBrushPixels;
      if (chosenPixels.length < 16) {
        showToast('Brush stroke too small — paint across the sprite body.', 'info');
        return;
      }

      saveUndoState();
      const newSprite = createSpriteFromPixelCluster(chosenPixels, null, '');
      if (!newSprite) {
        showToast('Could not create a valid slice from that stroke.', 'info');
        return;
      }

      // Infer semantic name & category from the isolated sprite image
      const isoCtx = newSprite.isolatedCanvas.getContext('2d');
      const isoImgData = isoCtx.getImageData(0, 0, newSprite.w, newSprite.h);
      const props = inferSpriteSemanticProps(
        isoImgData,
        newSprite.w,
        newSprite.h,
        newSprite.x,
        newSprite.y,
        state.sprites.length + 1,
        { sheetArea: w * h }
      );
      newSprite.id = 'sp_magic_' + Date.now();
      newSprite.name = (props && props.name) ? props.name : ('brush_sprite_' + (state.sprites.length + 1));
      newSprite.category = (props && props.category) ? props.category : 'misc';
      newSprite.tags = ['magic-brush', ...((props && props.tags) || [])];

      state.sprites.push(newSprite);
      state.selectedIds.clear();
      state.selectedIds.add(newSprite.id);
      const modeText = fgPixels.length >= 24 ? 'snapped to foreground edges' : 'extracted from brush contour';
      showToast(`🪄 Extracted [${newSprite.name}] (${modeText})!`, 'success');
      setTool('select');
    }

    // Helper to generate a sprite object from a pixel cluster
    function createSpriteFromPixelCluster(pixels, origSprite, suffix = '', img = state.currentImage) {
      const w = (img && (img.naturalWidth || img.width)) || state.imageWidth;
      const h = (img && (img.naturalHeight || img.height)) || state.imageHeight;
      if (!pixels || pixels.length === 0) return null;

      let minX = w, maxX = 0, minY = h, maxY = 0;
      for (let i = 0; i < pixels.length; i += 2) {
        const px = pixels[i];
        const py = pixels[i + 1];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }

      const sw = maxX - minX + 1;
      const sh = maxY - minY + 1;
      if (sw < 4 || sh < 4) return null;

      const localMask = new Uint8Array(sw * sh);
      for (let i = 0; i < pixels.length; i += 2) {
        const lx = pixels[i] - minX;
        const ly = pixels[i + 1] - minY;
        localMask[ly * sw + lx] = 1;
      }

      const segs = traceContourSegments(localMask, sw, sh);
      const isoCanvas = buildIsolatedCanvas(img, minX, minY, sw, sh, localMask);

      const baseName = origSprite ? origSprite.name.replace(/_[AB1]$/, '') : 'sprite';
      return {
        id: 'sp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        x: minX,
        y: minY,
        w: sw,
        h: sh,
        localMask: localMask,
        contourSegments: segs,
        isolatedCanvas: isoCanvas,
        name: baseName + suffix,
        category: origSprite ? origSprite.category : 'misc',
        tags: origSprite ? [...origSprite.tags] : [],
        starred: false
      };
    }

    // --- UNDO HISTORY MANAGEMENT ---
    function cloneSpritesSnapshot() {
      return state.sprites.map(s => ({
        ...s,
        tags: Array.isArray(s.tags) ? [...s.tags] : [],
        localMask: s.localMask ? new Uint8Array(s.localMask) : null,
        contourSegments: s.contourSegments ? [...s.contourSegments] : null
      }));
    }

    function saveUndoState() {
      state.undoStack.push({
        sprites: cloneSpritesSnapshot(),
        selectedIds: Array.from(state.selectedIds)
      });
      if (state.undoStack.length > 25) state.undoStack.shift();
      state.redoStack = [];
      updateUndoButtonState();
    }

    function undoLastAction() {
      if (!state.undoStack || state.undoStack.length === 0) {
        showToast('Nothing to undo.', 'info');
        return;
      }
      state.redoStack.push({
        sprites: cloneSpritesSnapshot(),
        selectedIds: Array.from(state.selectedIds)
      });
      if (state.redoStack.length > 25) state.redoStack.shift();
      const prev = state.undoStack.pop();
      state.sprites = prev.sprites;
      state.selectedIds = new Set(prev.selectedIds);
      updateUndoButtonState();
      renderCanvas();
      renderGallery();
      updateUI();
      showToast('↩️ Undid last action!', 'success');
    }

    function redoLastAction() {
      if (!state.redoStack || state.redoStack.length === 0) {
        showToast('Nothing to redo.', 'info');
        return;
      }
      state.undoStack.push({
        sprites: cloneSpritesSnapshot(),
        selectedIds: Array.from(state.selectedIds)
      });
      const next = state.redoStack.pop();
      state.sprites = next.sprites;
      state.selectedIds = new Set(next.selectedIds);
      updateUndoButtonState();
      renderCanvas();
      renderGallery();
      updateUI();
      showToast('↪️ Redid action!', 'success');
    }

    function updateUndoButtonState() {
      const btnUndo = document.getElementById('btnUndoAction');
      if (btnUndo) btnUndo.disabled = !state.undoStack || state.undoStack.length === 0;
      const btnRedo = document.getElementById('btnRedoAction');
      if (btnRedo) btnRedo.disabled = !state.redoStack || state.redoStack.length === 0;
    }

    // --- SIDEBAR COLLAPSE TOGGLES ---
    function toggleLeftSidebar() {
      const el = document.getElementById('leftSidebar');
      if (!el) return;
      el.classList.toggle('hidden');
      setTimeout(resetCanvasView, 50);
    }

    function toggleRightSidebar() {
      const el = document.getElementById('inspectorPanel');
      if (!el) return;
      el.classList.toggle('hidden');
      setTimeout(resetCanvasView, 50);
    }

    // --- QUICK SEARCH & COMMAND PALETTE (Ctrl+K) ---
    let quickSearchItems = [];
    let quickSearchActiveIndex = 0;

    function getQuickCommands() {
      return [
        { type: 'cmd', icon: '✂️', title: 'Curve Knife Tool', sub: 'Draw a line to split touching sprites (C)', run: () => { switchTab('editor'); setTool('knife'); } },
        { type: 'cmd', icon: '🪄', title: 'Magic Brush Tool', sub: 'Paint over a sprite to extract it (B)', run: () => { switchTab('editor'); setTool('draw'); } },
        { type: 'cmd', icon: '🖱️', title: 'Select / Move Tool', sub: 'Click or Shift+Drag box-select (V)', run: () => { switchTab('editor'); setTool('select'); } },
        { type: 'cmd', icon: '⚡', title: 'Auto-Stitch Broken Fragments', sub: 'Rejoin fragmented parts across sheet', run: () => { switchTab('editor'); autoStitchBrokenSprites(); } },
        { type: 'cmd', icon: '🔄', title: 'Re-Slice Sprite Sheet', sub: 'Re-run auto-detection with current settings', run: () => { switchTab('editor'); runAutoSegmentation(); } },
        { type: 'cmd', icon: '🧹', title: 'Clean Tiny Noise (<20px)', sub: 'Remove stray pixel specks automatically', run: () => cleanTinyNoiseSprites(20) },
        { type: 'cmd', icon: '📦', title: 'Export Categorized ZIP', sub: 'Download transparent PNGs + catalog.html', run: () => exportZipPackage() },
        { type: 'cmd', icon: '🎮', title: 'Export Texture Atlas JSON', sub: 'Unity / Godot / Phaser TexturePacker format', run: () => exportAtlasJson() },
        { type: 'cmd', icon: '📊', title: 'Export CSV Manifest', sub: 'Spreadsheet inventory table', run: () => exportCsvManifest() },
        { type: 'cmd', icon: '🖼️', title: 'Switch to Asset Gallery', sub: 'Browse, filter, and batch-rename sprites', run: () => switchTab('gallery') },
        { type: 'cmd', icon: '◧', title: 'Toggle Left Tools Sidebar', sub: 'Shortcut: [', run: toggleLeftSidebar },
        { type: 'cmd', icon: '◨', title: 'Toggle Right Inspector Panel', sub: 'Shortcut: ]', run: toggleRightSidebar },
        { type: 'cmd', icon: '↩️', title: 'Undo Last Action', sub: 'Ctrl+Z', run: undoLastAction },
        { type: 'cmd', icon: '↪️', title: 'Redo Action', sub: 'Ctrl+Y / Ctrl+Shift+Z', run: redoLastAction },
      ];
    }

    function openQuickSearch() {
      const modal = document.getElementById('modalQuickSearch');
      const input = document.getElementById('inputQuickSearch');
      if (!modal || !input) return;
      modal.classList.remove('hidden');
      input.value = '';
      quickSearchActiveIndex = 0;
      renderQuickSearchResults('');
      setTimeout(() => input.focus(), 10);
    }

    function closeQuickSearch() {
      document.getElementById('modalQuickSearch')?.classList.add('hidden');
    }

    function focusSpriteOnCanvas(sp) {
      if (!sp) return;
      switchTab('editor');
      state.selectedIds = new Set([sp.id]);
      const vw = canvasViewport.clientWidth || 800;
      const vh = canvasViewport.clientHeight || 600;
      const targetScale = Math.max(0.8, Math.min(3, Math.min(vw / (sp.w * 2.5), vh / (sp.h * 2.5))));
      state.scale = targetScale;
      state.panX = vw / 2 - (sp.x + sp.w / 2) * state.scale;
      state.panY = vh / 2 - (sp.y + sp.h / 2) * state.scale;
      updateUI();
      renderCanvas();
    }

    function renderQuickSearchResults(query) {
      const box = document.getElementById('quickSearchResults');
      if (!box) return;
      const q = (query || '').trim().toLowerCase();
      const cmds = getQuickCommands().filter(c => !q || c.title.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q));
      const matchedSprites = state.sprites
        .filter(sp => {
          if (!q) return false;
          const catName = getCategoryName(sp.category).toLowerCase();
          const tags = (sp.tags || []).join(' ').toLowerCase();
          return (sp.name || '').toLowerCase().includes(q) || catName.includes(q) || tags.includes(q);
        })
        .slice(0, 12)
        .map(sp => ({
          type: 'sprite',
          icon: '🎯',
          title: sp.name || sp.id,
          sub: `${getCategoryName(sp.category)} · ${sp.w}×${sp.h}px`,
          run: () => focusSpriteOnCanvas(sp)
        }));

      quickSearchItems = [...matchedSprites, ...cmds].slice(0, 16);
      quickSearchActiveIndex = Math.min(quickSearchActiveIndex, Math.max(0, quickSearchItems.length - 1));

      if (quickSearchItems.length === 0) {
        box.innerHTML = '<div class="py-8 text-center text-slate-500">No matching tools or sprites found.</div>';
        return;
      }

      box.innerHTML = quickSearchItems.map((it, idx) => `
        <button type="button" data-qs-idx="${idx}" class="w-full text-left px-3 py-2 rounded-xl flex items-center justify-between transition ${idx === quickSearchActiveIndex ? 'bg-rose-600/20 border border-rose-500/40 text-white' : 'hover:bg-slate-800/80 border border-transparent text-slate-300'}">
          <div class="flex items-center space-x-2.5 min-w-0">
            <span class="text-sm">${it.icon}</span>
            <div class="truncate">
              <div class="font-medium truncate">${escapeHtml(it.title)}</div>
              <div class="text-[11px] text-slate-400 truncate">${escapeHtml(it.sub)}</div>
            </div>
          </div>
          <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 ml-2 flex-shrink-0">${it.type === 'sprite' ? 'Sprite' : 'Action'}</span>
        </button>
      `).join('');

      box.querySelectorAll('[data-qs-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = quickSearchItems[Number(btn.dataset.qsIdx)];
          closeQuickSearch();
          if (item) item.run();
        });
      });
    }

    function handleQuickSearchKeyDown(e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (quickSearchItems.length > 0) {
          quickSearchActiveIndex = (quickSearchActiveIndex + 1) % quickSearchItems.length;
          renderQuickSearchResults(e.target.value);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (quickSearchItems.length > 0) {
          quickSearchActiveIndex = (quickSearchActiveIndex - 1 + quickSearchItems.length) % quickSearchItems.length;
          renderQuickSearchResults(e.target.value);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = quickSearchItems[quickSearchActiveIndex];
        closeQuickSearch();
        if (item) item.run();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeQuickSearch();
      }
    }

    // Detect narrowest bottleneck / neck (e.g. hanging tassels, strings, thin contact points)
    function findSpriteBottleneck(sp) {
      if (!sp || !sp.localMask || sp.w < 36 || sp.h < 36) return null;
      const w = sp.w, h = sp.h;
      const mask = sp.localMask;

      // 1. Horizontal Projection (row sums)
      const rowSums = new Float32Array(h);
      for (let y = 0; y < h; y++) {
        let count = 0;
        const row = y * w;
        for (let x = 0; x < w; x++) {
          if (mask[row + x]) count++;
        }
        rowSums[y] = count;
      }

      // 5-tap moving average filter to smooth local noise
      const smoothRow = new Float32Array(h);
      for (let y = 0; y < h; y++) {
        let sum = 0, n = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const cy = y + dy;
          if (cy >= 0 && cy < h) { sum += rowSums[cy]; n++; }
        }
        smoothRow[y] = sum / n;
      }

      const rStart = Math.floor(h * 0.15), rEnd = Math.floor(h * 0.85);
      let minRowIdx = -1, minRowVal = Infinity;
      let maxRowVal = 1;
      for (let y = rStart; y < rEnd; y++) {
        if (smoothRow[y] < minRowVal) { minRowVal = smoothRow[y]; minRowIdx = y; }
        if (smoothRow[y] > maxRowVal) { maxRowVal = smoothRow[y]; }
      }
      const rRatio = minRowVal / (maxRowVal + 1e-4);

      // 2. Vertical Projection (column sums)
      const colSums = new Float32Array(w);
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          if (mask[row + x]) colSums[x]++;
        }
      }

      const smoothCol = new Float32Array(w);
      for (let x = 0; x < w; x++) {
        let sum = 0, n = 0;
        for (let dx = -2; dx <= 2; dx++) {
          const cx = x + dx;
          if (cx >= 0 && cx < w) { sum += colSums[cx]; n++; }
        }
        smoothCol[x] = sum / n;
      }

      const cStart = Math.floor(w * 0.15), cEnd = Math.floor(w * 0.85);
      let minColIdx = -1, minColVal = Infinity;
      let maxColVal = 1;
      for (let x = cStart; x < cEnd; x++) {
        if (smoothCol[x] < minColVal) { minColVal = smoothCol[x]; minColIdx = x; }
        if (smoothCol[x] > maxColVal) { maxColVal = smoothCol[x]; }
      }
      const cRatio = minColVal / (maxColVal + 1e-4);

      // Determine the most severe constriction (ratio < 0.22 means >=78% constriction)
      if (rRatio <= cRatio && rRatio < 0.22) {
        return { type: 'H', split: minRowIdx, ratio: rRatio };
      } else if (cRatio < 0.22) {
        return { type: 'V', split: minColIdx, ratio: cRatio };
      }
      return null;
    }

    // Splits a sprite where big parts are joined only by thin threads (lantern strings, tassel cords,
    // 1-4px bridges). A morphological opening (erode + dilate, 5x5) removes everything thinner than 5px;
    // the big parts that remain are the cores. Each removed thread then goes to the SMALLEST core it
    // touches (a lantern keeps its string, the picture it hangs from does not) and loose crumbs go to
    // the nearest core. Returns one global [x, y, x, y, ...] pixel list per piece, or null.
    // Tries the thinnest threads first (radius 2 = threads up to 4px) and widens up to maxR, so it
    // splits at the weakest links that exist and stops before eating into real shapes.
    function splitThinLinkedPieces(sp, maxR = 2) {
      for (let r = 2; r <= maxR; r++) {
        const pieces = splitThinLinkedPiecesAt(sp, r);
        if (pieces && pieces.length >= 2) return pieces;
      }
      return null;
    }

    function splitThinLinkedPiecesAt(sp, r) {
      const w = sp.w, h = sp.h, mask = sp.localMask;
      if (!mask || w < 8 || h < 8) return null;
      const n = w * h;
      const pw = w + 2 * r, ph = h + 2 * r;
      const outside = new Uint8Array(pw * ph).fill(1);
      let total = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (mask[y * w + x]) { outside[(y + r) * pw + x + r] = 0; total++; }
      }
      const grown = boxDilate(outside, pw, ph, r);
      const eroded = new Uint8Array(pw * ph);
      for (let i = 0; i < pw * ph; i++) eroded[i] = grown[i] ? 0 : 1;
      const opened = boxDilate(eroded, pw, ph, r);
      const core = new Uint8Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (mask[i] && opened[(y + r) * pw + x + r]) core[i] = 1;
      }
      const { labels, count } = labelMask(core, w, h, true);
      if (count < 2) return null;
      const size = new Int32Array(count + 1);
      for (let i = 0; i < n; i++) size[labels[i]]++;
      const minCore = Math.max(48, total * 0.004);
      const pieceOf = new Int32Array(count + 1);
      let pieces = 0;
      for (let c = 1; c <= count; c++) if (size[c] >= minCore) pieceOf[c] = ++pieces;
      if (pieces < 2) return null;

      const owner = new Int32Array(n);
      const pieceSize = new Int32Array(pieces + 1);
      for (let i = 0; i < n; i++) {
        const k = pieceOf[labels[i]];
        if (k) { owner[i] = k; pieceSize[k]++; }
      }
      const coreOwner = owner.slice();
      // Nearest core for every pixel of the box (8-neighbour BFS), for crumbs that touch no core.
      const nearest = coreOwner.slice();
      {
        const q = new Int32Array(n);
        let qh = 0, qt = 0;
        for (let i = 0; i < n; i++) if (nearest[i]) q[qt++] = i;
        while (qh < qt) {
          const c = q[qh++];
          const cx = c % w, cy = (c - cx) / w;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = cx + dx, ny = cy + dy;
            if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            if (!nearest[j]) { nearest[j] = nearest[c]; q[qt++] = j; }
          }
        }
      }
      const rest = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (mask[i] && !coreOwner[i]) rest[i] = 1;
      const rl = labelMask(rest, w, h, true);
      const members = new Map();
      for (let i = 0; i < n; i++) {
        const l = rl.labels[i];
        if (!l) continue;
        if (!members.has(l)) members.set(l, []);
        members.get(l).push(i);
      }
      members.forEach(list => {
        let best = 0;
        for (const i of list) {
          const x = i % w, y = (i - x) / w;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const k = coreOwner[ny * w + nx];
            if (k && (!best || pieceSize[k] < pieceSize[best])) best = k;
          }
        }
        if (!best) best = nearest[list[0]]; // a crumb touching no core: nearest core by pixel distance
        for (const i of list) owner[i] = best;
      });

      const out = Array.from({ length: pieces }, () => []);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = owner[y * w + x];
        if (k && mask[y * w + x]) out[k - 1].push(sp.x + x, sp.y + y);
      }
      return out.filter(p => p.length > 0);
    }

    // Sprites for split pieces, named and categorised from their own pixels.
    function spritesFromPieces(pieces, parent, img = state.currentImage) {
      return pieces.map((px, k) => {
        const piece = createSpriteFromPixelCluster(px, parent, `_${k + 1}`, img);
        if (!piece) return null;
        try {
          const props = inferSpriteSemanticProps(piece.isolatedCanvas.getContext('2d').getImageData(0, 0, piece.w, piece.h), piece.w, piece.h, piece.x, piece.y, k + 1, { sheetArea: state.imageWidth * state.imageHeight });
          if (props && props.name) piece.name = props.name;
          if (props && props.category) piece.category = props.category;
          if (props && props.tags) piece.tags = props.tags;
        } catch (e) { /* keep the parent-based name */ }
        return piece;
      }).filter(Boolean);
    }

    // Split a sprite into two along bottleneck
    function splitSpriteByBottleneck(sp, bottleneck) {
      if (!sp || !bottleneck) return null;
      const pixels1 = [];
      const pixels2 = [];

      for (let ly = 0; ly < sp.h; ly++) {
        const gy = sp.y + ly;
        for (let lx = 0; lx < sp.w; lx++) {
          if (sp.localMask && sp.localMask[ly * sp.w + lx]) {
            const gx = sp.x + lx;
            const isPart1 = bottleneck.type === 'H' ? (ly <= bottleneck.split) : (lx <= bottleneck.split);
            if (isPart1) {
              pixels1.push(gx, gy);
            } else {
              pixels2.push(gx, gy);
            }
          }
        }
      }

      if (pixels1.length >= 15 && pixels2.length >= 15) {
        const s1 = bottleneck.type === 'H' ? '_top' : '_left';
        const s2 = bottleneck.type === 'H' ? '_bottom' : '_right';
        const sp1 = createSpriteFromPixelCluster(pixels1, sp, s1);
        const sp2 = createSpriteFromPixelCluster(pixels2, sp, s2);
        if (sp1 && sp2) return [sp1, sp2];
      }
      return null;
    }

    // Groups a global [x, y, ...] pixel list into its separate parts. Parts that are sprite-sized (at least
    // 12% of the biggest part, or as big as a typical sprite on this sheet) are kept apart; smaller crumbs
    // (sparkles, string stubs) join the nearest kept part. Returns one pixel list per part.
    function groupPixelsIntoParts(pixels) {
      let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
      for (let i = 0; i < pixels.length; i += 2) {
        const x = pixels[i], y = pixels[i + 1];
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      const w = maxX - minX + 1, h = maxY - minY + 1;
      const mask = new Uint8Array(w * h);
      for (let i = 0; i < pixels.length; i += 2) mask[(pixels[i + 1] - minY) * w + (pixels[i] - minX)] = 1;
      const { labels, count } = labelMask(mask, w, h, true);
      if (count <= 1) return [pixels];
      const size = new Int32Array(count + 1);
      const box = Array.from({ length: count + 1 }, () => ({ x0: w, y0: h, x1: -1, y1: -1 }));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const l = labels[y * w + x];
        if (!l) continue;
        size[l]++;
        const b = box[l];
        if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      }
      let largest = 0;
      for (let c = 1; c <= count; c++) if (size[c] > largest) largest = size[c];
      const standalone = state.standaloneMin || Infinity;
      const bigs = [];
      for (let c = 1; c <= count; c++) if (size[c] >= Math.max(48, 0.12 * largest) || size[c] >= standalone) bigs.push(c);
      if (bigs.length <= 1) return [pixels];
      const partOf = new Int32Array(count + 1);
      bigs.forEach((c, k) => { partOf[c] = k + 1; });
      for (let c = 1; c <= count; c++) {
        if (partOf[c]) continue;
        let best = bigs[0], bestD = Infinity;
        for (const m of bigs) {
          const dx = Math.max(0, box[m].x0 - box[c].x1, box[c].x0 - box[m].x1);
          const dy = Math.max(0, box[m].y0 - box[c].y1, box[c].y0 - box[m].y1);
          if (dx * dx + dy * dy < bestD) { bestD = dx * dx + dy * dy; best = m; }
        }
        partOf[c] = partOf[best];
      }
      const out = bigs.map(() => []);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const l = labels[y * w + x];
        if (l) out[partOf[l] - 1].push(x + minX, y + minY);
      }
      return out;
    }

    // Extend polyline at both ends so user stroke cuts completely through the sprite
    function extendPolyline(pts) {
      if (!pts || pts.length < 2) return pts;
      const p0 = pts[0];
      const p1 = pts[1];
      const dx0 = p0.x - p1.x;
      const dy0 = p0.y - p1.y;
      const l0 = Math.hypot(dx0, dy0) || 1;
      const extStart = { x: p0.x + (dx0 / l0) * 3000, y: p0.y + (dy0 / l0) * 3000 };

      const pn = pts[pts.length - 1];
      const pn_prev = pts[pts.length - 2];
      const dx1 = pn.x - pn_prev.x;
      const dy1 = pn.y - pn_prev.y;
      const l1 = Math.hypot(dx1, dy1) || 1;
      const extEnd = { x: pn.x + (dx1 / l1) * 3000, y: pn.y + (dy1 / l1) * 3000 };

      return [extStart, ...pts, extEnd];
    }

    // Cut intersecting sprites along an arbitrary user-drawn freehand curve (e.g. following object contours)
    function cutSpritesByCurve(curvePoints) {
      if (!curvePoints || curvePoints.length < 2) return;
      const poly = extendPolyline(curvePoints);
      const nSegs = poly.length - 1;

      // Precompute segment vectors, lengths, and left-facing normal vectors
      const segs = [];
      for (let i = 0; i < nSegs; i++) {
        const a = poly[i];
        const b = poly[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l2 = dx * dx + dy * dy;
        const len = Math.sqrt(l2) || 1;
        segs.push({
          ax: a.x, ay: a.y,
          bx: b.x, by: b.y,
          dx, dy, l2,
          nx: -dy / len,
          ny: dx / len
        });
      }

      saveUndoState();

      let splitCount = 0;
      const newSprites = [];

      // Only the segments the user actually drew decide WHICH sprites are cut. The 3000px extensions at
      // both ends only make sure a touched sprite is cut all the way through; without this check every
      // sprite lying on the extended line elsewhere on the sheet was split too.
      const drawn = segs.slice(1, segs.length - 1);
      const segmentHitsRect = (s, x0, y0, x1, y1) => {
        // Liang-Barsky clip of segment a->b against the rectangle
        let t0 = 0, t1 = 1;
        const p = [-s.dx, s.dx, -s.dy, s.dy];
        const q = [s.ax - x0, x1 - s.ax, s.ay - y0, y1 - s.ay];
        for (let k = 0; k < 4; k++) {
          if (p[k] === 0) { if (q[k] < 0) return false; continue; }
          const r = q[k] / p[k];
          if (p[k] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
          else { if (r < t0) return false; if (r < t1) t1 = r; }
        }
        return true;
      };

      state.sprites.forEach(sp => {
        const passesNear = drawn.some(s => segmentHitsRect(s, sp.x - 2, sp.y - 2, sp.x + sp.w + 2, sp.y + sp.h + 2));

        if (!passesNear) {
          newSprites.push(sp);
          return;
        }

        const pixels1 = [];
        const pixels2 = [];

        // Partition foreground pixels according to which side of the curve they lie on
        for (let ly = 0; ly < sp.h; ly++) {
          const gy = sp.y + ly;
          for (let lx = 0; lx < sp.w; lx++) {
            if (sp.localMask && sp.localMask[ly * sp.w + lx]) {
              const gx = sp.x + lx;

              let minDist2 = Infinity;
              let bestSign = 0;

              for (let i = 0; i < nSegs; i++) {
                const s = segs[i];
                const apx = gx - s.ax;
                const apy = gy - s.ay;
                const t = Math.max(0, Math.min(1, (apx * s.dx + apy * s.dy) / s.l2));
                const projX = s.ax + t * s.dx;
                const projY = s.ay + t * s.dy;
                const vx = gx - projX;
                const vy = gy - projY;
                const d2 = vx * vx + vy * vy;

                if (d2 < minDist2) {
                  minDist2 = d2;
                  bestSign = vx * s.nx + vy * s.ny;
                }
              }

              if (bestSign > 0) {
                pixels1.push(gx, gy);
              } else {
                pixels2.push(gx, gy);
              }
            }
          }
        }

        if (pixels1.length >= 10 && pixels2.length >= 10) {
          // A side can fall apart into several objects (one cut through three lantern strings leaves
          // three lanterns): every sprite-sized part becomes its own sprite, crumbs stay with the nearest.
          const made = [];
          [[pixels1, '_a'], [pixels2, '_b']].forEach(([px, suffix]) => {
            const parts = groupPixelsIntoParts(px);
            parts.forEach((p, k) => {
              const piece = createSpriteFromPixelCluster(p, sp, parts.length > 1 ? `${suffix}${k + 1}` : suffix);
              if (piece) made.push(piece);
            });
          });
          if (made.length >= 2) {
            newSprites.push(...made);
            splitCount++;
            state.selectedIds.clear();
            made.forEach(m => state.selectedIds.add(m.id));
            return;
          }
        }

        newSprites.push(sp);
      });

      if (splitCount > 0) {
        state.sprites = newSprites;
        showToast('✨ Split cleanly along your curve into 2 independent sprites!', 'success');
        setTool('select');
        renderCanvas();
        renderGallery();
        updateUI();
      } else {
        showToast('Could not split — draw the line completely across the gap.', 'info');
      }
    }

    // Auto Split Selected Sprite at its narrowest horizontal or vertical bottleneck
    function autoSplitSelectedSprite() {
      if (state.selectedIds.size !== 1) {
        showToast('Select 1 sprite to smart-split first.', 'info');
        return;
      }
      const id = Array.from(state.selectedIds)[0];
      const sp = state.sprites.find(s => s.id === id);
      if (!sp || !sp.localMask) return;

      // First choice: parts joined only by thin threads (strings, cords, bridges up to ~12px wide).
      const thin = splitThinLinkedPieces(sp, 6);
      if (thin && thin.length >= 2) {
        const made = spritesFromPieces(thin, sp);
        if (made.length >= 2) {
          saveUndoState();
          state.sprites = state.sprites.filter(s => s.id !== sp.id).concat(made);
          state.selectedIds.clear();
          made.forEach(m => state.selectedIds.add(m.id));
          showToast(`🎉 Split at thin connections into ${made.length} sprites (Ctrl+Z to undo)`, 'success');
          renderCanvas();
          renderGallery();
          updateUI();
          return;
        }
      }

      // Fallback: the narrowest horizontal or vertical neck.
      const bn = findSpriteBottleneck(sp);
      if (!bn) {
        showToast('No obvious bottleneck found — try the ✂️ Curve Knife (C) instead!', 'info');
        return;
      }

      saveUndoState();
      const pair = splitSpriteByBottleneck(sp, bn);
      if (pair && pair.length === 2) {
        state.sprites = state.sprites.filter(s => s.id !== sp.id);
        state.sprites.push(pair[0], pair[1]);
        state.selectedIds.clear();
        state.selectedIds.add(pair[0].id);
        state.selectedIds.add(pair[1].id);
        const dirText = bn.type === 'H' ? 'top & bottom' : 'left & right';
        showToast(`🎉 Split into ${dirText} sprites: [${pair[0].w}×${pair[0].h}] & [${pair[1].w}×${pair[1].h}]`, 'success');
        renderCanvas();
        renderGallery();
        updateUI();
      } else {
        showToast('Too few pixels after split — try the ✂️ Curve Knife (C).', 'info');
      }
    }

    // --- SELECTION MANIPULATION ---
    function mergeSelectedBoxes(idsToMerge = null) {
      const ids = idsToMerge || Array.from(state.selectedIds);
      if (!ids || ids.length < 2) {
        showToast('Select at least 2 sprites to merge.', 'error');
        return;
      }
      saveUndoState();
      const selected = state.sprites.filter(s => ids.includes(s.id));
      if (selected.length < 2) return;

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      selected.forEach(s => {
        if (s.x < minX) minX = s.x;
        if (s.y < minY) minY = s.y;
        if (s.x + s.w > maxX) maxX = s.x + s.w;
        if (s.y + s.h > maxY) maxY = s.y + s.h;
      });

      const mw = maxX - minX;
      const mh = maxY - minY;
      if (mw <= 0 || mh <= 0) return;

      // 1. Combine localMask
      const combinedMask = new Uint8Array(mw * mh);
      selected.forEach(s => {
        if (s.localMask) {
          const ox = s.x - minX;
          const oy = s.y - minY;
          for (let ly = 0; ly < s.h; ly++) {
            for (let lx = 0; lx < s.w; lx++) {
              if (s.localMask[ly * s.w + lx]) {
                const gy = oy + ly;
                const gx = ox + lx;
                if (gy >= 0 && gy < mh && gx >= 0 && gx < mw) {
                  combinedMask[gy * mw + gx] = 1;
                }
              }
            }
          }
        }
      });

      // 2. Re-trace contour segments & 3. isolated canvas
      const segments = traceContourSegments(combinedMask, mw, mh);
      const isoCanvas = buildIsolatedCanvas(state.currentImage, minX, minY, mw, mh, combinedMask);
      const isoImgData = isoCanvas.getContext('2d').getImageData(0, 0, mw, mh);

      // 4. Smart Naming & Categorization for merged item
      const mergedProps = inferSpriteSemanticProps(isoImgData, mw, mh, minX, minY, state.sprites.length + 1);

      // Remove old
      const idSet = new Set(ids);
      state.sprites = state.sprites.filter(s => !idSet.has(s.id));
      ids.forEach(id => {
        state.selectedIds.delete(id);
        state.gallerySelectedIds.delete(id);
        state.exportExcludedIds.delete(id);
      });

      // Create merged sprite
      const mergedSprite = {
        id: 'sp_merged_' + Date.now(),
        x: minX,
        y: minY,
        w: mw,
        h: mh,
        name: mergedProps.name || 'merged_sprite',
        category: mergedProps.category || 'misc',
        tags: mergedProps.tags || ['merged'],
        starred: selected.some(s => s.starred),
        localMask: combinedMask,
        contourSegments: segments,
        isolatedCanvas: isoCanvas
      };

      state.sprites.push(mergedSprite);
      state.selectedIds.add(mergedSprite.id);

      showToast(`🧩 Merged ${selected.length} pieces into [${mergedSprite.name}]!`, 'success');
      renderCanvas();
      renderGallery();
      renderExportList();
      updateUI();
    }

    // --- AUTO-STITCH BROKEN OBJECTS SYSTEM ---
    function autoStitchBrokenSprites() {
      if (state.sprites.length < 2) {
        showToast('Too few sprites to stitch.', 'info');
        return;
      }
      saveUndoState();

      // Find adjacent / broken pairs (e.g. bicycle front/back, scooter parts, headphones)
      let stitchedCount = 0;
      let changed = true;

      while (changed) {
        changed = false;
        for (let i = 0; i < state.sprites.length; i++) {
          for (let j = i + 1; j < state.sprites.length; j++) {
            const a = state.sprites[i];
            const b = state.sprites[j];

            // Horizontal proximity check: vertical overlap > 35%, horizontal gap <= 6px
            const vertOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            const minH = Math.min(a.h, b.h);
            const horizGap = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);

            // Vertical proximity check: horizontal overlap > 35%, vertical gap <= 6px
            const horizOverlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const minW = Math.min(a.w, b.w);
            const vertGap = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);

            const isHorizNeighbor = (vertOverlap / minH >= 0.35) && (horizGap >= -10 && horizGap <= 6);
            const isVertNeighbor = (horizOverlap / minW >= 0.35) && (vertGap >= -10 && vertGap <= 6);

            // Bounds constraint so we don't accidentally merge unrelated distant items
            const unionW = Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x);
            const unionH = Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y);

            if ((isHorizNeighbor || isVertNeighbor) && unionW <= 320 && unionH <= 320) {
              // Merge pair a and b
              mergeSelectedBoxes([a.id, b.id]);
              stitchedCount++;
              changed = true;
              break;
            }
          }
          if (changed) break;
        }
      }

      if (stitchedCount > 0) {
        showToast(`⚡ Auto-stitched ${stitchedCount} broken fragment groups!`, 'success');
      } else {
        showToast('No broken fragments detected — sprites look intact!', 'info');
      }
    }

    function snapSelectedToContent() {
      if (state.selectedIds.size === 0) return;
      saveUndoState();
      const snapMask = getForegroundMaskCached();

      state.selectedIds.forEach(id => {
        const sp = state.sprites.find(s => s.id === id);
        if (!sp) return;

        let minX = sp.x + sp.w, maxX = sp.x, minY = sp.y + sp.h, maxY = sp.y;
        let found = false;

        for (let y = sp.y; y < sp.y + sp.h; y++) {
          for (let x = sp.x; x < sp.x + sp.w; x++) {
            const isFg = snapMask.raw[y * state.imageWidth + x] === 1;
            if (isFg) {
              found = true;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (found) {
          // Tight to the content (padding is applied at export, not baked into the sprite box)
          sp.x = minX;
          sp.y = minY;
          sp.w = maxX - minX + 1;
          sp.h = maxY - minY + 1;
          commitSpriteBoxEdit(sp);
        }
      });

      showToast('🧲 Snapped tightly to foreground pixels!', 'success');
      renderCanvas();
      renderGallery();
      updateUI();
    }

    // --- DELETION & NOISE CLEANUP SYSTEM ---
    function deleteSpriteById(id, notify = true) {
      const sp = state.sprites.find(s => s.id === id);
      if (!sp) return;
      saveUndoState();
      const name = sp.name || 'sprite';
      state.sprites = state.sprites.filter(s => s.id !== id);
      state.selectedIds.delete(id);
      state.gallerySelectedIds.delete(id);
      state.exportExcludedIds.delete(id);
      if (notify) {
        showToast(`🗑️ Deleted [${name}] (Ctrl+Z to undo)`, 'info');
      }
      renderCanvas();
      renderGallery();
      renderExportList();
      updateUI();
    }

    function deleteMultipleSprites(ids, customMsg) {
      if (!ids || ids.length === 0) return;
      saveUndoState();
      const idSet = new Set(ids);
      const count = ids.length;
      state.sprites = state.sprites.filter(s => !idSet.has(s.id));
      ids.forEach(id => {
        state.selectedIds.delete(id);
        state.gallerySelectedIds.delete(id);
        state.exportExcludedIds.delete(id);
      });
      showToast(customMsg || `🗑️ Deleted ${count} sprites (Ctrl+Z to undo)`, 'info');
      renderCanvas();
      renderGallery();
      renderExportList();
      updateUI();
    }

    function deleteSelectedBoxes() {
      if (state.selectedIds.size === 0) return;
      const ids = Array.from(state.selectedIds);
      deleteMultipleSprites(ids, `🗑️ Deleted ${ids.length} sprites (Ctrl+Z to undo)`);
    }

    function cleanTinyNoiseSprites(threshold = 20) {
      const noise = state.sprites.filter(s => s.w < threshold || s.h < threshold);
      if (noise.length === 0) {
        showToast('✨ No noise specks under ' + threshold + 'px found.', 'success');
        return;
      }
      const ids = noise.map(s => s.id);
      deleteMultipleSprites(ids, `🧹 Cleaned ${ids.length} tiny noise specks (<${threshold}px)`);
    }

    // --- INSPECTOR PANEL UPDATES ---
    function updateUI() {
      const total = state.sprites.length;
      document.getElementById('headerStatusText').innerText = `${total} sprites sliced · ${state.imageWidth} × ${state.imageHeight}px`;
      document.getElementById('tabBadgeEditor').innerText = total;
      document.getElementById('tabBadgeGallery').innerText = total;
      const exportCount = Math.max(0, total - state.exportExcludedIds.size);
      const bExp = document.getElementById('tabBadgeExport');
      if (bExp) bExp.innerText = exportCount;
      if (state.activeTab === 'export') {
        renderExportList();
      }

      const selCount = state.selectedIds.size;
      const autoSplitBtn = document.getElementById('btnAutoSplit');
      if (autoSplitBtn) autoSplitBtn.disabled = selCount !== 1;
      const mergeBtn = document.getElementById('btnMergeBoxes');
      const snapBtn = document.getElementById('btnSnapBox');
      const delBtn = document.getElementById('btnDeleteBoxes');
      const selBadge = document.getElementById('selectedCountBadge');

      if (selCount === 0) {
        mergeBtn.disabled = true;
        snapBtn.disabled = true;
        delBtn.disabled = true;
        selBadge.innerText = 'None selected';

        document.getElementById('inspectorSingleView').classList.add('hidden');
        document.getElementById('inspectorMultiView').classList.add('hidden');
        document.getElementById('inspectorEmptyView').classList.remove('hidden');
      } else if (selCount === 1) {
        mergeBtn.disabled = true;
        snapBtn.disabled = false;
        delBtn.disabled = false;
        selBadge.innerText = '1 selected';

        document.getElementById('inspectorSingleView').classList.remove('hidden');
        document.getElementById('inspectorMultiView').classList.add('hidden');
        document.getElementById('inspectorEmptyView').classList.add('hidden');

        updateInspectorFields();
        updateInspectorPreview();
      } else {
        mergeBtn.disabled = false;
        snapBtn.disabled = false;
        delBtn.disabled = false;
        selBadge.innerText = `${selCount} selected`;

        document.getElementById('inspectorSingleView').classList.add('hidden');
        document.getElementById('inspectorMultiView').classList.remove('hidden');
        document.getElementById('inspectorEmptyView').classList.add('hidden');
        document.getElementById('multiSelectedCount').innerText = selCount;
      }
    }

    function updateInspectorFields() {
      const id = Array.from(state.selectedIds)[0];
      const sp = state.sprites.find(s => s.id === id);
      if (!sp) return;

      const cat = categories.find(c => c.id === sp.category) || categories[categories.length - 1];

      document.getElementById('inspectorIndexBadge').innerText = '#' + (state.sprites.indexOf(sp) + 1);
      document.getElementById('inputSpriteName').value = sp.name || '';
      document.getElementById('selectCategory').value = sp.category;
      document.getElementById('inputSpriteTags').value = (sp.tags || []).join(', ');

      document.getElementById('valX').innerText = sp.x;
      document.getElementById('valY').innerText = sp.y;
      document.getElementById('valW').innerText = sp.w;
      document.getElementById('valH').innerText = sp.h;
      document.getElementById('inspectorDimBadge').innerText = `${sp.w} × ${sp.h} px`;

      // Star icon
      const starIcon = document.getElementById('iconStar');
      if (sp.starred) {
        starIcon.setAttribute('fill', '#f59e0b');
        starIcon.classList.add('text-amber-400');
        starIcon.classList.remove('text-slate-400');
      } else {
        starIcon.setAttribute('fill', 'none');
        starIcon.classList.remove('text-amber-400');
        starIcon.classList.add('text-slate-400');
      }

      // Quick Category Pills in Inspector
      const pillContainer = document.getElementById('inspectorQuickCategories');
      pillContainer.innerHTML = '';
      categories.forEach(c => {
        const btn = document.createElement('button');
        const isActive = sp.category === c.id;
        btn.className = `px-2 py-0.5 rounded text-[10px] font-medium transition flex items-center space-x-1 ${
          isActive 
            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm' 
            : 'bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700'
        }`;
        btn.innerHTML = `<span>${escapeHtml(c.icon)}</span><span>${escapeHtml(c.name)}</span>`;
        btn.onclick = () => {
          sp.category = c.id;
          document.getElementById('selectCategory').value = c.id;
          updateUI();
          renderCanvas();
          renderGallery();
        };
        pillContainer.appendChild(btn);
      });
    }

    function updateInspectorPreview() {
      const id = Array.from(state.selectedIds)[0];
      const sp = state.sprites.find(s => s.id === id);
      if (!sp || !state.currentImage) return;

      inspectorCanvas.width = sp.w;
      inspectorCanvas.height = sp.h;
      inspectorCtx.clearRect(0, 0, sp.w, sp.h);

      if (state.maskIsolation && sp.isolatedCanvas) {
        inspectorCtx.drawImage(sp.isolatedCanvas, 0, 0);
      } else {
        inspectorCtx.drawImage(
          state.currentImage,
          sp.x, sp.y, sp.w, sp.h,
          0, 0, sp.w, sp.h
        );
        if (state.removeWhiteBg) {
          const imgData = inspectorCtx.getImageData(0, 0, sp.w, sp.h);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i+1], b = d[i+2];
            const dist = Math.sqrt(Math.pow(255-r,2) + Math.pow(255-g,2) + Math.pow(255-b,2));
            if (dist < state.threshold) {
              d[i+3] = 0;
            }
          }
          inspectorCtx.putImageData(imgData, 0, 0);
        }
      }
    }

    function setInspectorBg(bgClass) {
      const card = document.getElementById('inspectorPreviewCard');
      card.className = `w-full h-44 rounded-xl border border-slate-800 ${bgClass} flex items-center justify-center p-3 relative overflow-hidden group`;
    }

    // --- CLIPBOARD & DOWNLOAD ACTIONS ---
    async function copySelectedToClipboard() {
      const id = Array.from(state.selectedIds)[0];
      const sp = state.sprites.find(s => s.id === id);
      if (!sp) return;

      const blob = await getSpriteBlob(sp);
      if (!blob) return;

      try {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        showToast('📋 Copied transparent PNG to clipboard! Paste into Figma, Photoshop, or Discord.', 'success');
      } catch (err) {
        // Fallback for browsers that restrict clipboard PNG writing
        downloadSpritePng(sp);
        showToast('Browser blocked clipboard write — downloaded PNG instead!', 'info');
      }
    }

    function downloadSelectedSingle() {
      const id = Array.from(state.selectedIds)[0];
      const sp = state.sprites.find(s => s.id === id);
      if (sp) downloadSpritePng(sp);
    }

    async function downloadSpritePng(sp) {
      const blob = await getSpriteBlob(sp);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sp.name || 'sprite'}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Saved: ${sp.name || 'sprite'}.png`, 'success');
    }

    function getSpriteBlob(sp) {
      return new Promise(resolve => {
        if (state.maskIsolation && sp.isolatedCanvas) {
          // Edge Padding adds a transparent margin around every exported PNG.
          const pad = Math.max(0, Math.min(64, state.padding | 0));
          if (!pad) {
            sp.isolatedCanvas.toBlob(blob => resolve(blob), 'image/png');
            return;
          }
          const out = document.createElement('canvas');
          out.width = sp.w + pad * 2;
          out.height = sp.h + pad * 2;
          out.getContext('2d').drawImage(sp.isolatedCanvas, pad, pad);
          out.toBlob(blob => resolve(blob), 'image/png');
          return;
        }
        const c = document.createElement('canvas');
        c.width = sp.w;
        c.height = sp.h;
        const ctx = c.getContext('2d');
        ctx.drawImage(state.currentImage, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);

        if (state.removeWhiteBg) {
          const imgData = ctx.getImageData(0, 0, sp.w, sp.h);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const dist = Math.sqrt(Math.pow(255-d[i],2) + Math.pow(255-d[i+1],2) + Math.pow(255-d[i+2],2));
            if (dist < state.threshold) d[i+3] = 0;
          }
          ctx.putImageData(imgData, 0, 0);
        }

        c.toBlob(blob => resolve(blob), 'image/png');
      });
    }

    // --- ASSET LIBRARY GALLERY ---
    function renderGallery() {
      const grid = document.getElementById('galleryGrid');
      const empty = document.getElementById('galleryEmptyState');
      grid.innerHTML = '';

      // 1. Render Category Filter Tabs
      renderGalleryCategoryTabs();

      // 2. Filter & Sort Sprites
      let filtered = state.sprites.filter(sp => {
        if (state.galleryCategoryFilter !== 'all' && sp.category !== state.galleryCategoryFilter) {
          return false;
        }
        if (state.gallerySearchQuery) {
          const q = state.gallerySearchQuery;
          const matchName = (sp.name || '').toLowerCase().includes(q);
          const matchCat = getCategoryName(sp.category).toLowerCase().includes(q);
          const matchTags = (sp.tags || []).some(t => t.toLowerCase().includes(q));
          if (!matchName && !matchCat && !matchTags) return false;
        }
        return true;
      });

      // Sort
      if (state.gallerySort === 'size-desc') {
        filtered.sort((a, b) => (b.w * b.h) - (a.w * a.h));
      } else if (state.gallerySort === 'size-asc') {
        filtered.sort((a, b) => (a.w * a.h) - (b.w * b.h));
      } else if (state.gallerySort === 'name-asc') {
        filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      } else if (state.gallerySort === 'category') {
        filtered.sort((a, b) => a.category.localeCompare(b.category));
      }

      if (filtered.length === 0) {
        empty.classList.remove('hidden');
        return;
      }
      empty.classList.add('hidden');

      // 3. Populate Cards
      filtered.forEach(sp => {
        const cat = categories.find(c => c.id === sp.category) || categories[categories.length - 1];
        const card = document.createElement('div');
        card.className = 'group bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-3 flex flex-col justify-between transition-all hover:shadow-xl hover:-translate-y-0.5 relative';

        // Star badge if starred
        const starBadge = sp.starred 
          ? '<span class="absolute top-2 right-2 text-amber-400 text-xs">⭐</span>' 
          : '';

        const isNoise = sp.w < 20 || sp.h < 20;
        const isSelected = state.gallerySelectedIds.has(sp.id);

        card.innerHTML = `
          ${starBadge}
          <!-- Top quick action badges -->
          <div class="absolute top-2 left-2 z-10 flex items-center space-x-1">
            <input type="checkbox" class="gallery-card-checkbox w-4 h-4 rounded bg-slate-800/90 border-slate-700 text-rose-500 focus:ring-0 cursor-pointer" ${isSelected ? 'checked' : ''} title="Action">
          </div>
          <button class="btn-card-quick-delete absolute top-2 right-2 z-10 w-6 h-6 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white text-[11px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow-md" title="Action">
            🗑️
          </button>

          <!-- Image thumbnail container -->
          <div class="w-full h-32 rounded-xl bg-checker flex items-center justify-center p-2 mb-2 relative overflow-hidden">
            <canvas id="thumb_${sp.id}" class="max-w-full max-h-full pixelated object-contain drop-shadow"></canvas>
            <!-- Hover action buttons overlay -->
            <div class="absolute inset-0 bg-slate-950/75 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 p-2">
              <button class="btn-card-copy p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs shadow-md transition" title="Copy PNG to clipboard">
                📋
              </button>
              <button class="btn-card-download p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs border border-slate-700 transition" title="Download PNG">
                ⬇️
              </button>
              <button class="btn-card-locate p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs shadow-md transition" title="Locate on canvas">
                🎯
              </button>
              <button class="btn-card-hover-delete p-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs shadow-md transition" title="Delete sprite">
                🗑️
              </button>
            </div>
          </div>

          <!-- Info -->
          <div class="space-y-1">
            <div class="flex items-center justify-between">
              <select class="btn-card-category-select text-[10px] px-1.5 py-0.5 rounded font-medium cursor-pointer border focus:outline-none transition" style="background-color: ${safeColor(cat.color)}22; color: ${safeColor(cat.color)}; border-color: ${safeColor(cat.color)}55;" title="Action">
                ${categories.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === sp.category ? 'selected' : ''} style="background-color: #0f172a; color: #f8fafc;">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`).join('')}
              </select>
              ${isNoise 
                ? `<span class="text-[9px] font-mono font-bold text-amber-400 bg-amber-500/10 px-1 py-0.2 rounded border border-amber-500/20" title="Possible tiny noise speck">${sp.w}×${sp.h} ⚠️</span>` 
                : `<span class="text-[10px] font-mono text-slate-400">${sp.w}×${sp.h}</span>`}
            </div>
            <div class="flex items-center justify-between group/title">
              <input type="text" class="card-name-input w-full bg-transparent hover:bg-slate-800/80 focus:bg-slate-950 border border-transparent hover:border-slate-700 focus:border-rose-500 rounded px-1 py-0.5 text-xs font-semibold text-slate-200 focus:text-white truncate transition cursor-text focus:outline-none" value="${escapeHtml(sp.name || 'untitled_sprite')}" title="Action">
              <span class="text-[10px] text-slate-500 group-hover/title:text-slate-300 transition ml-1" title="Click to rename">✏️</span>
            </div>
          </div>
        `;

        // Draw sprite thumbnail
        setTimeout(() => {
          const thumbCanvas = document.getElementById('thumb_' + sp.id);
          if (thumbCanvas && state.currentImage) {
            thumbCanvas.width = sp.w;
            thumbCanvas.height = sp.h;
            const tCtx = thumbCanvas.getContext('2d');
            if (state.maskIsolation && sp.isolatedCanvas) {
              tCtx.drawImage(sp.isolatedCanvas, 0, 0);
            } else {
              tCtx.drawImage(state.currentImage, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);
            }
          }
        }, 0);

        // Bind Card Buttons
        card.querySelector('.btn-card-copy').onclick = async (e) => {
          e.stopPropagation();
          const blob = await getSpriteBlob(sp);
          if (blob) {
            try {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              showToast(`📋 Copied [${sp.name}] to clipboard!`, 'success');
            } catch (err) {
              downloadSpritePng(sp);
            }
          }
        };

        card.querySelector('.btn-card-download').onclick = (e) => {
          e.stopPropagation();
          downloadSpritePng(sp);
        };

        card.querySelector('.btn-card-locate').onclick = (e) => {
          e.stopPropagation();
          state.selectedIds.clear();
          state.selectedIds.add(sp.id);
          switchTab('editor');
          // Center canvas on sprite
          const rect = canvasViewport.getBoundingClientRect();
          state.panX = rect.width / 2 - (sp.x + sp.w / 2) * state.scale;
          state.panY = rect.height / 2 - (sp.y + sp.h / 2) * state.scale;
          updateCanvasTransform();
          renderCanvas();
          updateUI();
        };

        // Quick delete & hover delete handlers
        const qDel = card.querySelector('.btn-card-quick-delete');
        if (qDel) {
          qDel.onclick = (e) => {
            e.stopPropagation();
            deleteSpriteById(sp.id);
          };
        }

        const hDel = card.querySelector('.btn-card-hover-delete');
        if (hDel) {
          hDel.onclick = (e) => {
            e.stopPropagation();
            deleteSpriteById(sp.id);
          };
        }

        // Selection checkbox handler
        const chk = card.querySelector('.gallery-card-checkbox');
        if (chk) {
          chk.onclick = (e) => e.stopPropagation();
          chk.onchange = (e) => {
            if (e.target.checked) {
              state.gallerySelectedIds.add(sp.id);
            } else {
              state.gallerySelectedIds.delete(sp.id);
            }
            updateGalleryToolbarState();
          };
        }

        // Inline Name Edit
        const nameInput = card.querySelector('.card-name-input');
        if (nameInput) {
          nameInput.onclick = (e) => e.stopPropagation();
          nameInput.onchange = (e) => {
            const newName = e.target.value.trim();
            if (newName) {
              sp.name = newName;
              updateUI();
              showToast(`Renamed to: ${newName}`, 'info');
            }
          };
          nameInput.onkeydown = (e) => {
            if (e.key === 'Enter') nameInput.blur();
          };
        }

        const catSelect = card.querySelector('.btn-card-category-select');
        if (catSelect) {
          catSelect.onclick = (e) => e.stopPropagation();
          catSelect.onchange = (e) => {
            e.stopPropagation();
            sp.category = e.target.value;
            const newCat = categories.find(c => c.id === sp.category) || categories[categories.length - 1];
            catSelect.style.backgroundColor = newCat.color + '22';
            catSelect.style.color = newCat.color;
            catSelect.style.borderColor = newCat.color + '55';
            renderGalleryCategoryTabs();
            renderCanvas();
            updateUI();
            showToast(`Moved to [${newCat.icon} ${newCat.name}]`, 'info');
          };
        }

        grid.appendChild(card);
      });

      // Update Gallery Toolbar selection counter
      updateGalleryToolbarState();
    }

    function updateGalleryToolbarState() {
      const count = state.gallerySelectedIds.size;
      const countText = document.getElementById('gallerySelectedCountText');
      if (countText) countText.innerText = `${count} selected`;

      const btnDel = document.getElementById('btnGalleryDeleteSelected');
      if (btnDel) {
        btnDel.disabled = count === 0;
        if (count > 0) {
          btnDel.classList.remove('cursor-not-allowed', 'opacity-50');
          btnDel.classList.add('bg-rose-600', 'text-white', 'hover:bg-rose-500');
        } else {
          btnDel.classList.add('cursor-not-allowed', 'opacity-50');
          btnDel.classList.remove('bg-rose-600', 'text-white', 'hover:bg-rose-500');
        }
      }

      // Batch Category button state
      const btnBatchCat = document.getElementById('btnGalleryApplyBatchCategory');
      if (btnBatchCat) {
        btnBatchCat.disabled = count === 0;
        if (count > 0) {
          btnBatchCat.classList.remove('cursor-not-allowed', 'opacity-50');
          btnBatchCat.classList.add('bg-indigo-600', 'text-white', 'hover:bg-indigo-500');
        } else {
          btnBatchCat.classList.add('cursor-not-allowed', 'opacity-50');
          btnBatchCat.classList.remove('bg-indigo-600', 'text-white', 'hover:bg-indigo-500');
        }
      }

      const btnMerge = document.getElementById('btnGalleryMergeSelected');
      const mergeCountEl = document.getElementById('galleryMergeCount');
      if (mergeCountEl) mergeCountEl.innerText = count;
      if (btnMerge) {
        btnMerge.disabled = count < 2;
        if (count >= 2) {
          btnMerge.classList.remove('cursor-not-allowed', 'opacity-50');
          btnMerge.classList.add('bg-indigo-600', 'text-white', 'hover:bg-indigo-500');
        } else {
          btnMerge.classList.add('cursor-not-allowed', 'opacity-50');
          btnMerge.classList.remove('bg-indigo-600', 'text-white', 'hover:bg-indigo-500');
        }
      }
    }

    function renderGalleryCategoryTabs() {
      const container = document.getElementById('galleryCategoryFilterContainer');
      container.innerHTML = '';

      // All tab
      const allCount = state.sprites.length;
      const allBtn = document.createElement('button');
      const isAllActive = state.galleryCategoryFilter === 'all';
      allBtn.className = `px-3 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center space-x-1.5 ${
        isAllActive ? 'bg-rose-600 text-white shadow-sm' : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
      }`;
      allBtn.innerHTML = `<span>All Sprites</span><span class="text-[10px] bg-black/20 px-1 rounded-full">${allCount}</span>`;
      allBtn.onclick = () => {
        state.galleryCategoryFilter = 'all';
        renderGallery();
      };
      container.appendChild(allBtn);

      // Per category tabs
      categories.forEach(c => {
        const count = state.sprites.filter(s => s.category === c.id).length;
        if (count === 0 && state.galleryCategoryFilter !== c.id) return; // Hide empty categories

        const btn = document.createElement('button');
        const isActive = state.galleryCategoryFilter === c.id;
        btn.className = `px-3 py-1 rounded-lg font-medium whitespace-nowrap transition flex items-center space-x-1.5 ${
          isActive ? 'bg-rose-600 text-white shadow-sm' : 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800'
        }`;
        btn.innerHTML = `<span>${escapeHtml(c.icon)}</span><span>${escapeHtml(c.name)}</span><span class="text-[10px] bg-black/20 px-1 rounded-full">${count}</span>`;
        btn.onclick = () => {
          state.galleryCategoryFilter = c.id;
          renderGallery();
        };
        container.appendChild(btn);
      });
    }

    function setCardSize(size) {
      state.galleryCardSize = size;
      const grid = document.getElementById('galleryGrid');
      grid.className = size === 'sm' ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3' :
                       size === 'lg' ? 'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6' :
                       'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4';

      ['btnCardSizeSm', 'btnCardSizeMd', 'btnCardSizeLg'].forEach(id => {
        const btn = document.getElementById(id);
        const active = (size === 'sm' && id === 'btnCardSizeSm') ||
                       (size === 'md' && id === 'btnCardSizeMd') ||
                       (size === 'lg' && id === 'btnCardSizeLg');
        btn.className = active ? 'p-1 rounded bg-slate-800 text-rose-400' : 'p-1 rounded text-slate-400 hover:text-white';
      });
    }

    // --- BATCH RENAMING MODAL ---
    function openBatchRenameModal() {
      if (state.selectedIds.size === 0) return;
      document.getElementById('modalBatchRename').classList.remove('hidden');
      updateRenamePreview();
    }

    function closeBatchRenameModal() {
      document.getElementById('modalBatchRename').classList.add('hidden');
    }

    function updateRenamePreview() {
      const pattern = document.getElementById('inputRenamePattern').value;
      const startIdx = parseInt(document.getElementById('inputRenameStartIndex').value) || 1;
      const digits = parseInt(document.getElementById('selectRenameDigits').value) || 2;
      const list = document.getElementById('renamePreviewList');
      list.innerHTML = '';

      const sample = state.sprites.filter(s => state.selectedIds.has(s.id)).slice(0, 3);
      sample.forEach((sp, i) => {
        const num = String(startIdx + i).padStart(digits, '0');
        const cat = getCategoryName(sp.category);
        const name = pattern
          .replace(/{category}/g, cat)
          .replace(/{index}/g, num)
          .replace(/{w}/g, sp.w)
          .replace(/{h}/g, sp.h);
        const item = document.createElement('div');
        item.innerText = `• ${sp.name || 'untitled'} ➔ ${name}`;
        list.appendChild(item);
      });
    }

    function applyBatchRename() {
      const pattern = document.getElementById('inputRenamePattern').value;
      const startIdx = parseInt(document.getElementById('inputRenameStartIndex').value) || 1;
      const digits = parseInt(document.getElementById('selectRenameDigits').value) || 2;

      let idx = startIdx;
      state.sprites.forEach(sp => {
        if (state.selectedIds.has(sp.id)) {
          const num = String(idx++).padStart(digits, '0');
          const cat = getCategoryName(sp.category);
          sp.name = pattern
            .replace(/{category}/g, cat)
            .replace(/{index}/g, num)
            .replace(/{w}/g, sp.w)
            .replace(/{h}/g, sp.h);
        }
      });

      closeBatchRenameModal();
      showToast('✅ Batch rename complete!', 'success');
      renderCanvas();
      renderGallery();
      updateUI();
    }

    // --- CATEGORY MANAGER MODAL ---
    function openCategoryManager() {
      document.getElementById('modalCategoryManager').classList.remove('hidden');
      renderCategoryManagerList();
    }

    function closeCategoryManager() {
      document.getElementById('modalCategoryManager').classList.add('hidden');
      renderCategorySelects();
      renderGallery();
      updateUI();
    }

    function renderCategoryManagerList() {
      const container = document.getElementById('categoryManagerList');
      container.innerHTML = '';
      categories.forEach((c, idx) => {
        const count = state.sprites.filter(s => s.category === c.id).length;
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between p-2 rounded-lg bg-slate-950 border border-slate-800';
        row.innerHTML = `
          <div class="flex items-center space-x-2">
            <span class="w-3 h-3 rounded-full flex-shrink-0" style="background-color: ${SAFE_COLOR.test(String(c.color)) ? c.color : '#64748b'}"></span>
            <span class="text-base">${escapeHtml(c.icon)}</span>
            <span class="font-medium text-slate-200">${escapeHtml(c.name)}</span>
            <span class="text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded">${count} items</span>
          </div>
          ${c.id !== 'misc' ? `
            <button class="btn-del-cat text-slate-400 hover:text-rose-400 px-1 text-xs" title="Delete category">✕</button>
          ` : '<span class="text-[10px] text-slate-400">Default</span>'}
        `;
        const delBtn = row.querySelector('.btn-del-cat');
        if (delBtn) {
          delBtn.onclick = () => {
            // Reassign sprites to misc
            state.sprites.forEach(s => {
              if (s.category === c.id) s.category = 'misc';
            });
            categories.splice(idx, 1);
            renderCategoryManagerList();
          };
        }
        container.appendChild(row);
      });
    }

    function addNewCategory() {
      const name = document.getElementById('inputNewCatName').value.trim();
      const icon = document.getElementById('inputNewCatIcon').value.trim() || '🏷️';
      const color = document.getElementById('inputNewCatColor').value;
      if (!name) {
        showToast('Please enter a category name.', 'error');
        return;
      }
      const newCat = {
        id: 'cat_' + Date.now(),
        name: name,
        icon: icon,
        color: color
      };
      categories.splice(categories.length - 1, 0, newCat); // insert before misc
      document.getElementById('inputNewCatName').value = '';
      renderCategoryManagerList();
      showToast(`Added category: ${icon} ${name}`, 'success');
    }

    function renderCategorySelects() {
      const selectSingle = document.getElementById('selectCategory');
      const selectMulti = document.getElementById('selectMultiCategory');
      const selectGalleryBatch = document.getElementById('selectGalleryBatchCategory');

      if (selectSingle) selectSingle.innerHTML = '';
      if (selectMulti) selectMulti.innerHTML = '';
      if (selectGalleryBatch) selectGalleryBatch.innerHTML = '';

      categories.forEach(c => {
        if (selectSingle) {
          const opt1 = document.createElement('option');
          opt1.value = c.id;
          opt1.innerText = `${c.icon} ${c.name}`;
          selectSingle.appendChild(opt1);
        }

        if (selectMulti) {
          const opt2 = document.createElement('option');
          opt2.value = c.id;
          opt2.innerText = `${c.icon} ${c.name}`;
          selectMulti.appendChild(opt2);
        }

        if (selectGalleryBatch) {
          const opt3 = document.createElement('option');
          opt3.value = c.id;
          opt3.innerText = `${c.icon} ${c.name}`;
          selectGalleryBatch.appendChild(opt3);
        }
      });
    }

    function getCategoryName(catId) {
      const c = categories.find(x => x.id === catId);
      return c ? c.name : 'Uncategorized';
    }

    // --- BATCH EXPORT HUB ---
    // --- EXPORT HUB INSPECTION & FILTERING SYSTEM ---
    function renderExportList() {
      const grid = document.getElementById('exportSpritesGrid');
      if (!grid) return;

      const total = state.sprites.length;
      // Clean up stale IDs
      const existingIds = new Set(state.sprites.map(s => s.id));
      for (const id of state.exportExcludedIds) {
        if (!existingIds.has(id)) state.exportExcludedIds.delete(id);
      }

      const excludedCount = state.exportExcludedIds.size;
      const includedCount = total - excludedCount;

      // Update counters
      const statInc = document.getElementById('statExportIncluded');
      if (statInc) statInc.innerText = includedCount;
      const statExc = document.getElementById('statExportExcluded');
      if (statExc) statExc.innerText = excludedCount;
      const statTot = document.getElementById('statExportTotal');
      if (statTot) statTot.innerText = total;
      const hubCount = document.getElementById('exportHubTotalCount');
      if (hubCount) hubCount.innerText = includedCount;

      const btnZip = document.getElementById('btnExportZipDetailed');
      if (btnZip) {
        btnZip.innerHTML = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg><span>Download ZIP (${includedCount} sprites)</span>`;
      }

      // Populate category options in export filter if needed
      const selCat = document.getElementById('selectExportCategoryFilter');
      if (selCat && selCat.options.length <= 1) {
        categories.forEach(c => {
          const opt = document.createElement('option');
          opt.value = c.id;
          opt.innerText = `${c.icon} ${c.name}`;
          selCat.appendChild(opt);
        });
        selCat.onchange = (e) => {
          state.exportCategoryFilter = e.target.value;
          renderExportList();
        };
      }

      const searchInput = document.getElementById('inputExportSearch');
      if (searchInput && !searchInput.dataset.bound) {
        searchInput.dataset.bound = 'true';
        searchInput.oninput = (e) => {
          state.exportSearchQuery = (e.target.value || '').trim().toLowerCase();
          renderExportList();
        };
      }

      grid.innerHTML = '';

      let list = state.sprites.filter(sp => {
        if (state.exportCategoryFilter !== 'all' && sp.category !== state.exportCategoryFilter) return false;
        if (state.exportSearchQuery) {
          const q = state.exportSearchQuery;
          const matchName = (sp.name || '').toLowerCase().includes(q);
          const matchCat = getCategoryName(sp.category).toLowerCase().includes(q);
          if (!matchName && !matchCat) return false;
        }
        return true;
      });

      if (list.length === 0) {
        grid.innerHTML = '<div class="col-span-full py-8 text-center text-xs text-slate-500">No sprites match your current filter.</div>';
        return;
      }

      list.forEach(sp => {
        const isExcluded = state.exportExcludedIds.has(sp.id);
        const isNoise = sp.w < 20 || sp.h < 20;
        const cat = categories.find(c => c.id === sp.category) || categories[categories.length - 1];

        const item = document.createElement('div');
        item.className = `group relative rounded-xl p-2 flex flex-col justify-between transition border ${
          isExcluded 
            ? 'bg-slate-950/40 border-slate-800/40 opacity-40 grayscale hover:opacity-80' 
            : 'bg-slate-900 border-slate-800 hover:border-slate-700 shadow-sm'
        }`;

        item.innerHTML = `
          <div class="flex items-center justify-between mb-1.5">
            <label class="flex items-center space-x-1.5 cursor-pointer" title="${isExcluded ? 'Click to include in export' : 'Click to exclude from export'}">
              <input type="checkbox" class="export-item-checkbox w-3.5 h-3.5 rounded bg-slate-800 border-slate-700 text-rose-500 focus:ring-0 cursor-pointer" ${!isExcluded ? 'checked' : ''}>
              <span class="text-[10px] font-medium ${isExcluded ? 'text-slate-500 line-through' : 'text-slate-300'}">${isExcluded ? 'Skip' : 'Export'}</span>
            </label>
            <button class="btn-export-delete text-slate-500 hover:text-rose-400 transition text-xs p-0.5 rounded hover:bg-rose-500/10" title="Delete sprite (Ctrl+Z to undo)">
              🗑️
            </button>
          </div>

          <div class="w-full h-16 rounded-lg bg-checker flex items-center justify-center p-1 mb-1.5 relative overflow-hidden cursor-pointer" title="Click to locate in Slice Studio">
            <canvas id="export_thumb_${sp.id}" class="max-w-full max-h-full pixelated object-contain drop-shadow"></canvas>
          </div>

          <div class="space-y-0.5">
            <div class="flex items-center justify-between">
              <span class="text-[9px] px-1 py-0.2 rounded font-medium truncate" style="background-color: ${safeColor(cat.color)}22; color: ${safeColor(cat.color)};">${escapeHtml(cat.name)}</span>
              <span class="text-[9px] font-mono ${isNoise ? 'text-amber-400 font-bold' : 'text-slate-400'}">${sp.w}×${sp.h}</span>
            </div>
            <div class="text-[10px] font-medium text-slate-200 truncate ${isExcluded ? 'line-through text-slate-500' : ''}" title="${escapeHtml(sp.name)}">${escapeHtml(sp.name || 'untitled')}</div>
          </div>
        `;

        setTimeout(() => {
          const c = document.getElementById('export_thumb_' + sp.id);
          if (c && state.currentImage) {
            c.width = sp.w;
            c.height = sp.h;
            const ctx = c.getContext('2d');
            if (state.maskIsolation && sp.isolatedCanvas) {
              ctx.drawImage(sp.isolatedCanvas, 0, 0);
            } else {
              ctx.drawImage(state.currentImage, sp.x, sp.y, sp.w, sp.h, 0, 0, sp.w, sp.h);
            }
          }
        }, 0);

        const chk = item.querySelector('.export-item-checkbox');
        chk.onchange = (e) => {
          if (e.target.checked) {
            state.exportExcludedIds.delete(sp.id);
          } else {
            state.exportExcludedIds.add(sp.id);
          }
          renderExportList();
        };

        item.querySelector('.btn-export-delete').onclick = (e) => {
          e.stopPropagation();
          deleteSpriteById(sp.id);
        };

        item.querySelector('.cursor-pointer').onclick = (e) => {
          if (e.target.tagName === 'INPUT') return;
          state.selectedIds.clear();
          state.selectedIds.add(sp.id);
          switchTab('editor');
          const rect = canvasViewport.getBoundingClientRect();
          state.panX = rect.width / 2 - (sp.x + sp.w / 2) * state.scale;
          state.panY = rect.height / 2 - (sp.y + sp.h / 2) * state.scale;
          updateCanvasTransform();
          renderCanvas();
          updateUI();
        };

        grid.appendChild(item);
      });
    }

    // --- EXPORT & SERIALIZATION HELPERS ---
    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function safeColor(c) {
      return /^#[0-9a-fA-F]{6}$/.test(String(c)) ? c : '#64748b';
    }

    function escapeCsvCell(val) {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    }

    function encodePathSegments(path) {
      return String(path ?? '').split('/').map(encodeURIComponent).join('/');
    }

    function makeUniqueFilename(usedLowerSet, folderPrefix, baseName, ext) {
      let candidate = `${folderPrefix}${baseName}${ext}`;
      let suffix = 2;
      while (usedLowerSet.has(candidate.toLowerCase())) {
        candidate = `${folderPrefix}${baseName}_${suffix}${ext}`;
        suffix++;
      }
      usedLowerSet.add(candidate.toLowerCase());
      return candidate;
    }

    function encodeUint8ArrayBase64(u8) {
      const chunkSize = 0x8000;
      let binary = '';
      for (let i = 0; i < u8.length; i += chunkSize) {
        const sub = u8.subarray(i, Math.min(i + chunkSize, u8.length));
        binary += String.fromCharCode.apply(null, sub);
      }
      return btoa(binary);
    }

    function decodeUint8Array(raw) {
      if (!raw) return null;
      if (raw instanceof Uint8Array) return raw;
      if (typeof raw === 'object' && raw.__type === 'Uint8Array' && typeof raw.data === 'string') {
        const binary = atob(raw.data);
        const out = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
        return out;
      }
      if (Array.isArray(raw)) {
        return new Uint8Array(raw);
      }
      if (typeof raw === 'object') {
        const keys = Object.keys(raw);
        const out = new Uint8Array(keys.length);
        for (let i = 0; i < keys.length; i++) {
          const idx = Number(keys[i]);
          if (Number.isInteger(idx) && idx >= 0 && idx < out.length) {
            out[idx] = Number(raw[keys[i]]) || 0;
          }
        }
        return out;
      }
      return null;
    }

    async function exportZipPackage() {
      if (typeof JSZip === 'undefined') {
        showToast('JSZip library failed to load. Check your internet connection and reload.', 'error');
        return;
      }

      const validSprites = state.sprites.filter(sp => !state.exportExcludedIds.has(sp.id));
      if (!validSprites.length || !state.currentImage) {
        showToast('No sprites selected for export!', 'error');
        return;
      }

      showToast(`⏳ Packaging ${validSprites.length} sprites into ZIP…`, 'info');

      try {
        const zip = new JSZip();
        const useFolders = document.getElementById('zipOptFolders').checked;
        const includeMeta = document.getElementById('zipOptMetaJson').checked;
        const includeCatalog = document.getElementById('zipOptCatalogHtml').checked;

        const metadata = {
          projectName: 'SpriteVault_Asset_Pack',
          exportDate: new Date().toISOString(),
          sourceImage: state.imageName,
          totalItems: validSprites.length,
          items: []
        };

        const usedPaths = new Set();

        for (let i = 0; i < validSprites.length; i++) {
          const sp = validSprites[i];
          const cat = categories.find(c => c.id === sp.category) || categories[categories.length - 1];
          const safeFolder = (cat.name || 'Uncategorized').replace(/[/\\?%*:|"<>]/g, '_').trim() || 'Uncategorized';
          const folderName = useFolders ? (safeFolder + '/') : '';
          const safeName = (sp.name || `sprite_${i + 1}`).replace(/[/\\?%*:|"<>]/g, '_').trim() || `sprite_${i + 1}`;
          const filename = makeUniqueFilename(usedPaths, folderName, safeName, '.png');

          const blob = await getSpriteBlob(sp);
          zip.file(filename, blob);

          metadata.items.push({
            id: sp.id,
            name: sp.name || safeName,
            category: cat.name,
            tags: sp.tags,
            filename: filename,
            bounds: { x: sp.x, y: sp.y, width: sp.w, height: sp.h },
            padding: Math.max(0, Math.min(64, state.padding | 0)),
            starred: sp.starred
          });
        }

        // Add metadata.json
        if (includeMeta) {
          zip.file('metadata.json', JSON.stringify(metadata, null, 2));
        }

        // Add catalog.html
        if (includeCatalog) {
          const catalogHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>SpriteVault Asset Catalog</title>
  <style>
    body { font-family: system-ui; background: #0f172a; color: #f8fafc; padding: 2rem; }
    h1 { margin-bottom: 0.5rem; font-size: 1.5rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; margin-top: 1.5rem; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 0.75rem; padding: 0.75rem; text-align: center; }
    .thumb { height: 120px; display: flex; align-items: center; justify-content: center; background: #020617; border-radius: 0.5rem; margin-bottom: 0.5rem; }
    img { max-width: 100%; max-height: 100%; image-rendering: pixelated; }
    .name { font-size: 0.85rem; font-weight: bold; word-break: break-word; }
    .cat { font-size: 0.75rem; color: #94a3b8; }
  </style>
</head>
<body>
  <h1>🎨 SpriteVault Asset Catalog (${metadata.items.length} sprites)</h1>
  <p>Exported: ${escapeHtml(new Date().toLocaleString())}</p>
  <div class="grid">
    ${metadata.items.map(it => `
      <div class="card">
        <div class="thumb"><img src="${encodePathSegments(it.filename)}" alt="${escapeHtml(it.name)}"></div>
        <div class="name">${escapeHtml(it.name)}</div>
        <div class="cat">${escapeHtml(it.category)} (${it.bounds.width}×${it.bounds.height})</div>
      </div>
    `).join('')}
  </div>
</body>
</html>`;
          zip.file('catalog.html', catalogHtml);
        }

        // Generate & Trigger Download
        const content = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = `SpriteVault_Pack_${Date.now()}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking immediately can cancel the download in some browsers
        showToast('🎉 ZIP archive ready — downloading now!', 'success');
      } catch (err) {
        console.error('Failed to export ZIP package', err);
        showToast('ZIP export failed. Please retry or check console.', 'error');
      }
    }

    // --- TEXTURE ATLAS PACKING ---
    // MaxRects bin packer, best-short-side-fit. insert() returns the placed rect or null if it does not fit.
    function createMaxRectsBin(width, height) {
      let free = [{ x: 0, y: 0, w: width, h: height }];
      const overlaps = (a, b) => !(a.x >= b.x + b.w || a.x + a.w <= b.x || a.y >= b.y + b.h || a.y + a.h <= b.y);
      const inside = (a, b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
      function insert(w, h) {
        let best = null, bestShort = Infinity, bestLong = Infinity;
        for (const r of free) {
          if (w > r.w || h > r.h) continue;
          const s = Math.min(r.w - w, r.h - h), l = Math.max(r.w - w, r.h - h);
          if (s < bestShort || (s === bestShort && l < bestLong)) { best = { x: r.x, y: r.y, w, h }; bestShort = s; bestLong = l; }
        }
        if (!best) return null;
        const next = [];
        for (const r of free) {
          if (!overlaps(best, r)) { next.push(r); continue; }
          if (best.x > r.x) next.push({ x: r.x, y: r.y, w: best.x - r.x, h: r.h });
          if (best.x + best.w < r.x + r.w) next.push({ x: best.x + best.w, y: r.y, w: r.x + r.w - best.x - best.w, h: r.h });
          if (best.y > r.y) next.push({ x: r.x, y: r.y, w: r.w, h: best.y - r.y });
          if (best.y + best.h < r.y + r.h) next.push({ x: r.x, y: best.y + best.h, w: r.w, h: r.y + r.h - best.y - best.h });
        }
        free = next.filter((a, i) => !next.some((b, j) => i !== j && inside(a, b) && (!inside(b, a) || j < i)));
        return best;
      }
      return { insert };
    }

    // Packs the sprites' isolated (background-free) images into one or more atlas pages.
    // Each page: { canvas, json (TexturePacker JSON Hash), imageName, jsonName }.
    function buildAtlasPages(sprites, opts = {}) {
      const padding = Math.max(0, opts.padding ?? 2);
      const extrude = Math.max(0, opts.extrude ?? 1);
      const maxSize = Math.max(64, opts.maxSize ?? 4096);
      const items = sprites
        .filter(sp => sp.isolatedCanvas && sp.w > 0 && sp.h > 0)
        .map(sp => ({ sp, w: sp.w + extrude * 2 + padding, h: sp.h + extrude * 2 + padding }))
        .sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);

      const pagesPlaced = [];
      let remaining = items;
      while (remaining.length) {
        const first = remaining[0];
        if (first.w > maxSize || first.h > maxSize) {
          // Larger than a page: it gets a page of its own.
          pagesPlaced.push([{ it: first, r: { x: 0, y: 0, w: first.w, h: first.h } }]);
          remaining = remaining.slice(1);
          continue;
        }
        const bin = createMaxRectsBin(maxSize, maxSize);
        const placed = [], left = [];
        for (const it of remaining) {
          const r = (it.w <= maxSize && it.h <= maxSize) ? bin.insert(it.w, it.h) : null;
          if (r) placed.push({ it, r }); else left.push(it);
        }
        pagesPlaced.push(placed);
        remaining = left;
      }

      const usedNames = new Set();
      const multi = pagesPlaced.length > 1;
      return pagesPlaced.map((placed, pageIndex) => {
        const pw = Math.max(1, ...placed.map(p => p.r.x + p.r.w - padding));
        const ph = Math.max(1, ...placed.map(p => p.r.y + p.r.h - padding));
        const canvas = document.createElement('canvas');
        canvas.width = pw;
        canvas.height = ph;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const imageName = multi ? `atlas_${pageIndex}.png` : 'atlas.png';
        const json = { frames: {}, meta: { app: 'SpriteVault', version: '1.1', image: imageName, format: 'RGBA8888', size: { w: pw, h: ph }, scale: '1' } };
        placed.forEach(({ it, r }) => {
          const sp = it.sp, c = sp.isolatedCanvas, e = extrude;
          const x0 = r.x + e, y0 = r.y + e, w = sp.w, h = sp.h;
          ctx.drawImage(c, x0, y0);
          if (e > 0) {
            // Repeat the outermost pixels into the gap so texture filtering never samples a neighbour.
            ctx.drawImage(c, 0, 0, w, 1, x0, y0 - e, w, e);
            ctx.drawImage(c, 0, h - 1, w, 1, x0, y0 + h, w, e);
            ctx.drawImage(c, 0, 0, 1, h, x0 - e, y0, e, h);
            ctx.drawImage(c, w - 1, 0, 1, h, x0 + w, y0, e, h);
            ctx.drawImage(c, 0, 0, 1, 1, x0 - e, y0 - e, e, e);
            ctx.drawImage(c, w - 1, 0, 1, 1, x0 + w, y0 - e, e, e);
            ctx.drawImage(c, 0, h - 1, 1, 1, x0 - e, y0 + h, e, e);
            ctx.drawImage(c, w - 1, h - 1, 1, 1, x0 + w, y0 + h, e, e);
          }
          const baseName = String(sp.name || sp.id || 'sprite').replace(/[/\\?%*:|"<>]/g, '_').trim() || 'sprite';
          const fname = makeUniqueFilename(usedNames, '', baseName, '.png');
          json.frames[fname] = {
            frame: { x: x0, y: y0, w, h },
            rotated: false,
            trimmed: false,
            spriteSourceSize: { x: 0, y: 0, w, h },
            sourceSize: { w, h },
            pivot: { x: 0.5, y: 0.5 }
          };
        });
        return { canvas, json, imageName, jsonName: imageName.replace(/\.png$/, '.json') };
      });
    }

    function canvasToBlob(canvas) {
      return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png'));
    }

    // Texture atlas ZIP: packed atlas PNG(s) + matching JSON Hash file(s) + short engine notes.
    async function exportAtlasPackage(opts = {}) {
      const validSprites = state.sprites.filter(sp => !state.exportExcludedIds.has(sp.id));
      if (!validSprites.length) {
        showToast('No sprites selected for export!', 'error');
        return null;
      }
      if (typeof JSZip === 'undefined') {
        showToast('JSZip library failed to load. Check your internet connection and reload.', 'error');
        return null;
      }
      try {
        const pages = buildAtlasPages(validSprites, { padding: 2, extrude: 1, maxSize: 4096 });
        const zip = new JSZip();
        for (const p of pages) {
          zip.file(p.imageName, await canvasToBlob(p.canvas));
          zip.file(p.jsonName, JSON.stringify(p.json, null, 2));
        }
        zip.file('README.txt', [
          'SpriteVault texture atlas',
          '',
          `${validSprites.length} sprites packed into ${pages.length} page(s): ${pages.map(p => `${p.imageName} (${p.canvas.width}x${p.canvas.height})`).join(', ')}.`,
          'Each JSON file is in TexturePacker "JSON (Hash)" format and points at the PNG next to it.',
          'Sprites are background-free, padded by 2 px and their edge pixels extruded by 1 px to avoid bleeding.',
          '',
          'Phaser 3:  this.load.atlas("sprites", "atlas.png", "atlas.json");',
          'PixiJS 8:  await Assets.load("atlas.json");',
          'Other engines: use a TexturePacker JSON (Hash) importer, or import the individual PNGs from the ZIP export.',
        ].join('\n'));
        const blob = await zip.generateAsync({ type: 'blob' });
        if (opts.returnBlob) return blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `SpriteVault_Atlas_${Date.now()}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(`🗺️ Packed ${validSprites.length} sprites into ${pages.length} atlas page(s)!`, 'success');
        return blob;
      } catch (err) {
        console.error('Atlas export failed', err);
        showToast(`Atlas export failed: ${err.message}`, 'error');
        return null;
      }
    }

    // Kept for existing buttons and shortcuts: the atlas JSON now always comes with its packed PNG.
    function exportAtlasJson() {
      return exportAtlasPackage();
    }

    function exportCsvManifest() {
      const validSprites = state.sprites.filter(sp => !state.exportExcludedIds.has(sp.id));
      if (!validSprites.length) {
        showToast('No sprites selected for export!', 'error');
        return;
      }
      let csv = 'Index,Name,Category,Tags,X,Y,Width,Height,Starred\n';
      validSprites.forEach((sp, idx) => {
        const cat = getCategoryName(sp.category);
        const tags = (sp.tags || []).join(';');
        csv += `${idx + 1},${escapeCsvCell(sp.name || '')},${escapeCsvCell(cat)},${escapeCsvCell(tags)},${sp.x},${sp.y},${sp.w},${sp.h},${sp.starred ? 'Yes' : 'No'}\n`;
      });

      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'spritevault_manifest.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Exported CSV asset manifest!', 'success');
    }

    const BACKUP_SETTINGS = ['bgMode', 'customBgColor', 'threshold', 'dilation', 'minSize', 'minSizeAuto', 'mergeSatellites', 'decoupleBridges', 'holeMode', 'edgeCleanup', 'adaptiveBg', 'padding', 'skipHaloTrim'];

    // The backup is self-contained: the sheet image (PNG data URL), the slice settings, categories and
    // each sprite's box, mask and metadata. Canvases are rebuilt on restore.
    function backupProjectJson() {
      let imageDataUrl = null;
      if (state.currentImage) {
        const c = document.createElement('canvas');
        c.width = state.imageWidth;
        c.height = state.imageHeight;
        c.getContext('2d').drawImage(state.currentImage, 0, 0);
        imageDataUrl = c.toDataURL('image/png');
      }
      const serializedSprites = state.sprites.map(sp => ({
        id: sp.id, x: sp.x, y: sp.y, w: sp.w, h: sp.h,
        name: sp.name || '', category: sp.category || 'misc',
        tags: Array.isArray(sp.tags) ? [...sp.tags] : [],
        starred: !!sp.starred,
        localMask: sp.localMask instanceof Uint8Array
          ? { __type: 'Uint8Array', data: encodeUint8ArrayBase64(sp.localMask) }
          : null
      }));
      const settings = {};
      BACKUP_SETTINGS.forEach(k => { settings[k] = state[k]; });
      const project = {
        version: '1.2',
        imageName: state.imageName,
        imageWidth: state.imageWidth,
        imageHeight: state.imageHeight,
        imageDataUrl,
        settings,
        categories: categories,
        exportExcludedIds: Array.from(state.exportExcludedIds),
        sprites: serializedSprites
      };
      downloadJsonFile(project, `spritevault_backup_${Date.now()}.json`);
      showToast('💾 Project backup exported!', 'success');
    }

    const SAFE_ID = /^[A-Za-z0-9_.:-]{1,80}$/;
    const SAFE_COLOR = /^#[0-9a-fA-F]{6}$/;

    function sanitizeCategories(list) {
      const out = [];
      const seen = new Set();
      (Array.isArray(list) ? list : []).forEach((c, i) => {
        if (!c || typeof c !== 'object') return;
        const id = SAFE_ID.test(String(c.id)) ? String(c.id) : `cat_restored_${i}`;
        if (seen.has(id)) return;
        seen.add(id);
        out.push({
          id,
          name: String(c.name ?? id).slice(0, 60),
          icon: String(c.icon ?? '🏷️').slice(0, 8),
          color: SAFE_COLOR.test(String(c.color)) ? String(c.color) : '#64748b'
        });
      });
      if (!out.some(c => c.id === 'misc')) out.push({ id: 'misc', name: 'Misc', icon: '✨', color: '#64748b' });
      return out;
    }

    // Restores a backup made by backupProjectJson. Throws (and leaves the current project untouched) when
    // the file is not valid or was made from an image that is neither embedded nor currently loaded.
    async function restoreProjectFromText(text) {
      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        throw new Error('This file is not valid JSON.');
      }
      if (!data || typeof data !== 'object' || !Array.isArray(data.sprites)) throw new Error('This is not a SpriteVault backup.');

      let img = state.currentImage;
      let width = state.imageWidth, height = state.imageHeight;
      let imageName = state.imageName;
      if (typeof data.imageDataUrl === 'string' && data.imageDataUrl.startsWith('data:image/')) {
        img = await loadImageElement(data.imageDataUrl);
        width = img.naturalWidth || img.width;
        height = img.naturalHeight || img.height;
        imageName = String(data.imageName || 'restored_sheet.png');
      } else if (Number(data.imageWidth) !== state.imageWidth || Number(data.imageHeight) !== state.imageHeight) {
        throw new Error(`This backup was made from a ${data.imageWidth}×${data.imageHeight} image and does not include it. Load that image first, then restore.`);
      }

      // Apply settings to a copy first so a failure cannot leave the app half-restored.
      const keep = {};
      BACKUP_SETTINGS.forEach(k => { keep[k] = state[k]; });
      const prev = { currentImage: state.currentImage, imageWidth: state.imageWidth, imageHeight: state.imageHeight, fgCache: state.fgCache, lastBg: state.lastBg };
      const settings = data.settings && typeof data.settings === 'object' ? data.settings : {};
      let sprites;
      try {
        BACKUP_SETTINGS.forEach(k => { if (k in settings && typeof settings[k] === typeof state[k]) state[k] = settings[k]; });
        state.currentImage = img; state.imageWidth = width; state.imageHeight = height; state.fgCache = null;
        const fg = getForegroundMaskCached();
        state.lastBg = fg.bg;
        const usedIds = new Set();
        sprites = data.sprites.map((raw, i) => {
          const x = Math.max(0, Math.min(width - 1, Math.round(Number(raw.x) || 0)));
          const y = Math.max(0, Math.min(height - 1, Math.round(Number(raw.y) || 0)));
          const w = Math.max(1, Math.min(width - x, Math.round(Number(raw.w) || 1)));
          const h = Math.max(1, Math.min(height - y, Math.round(Number(raw.h) || 1)));
          let id = SAFE_ID.test(String(raw.id)) ? String(raw.id) : `sp_restored_${i}`;
          if (usedIds.has(id)) id = `${id}_${i}`;
          usedIds.add(id);
          const sp = {
            id, x, y, w, h,
            name: String(raw.name ?? '').slice(0, 120),
            category: SAFE_ID.test(String(raw.category)) ? String(raw.category) : 'misc',
            tags: Array.isArray(raw.tags) ? raw.tags.map(t => String(t).slice(0, 40)).slice(0, 30) : [],
            starred: !!raw.starred
          };
          const mask = decodeUint8Array(raw.localMask);
          if (mask && mask.length === w * h) {
            sp.localMask = mask;
            sp.contourSegments = traceContourSegments(mask, w, h);
            sp.isolatedCanvas = buildIsolatedCanvas(img, x, y, w, h, mask, fg.bg);
          } else {
            commitSpriteBoxEdit(sp); // old or damaged mask: re-cut from the box
          }
          return sp;
        });
      } catch (err) {
        BACKUP_SETTINGS.forEach(k => { state[k] = keep[k]; });
        Object.assign(state, prev);
        throw new Error(`Could not rebuild the sprites from this backup (${err.message}).`);
      }

      categories = sanitizeCategories(data.categories && data.categories.length ? data.categories : categories);
      sprites.forEach(sp => { if (!categories.some(c => c.id === sp.category)) sp.category = 'misc'; });
      state.imageName = imageName;
      state.sprites = sprites;
      state.selectedIds.clear();
      if (sprites.length > 0) state.selectedIds.add(sprites[0].id);
      const ids = new Set(sprites.map(s => s.id));
      state.exportExcludedIds = new Set((Array.isArray(data.exportExcludedIds) ? data.exportExcludedIds : []).map(String).filter(id => ids.has(id)));
      state.undoStack = [];
      state.redoStack = [];
      mainCanvas.width = width;
      mainCanvas.height = height;
      syncSettingsControls();
      updateUndoButtonState();
      renderCategorySelects();
      resetCanvasView();
      renderCanvas();
      renderGallery();
      updateUI();
      return sprites.length;
    }

    function restoreProjectJson(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const n = await restoreProjectFromText(event.target.result);
          showToast(`📂 Project backup restored (${n} sprites)!`, 'success');
        } catch (err) {
          showToast(`Could not restore backup: ${err.message}`, 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    }

    function downloadJsonFile(obj, filename) {
      const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // Helper: read file to data URL
    function readFileAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    // Helper: load HTML image element
    function loadImageElement(src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
    }

    // Stitch multiple images (e.g. 2~5 images) onto one unified canvas for zero-friction single-pass recognition
    async function loadUserImageFiles(fileList) {
      const files = Array.from(fileList).filter(f => {
        return f.type ? f.type.startsWith('image/') : /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(f.name || '');
      });
      if (files.length === 0) {
        showToast('Please select a valid image file.', 'error');
        return;
      }

      if (files.length === 1) {
        loadUserImageFile(files[0]);
        return;
      }

      showToast(`⏳ Stitching ${files.length} sheets for unified slicing…`, 'info');

      try {
        const loadedImages = [];
        for (let file of files) {
          const dataUrl = await readFileAsDataUrl(file);
          const img = await loadImageElement(dataUrl);
          loadedImages.push({
            img: img,
            w: img.naturalWidth || img.width,
            h: img.naturalHeight || img.height,
            name: file.name
          });
        }

        // Layout: 2 columns if 3~4 images, 3 columns if 5~6 images, else 1 column
        const n = loadedImages.length;
        const cols = n >= 5 ? 3 : (n >= 3 ? 2 : 1);
        const rows = Math.ceil(n / cols);
        const gap = 32; // Clean spacing between images to prevent bounding box merge

        const colWidths = new Array(cols).fill(0);
        const rowHeights = new Array(rows).fill(0);

        for (let i = 0; i < n; i++) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          colWidths[c] = Math.max(colWidths[c], loadedImages[i].w);
          rowHeights[r] = Math.max(rowHeights[r], loadedImages[i].h);
        }

        const totalW = colWidths.reduce((a, b) => a + b, 0) + (cols - 1) * gap;
        const totalH = rowHeights.reduce((a, b) => a + b, 0) + (rows - 1) * gap;

        if (totalW * totalH > 16777216) {
          showToast(`⚠️ The combined sheet is ${totalW}×${totalH} px. Some browsers (iPhone/iPad Safari) cannot handle canvases this large; import fewer sheets at once if the result looks empty.`, 'info');
        }

        const compositeCanvas = document.createElement('canvas');
        compositeCanvas.width = totalW;
        compositeCanvas.height = totalH;
        const compCtx = compositeCanvas.getContext('2d');

        // Each sheet keeps its own background: a colour background is peeled to transparency per sheet
        // (with the usual edge cleanup and enclosed-area rules) before stitching. Previously the gaps were
        // filled with the FIRST sheet's colour, so a sheet on a different colour became one giant sprite.
        let peeledAny = false;
        const prepared = loadedImages.map(li => {
          const c = document.createElement('canvas');
          c.width = li.w;
          c.height = li.h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(li.img, 0, 0);
          if (state.bgMode === 'alpha') return c;
          const id = ctx.getImageData(0, 0, li.w, li.h);
          const fm = buildForegroundMask(id.data, li.w, li.h, state.bgMode, state.customBgColor, state.threshold);
          if (fm.mode !== 'color') return c;
          peeledAny = true;
          for (let k = 0; k < li.w * li.h; k++) if (!fm.raw[k]) id.data[k * 4 + 3] = 0;
          if (state.edgeCleanup !== false) cleanEdgeFringe(id.data, fm.raw, li.w, li.h, fm.bg);
          ctx.putImageData(id, 0, 0);
          return c;
        });
        // Peeled edges are already soft; do not let the alpha-halo trim cut them off again.
        state.skipHaloTrim = peeledAny;

        let yOffset = 0;
        for (let r = 0; r < rows; r++) {
          let xOffset = 0;
          for (let c = 0; c < cols; c++) {
            const idx = r * cols + c;
            if (idx < n) {
              compCtx.drawImage(prepared[idx], xOffset, yOffset);
            }
            xOffset += colWidths[c] + gap;
          }
          yOffset += rowHeights[r] + gap;
        }

        // Set as single unified current image
        state.currentImage = compositeCanvas;
        state.imageWidth = totalW;
        state.imageHeight = totalH;
        state.imageName = `combined_sheet_${files.length}_files.png`;
        state.undoStack = [];
          state.redoStack = [];
        state.exportExcludedIds.clear();
        updateUndoButtonState();

        mainCanvas.width = totalW;
        mainCanvas.height = totalH;

        if (state.activeTab !== 'editor') {
          switchTab('editor');
        }

        resetCanvasView();
        runAutoSegmentation();
        updateUI();

        showToast(`🎉 Combined ${files.length} sheets and sliced ${state.sprites.length} sprites!`, 'success');
      } catch (err) {
        console.error('Failed to stitch images', err);
        showToast('Failed to stitch images. Check file integrity.', 'error');
      }
    }

    // --- FILE UPLOADS & PASTES ---
    function handleFileSelect(e) {
      if (e.target.files && e.target.files.length > 0) {
        if (e.target.files.length === 1) {
          loadUserImageFile(e.target.files[0]);
        } else {
          loadUserImageFiles(e.target.files);
        }
        e.target.value = ''; // Reset input so uploading triggers change every time
      }
    }

    function handleFileDrop(e) {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        if (e.dataTransfer.files.length === 1) {
          loadUserImageFile(e.dataTransfer.files[0]);
        } else {
          loadUserImageFiles(e.dataTransfer.files);
        }
      }
    }

    function handleClipboardPaste(e) {
      if (e.clipboardData && e.clipboardData.items) {
        for (let item of e.clipboardData.items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              loadUserImageFile(file);
              showToast('📋 Pasted sprite sheet from clipboard!', 'success');
              break;
            }
          }
        }
      }
    }

    function loadUserImageFile(file) {
      if (!file) return;
      const isImg = file.type ? file.type.startsWith('image/') : /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(file.name || '');
      if (!isImg) {
        showToast('Please choose a valid image (PNG, JPG, WebP, SVG).', 'error');
        return;
      }

      showToast('⏳ Analyzing and slicing uploaded image…', 'info');

      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          state.currentImage = img;
          state.imageWidth = img.naturalWidth || img.width;
          state.imageHeight = img.naturalHeight || img.height;
          state.imageName = file.name || 'uploaded_sheet.png';
          state.skipHaloTrim = false;
          state.fgCache = null;
          state.undoStack = [];
          state.redoStack = [];
          state.exportExcludedIds.clear();
          updateUndoButtonState();

          mainCanvas.width = state.imageWidth;
          mainCanvas.height = state.imageHeight;

          if (state.activeTab !== 'editor') {
            switchTab('editor');
          }

          resetCanvasView();
          runAutoSegmentation();
          updateUI();
          showToast(`🎉 Sliced ${state.imageName} (${state.imageWidth}×${state.imageHeight}) into ${state.sprites.length} sprites!`, 'success');
        };
        img.onerror = () => {
          showToast('Unable to decode image — file may be corrupted.', 'error');
        };
        img.src = event.target.result;
      };
      reader.onerror = () => {
        showToast('Failed to read local file.', 'error');
      };
      reader.readAsDataURL(file);
    }
