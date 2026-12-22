const L = window.L;

export const CLUB_COLORS = {
  sbg: '#38bdf8',
  kb: '#ef4444',
  ks: '#3b82f6',
  neutral: '#94a3b8',
};

export const CLUB_PACKS = {
  sbg: ['sbg1', 'sbg2', 'sbg3'],
  kb: ['kb1', 'kb2', 'kb3'],
  ks: ['ks1', 'ks2', 'ks3'],
};

const SURFACES = ['brick_wall', 'bus_stop', 'transformer_box', 'underpass_pillar'];

const SPOTS = [
  { title: 'Стена у выхода с метро', surface: 'brick_wall', x: 240, y: 690 },
  { title: 'Остановка на проспекте', surface: 'bus_stop', x: 520, y: 640 },
  { title: 'Будка у стадиона', surface: 'transformer_box', x: 790, y: 560 },
  { title: 'Опора под мостом', surface: 'underpass_pillar', x: 390, y: 420 },
  { title: 'Арка старого двора', surface: 'brick_wall', x: 660, y: 340 },
  { title: 'Павильон у набережной', surface: 'bus_stop', x: 860, y: 240 },
  { title: 'Забор у депо', surface: 'transformer_box', x: 210, y: 280 },
];

function buildDistrictMapCanvas(width = 1024, height = 1024) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  // Фон района
  ctx.fillStyle = '#0f141c';
  ctx.fillRect(0, 0, width, height);

  // Кварталы
  const blocks = [
    [60, 80, 260, 200], [360, 80, 280, 190], [680, 80, 280, 210],
    [60, 320, 250, 220], [350, 310, 260, 210], [650, 330, 310, 200],
    [60, 580, 290, 240], [390, 570, 250, 230], [680, 570, 280, 250],
    [60, 855, 420, 110], [520, 855, 440, 110],
  ];

  for (const [x, y, w, h] of blocks) {
    ctx.fillStyle = '#18202c';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#253042';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    // Мелкая сетка крыш/дворов
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = x + 28; gx < x + w - 12; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, y + 8);
      ctx.lineTo(gx, y + h - 8);
      ctx.stroke();
    }
  }

  // Магистрали и улицы
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2b3444';
  ctx.lineWidth = 34;

  const roads = [
    [[0, 298], [1024, 308]],
    [[0, 555], [1024, 550]],
    [[0, 835], [1024, 838]],
    [[332, 0], [338, 1024]],
    [[634, 0], [642, 1024]],
  ];

  for (const [a, b] of roads) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }

  // Осевая разметка
  ctx.setLineDash([14, 16]);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.lineWidth = 2;
  for (const [a, b] of roads) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Условный «сектор» / кольцо движа
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(520, 520, 265, 0, Math.PI * 2);
  ctx.stroke();

  // Водяной знак сектора
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('SECTOR // 17', 74, 148);

  return c.toDataURL('image/png');
}

export function createFakeMap(containerId = 'map') {
  const size = 1024;
  const bounds = [[0, 0], [size, size]];

  const map = L.map(containerId, {
    crs: L.CRS.Simple,
    minZoom: -1.5,
    maxZoom: 2,
    zoomSnap: 0.25,
    attributionControl: false,
  });

  const dataUrl = buildDistrictMapCanvas(size, size);
  L.imageOverlay(dataUrl, bounds).addTo(map);
  map.fitBounds(bounds);
  map.setMaxBounds(bounds);

  const markersLayer = L.layerGroup().addTo(map);
  return { map, markersLayer };
}

export function generateEnemyPoints(playerClub, count = 6) {
  const enemyClubs = Object.keys(CLUB_PACKS).filter(c => c !== playerClub);
  const shuffled = [...SPOTS].sort(() => Math.random() - 0.5).slice(0, count);
  const now = Date.now();

  return shuffled.map((spot, idx) => {
    const club = enemyClubs[idx % enemyClubs.length];
    const pack = CLUB_PACKS[club];
    const sticker = pack[Math.floor(Math.random() * pack.length)];
    const jitterX = (Math.random() - 0.5) * 44;
    const jitterY = (Math.random() - 0.5) * 44;

    return {
      id: `pt_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      title: spot.title,
      surface: spot.surface || SURFACES[idx % SURFACES.length],
      x: Math.max(80, Math.min(944, spot.x + jitterX)),
      y: Math.max(80, Math.min(944, spot.y + jitterY)),
      active_club: club,
      active_sticker: sticker,
      layers: [],
      expires_at: now + 1000 * 60 * 60 * 6,
    };
  });
}