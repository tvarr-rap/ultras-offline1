const L = window.L;

export const WORLD_W = 2000;
export const WORLD_H = 1400;

export const CLUB_PACKS = {
  sbg: ['sbg1', 'sbg2', 'sbg3'],
  kb:  ['kb1', 'kb2', 'kb3'],
  ks:  ['ks1', 'ks2', 'ks3'],
};

export const CLUB_COLORS = {
  sbg: '#38bdf8',
  kb:  '#ef4444',
  ks:  '#3b82f6',
};

const DISTRICTS = [
  { name: 'СЕКТОР ЗАВОД', x: 0, y: 0, w: 1000, h: 700, tint: 'rgba(56,189,248,0.06)' },
  { name: 'КРАСНЫЙ КВАРТАЛ', x: 1000, y: 0, w: 1000, h: 700, tint: 'rgba(239,68,68,0.07)' },
  { name: 'АРМЕЙСКИЙ УЗЕЛ', x: 0, y: 700, w: 1000, h: 700, tint: 'rgba(59,130,246,0.07)' },
  { name: 'ВОКЗАЛЬНЫЙ', x: 1000, y: 700, w: 1000, h: 700, tint: 'rgba(148,163,184,0.06)' },
];

export const SPOTS = [
  { x: 320, y: 260, title: 'Стена у проходной', surface: 'brick' },
  { x: 680, y: 410, title: 'Остановка «Верфь»', surface: 'bus_stop' },
  { x: 1240, y: 230, title: 'Арка двора', surface: 'brick' },
  { x: 1660, y: 520, title: 'Киоск у кольца', surface: 'bus_stop' },
  { x: 420, y: 980, title: 'Подпорная стена', surface: 'brick' },
  { x: 840, y: 1120, title: 'Остановка «Манеж»', surface: 'bus_stop' },
  { x: 1380, y: 940, title: 'Гаражный ряд', surface: 'brick' },
  { x: 1750, y: 1180, title: 'Остановка «Вокзал»', surface: 'bus_stop' },
];

function renderCityCanvas() {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0d1016';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  for (const d of DISTRICTS) {
    ctx.fillStyle = d.tint;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x, d.y, d.w, d.h);
  }

  ctx.fillStyle = '#151922';
  for (let gx = 60; gx < WORLD_W; gx += 240) {
    for (let gy = 60; gy < WORLD_H; gy += 240) {
      ctx.fillRect(gx, gy, 150, 150);
    }
  }

  ctx.strokeStyle = '#2a3140';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(0, 700); ctx.lineTo(WORLD_W, 700);
  ctx.moveTo(1000, 0); ctx.lineTo(1000, WORLD_H);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(14,116,144,0.35)';
  ctx.lineWidth = 44;
  ctx.beginPath();
  ctx.moveTo(0, 1250); ctx.quadraticCurveTo(950, 820, WORLD_W, 180);
  ctx.stroke();

  ctx.fillStyle = 'rgba(242,244,248,0.45)';
  ctx.font = '700 28px system-ui, sans-serif';
  for (const d of DISTRICTS) ctx.fillText(d.name, d.x + 28, d.y + 44);

  return c.toDataURL('image/png');
}

export function createFakeMap(containerId) {
  const map = L.map(containerId, {
    crs: L.CRS.Simple,
    minZoom: -1.4,
    maxZoom: 1.5,
    maxBoundsViscosity: 0.9,
  });

  const bounds = [[0, 0], [WORLD_H, WORLD_W]];
  L.imageOverlay(renderCityCanvas(), bounds).addTo(map);
  map.fitBounds(bounds);
  map.setMaxBounds([[-120, -120], [WORLD_H + 120, WORLD_W + 120]]);

  return { map, markersLayer: L.layerGroup().addTo(map) };
}

export function generateEnemyPoints(playerClub, count = 6) {
  const enemies = Object.keys(CLUB_PACKS).filter(c => c !== playerClub);
  const picked = [...SPOTS].sort(() => Math.random() - 0.5).slice(0, count);

  return picked.map((s, i) => {
    const club = enemies[Math.floor(Math.random() * enemies.length)];
    const pack = CLUB_PACKS[club];
    return {
      id: `pt-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      title: s.title,
      surface: s.surface,
      x: Math.max(60, Math.min(WORLD_W - 60, s.x + (Math.random() - 0.5) * 90)),
      y: Math.max(60, Math.min(WORLD_H - 60, s.y + (Math.random() - 0.5) * 90)),
      active_club: club,
      active_sticker: pack[Math.floor(Math.random() * pack.length)],
      layers: [],
      expires_at: Date.now() + 1000 * 60 * 10,
    };
  });
}