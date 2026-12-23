const THREE = window.THREE;

export function stickerFallbackUrl(code) {
  const colors = { sbg: '#38bdf8', kb: '#ef4444', ks: '#3b82f6' };
  const club = code.slice(0, 3);
  const bg = colors[club] || '#64748b';
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#0c0d10';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code.toUpperCase(), 128, 128);
  return c.toDataURL('image/png');
}

function loadStickerImage(code, onReady) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => onReady(img);
  img.onerror = () => {
    const fb = new Image();
    fb.onload = () => onReady(fb);
    fb.src = stickerFallbackUrl(code);
  };
  img.src = `./stickers/${code}.png`;
}

function loadStickerTexture(code) {
  const tex = new THREE.Texture();
  loadStickerImage(code, img => {
    tex.image = img;
    tex.needsUpdate = true;
  });
  return tex;
}

export function mountSticker3DPicker(container, catalog, inventory, selectedCode, onPick) {
  container.innerHTML = '';
  const cleanups = [];

  for (const code of catalog) {
    const qty = inventory[code] || 0;
    const card = document.createElement('div');
    card.className = 'picker-card' + (qty < 1 ? ' empty' : '');
    if (code === selectedCode) card.style.borderColor = '#38bdf8';

    const cvs = document.createElement('canvas');
    cvs.className = 'picker-canvas';
    const label = document.createElement('div');
    label.className = 'picker-label';
    label.textContent = `${code} ×${qty}`;

    card.append(cvs, label);
    container.appendChild(card);

    const renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(160, 160, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 20);
    camera.position.set(0, 0, 3.1);

    scene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.1);
    keyLight.position.set(2, 3, 4);
    scene.add(keyLight);

    const group = new THREE.Group();
    const front = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshBasicMaterial({ map: loadStickerTexture(code), transparent: true })
    );
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 1.55),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
    );
    back.rotation.y = Math.PI;
    back.position.z = -0.025;

    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 1.55, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.7 })
    );
    edge.position.z = -0.0125;

    group.add(front, back, edge);
    const baseRotY = -0.18;
    group.rotation.set(0.08, baseRotY, 0);
    scene.add(group);

    let dragX = null, targetRotY = baseRotY, raf = 0;
    const onDown = e => {
      dragX = (e.touches ? e.touches[0] : e).clientX;
    };
    const onMove = e => {
      if (dragX === null) return;
      const x = (e.touches ? e.touches[0] : e).clientX;
      targetRotY = Math.max(-1.1, Math.min(1.1, targetRotY + (x - dragX) * 0.02));
      dragX = x;
    };
    const onUp = () => {
      dragX = null;
    };

    cvs.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    card.onclick = () => {
      if (qty < 1) return alert('Нет этого стикера в альбоме.');
      onPick(code);
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      group.rotation.y += (targetRotY - group.rotation.y) * 0.16;
      renderer.render(scene, camera);
    };
    tick();

    cleanups.push(() => {
      cancelAnimationFrame(raf);
      cvs.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    });
  }

  return () => cleanups.forEach(fn => fn());
}

function createPaperResidueTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 85; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 12 + Math.random() * 44;
    const h = 6 + Math.random() * 20;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 0.7);
    ctx.fillStyle = Math.random() < 0.65 ? 'rgba(241,245,249,0.52)' : 'rgba(217,199,140,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, (Math.random() - 0.5) * 10);
    ctx.lineTo(w * 0.85, h);
    ctx.lineTo((Math.random() - 0.5) * 8, h * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRippedStickerCanvas(code, onUpdate) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const mctx = maskCanvas.getContext('2d');
  mctx.fillStyle = '#fff';
  mctx.fillRect(0, 0, size, size);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = size;
  outCanvas.height = size;
  const octx = outCanvas.getContext('2d');

  const texture = new THREE.CanvasTexture(outCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function recomposite() {
    octx.clearRect(0, 0, size, size);
    octx.drawImage(colorCanvas, 0, 0);
    octx.globalCompositeOperation = 'destination-in';
    octx.drawImage(maskCanvas, 0, 0);
    octx.globalCompositeOperation = 'source-over';
    texture.needsUpdate = true;
    onUpdate?.();
  }

  loadStickerImage(code, img => {
    cctx.drawImage(img, 0, 0, size, size);
    recomposite();
  });

  function scratchSegment(u0, v0, u1, v1) {
    const x0 = u0 * size, y0 = (1 - v0) * size;
    const x1 = u1 * size, y1 = (1 - v1) * size;
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 5));

    mctx.save();
    mctx.globalCompositeOperation = 'destination-out';

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;

      const baseR = 16 + Math.random() * 14;
      mctx.beginPath();
      const teeth = 14;
      for (let k = 0; k <= teeth; k++) {
        const ang = (k / teeth) * Math.PI * 2;
        const jag = 0.45 + Math.random() * 0.95;
        const rx = cx + Math.cos(ang) * baseR * jag;
        const ry = cy + Math.sin(ang) * baseR * jag;
        if (k === 0) mctx.moveTo(rx, ry);
        else mctx.lineTo(rx, ry);
      }
      mctx.closePath();
      mctx.fillStyle = `rgba(0,0,0,${0.78 + Math.random() * 0.22})`;
      mctx.fill();

      mctx.strokeStyle = 'rgba(0,0,0,0.85)';
      mctx.lineWidth = 2 + Math.random() * 3;
      mctx.beginPath();
      mctx.moveTo(cx - dx * 0.25, cy - dy * 0.25);
      mctx.lineTo(cx + (Math.random() - 0.5) * 26, cy + (Math.random() - 0.5) * 26);
      mctx.stroke();

      for (let s = 0; s < 5; s++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = baseR * (0.65 + Math.random() * 1.15);
        mctx.beginPath();
        mctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 2 + Math.random() * 5, 0, Math.PI * 2);
        mctx.fillStyle = `rgba(0,0,0,${0.4 + Math.random() * 0.45})`;
        mctx.fill();
      }
    }
    mctx.restore();
    recomposite();
  }

  function getRippedRatio() {
    const data = mctx.getImageData(0, 0, size, size).data;
    let transparent = 0, total = 0;
    for (let i = 3; i < data.length; i += 64) {
      total++;
      if (data[i] < 40) transparent++;
    }
    return transparent / Math.max(1, total);
  }

  return { texture, scratchSegment, getRippedRatio };
}

function createSprayOverlayCanvas(colorHex, onUpdate) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const heatCanvas = document.createElement('canvas');
  heatCanvas.width = size;
  heatCanvas.height = size;
  const hctx = heatCanvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let coveredEstimate = 0;

  function sprayAt(u, v, pressure = 1.2) {
    const x = u * size;
    const y = (1 - v) * size;

    const r = 28 + pressure * 16;
    const grad = ctx.createRadialGradient(x, y, 3, x, y, r);
    grad.addColorStop(0, `${colorHex}f0`);
    grad.addColorStop(0.45, `${colorHex}99`);
    grad.addColorStop(1, `${colorHex}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `${colorHex}cc`;
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * r * 1.35;
      ctx.fillRect(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, 2.5, 2.5);
    }

    hctx.fillStyle = 'rgba(255,255,255,0.25)';
    hctx.beginPath();
    hctx.arc(x, y, 16, 0, Math.PI * 2);
    hctx.fill();

    const wet = hctx.getImageData(Math.max(0, x - 4), Math.max(0, y - 4), 8, 8).data[0] || 0;
    if (wet > 130 && Math.random() < 0.45) {
      const dripLen = 22 + Math.random() * 68;
      ctx.strokeStyle = `${colorHex}e6`;
      ctx.lineWidth = 2.5 + Math.random() * 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + (Math.random() - 0.5) * 10, y);
      ctx.quadraticCurveTo(
        x + (Math.random() - 0.5) * 18,
        y + dripLen * 0.5,
        x + (Math.random() - 0.5) * 14,
        y + dripLen
      );
      ctx.stroke();
    }

    coveredEstimate = Math.min(100, coveredEstimate + 1.65 * pressure);
    texture.needsUpdate = true;
    onUpdate?.(Math.round(coveredEstimate));
  }

  return { texture, sprayAt, getPct: () => Math.round(coveredEstimate) };
}

function createCurledLinerMesh() {
  const segW = 14, segH = 14;
  const geo = new THREE.PlaneGeometry(1.36, 1.36, segW, segH);
  const pos = geo.attributes.position;
  const basePos = new Float32Array(pos.array);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.y = Math.PI;
  mesh.position.z = -0.016;

  function applyCurl(progress) {
    const p = Math.max(0, Math.min(1, progress));
    for (let i = 0; i < pos.count; i++) {
      const bx = basePos[i * 3];
      const by = basePos[i * 3 + 1];

      // Нормируем снизу вверх (0..1) для загиба при свайпе вверх
      const v = (by + 0.68) / 1.36;
      const lift = Math.max(0, p * 1.45 - (1 - v) * 0.55);
      const bend = Math.sin(Math.min(1, lift) * Math.PI) * 0.34;
      const peelAngle = Math.max(0, (p - (1 - v) * 0.65) * 1.65);

      pos.setXYZ(
        i,
        bx + Math.sin(v * Math.PI) * p * 0.08,
        by + lift * 1.45,
        -bend - Math.pow(peelAngle, 1.35) * 0.48
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    mat.opacity = Math.max(0, 1 - Math.pow(p, 1.6));
    mat.transparent = mat.opacity < 0.99;
  }

  return { mesh, applyCurl };
}

function makeBrickTextures() {
  const diff = document.createElement('canvas');
  diff.width = 512; diff.height = 512;
  const dctx = diff.getContext('2d');
  const bump = document.createElement('canvas');
  bump.width = 512; bump.height = 512;
  const bctx = bump.getContext('2d');

  dctx.fillStyle = '#3c2b27'; dctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#222'; bctx.fillRect(0, 0, 512, 512);

  const rows = 16, cols = 8;
  const bh = 512 / rows, bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const tone = 110 + Math.floor(Math.random() * 42);
      dctx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.52)}, ${Math.floor(tone * 0.44)})`;
      dctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
      const bTone = 175 + Math.floor(Math.random() * 65);
      bctx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
      bctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  return { map: new THREE.CanvasTexture(diff), bumpMap: new THREE.CanvasTexture(bump) };
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d222b'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const v = 24 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  for (let y = 20; y < 512; y += 96) ctx.fillRect(250, y, 12, 52);
  return new THREE.CanvasTexture(c);
}

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.55, '#334155'); grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, 40 + Math.random() * 120, 36 + Math.random() * 50, 10 + Math.random() * 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function createHouseKeyMesh() {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.85, roughness: 0.25 });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 10, 20), metal);
  bow.position.set(0, -0.35, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 10), metal);
  shaft.position.set(0, 0.08, 0);
  group.add(bow, shaft);
  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.04), metal);
    tooth.position.set(0.08, 0.22 + i * 0.11, 0);
    group.add(tooth);
  }
  group.rotation.z = -Math.PI / 5;
  group.visible = false;
  return group;
}

function createSprayCanMesh(colorHex) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.56, 16),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.2 })
  );
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.075, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  cap.position.y = 0.33;
  group.add(body, cap);
  group.rotation.z = -Math.PI / 6;
  group.visible = false;
  return group;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function resizeRendererToDisplaySize(renderer, camera, canvas) {
  const w = Math.max(1, canvas.clientWidth);
  const h = Math.max(1, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function buildStreetScene(canvas, surface) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1e293b, 0.045);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 80);
  camera.position.set(0, 0.15, 4.3);
  resizeRendererToDisplaySize(renderer, camera, canvas);

  scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x1e1b18, 1.15));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.25);
  sun.position.set(4, 7, 5);
  scene.add(sun);

  const brick = makeBrickTextures();
  brick.map.wrapS = brick.map.wrapT = THREE.RepeatWrapping; brick.map.repeat.set(3, 1.5);
  brick.bumpMap.wrapS = brick.bumpMap.wrapT = THREE.RepeatWrapping; brick.bumpMap.repeat.set(3, 1.5);

  const asphaltTex = makeAsphaltTexture();
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping; asphaltTex.repeat.set(4, 6);

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(35, 24, 16), new THREE.MeshBasicMaterial({ map: makeSkyTexture(), side: THREE.BackSide })));

  const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, -1.75, 4); scene.add(road);

  const curb = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 0.7), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }));
  curb.position.set(0, -1.62, -0.95); scene.add(curb);

  const wallMat = surface === 'bus_stop'
    ? new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.25 })
    : new THREE.MeshStandardMaterial({ map: brick.map, bumpMap: brick.bumpMap, bumpScale: 0.04, roughness: 0.9 });

  const wallZ = -1.2;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(11, 4.4, 0.35), wallMat);
  wall.position.set(0, 0.4, wallZ); scene.add(wall);

  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9 });
  const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.5, 9), sideMat); leftBlock.position.set(-7.5, 1.2, 2.2);
  const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.5, 9), sideMat); rightBlock.position.set(7.5, 1.2, 2.2);
  scene.add(leftBlock, rightBlock);

  const onResize = () => resizeRendererToDisplaySize(renderer, camera, canvas);
  window.addEventListener('resize', onResize);

  return { renderer, scene, camera, wallZ, onResize };
}

export function viewSpot3D({ canvas, point, clubColors }) {
  const { renderer, scene, camera, wallZ, onResize } = buildStreetScene(canvas, point.surface);

  const stickerSize = 1.45, stickerCenterY = 0.25, stickerZ = wallZ + 0.19;
  const layers = point.layers || [];
  const lastLayer = layers[layers.length - 1] || null;

  // Рисуем предыдущие слои снизу вверх, чтобы на фоне оставался старый стикер / рамка
  const bgLayers = layers.slice(-3);
  bgLayers.forEach((layer, idx) => {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(stickerSize, stickerSize),
      new THREE.MeshBasicMaterial({
        map: loadStickerTexture(layer.sticker),
        transparent: true,
        opacity: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -(0.3 + idx * 0.2),
      })
    );
    plane.position.set(
      (layer.offsetX ?? 0) * 0.45 - 0.18 + idx * 0.14,
      (layer.offsetY ?? stickerCenterY) * 0.65 + (idx - 1) * 0.08,
      stickerZ + 0.002 + idx * 0.002
    );
    plane.rotation.z = (layer.tiltZ ?? 0) * 0.7 + (idx - 1) * 0.08;
    scene.add(plane);
  });

  const baseCode = lastLayer?.sticker || point.active_sticker;
  const offsetX = lastLayer?.offsetX ?? point.offsetX ?? 0;
  const offsetY = lastLayer?.offsetY ?? point.offsetY ?? stickerCenterY;
  const tiltZ = lastLayer?.tiltZ ?? point.tiltZ ?? 0;

  const residuePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(stickerSize, stickerSize),
    new THREE.MeshBasicMaterial({ map: createPaperResidueTexture(), transparent: true, polygonOffset: true, polygonOffsetFactor: -1.1 })
  );
  residuePlane.position.set(offsetX, offsetY, stickerZ + 0.008);
  residuePlane.rotation.z = tiltZ;
  scene.add(residuePlane);

  const ripped = createRippedStickerCanvas(baseCode);
  if (lastLayer?.action === 'ripped') {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 0.85 + 0.08;
      const b = Math.random() * 0.85 + 0.08;
      ripped.scratchSegment(a, b, Math.min(0.95, a + (Math.random() - 0.5) * 0.45), Math.min(0.95, b + (Math.random() - 0.5) * 0.45));
    }
  }

  const basePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(stickerSize, stickerSize),
    new THREE.MeshBasicMaterial({
      map: lastLayer?.action === 'ripped' ? ripped.texture : loadStickerTexture(point.active_sticker),
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
    })
  );
  basePlane.position.set(offsetX, offsetY, stickerZ + 0.012);
  basePlane.rotation.z = tiltZ;
  scene.add(basePlane);

  if (lastLayer?.action === 'tagged') {
    const colorHex = clubColors[point.active_club] || '#38bdf8';
    const spray = createSprayOverlayCanvas(colorHex);
    for (let i = 0; i < 24; i++) {
      spray.sprayAt(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6, 1.3);
    }
    const sprayPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(stickerSize, stickerSize),
      new THREE.MeshBasicMaterial({ map: spray.texture, transparent: true, polygonOffset: true, polygonOffsetFactor: -2.2 })
    );
    sprayPlane.position.set(offsetX, offsetY, stickerZ + 0.018);
    sprayPlane.rotation.z = tiltZ;
    scene.add(sprayPlane);
  }

  let dragX = null, targetYaw = 0, rafId = 0;
  const onDown = e => { dragX = (e.touches ? e.touches[0] : e).clientX; };
  const onMove = e => {
    if (dragX === null) return;
    const x = (e.touches ? e.touches[0] : e).clientX;
    targetYaw = Math.max(-0.65, Math.min(0.65, targetYaw - (x - dragX) * 0.006));
    dragX = x;
  };
  const onUp = () => { dragX = null; };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const loop = () => {
    rafId = requestAnimationFrame(loop);
    camera.rotation.y += (targetYaw - camera.rotation.y) * 0.12;
    renderer.render(scene, camera);
  };
  loop();

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    renderer.dispose();
  };
}

export function startSlap3D({
  canvas,
  surface,
  targetSticker,
  newSticker,
  initialMode = 'slap',
  clubColor = '#38bdf8',
  canSpray = true,
  onComplete,
  onRipped,
  onTagged,
  onBusted,
}) {
  const { renderer, scene, camera, wallZ, onResize } = buildStreetScene(canvas, surface);

  const stickerSize = 1.45, stickerCenterY = 0.25, stickerZ = wallZ + 0.19;
  let rippedPct = 0, sprayPct = 0;

  const residuePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(stickerSize, stickerSize),
    new THREE.MeshBasicMaterial({ map: createPaperResidueTexture(), transparent: true, polygonOffset: true, polygonOffsetFactor: -0.5 })
  );
  residuePlane.position.set(0, stickerCenterY, stickerZ + 0.003);
  scene.add(residuePlane);

  const ripped = createRippedStickerCanvas(targetSticker, () => {
    rippedPct = Math.round(ripped.getRippedRatio() * 100);
    if (step === 'rip') syncUi();
  });

  const oldPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(stickerSize, stickerSize),
    new THREE.MeshBasicMaterial({ map: ripped.texture, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  oldPlane.position.set(0, stickerCenterY, stickerZ + 0.006);
  scene.add(oldPlane);

  const spray = createSprayOverlayCanvas(clubColor, pct => {
    sprayPct = pct;
    if (step === 'spray') syncUi();
  });

  const sprayPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(stickerSize, stickerSize),
    new THREE.MeshBasicMaterial({ map: spray.texture, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  sprayPlane.position.set(0, stickerCenterY, stickerZ + 0.012);
  scene.add(sprayPlane);

  const keyMesh = createHouseKeyMesh(); keyMesh.position.set(0, stickerCenterY, stickerZ + 0.28); scene.add(keyMesh);
  const canMesh = createSprayCanMesh(clubColor); canMesh.position.set(0, stickerCenterY, stickerZ + 0.36); scene.add(canMesh);

  const stickerGroup = new THREE.Group();
  const frontMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.32), new THREE.MeshBasicMaterial({ map: loadStickerTexture(newSticker), transparent: true }));
  const backMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.32), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 }));
  backMesh.rotation.y = Math.PI;

  const liner = createCurledLinerMesh();
  stickerGroup.add(frontMesh, backMesh, liner.mesh);
  stickerGroup.position.set(0, 0.05, 1.9);
  scene.add(stickerGroup);

  let step = initialMode === 'rip' ? 'rip' : (initialMode === 'spray' && canSpray ? 'spray' : 'flip_to_back');
  let rotY = 0, peelProgress = 0, aimX = 0, aimY = stickerCenterY;
  let tiltZ = (Math.random() - 0.5) * 0.26;
  let scouted = false, scoutTimer = 0, lastUv = null, lastX = null, lastY = null, rafId = 0, slapAnim = null;
  let linerRemoved = false;

  const raycaster = new THREE.Raycaster(), pointerNdc = new THREE.Vector2();
  const phaseEl = document.getElementById('slapPhase');
  const heatEl = document.getElementById('slapHeatBar');
  const keyRipBtn = document.getElementById('keyRipBtn');
  const sprayBtn = document.getElementById('sprayBtn');
  const scoutBtn = document.getElementById('scoutBtn');
  const confirmBtn = document.getElementById('slapConfirmBtn');

  function syncUi() {
    const isRip = step === 'rip', isSpray = step === 'spray';
    keyRipBtn.classList.toggle('key-active', isRip);
    keyRipBtn.textContent = isRip ? `Снять остатки (${rippedPct}%)` : 'Содрать ключом';
    keyRipBtn.disabled = step === 'scouting' || step === 'slapping';

    sprayBtn.classList.toggle('spray-active', isSpray);
    sprayBtn.textContent = isSpray ? `Зафиксировать тег (${sprayPct}%)` : 'Затегать баллоном';
    sprayBtn.disabled = step === 'scouting' || step === 'slapping';

    stickerGroup.visible = !isRip && !isSpray;
    keyMesh.visible = isRip;
    canMesh.visible = isSpray;

    scoutBtn.disabled = isRip || isSpray || step !== 'aim' || scouted;
    scoutBtn.textContent = scouted ? 'Осмотрено' : 'Осмотреться';
    confirmBtn.disabled = isRip || isSpray || step !== 'aim';

    if (isRip) {
      phaseEl.textContent = `Ключ в руке — рви по траектории (${rippedPct}%)`;
      heatEl.textContent = rippedPct >= 65 ? 'Готово к срыву' : 'Нужно от 65%';
      return;
    }
    if (isSpray) {
      phaseEl.textContent = `Баллон в руке — заливай с потёками (${sprayPct}%)`;
      heatEl.textContent = sprayPct >= 35 ? 'Тег готов' : 'Нужно от 35%';
      return;
    }
    if (step === 'flip_to_back') phaseEl.textContent = `1. Покрути стикер на белую сторону (${Math.round((rotY / Math.PI) * 100)}%)`;
    else if (step === 'peeling') phaseEl.textContent = `2. Свайпни вверх — сними защитный слой (${Math.round(peelProgress * 100)}%)`;
    else if (step === 'flip_to_front') phaseEl.textContent = `3. Переверни обратно на лицо (${Math.round((1 - rotY / Math.PI) * 100)}%)`;
    else if (step === 'aim') phaseEl.textContent = scouted ? '4. Чисто — наведи и жми «Закрепить»' : '4. Наведи. Лучше нажать «Осмотреться» (без него 50/50)';
    else if (step === 'scouting') phaseEl.textContent = 'Осматриваемся по сторонам...';
    else if (step === 'slapping') phaseEl.textContent = 'Клеим стикер...';
    heatEl.textContent = scouted ? 'Проверка: чисто' : 'Проверка: не смотрел';
  }

  function hitStickerUv(clientX, clientY, toolMesh) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects([sprayPlane, oldPlane, residuePlane], false);
    if (!hits.length) return null;
    const hit = hits[0];
    toolMesh.position.copy(hit.point).add(new THREE.Vector3(0.08, -0.06, 0.28));
    return hit.uv;
  }

  function onDown(e) {
    const p = e.touches ? e.touches[0] : e;
    lastX = p.clientX; lastY = p.clientY;
    if (step === 'rip') lastUv = hitStickerUv(p.clientX, p.clientY, keyMesh);
    else if (step === 'spray') {
      const uv = hitStickerUv(p.clientX, p.clientY, canMesh);
      if (uv) spray.sprayAt(uv.x, uv.y, 1.25);
    }
  }

  function onMove(e) {
    if (lastX === null || slapAnim || step === 'scouting') return;
    const p = e.touches ? e.touches[0] : e;

    if (step === 'rip') {
      const uv = hitStickerUv(p.clientX, p.clientY, keyMesh);
      if (uv && lastUv) ripped.scratchSegment(lastUv.x, lastUv.y, uv.x, uv.y);
      lastUv = uv; lastX = p.clientX; lastY = p.clientY;
      return;
    }
    if (step === 'spray') {
      const uv = hitStickerUv(p.clientX, p.clientY, canMesh);
      if (uv) spray.sprayAt(uv.x, uv.y, 1.25);
      lastX = p.clientX; lastY = p.clientY;
      return;
    }

    const dx = (p.clientX - lastX) / canvas.clientWidth;
    const dy = (p.clientY - lastY) / canvas.clientHeight;
    lastX = p.clientX; lastY = p.clientY;

    if (step === 'flip_to_back') {
      rotY = Math.min(Math.PI, Math.max(0, rotY + dx * 5.5));
      stickerGroup.rotation.y = rotY;
      if (rotY >= Math.PI * 0.96) {
        rotY = Math.PI;
        stickerGroup.rotation.y = rotY;
        step = 'peeling';
      }
    } else if (step === 'peeling') {
      peelProgress = Math.min(1, Math.max(0, peelProgress - dy * 2.2));
      liner.applyCurl(peelProgress);
      if (peelProgress >= 0.96 && !linerRemoved) {
        linerRemoved = true;
        stickerGroup.remove(liner.mesh);
        step = 'flip_to_front';
      }
    } else if (step === 'flip_to_front') {
      rotY = Math.max(0, Math.min(Math.PI, rotY + dx * 5.5));
      stickerGroup.rotation.y = rotY;
      if (rotY <= Math.PI * 0.04) {
        rotY = 0;
        stickerGroup.rotation.y = 0;
        step = 'aim';
      }
    } else if (step === 'aim') {
      aimX = Math.max(-1.7, Math.min(1.7, aimX + dx * 4.4));
      aimY = Math.max(-0.8, Math.min(1.45, aimY - dy * 3.4));
      tiltZ = Math.max(-0.45, Math.min(0.45, tiltZ - dx * 0.45));
      stickerGroup.rotation.z = tiltZ;
      stickerGroup.position.set(aimX, aimY, wallZ + 0.22);
    }
    syncUi();
  }

  function onUp() { lastX = null; lastY = null; lastUv = null; }

  function onKeyRipClick() {
    if (step === 'scouting' || step === 'slapping') return;
    if (step !== 'rip') { step = 'rip'; syncUi(); return; }
    if (rippedPct < 65) return alert(`Содрано только ${rippedPct}%. Проведи ключом ещё по остаткам.`);
    cleanup(); onRipped?.({ rippedPct, offsetX: aimX, offsetY: aimY, tiltZ });
  }

  function onSprayClick() {
    if (step === 'scouting' || step === 'slapping') return;
    if (step !== 'spray') {
      if (!canSpray) return alert('Кончился баллон краски.');
      step = 'spray'; syncUi(); return;
    }
    if (sprayPct < 35) return alert(`Покрыто только ${sprayPct}%. Залей стикер хотя бы на 35%.`);
    if (!scouted && Math.random() < 0.5) { cleanup(); onBusted?.(); return; }
    cleanup(); onTagged?.({ sprayPct, offsetX: aimX, offsetY: aimY, tiltZ });
  }

  function onScoutClick() { if (step === 'aim' && !scouted) { step = 'scouting'; scoutTimer = 0; syncUi(); } }

  function onConfirm() {
    if (step !== 'aim') return;
    if (!scouted && Math.random() < 0.5) { cleanup(); onBusted?.(); return; }
    step = 'slapping';
    const startPos = stickerGroup.position.clone();
    const targetPos = new THREE.Vector3(aimX, aimY, wallZ + 0.205);
    const coverage = Math.max(0.2, Math.min(1, 1 - Math.hypot(aimX, aimY - stickerCenterY) / 1.7));
    slapAnim = { t: 0, startPos, targetPos, coverage };
    syncUi();
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  keyRipBtn.addEventListener('click', onKeyRipClick);
  sprayBtn.addEventListener('click', onSprayClick);
  scoutBtn.addEventListener('click', onScoutClick);
  confirmBtn.addEventListener('click', onConfirm);

  function loop() {
    rafId = requestAnimationFrame(loop);
    if (step === 'scouting') {
      scoutTimer += 0.025;
      camera.rotation.y = Math.sin(scoutTimer * Math.PI * 2) * 0.55;
      if (scoutTimer >= 1) { camera.rotation.y = 0; scouted = true; step = 'aim'; syncUi(); }
    }
    if (slapAnim) {
      slapAnim.t = Math.min(1, slapAnim.t + 0.09);
      stickerGroup.position.lerpVectors(slapAnim.startPos, slapAnim.targetPos, easeOutCubic(slapAnim.t));
      if (slapAnim.t >= 1) {
        const finalCoverage = slapAnim.coverage;
        cleanup();
        onComplete({ coverage: finalCoverage, heatGain: scouted ? 0 : 15, offsetX: aimX, offsetY: aimY, tiltZ });
        return;
      }
    }
    renderer.render(scene, camera);
  }

  syncUi();
  loop();

  function cleanup() {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    keyRipBtn.removeEventListener('click', onKeyRipClick);
    sprayBtn.removeEventListener('click', onSprayClick);
    scoutBtn.removeEventListener('click', onScoutClick);
    confirmBtn.removeEventListener('click', onConfirm);
    keyMesh.visible = false; canMesh.visible = false;
    keyRipBtn.classList.remove('key-active'); keyRipBtn.textContent = 'Содрать ключом';
    sprayBtn.classList.remove('spray-active'); sprayBtn.textContent = 'Затегать баллоном';
    scoutBtn.disabled = true; scoutBtn.textContent = 'Осмотреться';
    confirmBtn.disabled = true;
    renderer.dispose();
  }

  return cleanup;
}