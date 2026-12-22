const THREE = window.THREE;

function stickerFallbackUrl(code) {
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

function loadStickerTexture(code) {
  const tex = new THREE.Texture();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    tex.image = img;
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    const fb = new Image();
    fb.onload = () => {
      tex.image = fb;
      tex.needsUpdate = true;
    };
    fb.src = stickerFallbackUrl(code);
  };
  img.src = `./stickers/${code}.png`;
  return tex;
}

function makeBrickTextures() {
  const diff = document.createElement('canvas');
  diff.width = 512;
  diff.height = 512;
  const dctx = diff.getContext('2d');

  const bump = document.createElement('canvas');
  bump.width = 512;
  bump.height = 512;
  const bctx = bump.getContext('2d');

  dctx.fillStyle = '#3c2b27';
  dctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#222';
  bctx.fillRect(0, 0, 512, 512);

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

  return {
    map: new THREE.CanvasTexture(diff),
    bumpMap: new THREE.CanvasTexture(bump),
  };
}

function makeAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d222b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const v = 24 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  for (let y = 20; y < 512; y += 96) {
    ctx.fillRect(250, y, 12, 52);
  }
  return new THREE.CanvasTexture(c);
}

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.55, '#334155');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 512,
      40 + Math.random() * 120,
      36 + Math.random() * 50,
      10 + Math.random() * 16,
      0, 0, Math.PI * 2
    );
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function startSlap3D({ canvas, surface, targetSticker, newSticker, onComplete, onBusted }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1e293b, 0.045);

  const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / canvas.clientHeight, 0.1, 80);
  camera.position.set(0, 0.15, 4.3);

  scene.add(new THREE.HemisphereLight(0xcbd5e1, 0x1e1b18, 1.15));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.25);
  sun.position.set(4, 7, 5);
  scene.add(sun);

  const brick = makeBrickTextures();
  brick.map.wrapS = brick.map.wrapT = THREE.RepeatWrapping;
  brick.map.repeat.set(3, 1.5);
  brick.bumpMap.wrapS = brick.bumpMap.wrapT = THREE.RepeatWrapping;
  brick.bumpMap.repeat.set(3, 1.5);

  const asphaltTex = makeAsphaltTexture();
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  asphaltTex.repeat.set(4, 6);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(35, 24, 16),
    new THREE.MeshBasicMaterial({ map: makeSkyTexture(), side: THREE.BackSide })
  );
  scene.add(sky);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 28),
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -1.75, 4);
  scene.add(road);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.25, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
  );
  curb.position.set(0, -1.62, -0.95);
  scene.add(curb);

  const wallMat = surface === 'bus_stop'
    ? new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.25 })
    : new THREE.MeshStandardMaterial({
        map: brick.map,
        bumpMap: brick.bumpMap,
        bumpScale: 0.04,
        roughness: 0.9,
      });

  const wallZ = -1.2;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(11, 4.4, 0.35), wallMat);
  wall.position.set(0, 0.4, wallZ);
  scene.add(wall);

  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9 });
  const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.5, 9), sideMat);
  leftBlock.position.set(-7.5, 1.2, 2.2);
  const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.5, 9), sideMat);
  rightBlock.position.set(7.5, 1.2, 2.2);
  scene.add(leftBlock, rightBlock);

  const oldPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: loadStickerTexture(targetSticker),
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  oldPlane.position.set(0, 0.25, wallZ + 0.19);
  scene.add(oldPlane);

  const stickerGroup = new THREE.Group();
  const frontMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 1.32),
    new THREE.MeshBasicMaterial({ map: loadStickerTexture(newSticker), transparent: true })
  );
  const backMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 1.32),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 })
  );
  backMesh.rotation.y = Math.PI;

  const linerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const linerMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.34), linerMat);
  linerMesh.rotation.y = Math.PI;
  linerMesh.position.z = -0.015;

  stickerGroup.add(frontMesh, backMesh, linerMesh);
  stickerGroup.position.set(0, 0.05, 1.9);
  scene.add(stickerGroup);

  let step = 'flip_to_back';
  let rotY = 0;
  let peelProgress = 0;
  let aimX = 0, aimY = 0.25;
  let scouted = false;
  let scoutTimer = 0;
  let lastX = null, lastY = null, rafId = 0;
  let slapAnim = null;

  const phaseEl = document.getElementById('slapPhase');
  const heatEl = document.getElementById('slapHeatBar');
  const peelBtn = document.getElementById('peelBtn');
  const scoutBtn = document.getElementById('scoutBtn');
  const confirmBtn = document.getElementById('slapConfirmBtn');

  function syncUi() {
    peelBtn.classList.toggle('hidden', step !== 'peel_ready');
    scoutBtn.disabled = step !== 'aim' || scouted;
    scoutBtn.textContent = scouted ? 'Осмотрено' : 'Осмотреться';
    confirmBtn.disabled = step !== 'aim';

    if (step === 'flip_to_back') {
      phaseEl.textContent = `1. Покрути стикер на белую сторону (${Math.round((rotY / Math.PI) * 100)}%)`;
    } else if (step === 'peel_ready') {
      phaseEl.textContent = '2. Нажми «Снять защитный слой»';
    } else if (step === 'peeling') {
      phaseEl.textContent = `2. Свайпни вверх, чтобы снять слой (${Math.round(peelProgress * 100)}%)`;
    } else if (step === 'flip_to_front') {
      phaseEl.textContent = `3. Переверни обратно на лицо (${Math.round((1 - rotY / Math.PI) * 100)}%)`;
    } else if (step === 'aim') {
      phaseEl.textContent = scouted
        ? '4. Улицы чистые — наведи и жми «Закрепить»'
        : '4. Наведи. Лучше нажать «Осмотреться» (без него 50/50 накрытие)';
    } else if (step === 'scouting') {
      phaseEl.textContent = 'Осматриваемся по сторонам...';
    } else if (step === 'slapping') {
      phaseEl.textContent = 'Клеим стикер...';
    }

    heatEl.textContent = scouted ? 'Проверка: чисто' : 'Проверка: не смотрел';
  }

  function onDown(e) {
    const p = e.touches ? e.touches[0] : e;
    lastX = p.clientX;
    lastY = p.clientY;
  }

  function onMove(e) {
    if (lastX === null || slapAnim || step === 'scouting') return;
    const p = e.touches ? e.touches[0] : e;
    const dx = (p.clientX - lastX) / canvas.clientWidth;
    const dy = (p.clientY - lastY) / canvas.clientHeight;
    lastX = p.clientX;
    lastY = p.clientY;

    if (step === 'flip_to_back') {
      rotY = Math.min(Math.PI, Math.max(0, rotY + dx * 5.5));
      stickerGroup.rotation.y = rotY;
      if (rotY >= Math.PI * 0.96) {
        rotY = Math.PI;
        stickerGroup.rotation.y = rotY;
        step = 'peel_ready';
      }
    } else if (step === 'peeling') {
      peelProgress = Math.min(1, Math.max(0, peelProgress - dy * 2.6));
      linerMesh.position.y = peelProgress * 1.9;
      linerMesh.position.z = -0.015 - peelProgress * 0.4;
      linerMat.opacity = 1 - peelProgress;
      if (peelProgress >= 1) {
        stickerGroup.remove(linerMesh);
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
      stickerGroup.position.set(aimX, aimY, wallZ + 0.22);
    }
    syncUi();
  }

  function onUp() {
    lastX = null;
    lastY = null;
  }

  function onPeelClick() {
    if (step !== 'peel_ready') return;
    step = 'peeling';
    syncUi();
  }

  function onScoutClick() {
    if (step !== 'aim' || scouted) return;
    step = 'scouting';
    scoutTimer = 0;
    syncUi();
  }

  function onConfirm() {
    if (step !== 'aim') return;

    if (!scouted && Math.random() < 0.5) {
      cleanup();
      onBusted?.();
      return;
    }

    step = 'slapping';
    const startPos = stickerGroup.position.clone();
    const targetPos = new THREE.Vector3(aimX, aimY, wallZ + 0.205);
    const coverage = Math.max(0.2, Math.min(1, 1 - Math.hypot(aimX, aimY - 0.25) / 1.7));
    slapAnim = { t: 0, startPos, targetPos, coverage };
    syncUi();
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  peelBtn.addEventListener('click', onPeelClick);
  scoutBtn.addEventListener('click', onScoutClick);
  confirmBtn.addEventListener('click', onConfirm);

  function loop() {
    rafId = requestAnimationFrame(loop);

    if (step === 'scouting') {
      scoutTimer += 0.025;
      camera.rotation.y = Math.sin(scoutTimer * Math.PI * 2) * 0.55;
      if (scoutTimer >= 1) {
        camera.rotation.y = 0;
        scouted = true;
        step = 'aim';
        syncUi();
      }
    }

    if (slapAnim) {
      slapAnim.t = Math.min(1, slapAnim.t + 0.09);
      const e = easeOutCubic(slapAnim.t);
      stickerGroup.position.lerpVectors(slapAnim.startPos, slapAnim.targetPos, e);
      if (slapAnim.t >= 1) {
        const finalCoverage = slapAnim.coverage;
        cleanup();
        onComplete({ coverage: finalCoverage, heatGain: scouted ? 0 : 15 });
        return;
      }
    }

    renderer.render(scene, camera);
  }

  syncUi();
  loop();

  function cleanup() {
    cancelAnimationFrame(rafId);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    peelBtn.removeEventListener('click', onPeelClick);
    scoutBtn.removeEventListener('click', onScoutClick);
    confirmBtn.removeEventListener('click', onConfirm);
    peelBtn.classList.add('hidden');
    scoutBtn.disabled = true;
    scoutBtn.textContent = 'Осмотреться';
    confirmBtn.disabled = true;
    renderer.dispose();
  }

  return cleanup;
}