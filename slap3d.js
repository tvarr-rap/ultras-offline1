const THREE = window.THREE;

function makeWallTexture(surface) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  if (surface === 'bus_stop') {
    ctx.fillStyle = '#1d2733';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 20;
    ctx.beginPath(); ctx.moveTo(0, 420); ctx.lineTo(420, 0); ctx.stroke();
  } else {
    ctx.fillStyle = '#5a2e26';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#2d1a16';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
      const shift = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = shift; x < 512; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
      }
    }
  }
  return new THREE.CanvasTexture(c);
}

export function startSlap3D({ canvas, surface, targetSticker, newSticker, onComplete }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d12);

  const camera = new THREE.PerspectiveCamera(55, canvas.clientWidth / canvas.clientHeight, 0.1, 50);
  camera.position.set(0, 0, 4.2);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const loader = new THREE.TextureLoader();

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 4.2),
    new THREE.MeshStandardMaterial({ map: makeWallTexture(surface), roughness: 0.9 })
  );
  wall.position.z = -1.2;
  scene.add(wall);

  const oldPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({ map: loader.load(`./stickers/${targetSticker}.png`) })
  );
  oldPlane.position.set(0, 0, -1.17);
  scene.add(oldPlane);

  const stickerGroup = new THREE.Group();
  const frontMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: loader.load(`./stickers/${newSticker}.png`), transparent: true })
  );
  frontMesh.rotation.y = Math.PI;
  const backingMat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb, transparent: true, opacity: 1 });
  const backingMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), backingMat);
  backingMesh.position.z = 0.015;
  stickerGroup.add(frontMesh, backingMesh);
  stickerGroup.position.set(0, -0.35, 1.8);
  scene.add(stickerGroup);

  const passer = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 1.6, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 })
  );
  passer.position.set(-4.5, -0.4, 0.2);
  scene.add(passer);

  let phase = 1, flipAngle = 0, peelProgress = 0, aimX = 0, aimY = 0, lookYaw = 0, heat = 0;
  let lastX = null, lastY = null, rafId = 0;

  const phaseEl = document.getElementById('slapPhase');
  const heatEl = document.getElementById('slapHeatBar');
  const confirmBtn = document.getElementById('slapConfirmBtn');

  function hud() {
    if (phase === 1) phaseEl.textContent = `1/4 Крути стикер (${Math.round((flipAngle / Math.PI) * 100)}%)`;
    if (phase === 2) phaseEl.textContent = `2/4 Свайп вверх — сними слой (${Math.round(peelProgress * 100)}%)`;
    if (phase === 3) phaseEl.textContent = '3/4 Наведи на чужой и жми «Закрепить»';
    if (phase === 4) phaseEl.textContent = '4/4 Осмотрись влево/вправо, когда прохожий пройдёт';
    heatEl.textContent = `Палево: ${Math.round(heat)}%`;
  }

  function onDown(e) {
    const p = e.touches ? e.touches[0] : e;
    lastX = p.clientX; lastY = p.clientY;
  }
  function onMove(e) {
    if (lastX === null) return;
    const p = e.touches ? e.touches[0] : e;
    const dx = (p.clientX - lastX) / canvas.clientWidth;
    const dy = (p.clientY - lastY) / canvas.clientHeight;
    lastX = p.clientX; lastY = p.clientY;

    if (phase === 1) {
      flipAngle = Math.min(Math.PI, Math.max(0, flipAngle + dx * 5.2));
      stickerGroup.rotation.y = flipAngle;
      if (flipAngle >= Math.PI * 0.95) phase = 2;
    } else if (phase === 2) {
      peelProgress = Math.min(1, Math.max(0, peelProgress - dy * 2.5));
      backingMesh.position.y = peelProgress * 1.6;
      backingMat.opacity = 1 - peelProgress;
      if (peelProgress >= 1) {
        stickerGroup.remove(backingMesh);
        stickerGroup.position.set(0, 0, -1.12);
        phase = 3;
        confirmBtn.disabled = false;
      }
    } else if (phase === 3) {
      aimX = Math.max(-1.6, Math.min(1.6, aimX + dx * 4.2));
      aimY = Math.max(-1.1, Math.min(1.1, aimY - dy * 3.2));
      stickerGroup.position.set(aimX, aimY, -1.12);
    } else if (phase === 4) {
      lookYaw = Math.max(-0.75, Math.min(0.75, lookYaw - dx * 2.2));
      camera.rotation.y = lookYaw;
    }
    hud();
  }
  function onUp() { lastX = null; lastY = null; }

  function onConfirm() {
    if (phase === 3) {
      phase = 4;
      confirmBtn.textContent = 'Свалить (чисто)';
      hud();
      return;
    }
    if (phase === 4) {
      const spotted = Math.abs(passer.position.x) < 1.3 && Math.abs(lookYaw) < 0.25;
      if (spotted) {
        heat = Math.min(100, heat + 35);
        hud();
        return;
      }
      const coverage = Math.max(0.2, Math.min(1, 1 - Math.hypot(aimX, aimY) / 1.8));
      cleanup();
      onComplete({ coverage, heatGain: Math.round(heat * 0.4) });
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  confirmBtn.addEventListener('click', onConfirm);

  function loop() {
    rafId = requestAnimationFrame(loop);
    passer.position.x += 0.025;
    if (passer.position.x > 4.5) passer.position.x = -4.5;
    if (phase === 4 && Math.abs(passer.position.x) < 1.5) {
      heat = Math.min(100, heat + 0.12);
      hud();
    }
    renderer.render(scene, camera);
  }
  hud();
  loop();

  function cleanup() {
    cancelAnimationFrame(rafId);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    confirmBtn.removeEventListener('click', onConfirm);
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Закрепить';
    renderer.dispose();
  }
  return cleanup;
}