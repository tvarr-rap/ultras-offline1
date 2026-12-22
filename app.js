import { CLUB_COLORS, CLUB_PACKS, createFakeMap, generateEnemyPoints } from './fake_map.js';
import { mountSticker3DPicker, startSlap3D, stickerFallbackUrl } from './slap3d.js';

const L = window.L;
const SAVE_KEY = 'ultras_offline_v1';
const CATALOG = Object.values(CLUB_PACKS).flat();

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();

function defaultState() {
  const club = 'sbg';
  const inv = Object.fromEntries(CATALOG.map(k => [k, 2]));
  return {
    player: {
      name: tg?.initDataUnsafe?.user?.username || 'local_player',
      club,
      score: 0,
      glue: 5,
      paint: 3,
      heat: 0,
    },
    selectedSticker: 'sbg1',
    inventory: inv,
    points: generateEnemyPoints(club, 6),
    logs: [],
  };
}

let state = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') || defaultState();
state.player.paint ??= 3;

function save() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

const fakeMap = createFakeMap('map');
let cleanup3D = null;
let cleanupPicker = null;
let activePoint = null;

function renderHud() {
  const p = state.player;
  document.getElementById('userInfo').textContent = `${p.name} [${p.club.toUpperCase()}]`;
  document.getElementById('scoreEl').textContent = p.score;
  document.getElementById('glueEl').textContent = p.glue;
  document.getElementById('paintEl').textContent = p.paint ?? 0;
  document.getElementById('heatEl').textContent = p.heat;
}

function renderInventory() {
  const grid = document.getElementById('invGrid');
  grid.innerHTML = '';

  for (const code of CATALOG) {
    const qty = state.inventory[code] || 0;
    const card = document.createElement('div');
    card.className = 'card' + (state.selectedSticker === code ? ' selected' : '');

    const img = document.createElement('img');
    img.src = `./stickers/${code}.png`;
    img.alt = code;
    img.onerror = () => {
      img.onerror = null;
      img.src = stickerFallbackUrl(code);
    };

    const label = document.createElement('div');
    label.textContent = `${code} ×${qty}`;

    card.append(img, label);
    card.onclick = () => {
      state.selectedSticker = code;
      save();
      renderInventory();
    };
    grid.appendChild(card);
  }

  const opts = CATALOG.map(c => `<option value="${c}">${c} (${state.inventory[c] || 0})</option>`).join('');
  document.getElementById('offerSelect').innerHTML = opts;
  document.getElementById('wantSelect').innerHTML = opts;
}

function openSpotSheet(point) {
  activePoint = point;
  document.getElementById('spotTitle').textContent = point.title;
  document.getElementById('spotMeta').textContent =
    `${point.surface} · слой: ${point.active_club.toUpperCase()} (${point.active_sticker}) · слоёв: ${point.layers.length}`;
  document.getElementById('spotSheet').classList.remove('hidden');
}

function closeSpotSheet() {
  activePoint = null;
  document.getElementById('spotSheet').classList.add('hidden');
}

function renderPoints() {
  const now = Date.now();
  state.points = state.points.filter(p => p.expires_at > now);
  const enemies = state.points.filter(p => p.active_club !== state.player.club).length;
  if (enemies < 4) {
    state.points.push(...generateEnemyPoints(state.player.club, 4 - enemies));
  }
  save();

  fakeMap.markersLayer.clearLayers();
  for (const p of state.points) {
    const color = CLUB_COLORS[p.active_club] || '#94a3b8';
    const fallback = stickerFallbackUrl(p.active_sticker);
    const icon = L.divIcon({
      className: '',
      html: `
        <div style="position:relative;width:48px;height:48px;">
          <img
            src="./stickers/${p.active_sticker}.png"
            onerror="this.onerror=null;this.src='${fallback}';"
            style="width:48px;height:48px;border-radius:8px;border:3px solid ${color};object-fit:cover;"
          />
          <span style="position:absolute;bottom:-6px;right:-6px;background:#0c0d10;color:${color};font-size:10px;font-weight:800;padding:1px 4px;border-radius:4px;border:1px solid ${color};">${p.active_club.toUpperCase()}</span>
        </div>`,
    });
    const m = L.marker([p.y, p.x], { icon }).addTo(fakeMap.markersLayer);
    m.on('click', () => openSpotSheet(p));
  }
}

function launch3DAction(point, code, initialMode = 'slap') {
  if (initialMode === 'slap') {
    if (point.active_club === state.player.club) return alert('Тут уже твой стикер.');
    if ((state.inventory[code] || 0) < 1) return alert('Нет выбранного стикера в альбоме.');
    if (state.player.glue < 1) return alert('Кончился клей.');
  }

  const modal = document.getElementById('slapModal');
  const canvas = document.getElementById('slapCanvas');
  modal.classList.remove('hidden');

  const clubColor = CLUB_COLORS[state.player.club] || '#38bdf8';

  cleanup3D = startSlap3D({
    canvas,
    surface: point.surface,
    targetSticker: point.active_sticker,
    newSticker: code,
    initialMode,
    clubColor,
    canSpray: (state.player.paint || 0) > 0,
    onComplete: ({ coverage, heatGain }) => {
      cleanup3D?.(); cleanup3D = null;
      modal.classList.add('hidden');

      state.inventory[code] -= 1;
      point.layers.push({ sticker: point.active_sticker, club: point.active_club, action: 'over' });
      point.active_sticker = code;
      point.active_club = state.player.club;
      state.player.glue -= 1;
      state.player.heat = Math.min(100, state.player.heat + heatGain);
      state.player.score += Math.max(10, Math.round(coverage * 100));
      state.logs.unshift(`Перебил «${point.title}» на ${code} (+${Math.round(coverage * 100)} pts)`);

      save(); renderHud(); renderInventory(); renderPoints(); renderLogs();
      openSpotSheet(point);
    },
    onRipped: ({ rippedPct }) => {
      cleanup3D?.(); cleanup3D = null;
      modal.classList.add('hidden');

      point.layers.push({ sticker: point.active_sticker, club: point.active_club, action: 'ripped' });
      point.active_club = 'neutral';
      const bonus = Math.round(rippedPct * 0.5);
      state.player.score += bonus;
      state.logs.unshift(`Содрал ключом «${point.title}» (${rippedPct}%, +${bonus} pts)`);

      save(); renderHud(); renderPoints(); renderLogs();
      openSpotSheet(point);
    },
    onTagged: ({ sprayPct }) => {
      cleanup3D?.(); cleanup3D = null;
      modal.classList.add('hidden');

      state.player.paint = Math.max(0, (state.player.paint || 0) - 1);
      point.layers.push({ sticker: point.active_sticker, club: point.active_club, action: 'tagged' });
      point.active_club = state.player.club;
      const pts = Math.max(15, Math.round(sprayPct * 0.9));
      state.player.score += pts;
      state.logs.unshift(`Затегал «${point.title}» (${sprayPct}%, +${pts} pts)`);

      save(); renderHud(); renderPoints(); renderLogs();
      openSpotSheet(point);
    },
    onBusted: () => {
      cleanup3D?.(); cleanup3D = null;
      modal.classList.add('hidden');
      closeSpotSheet();

      localStorage.removeItem(SAVE_KEY);
      state = defaultState();
      save();

      renderHud(); renderInventory(); renderPoints(); renderLogs();
      document.getElementById('bustModal').classList.remove('hidden');
    },
  });
}

function openSticker3DPicker(point) {
  const modal = document.getElementById('pickerModal');
  const grid = document.getElementById('pickerGrid');
  cleanupPicker?.();
  modal.classList.remove('hidden');

  cleanupPicker = mountSticker3DPicker(grid, CATALOG, state.inventory, state.selectedSticker, code => {
    state.selectedSticker = code;
    save();
    renderInventory();
    cleanupPicker?.(); cleanupPicker = null;
    modal.classList.add('hidden');
    launch3DAction(point, code, 'slap');
  });
}

function openInspectModal(point) {
  const modal = document.getElementById('inspectModal');
  const body = document.getElementById('inspectBody');
  document.getElementById('inspectTitle').textContent = `Спот: ${point.title}`;

  const fallback = stickerFallbackUrl(point.active_sticker);
  const currentHtml = `
    <div class="layer-card">
      <img src="./stickers/${point.active_sticker}.png" onerror="this.onerror=null;this.src='${fallback}';" />
      <div>
        <div><strong>Текущий слой:</strong> ${point.active_sticker} (${point.active_club.toUpperCase()})</div>
        <div class="spot-meta">Поверхность: ${point.surface}</div>
      </div>
    </div>`;

  const historyHtml = point.layers.length
    ? point.layers.slice().reverse().map((l, idx) => {
        const fb = stickerFallbackUrl(l.sticker);
        const tag = l.action === 'ripped' ? 'содрано ключом' : (l.action === 'tagged' ? 'затегано' : 'перебито');
        return `
          <div class="layer-card">
            <img src="./stickers/${l.sticker}.png" onerror="this.onerror=null;this.src='${fb}';" />
            <div>
              <div><strong>#${point.layers.length - idx}</strong> · ${l.sticker} (${l.club.toUpperCase()})</div>
              <div class="spot-meta">Статус: ${tag}</div>
            </div>
          </div>`;
      }).join('')
    : '<div class="hint">Слоёв под низом пока нет.</div>';

  body.innerHTML = currentHtml + historyHtml;
  modal.classList.remove('hidden');
}

document.getElementById('spotCloseBtn').onclick = closeSpotSheet;
document.getElementById('spotOverBtn').onclick = () => {
  if (!activePoint) return;
  if (activePoint.active_club === state.player.club) return alert('Тут уже твой стикер.');
  if (state.player.glue < 1) return alert('Кончился клей.');
  openSticker3DPicker(activePoint);
};
document.getElementById('spotRipBtn').onclick = () => {
  if (activePoint) launch3DAction(activePoint, state.selectedSticker, 'rip');
};
document.getElementById('spotSprayBtn').onclick = () => {
  if (!activePoint) return;
  if ((state.player.paint || 0) < 1) return alert('Кончился баллон краски.');
  launch3DAction(activePoint, state.selectedSticker, 'spray');
};
document.getElementById('spotInspectBtn').onclick = () => {
  if (activePoint) openInspectModal(activePoint);
};

document.getElementById('pickerCloseBtn').onclick = () => {
  cleanupPicker?.(); cleanupPicker = null;
  document.getElementById('pickerModal').classList.add('hidden');
};
document.getElementById('inspectCloseBtn').onclick = () => {
  document.getElementById('inspectModal').classList.add('hidden');
};

function renderLogs() {
  document.getElementById('tradeLog').innerHTML = state.logs
    .slice(0, 20)
    .map(l => `<div class="log-row">${l}</div>`)
    .join('');
}

document.getElementById('swapBtn').onclick = () => {
  const offer = document.getElementById('offerSelect').value;
  const want = document.getElementById('wantSelect').value;
  if (offer === want) return alert('Выбери разные стикеры.');
  if ((state.inventory[offer] || 0) < 1) return alert('Нет стикера для обмена.');
  state.inventory[offer] -= 1;
  state.inventory[want] = (state.inventory[want] || 0) + 1;
  state.logs.unshift(`Обменял ${offer} → ${want}`);
  save(); renderInventory(); renderLogs();
};

document.getElementById('respawnBtn').onclick = () => {
  state.points = generateEnemyPoints(state.player.club, 6);
  state.player.glue = Math.max(state.player.glue, 3);
  state.player.paint = Math.max(state.player.paint || 0, 2);
  closeSpotSheet();
  save(); renderPoints(); renderHud();
};

document.getElementById('resetSaveBtn').onclick = () => {
  localStorage.removeItem(SAVE_KEY);
  state = defaultState();
  closeSpotSheet();
  save(); renderHud(); renderInventory(); renderPoints(); renderLogs();
};

document.getElementById('slapCancelBtn').onclick = () => {
  cleanup3D?.(); cleanup3D = null;
  document.getElementById('slapModal').classList.add('hidden');
};

document.getElementById('bustRestartBtn').onclick = () => {
  document.getElementById('bustModal').classList.add('hidden');
};

document.querySelectorAll('.tabs button[data-tab]').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tabs button[data-tab]').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    if (btn.dataset.tab === 'map') fakeMap.map.invalidateSize();
  };
});

renderHud();
renderInventory();
renderPoints();
renderLogs();