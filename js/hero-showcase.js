// SpriteVault — High-DPI Archival Light-Table Hero (Real Sprite Dissection + Leica Optical Loupe)
(function () {
  const canvas = document.getElementById('heroShowcaseCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pills = document.querySelectorAll('.hero-mode-pill');
  const captionEl = document.getElementById('heroModeCaption');
  const coordEl = document.getElementById('heroCoordReadout');
  const jsonReadoutEl = document.getElementById('heroJsonTelemetry');

  const MODES = ['contour', 'knife', 'bgstrip', 'atlas'];
  const MODE_META = {
    contour: 'Hover over the sheet to zoom in. Every box is one sprite, found automatically.',
    knife: 'Two touching sprites, split with one Curve Knife line. Nothing is cut off either one.',
    bgstrip: 'Drag the red line to compare the original sheet with the transparent result.',
    atlas: 'Every sprite packed into one atlas.png, plus a JSON file that Phaser and PixiJS load directly.'
  };

  let activeMode = 'contour';
  let modeStart = performance.now();
  let manualLockUntil = 0;
  let isVisible = true;

  // Logical canvas size (high-DPI scaled dynamically)
  let W = 1120;
  let H = 500;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    W = Math.max(640, Math.round(rect.width));
    H = Math.max(360, Math.round(rect.height));
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Pointer & interactive curtain state
  const pointer = { x: W * 0.5, y: H * 0.5, tx: W * 0.5, ty: H * 0.5, inside: false, down: false };
  let peelRatio = 0.56;
  let userDraggedPeel = false;

  // Real sprite assets extracted once from DEFAULT_IMAGE_PATH
  let sourceImg = null;
  let sourceCleanCanvas = null; // White-background stripped full sheet
  let specimens = []; // Array of { canvas, x, y, w, h, rx, ry, rw, rh, cx, cy, vx, vy, ax, ay, name, seed }
  let knifeHero = null; // Centerpiece sprite pre-sliced into left & right curved halves

  function setMode(mode, byUser = false) {
    activeMode = mode;
    modeStart = performance.now();
    if (byUser) manualLockUntil = performance.now() + 18000;
    pills.forEach(p => {
      const on = p.dataset.heroMode === mode;
      p.classList.toggle('is-active', on);
      p.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (captionEl && MODE_META[mode]) captionEl.textContent = MODE_META[mode];
    if (jsonReadoutEl) {
      if (mode === 'atlas') {
        jsonReadoutEl.textContent = '{"frames":{"specimen_01.png":{"x":68,"y":54,"w":148,"h":164},"specimen_02.png":{"x":244,"y":54,"w":136,"h":152}}}';
      } else if (mode === 'knife') {
        jsonReadoutEl.textContent = 'CURVE KNIFE · ONE LINE · TWO CLEAN SPRITES';
      } else if (mode === 'bgstrip') {
        jsonReadoutEl.textContent = 'REMOVE BACKGROUND · DRAG TO COMPARE ORIGINAL VS TRANSPARENT PNG';
      } else {
        jsonReadoutEl.textContent = '2.2× ZOOM · EACH SPRITE CUT ALONG ITS OWN OUTLINE';
      }
    }
  }

  pills.forEach(p => p.addEventListener('click', () => setMode(p.dataset.heroMode, true)));

  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * W;
    const ny = ((e.clientY - rect.top) / rect.height) * H;
    pointer.tx = nx;
    pointer.ty = ny;
    pointer.inside = true;
    if (activeMode === 'bgstrip' && (pointer.down || Math.abs(nx - peelRatio * W) < 90)) {
      if (pointer.down) {
        peelRatio = Math.max(0.06, Math.min(0.94, nx / W));
        userDraggedPeel = true;
        manualLockUntil = performance.now() + 18000;
      }
    }
    if (coordEl) {
      coordEl.textContent = `X:${String(Math.round(nx)).padStart(4, '0')} · Y:${String(Math.round(ny)).padStart(3, '0')} · 60 FPS`;
    }
  }

  canvas.addEventListener('mousemove', updatePointer);
  canvas.addEventListener('mousedown', (e) => {
    pointer.down = true;
    updatePointer(e);
    if (activeMode === 'bgstrip') {
      peelRatio = Math.max(0.06, Math.min(0.94, pointer.tx / W));
      userDraggedPeel = true;
      manualLockUntil = performance.now() + 18000;
    }
  });
  window.addEventListener('mouseup', () => { pointer.down = false; });
  canvas.addEventListener('mouseleave', () => {
    pointer.inside = false;
    if (coordEl) coordEl.textContent = 'HOVER TO ZOOM';
  });

  // Extract real crisp sprites from DEFAULT_IMAGE_PATH once on load
  function extractHeroSpecimens(img) {
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;

    // 1. Build clean alpha-stripped version of the full sheet (downscaled to max 960px wide for instant speed)
    const scale = Math.min(1, 960 / sw);
    const cw = Math.round(sw * scale);
    const ch = Math.round(sh * scale);

    const rawC = document.createElement('canvas');
    rawC.width = cw; rawC.height = ch;
    const rawCtx = rawC.getContext('2d', { willReadFrequently: true });
    rawCtx.drawImage(img, 0, 0, cw, ch);
    const imgData = rawCtx.getImageData(0, 0, cw, ch);
    const d = imgData.data;

    // Sample corner background color
    const bgR = d[0], bgG = d[1], bgB = d[2], bgA = d[3];
    const isAlphaBg = bgA < 30;

    const mask = new Uint8Array(cw * ch);
    for (let i = 0; i < cw * ch; i++) {
      const idx = i * 4;
      if (isAlphaBg) {
        if (d[idx + 3] > 35) mask[i] = 1;
      } else {
        const dist = Math.abs(d[idx] - bgR) + Math.abs(d[idx + 1] - bgG) + Math.abs(d[idx + 2] - bgB);
        if (dist > 58 && d[idx + 3] > 35) {
          mask[i] = 1;
        } else {
          d[idx + 3] = 0; // Strip background to pure alpha
        }
      }
    }
    rawCtx.putImageData(imgData, 0, 0);
    sourceCleanCanvas = rawC;

    // 2. Fast connected-component BFS on a 2x downsampled grid to locate clean hero sprites
    const dw = Math.floor(cw / 2), dh = Math.floor(ch / 2);
    const small = new Uint8Array(dw * dh);
    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        if (mask[(y * 2) * cw + (x * 2)] || mask[(y * 2) * cw + (x * 2 + 1)]) {
          small[y * dw + x] = 1;
        }
      }
    }

    const labels = new Int32Array(dw * dh);
    let nextLabel = 0;
    const boxes = [];
    const queue = new Int32Array(dw * dh);

    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const p = y * dw + x;
        if (!small[p] || labels[p]) continue;
        nextLabel++;
        let head = 0, tail = 0;
        queue[tail++] = p;
        labels[p] = nextLabel;
        let minX = x, maxX = x, minY = y, maxY = y, count = 0;
        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % dw, cy = (cur / dw) | 0;
          count++;
          if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
          if (cx > 0) { const n = cur - 1; if (small[n] && !labels[n]) { labels[n] = nextLabel; queue[tail++] = n; } }
          if (cx + 1 < dw) { const n = cur + 1; if (small[n] && !labels[n]) { labels[n] = nextLabel; queue[tail++] = n; } }
          if (cy > 0) { const n = cur - dw; if (small[n] && !labels[n]) { labels[n] = nextLabel; queue[tail++] = n; } }
          if (cy + 1 < dh) { const n = cur + dw; if (small[n] && !labels[n]) { labels[n] = nextLabel; queue[tail++] = n; } }
        }
        const bw = (maxX - minX + 1) * 2;
        const bh = (maxY - minY + 1) * 2;
        if (bw >= 34 && bh >= 34 && bw <= cw * 0.45 && bh <= ch * 0.55 && count > 90) {
          const bx = Math.max(0, minX * 2 - 2);
          const by = Math.max(0, minY * 2 - 2);
          boxes.push({
            label: nextLabel,
            x: bx,
            y: by,
            w: Math.min(cw - bx, bw + 4),
            h: Math.min(ch - by, bh + 4),
            area: bw * bh
          });
        }
      }
    }

    // Pick up to 12 well-proportioned diverse sprites and isolate each with its own pixel mask (zero neighbor bleed!)
    boxes.sort((a, b) => b.area - a.area);
    const chosen = boxes.slice(0, 12);

    specimens = chosen.map((b, i) => {
      const sc = document.createElement('canvas');
      sc.width = b.w; sc.height = b.h;
      const sctx = sc.getContext('2d');
      const crop = rawCtx.getImageData(b.x, b.y, b.w, b.h);
      const cd = crop.data;
      for (let py = 0; py < b.h; py++) {
        const sy2 = Math.min(dh - 1, (b.y + py) >> 1);
        for (let px = 0; px < b.w; px++) {
          const sx2 = Math.min(dw - 1, (b.x + px) >> 1);
          // Check 3x3 neighborhood in label map so antialias edge pixels stay crisp while neighbor sprites are 100% masked out
          let belongs = labels[sy2 * dw + sx2] === b.label;
          if (!belongs) {
            for (let dy = -1; dy <= 1 && !belongs; dy++) {
              const ny = sy2 + dy;
              if (ny < 0 || ny >= dh) continue;
              for (let dx = -1; dx <= 1; dx++) {
                const nx = sx2 + dx;
                if (nx >= 0 && nx < dw && labels[ny * dw + nx] === b.label) { belongs = true; break; }
              }
            }
          }
          if (!belongs) cd[(py * b.w + px) * 4 + 3] = 0;
        }
      }
      sctx.putImageData(crop, 0, 0);
      return {
        canvas: sc,
        nx: b.x / cw, ny: b.y / ch, nw: b.w / cw, nh: b.h / ch,
        origW: Math.round(b.w / scale),
        origH: Math.round(b.h / scale),
        ox: 0, oy: 0, vx: 0, vy: 0,
        name: `sprite_${String(i + 1).padStart(2, '0')}`,
        seed: i * 1.37
      };
    });

    // Pick TWO distinct, complete sprites for the Curve Knife separation demo (never slice one object in half!)
    if (specimens.length >= 2) {
      knifeHero = {
        leftSp: specimens[0],
        rightSp: specimens[1]
      };
    }
  }

  // Load real sheet from DEFAULT_IMAGE_PATH
  function initSourceImage() {
    if (typeof DEFAULT_IMAGE_PATH === 'undefined') {
      setTimeout(initSourceImage, 60);
      return;
    }
    const img = new Image();
    img.onload = () => {
      sourceImg = img;
      extractHeroSpecimens(img);
    };
    img.src = DEFAULT_IMAGE_PATH;
  }
  initSourceImage();

  // Drawing helpers
  function drawDraftingTableBg() {
    ctx.fillStyle = '#FAF7F0';
    ctx.fillRect(0, 0, W, H);

    // Subtle architectural grid
    ctx.strokeStyle = 'rgba(20, 19, 17, 0.05)';
    ctx.lineWidth = 1;
    const step = 36;
    ctx.beginPath();
    for (let x = 28; x < W; x += step) { ctx.moveTo(x, 24); ctx.lineTo(x, H); }
    for (let y = 24; y < H; y += step) { ctx.moveTo(28, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // Top & Left Drafting Rulers
    ctx.fillStyle = '#F0EBE0';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillRect(0, 0, 28, H);
    ctx.strokeStyle = 'rgba(20, 19, 17, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 24.5); ctx.lineTo(W, 24.5);
    ctx.moveTo(28.5, 0); ctx.lineTo(28.5, H);
    ctx.stroke();

    ctx.fillStyle = '#736C61';
    ctx.font = '500 8.5px "JetBrains Mono", monospace';
    for (let x = 40; x < W - 20; x += 20) {
      const major = (x - 40) % 100 === 0;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, major ? 12 : 18);
      ctx.lineTo(x + 0.5, 24);
      ctx.stroke();
      if (major) ctx.fillText(String(x - 40), x + 3, 11);
    }
    for (let y = 40; y < H - 10; y += 20) {
      const major = (y - 40) % 100 === 0;
      ctx.beginPath();
      ctx.moveTo(major ? 14 : 21, y + 0.5);
      ctx.lineTo(28, y + 0.5);
      ctx.stroke();
    }
  }

  function drawCheckerRect(x, y, w, h, size = 12) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (let yy = Math.floor(y / size) * size; yy < y + h; yy += size) {
      for (let xx = Math.floor(x / size) * size; xx < x + w; xx += size) {
        const even = ((Math.floor(xx / size) + Math.floor(yy / size)) & 1) === 0;
        ctx.fillStyle = even ? '#EFECE4' : '#E2DCCE';
        ctx.fillRect(xx, yy, size, size);
      }
    }
    ctx.restore();
  }

  function drawCornerBrackets(x, y, w, h, color = '#141311', len = 7) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * len);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * len, cy);
      ctx.stroke();
    });
  }

  function easeOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - c, 3);
  }

  function render(now) {
    if (!isVisible) return;

    // Gentle auto-cycle if user hasn't interacted recently
    if (!reducedMotion && now > manualLockUntil && now - modeStart > 6000) {
      const next = MODES[(MODES.indexOf(activeMode) + 1) % MODES.length];
      setMode(next, false);
    }

    // Smooth pointer inertia
    pointer.x += (pointer.tx - pointer.x) * 0.16;
    pointer.y += (pointer.ty - pointer.y) * 0.16;

    const elapsed = (now - modeStart) / 1000;

    ctx.save();
    ctx.scale(DPR, DPR);
    drawDraftingTableBg();

    // Compute centered sheet rectangle inside the drafting area
    const padL = 52, padT = 44, padR = 32, padB = 34;
    const availW = W - padL - padR;
    const availH = H - padT - padB;
    const sheetAspect = sourceImg ? (sourceImg.naturalWidth / sourceImg.naturalHeight) : (1672 / 941);
    let drawW = availW;
    let drawH = drawW / sheetAspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * sheetAspect;
    }
    const sx = padL + (availW - drawW) * 0.5;
    const sy = padT + (availH - drawH) * 0.5;

    if (!sourceCleanCanvas || specimens.length === 0) {
      ctx.fillStyle = '#8A8479';
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText('LOADING DEMO SHEET…', W * 0.5 - 120, H * 0.5);
      ctx.restore();
      requestAnimationFrame(render);
      return;
    }

    if (activeMode === 'bgstrip') {
      // MODE 3: Interactive Alpha Peel Curtain over the real sprite sheet
      if (!userDraggedPeel && !reducedMotion) {
        peelRatio = 0.22 + 0.56 * (0.5 - 0.5 * Math.cos(elapsed * 1.15));
      }
      const splitX = sx + drawW * peelRatio;

      // Left side: Transparent checkerboard + stripped clean sprites
      drawCheckerRect(sx, sy, Math.max(0, splitX - sx), drawH, 11);
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, Math.max(0, splitX - sx), drawH);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceCleanCanvas, sx, sy, drawW, drawH);
      ctx.restore();

      // Right side: Raw solid-white source sheet
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, sy, Math.max(0, sx + drawW - splitX), drawH);
      ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(splitX, sy, sx + drawW - splitX, drawH);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceImg, sx, sy, drawW, drawH);
      ctx.restore();

      // Frame border
      ctx.strokeStyle = 'rgba(20, 19, 17, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, drawW, drawH);

      // Vermilion optical curtain & draggable handle
      ctx.strokeStyle = '#C83E2B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitX, sy - 10);
      ctx.lineTo(splitX, sy + drawH + 10);
      ctx.stroke();

      // Center pill handle
      ctx.fillStyle = '#C83E2B';
      ctx.beginPath();
      ctx.roundRect(splitX - 18, sy + drawH * 0.5 - 12, 36, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#FAF8F3';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('‹ ›', splitX, sy + drawH * 0.5 + 3.5);
      ctx.textAlign = 'left';

      // Corner labels
      ctx.fillStyle = '#141311';
      ctx.fillRect(sx + 10, sy + 10, 116, 20);
      ctx.fillStyle = '#FAF8F3';
      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillText('TRANSPARENT PNG', sx + 18, sy + 23);

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(sx + drawW - 114, sy + 10, 104, 20);
      ctx.strokeStyle = 'rgba(20,19,17,0.2)';
      ctx.strokeRect(sx + drawW - 114, sy + 10, 104, 20);
      ctx.fillStyle = '#141311';
      ctx.fillText('ORIGINAL', sx + drawW - 104, sy + 23);

    } else if (activeMode === 'knife' && knifeHero && knifeHero.leftSp && knifeHero.rightSp) {
      // MODE 2: Separate TWO distinct, intact touching sprites cleanly along the gap between them
      drawCheckerRect(sx, sy, drawW, drawH, 12);
      ctx.strokeStyle = 'rgba(20, 19, 17, 0.12)';
      ctx.strokeRect(sx, sy, drawW, drawH);

      // Faint background sheet ghost for archival context
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.drawImage(sourceCleanCanvas, sx, sy, drawW, drawH);
      ctx.restore();

      const spA = knifeHero.leftSp;
      const spB = knifeHero.rightSp;

      const cutP = reducedMotion ? 1 : Math.min(1, elapsed / 1.15);
      const splitP = reducedMotion ? 1 : easeOutCubic(Math.max(0, (elapsed - 1.15) / 0.85));

      // Normalize both intact sprites to a balanced stage height
      const targetH = drawH * 0.56;
      const scA = Math.min(targetH / spA.canvas.height, (drawW * 0.28) / spA.canvas.width);
      const scB = Math.min(targetH / spB.canvas.height, (drawW * 0.28) / spB.canvas.width);
      const wA = spA.canvas.width * scA, hA = spA.canvas.height * scA;
      const wB = spB.canvas.width * scB, hB = spB.canvas.height * scB;

      const centerX = sx + drawW * 0.5;
      const centerY = sy + drawH * 0.52;
      // Start touching (-2px overlap), then cleanly part to 44px separation after the curve knife cuts the seam!
      const halfGap = -2 + splitP * 44;

      const xA = centerX - halfGap - wA;
      const yA = centerY - hA * 0.5;
      const xB = centerX + halfGap;
      const yB = centerY - hB * 0.5;

      // Before split completes: show ONE merged bounding box warning around both touching sprites
      if (splitP < 0.35) {
        const unionX = Math.min(xA, xB) - 8;
        const unionY = Math.min(yA, yB) - 8;
        const unionW = (xB + wB) - Math.min(xA, xB) + 16;
        const unionH = Math.max(yA + hA, yB + hB) - unionY + 8;
        ctx.save();
        ctx.globalAlpha = 1 - splitP / 0.35;
        ctx.strokeStyle = '#C83E2B';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(unionX, unionY, unionW, unionH);
        ctx.fillStyle = '#C83E2B';
        ctx.fillRect(unionX, unionY - 18, 152, 16);
        ctx.fillStyle = '#FAF8F3';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText('MERGED · 2 TOUCHING', unionX + 6, unionY - 7);
        ctx.restore();
      }

      ctx.imageSmoothingEnabled = false;
      // Draw Sprite A completely intact
      ctx.save();
      ctx.shadowColor = 'rgba(20, 19, 17, 0.2)';
      ctx.shadowBlur = 10 + 10 * splitP;
      ctx.shadowOffsetY = 4 + 4 * splitP;
      ctx.drawImage(spA.canvas, xA, yA, wA, hA);
      ctx.restore();

      // Draw Sprite B completely intact
      ctx.save();
      ctx.shadowColor = 'rgba(20, 19, 17, 0.2)';
      ctx.shadowBlur = 10 + 10 * splitP;
      ctx.shadowOffsetY = 4 + 4 * splitP;
      ctx.drawImage(spB.canvas, xB, yB, wB, hB);
      ctx.restore();

      // After split: show two clean, independent bounding frames & labels
      if (splitP > 0.25) {
        const boxAlpha = Math.min(1, (splitP - 0.25) / 0.5);
        ctx.save();
        ctx.globalAlpha = boxAlpha;
        ctx.strokeStyle = '#1F5C4A';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(xA - 5, yA - 5, wA + 10, hA + 10);
        ctx.strokeRect(xB - 5, yB - 5, wB + 10, hB + 10);
        drawCornerBrackets(xA - 5, yA - 5, wA + 10, hA + 10, '#141311', 6);
        drawCornerBrackets(xB - 5, yB - 5, wB + 10, hB + 10, '#141311', 6);

        ctx.fillStyle = '#141311';
        ctx.fillRect(xA - 5, yA - 21, 114, 15);
        ctx.fillRect(xB - 5, yB - 21, 114, 15);
        ctx.fillStyle = '#FAF8F3';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(`${spA.name} · ${spA.origW}×${spA.origH}`, xA, yA - 10);
        ctx.fillText(`${spB.name} · ${spB.origW}×${spB.origH}`, xB, yB - 10);
        ctx.restore();
      }

      // Animated vermilion Curve Knife slicing cleanly through the SEAM between Sprite A and Sprite B
      ctx.save();
      ctx.strokeStyle = '#C83E2B';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      const topY = Math.min(yA, yB) - 24;
      const totalY = Math.max(hA, hB) + 48;
      const steps = 40;
      for (let i = 0; i <= Math.floor(steps * cutP); i++) {
        const t = i / steps;
        const x = centerX + Math.sin(t * Math.PI * 1.6) * 8;
        const y = topY + t * totalY;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

    } else if (activeMode === 'atlas') {
      // MODE 4: Architectural Texture Atlas Blueprint Grid
      drawCheckerRect(sx, sy, drawW, drawH, 12);
      ctx.strokeStyle = 'rgba(20, 19, 17, 0.14)';
      ctx.strokeRect(sx, sy, drawW, drawH);

      const t = reducedMotion ? 1 : easeOutCubic(Math.min(1, elapsed / 0.85));
      const count = Math.min(specimens.length, 8);
      const cols = 4, rows = 2;
      const cellW = (drawW - 36) / cols;
      const cellH = (drawH - 36) / rows;

      ctx.imageSmoothingEnabled = false;
      for (let i = 0; i < count; i++) {
        const sp = specimens[i];
        const col = i % cols, row = Math.floor(i / cols);
        const targetCellX = sx + 18 + col * cellW;
        const targetCellY = sy + 18 + row * cellH;

        const origX = sx + sp.nx * drawW;
        const origY = sy + sp.ny * drawH;
        const origW = sp.nw * drawW;
        const origH = sp.nh * drawH;

        const fitScale = Math.min((cellW - 28) / sp.canvas.width, (cellH - 42) / sp.canvas.height);
        const tw = sp.canvas.width * fitScale;
        const th = sp.canvas.height * fitScale;
        const tx = targetCellX + (cellW - tw) * 0.5;
        const ty = targetCellY + (cellH - th - 16) * 0.5;

        const cx = origX + (tx - origX) * t;
        const cy = origY + (ty - origY) * t;
        const cw = origW + (tw - origW) * t;
        const ch = origH + (th - origH) * t;

        // Blueprint card frame
        ctx.save();
        ctx.globalAlpha = t;
        ctx.fillStyle = 'rgba(250, 248, 243, 0.88)';
        ctx.fillRect(targetCellX + 4, targetCellY + 4, cellW - 8, cellH - 8);
        ctx.strokeStyle = 'rgba(20, 19, 17, 0.14)';
        ctx.strokeRect(targetCellX + 4, targetCellY + 4, cellW - 8, cellH - 8);
        ctx.restore();

        ctx.drawImage(sp.canvas, cx, cy, cw, ch);

        if (t > 0.4) {
          ctx.save();
          ctx.globalAlpha = t;
          drawCornerBrackets(cx - 3, cy - 3, cw + 6, ch + 6, '#C83E2B', 5);
          ctx.fillStyle = '#141311';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText(`${sp.name}.png`, targetCellX + 10, targetCellY + cellH - 12);
          ctx.fillStyle = '#736C61';
          ctx.textAlign = 'right';
          ctx.fillText(`${sp.origW}×${sp.origH}`, targetCellX + cellW - 10, targetCellY + cellH - 12);
          ctx.textAlign = 'left';
          ctx.restore();
        }
      }

    } else {
      // MODE 1 (DEFAULT): Exploded Archival Contour Dissection + Interactive 2.2x Leica Optical Loupe
      drawCheckerRect(sx, sy, drawW, drawH, 12);
      ctx.strokeStyle = 'rgba(20, 19, 17, 0.14)';
      ctx.strokeRect(sx, sy, drawW, drawH);

      // Subtle base sheet at 32% opacity so lifted sprites pop off the drafting surface
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sourceCleanCanvas, sx, sy, drawW, drawH);
      ctx.restore();

      const scanX = reducedMotion ? sx + drawW + 40 : sx + ((elapsed * 190) % (drawW + 180)) - 60;

      // Render real lifted specimens with gentle pointer repulsion & vermilion contour boxes
      ctx.imageSmoothingEnabled = false;
      specimens.forEach((sp, i) => {
        const bx = sx + sp.nx * drawW;
        const by = sy + sp.ny * drawH;
        const bw = sp.nw * drawW;
        const bh = sp.nh * drawH;
        const midX = bx + bw * 0.5;
        const midY = by + bh * 0.5;

        // Subtle spring hover float + pointer magnetic lift
        let targetOX = 0, targetOY = reducedMotion ? 0 : Math.sin(elapsed * 1.6 + sp.seed) * 2.2;
        let hovered = false;
        if (pointer.inside) {
          const dx = midX - pointer.x;
          const dy = midY - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 110) {
            hovered = dist < Math.max(bw, bh) * 0.65;
            const push = (1 - dist / 110) * 6;
            targetOX += (dx / (dist || 1)) * push;
            targetOY += (dy / (dist || 1)) * push - 3;
          }
        }
        sp.ox += (targetOX - sp.ox) * 0.14;
        sp.oy += (targetOY - sp.oy) * 0.14;

        const rx = bx + sp.ox;
        const ry = by + sp.oy;
        const scanned = reducedMotion ? 1 : (scanX > bx ? Math.min(1, (scanX - bx) / 70) : 0.25);

        // Soft archival lift shadow
        ctx.save();
        ctx.shadowColor = hovered ? 'rgba(200, 62, 43, 0.28)' : 'rgba(20, 19, 17, 0.18)';
        ctx.shadowBlur = hovered ? 18 : 10;
        ctx.shadowOffsetY = hovered ? 7 : 4;
        ctx.drawImage(sp.canvas, rx, ry, bw, bh);
        ctx.restore();

        // Vermilion contour frame + precision corner brackets
        ctx.save();
        ctx.globalAlpha = hovered ? 1 : scanned * 0.85;
        ctx.strokeStyle = hovered ? '#C83E2B' : 'rgba(200, 62, 43, 0.65)';
        ctx.lineWidth = hovered ? 1.6 : 1;
        ctx.strokeRect(rx - 2, ry - 2, bw + 4, bh + 4);
        drawCornerBrackets(rx - 2, ry - 2, bw + 4, bh + 4, '#141311', 5);

        // Dimension badge on top of hovered or key sprites
        if (hovered || i < 4) {
          const tag = `${sp.origW}×${sp.origH}`;
          ctx.fillStyle = hovered ? '#C83E2B' : '#141311';
          ctx.fillRect(rx - 2, ry - 15, 52, 13);
          ctx.fillStyle = '#FAF8F3';
          ctx.font = '500 8.5px "JetBrains Mono", monospace';
          ctx.fillText(tag, rx + 2, ry - 5.5);
        }
        ctx.restore();
      });

      // Vertical optical laser scan beam
      if (!reducedMotion && scanX >= sx && scanX <= sx + drawW) {
        const g = ctx.createLinearGradient(scanX - 36, 0, scanX, 0);
        g.addColorStop(0, 'rgba(200, 62, 43, 0)');
        g.addColorStop(1, 'rgba(200, 62, 43, 0.16)');
        ctx.fillStyle = g;
        ctx.fillRect(scanX - 36, sy, 36, drawH);
        ctx.strokeStyle = '#C83E2B';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(scanX, sy);
        ctx.lineTo(scanX, sy + drawH);
        ctx.stroke();
      }

      // Leica-style 2.2x Circular Optical Loupe following pointer over the sheet
      if (pointer.inside && pointer.x >= sx && pointer.x <= sx + drawW && pointer.y >= sy && pointer.y <= sy + drawH) {
        const loupeR = 66;
        const zoom = 2.2;
        const lx = pointer.x;
        const ly = pointer.y;

        ctx.save();
        ctx.shadowColor = 'rgba(20, 19, 17, 0.28)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
        ctx.fillStyle = '#EFECE4';
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
        ctx.clip();

        drawCheckerRect(lx - loupeR, ly - loupeR, loupeR * 2, loupeR * 2, 10);

        // Draw magnified crisp pixel art centered at pointer
        const u = (lx - sx) / drawW;
        const v = (ly - sy) / drawH;
        const magW = drawW * zoom;
        const magH = drawH * zoom;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sourceCleanCanvas, lx - u * magW, ly - v * magH, magW, magH);

        // Fine optical reticle inside loupe
        ctx.strokeStyle = 'rgba(200, 62, 43, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx - 10, ly); ctx.lineTo(lx + 10, ly);
        ctx.moveTo(lx, ly - 10); ctx.lineTo(lx, ly + 10);
        ctx.stroke();
        ctx.restore();

        // Precision obsidian + vermilion bezel ring
        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR, 0, Math.PI * 2);
        ctx.strokeStyle = '#141311';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeR - 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(200, 62, 43, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 2.2x badge
        ctx.fillStyle = '#141311';
        ctx.fillRect(lx - 20, ly + loupeR - 9, 40, 14);
        ctx.fillStyle = '#FAF8F3';
        ctx.font = '600 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('2.2×', lx, ly + loupeR + 1);
        ctx.textAlign = 'left';
        ctx.restore();
      }
    }

    ctx.restore();
    requestAnimationFrame(render);
  }

  // Auto-pause when scrolled below Hero
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      const was = isVisible;
      isVisible = entries[0].isIntersecting;
      if (isVisible && !was) requestAnimationFrame(render);
    }, { threshold: 0.04 });
    io.observe(canvas);
  }

  // Scroll-reveal observer for editorial sections
  if ('IntersectionObserver' in window && !reducedMotion) {
    const revIO = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          revIO.unobserve(e.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll('.reveal-up').forEach(el => revIO.observe(el));
  } else {
    document.querySelectorAll('.reveal-up').forEach(el => el.classList.add('is-visible'));
  }

  // Hero Upload trigger
  const heroUploadBtn = document.getElementById('btnHeroUpload');
  if (heroUploadBtn) {
    heroUploadBtn.addEventListener('click', () => {
      const fi = document.getElementById('fileInput');
      if (fi) {
        fi.click();
        document.getElementById('appWorkspace')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  setMode('contour', false);
  requestAnimationFrame(render);
})();
