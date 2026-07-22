// state.mjs — 純邏輯層：不 import three，可 headless 測試
// 座標系：平面圖 (x, y) 左上原點、單位公尺；y = 3D 的 Z 軸

export const GRID = 0.5;
export const DEFAULT_HEIGHT = 1.0;

// 與 v2.4 編輯器 HEIGHT_MAP 一致（單一對照表）
export const HEIGHT_MAP = {
  keiser: 2.3, rack: 2.4, turf: 0.05, platform: 0.12, bench: 0.5,
  storage: 1.8, counter: 1.1, restroom: 2.2, lounge: 0.45, platetree: 1.2,
  barrack: 1.3, plyobox: 0.6, bike: 1.2, multistation: 2.2
};

export function itemHeight(it) {
  return (typeof it.height === 'number' && it.height > 0)
    ? it.height : (HEIGHT_MAP[it.type] || DEFAULT_HEIGHT);
}

// 內建器材庫（label/尺寸為預設，加入後皆可改）
export const CATALOG = [
  { type: 'rack',         label: '深蹲架',    w: 2,   h: 2,   color: '#e57373' },
  { type: 'bench',        label: '臥推椅',    w: 1.5, h: 0.5, color: '#29b6f6' },
  { type: 'plyobox',      label: '跳箱',      w: 1,   h: 1,   color: '#ffa726' },
  { type: 'platetree',    label: '槓片車',    w: 2,   h: 0.5, color: '#546e7a' },
  { type: 'keiser',       label: 'Keiser FT', w: 0.5, h: 2,   color: '#ff9800' },
  { type: 'multistation', label: '多功能站',  w: 0.5, h: 2,   color: '#8e24aa' },
  { type: 'storage',      label: '置物架',    w: 2.5, h: 1,   color: '#8d6e63' },
  { type: 'counter',      label: '櫃檯',      w: 2,   h: 2.5, color: '#607d8b' },
  { type: 'lounge',       label: '休息區',    w: 3,   h: 2,   color: '#9c27b0' },
  { type: 'restroom',     label: '廁所',      w: 2,   h: 2.5, color: '#009688' },
  { type: 'turf',         label: '草皮跑道',  w: 2,   h: 10,  color: '#3f7d3a' },
  { type: 'platform',     label: '舉重台',    w: 2.5, h: 2.5, color: '#b98a4e' },
  { type: 'barrack',      label: '槓鈴架',    w: 2,   h: 0.5, color: '#78909c' },
  { type: 'bike',         label: '飛輪車',    w: 0.6, h: 1.2, color: '#ef5350' },
];

export const snap = v => Math.round(v / GRID) * GRID;

let _nextId = 1;
export const newId = () => Date.now() * 100 + (_nextId++ % 100);

// ---------- 建立 / 序列化 ----------

export function createState(layout = {}) {
  const s = {
    roomW: layout.roomW ?? 7,
    roomL: layout.roomL ?? 16,
    wallH: layout.wallH ?? 2.7,
    openings: Array.isArray(layout.openings) ? structuredClone(layout.openings) : [],
    items: (layout.items ?? []).map(it => ({ rot: 0, ...structuredClone(it) })),
    selectedId: null,
    aisleMin: 1.0,
    undoStack: [], redoStack: [],
  };
  for (const it of s.items) if (it.id == null) it.id = newId();
  return s;
}

export function serialize(s) {
  const out = {
    roomW: s.roomW, roomL: s.roomL,
    items: s.items.map(it => {
      const o = { id: it.id, x: it.x, y: it.y, w: it.w, h: it.h,
        color: it.color, label: it.label, type: it.type, shape: it.shape ?? '' };
      if (typeof it.height === 'number') o.height = it.height;
      if (it.rot) o.rot = it.rot;         // 舊讀者忽略；footprint 已隨旋轉對調
      if (it.model) o.model = it.model;
      return o;
    }),
    savedAt: new Date().toISOString(),
  };
  if (s.wallH !== 2.7) out.wallH = s.wallH;
  if (s.openings.length) out.openings = structuredClone(s.openings);
  return out;
}

// ---------- Undo / Redo ----------

const snapshot = s => JSON.stringify({ roomW: s.roomW, roomL: s.roomL, wallH: s.wallH, items: s.items });

export function pushUndo(s) {
  s.undoStack.push(snapshot(s));
  if (s.undoStack.length > 100) s.undoStack.shift();
  s.redoStack.length = 0;
}

function restore(s, snap) {
  const d = JSON.parse(snap);
  s.roomW = d.roomW; s.roomL = d.roomL; s.wallH = d.wallH; s.items = d.items;
  if (!s.items.some(it => it.id === s.selectedId)) s.selectedId = null;
}

export function undo(s) {
  if (!s.undoStack.length) return false;
  s.redoStack.push(snapshot(s));
  restore(s, s.undoStack.pop());
  return true;
}

export function redo(s) {
  if (!s.redoStack.length) return false;
  s.undoStack.push(snapshot(s));
  restore(s, s.redoStack.pop());
  return true;
}

// ---------- 物件操作（呼叫端負責在「操作前」pushUndo） ----------

export function clampItem(s, it) {
  it.w = Math.min(it.w, s.roomW);
  it.h = Math.min(it.h, s.roomL);
  it.x = Math.max(0, Math.min(it.x, s.roomW - it.w));
  it.y = Math.max(0, Math.min(it.y, s.roomL - it.h));
  return it;
}

export function addItem(s, def, x = null, y = null) {
  const it = {
    id: newId(), rot: 0, shape: def.shape ?? '',
    type: def.type ?? 'custom', label: def.label ?? '器材',
    w: def.w ?? 1, h: def.h ?? 1, color: def.color ?? '#90a4ae',
    x: snap(x ?? (s.roomW - (def.w ?? 1)) / 2),
    y: snap(y ?? (s.roomL - (def.h ?? 1)) / 2),
  };
  if (typeof def.height === 'number' && def.height > 0) it.height = def.height;
  if (def.model) it.model = def.model;
  clampItem(s, it);
  s.items.push(it);
  s.selectedId = it.id;
  return it;
}

export const getItem = (s, id) => s.items.find(it => it.id === id) ?? null;

export function moveItem(s, id, x, y) {
  const it = getItem(s, id); if (!it) return null;
  it.x = snap(x); it.y = snap(y);
  return clampItem(s, it);
}

export function rotateItem(s, id) {
  const it = getItem(s, id); if (!it) return null;
  [it.w, it.h] = [it.h, it.w];               // v2.4 同義：對調 footprint
  it.rot = ((it.rot ?? 0) + 90) % 360;       // 模型朝向
  return clampItem(s, it);
}

export function duplicateItem(s, id) {
  const src = getItem(s, id); if (!src) return null;
  const copy = structuredClone(src);
  copy.id = newId();
  copy.x = snap(src.x + GRID); copy.y = snap(src.y + GRID);
  clampItem(s, copy);
  s.items.push(copy);
  s.selectedId = copy.id;
  return copy;
}

export function deleteItem(s, id) {
  const i = s.items.findIndex(it => it.id === id);
  if (i < 0) return false;
  s.items.splice(i, 1);
  if (s.selectedId === id) s.selectedId = null;
  return true;
}

export function updateItem(s, id, patch) {
  const it = getItem(s, id); if (!it) return null;
  Object.assign(it, patch);
  return clampItem(s, it);
}

export function setRoom(s, w, l) {
  s.roomW = Math.max(2, Math.min(100, w));
  s.roomL = Math.max(2, Math.min(100, l));
  for (const it of s.items) clampItem(s, it);
}

// ---------- 走道過窄警示 ----------
// 兩兩器材：0 < 縫隙 < aisleMin 且另軸投影重疊 → 警示矩形（平面座標）

export function aisleWarnings(s) {
  const min = s.aisleMin;
  if (!min || min <= 0) return [];
  const out = [];
  const its = s.items;
  for (let i = 0; i < its.length; i++) {
    for (let j = i + 1; j < its.length; j++) {
      const A = its[i], B = its[j];
      // 水平縫（X 向）
      const [L, R] = A.x <= B.x ? [A, B] : [B, A];
      const gx = R.x - (L.x + L.w);
      const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
      if (gx > 0.001 && gx < min - 0.001 && oy > 0.001) {
        out.push({ x: L.x + L.w, y: Math.max(A.y, B.y), w: gx, h: oy });
      }
      // 垂直縫（Y 向）
      const [T, D] = A.y <= B.y ? [A, B] : [B, A];
      const gy = D.y - (T.y + T.h);
      const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
      if (gy > 0.001 && gy < min - 0.001 && ox > 0.001) {
        out.push({ x: Math.max(A.x, B.x), y: T.y + T.h, w: ox, h: gy });
      }
    }
  }
  return out;
}
