// main.mjs — UI 接線：側欄 / 工具列 / 鍵盤 / 存讀檔
import {
  createState, serialize, CATALOG, addItem, getItem, updateItem,
  rotateItem, duplicateItem, deleteItem, setRoom, pushUndo, undo, redo,
} from './state.mjs';
import { initModelMap } from './models.mjs';
import { createEditor } from './editor.mjs';
import { createMinimap } from './minimap.mjs';
import { readStoredTheme, storeTheme, applyDocumentTheme, otherTheme } from './theme.mjs';

const $ = sel => document.querySelector(sel);
const AUTOSAVE_KEY = 'gym3d_autosave_v1';
const CUSTOM_KEY = 'gym3d_customTypes_v1';

// ---------- 啟動載入：現檔優先，失敗退內建預設 ----------
async function loadInitial() {
  try {
    const r = await fetch('../gym-layout.json', { cache: 'no-store' });
    if (r.ok) { $('#src-note').textContent = '資料源：gym-layout.json'; return await r.json(); }
  } catch { /* fallthrough */ }
  $('#src-note').textContent = '資料源：空白新場館（讀不到 gym-layout.json）';
  return { roomW: 7, roomL: 16, items: [] };
}

await initModelMap();
const state = createState(await loadInitial());

// ---------- 主題（深/淺色）----------
// index.html 的 head 已先套過 data-theme 防閃爍，這裡只是取回同一個值
let themeName = applyDocumentTheme(readStoredTheme());

// ---------- editor + minimap ----------
const editor = createEditor($('#viewport'), state, { onEdit: kind => refresh({ room: false }), theme: themeName });
const minimap = createMinimap($('#minimap'), state, (x, y) => editor.focusAt(x, y), themeName);

function autosave() {
  try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(serialize(state))); } catch { }
}

function refresh({ room = false } = {}) {
  editor.sync(room);
  minimap.draw();
  renderSelPanel();
  autosave();
}

// ---------- 房間設定 ----------
$('#room-w').value = state.roomW;
$('#room-l').value = state.roomL;
const applyRoom = () => {
  pushUndo(state);
  setRoom(state, +$('#room-w').value || state.roomW, +$('#room-l').value || state.roomL);
  $('#room-w').value = state.roomW; $('#room-l').value = state.roomL;
  updateAreaNote();
  refresh({ room: true });
};
$('#room-w').addEventListener('change', applyRoom);
$('#room-l').addEventListener('change', applyRoom);

function updateAreaNote() {
  const m2 = state.roomW * state.roomL;
  $('#area-note').textContent = `${m2.toFixed(1)} m²（約 ${(m2 / 3.30579).toFixed(1)} 坪）`;
}
updateAreaNote();

$('#aisle-min').addEventListener('input', e => {
  state.aisleMin = +e.target.value;
  $('#aisle-note').textContent = state.aisleMin > 0 ? `${state.aisleMin.toFixed(1)} m` : '關';
  refresh();
});

// ---------- 器材庫 ----------
function loadCustomTypes() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_KEY)) || []; } catch { return []; }
}
function saveCustomTypes(list) { localStorage.setItem(CUSTOM_KEY, JSON.stringify(list)); }

function renderPalette() {
  const box = $('#palette');
  box.innerHTML = '';
  const mk = (def, removable = false, idx = -1) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<i style="background:${def.color}"></i><span>${def.label}</span><em>${def.w}×${def.h}m</em>`;
    if (removable) {
      const x = document.createElement('b');
      x.textContent = '×'; x.title = '刪除此常用器材';
      x.addEventListener('click', e => {
        e.stopPropagation();
        const list = loadCustomTypes(); list.splice(idx, 1); saveCustomTypes(list); renderPalette();
      });
      card.appendChild(x);
    }
    card.addEventListener('click', () => { pushUndo(state); addItem(state, def); refresh(); });
    box.appendChild(card);
  };
  CATALOG.forEach(def => mk(def));
  loadCustomTypes().forEach((def, i) => mk(def, true, i));
}
renderPalette();

// ---------- 自訂器材 ----------
$('#custom-add').addEventListener('click', () => {
  const def = {
    type: 'custom',
    label: $('#c-label').value.trim() || '自訂器材',
    w: Math.max(0.1, +$('#c-w').value || 1),
    h: Math.max(0.1, +$('#c-h').value || 1),
    height: Math.max(0.05, +$('#c-height').value || 1),
    color: $('#c-color').value,
    shape: $('#c-shape').value,
  };
  if ($('#c-save').checked) { const list = loadCustomTypes(); list.push(def); saveCustomTypes(list); renderPalette(); }
  pushUndo(state);
  addItem(state, def);
  refresh();
});

// ---------- 選取面板 ----------
function renderSelPanel() {
  const it = state.selectedId != null ? getItem(state, state.selectedId) : null;
  $('#sel-panel').style.display = it ? '' : 'none';
  $('#sel-empty').style.display = it ? 'none' : '';
  if (!it) return;
  $('#s-label').value = it.label ?? '';
  $('#s-w').value = it.w; $('#s-h').value = it.h;
  $('#s-color').value = it.color ?? '#90a4ae';
}
const selPatch = () => {
  if (state.selectedId == null) return;
  pushUndo(state);
  updateItem(state, state.selectedId, {
    label: $('#s-label').value,
    w: Math.max(0.1, +$('#s-w').value || 1),
    h: Math.max(0.1, +$('#s-h').value || 1),
    color: $('#s-color').value,
  });
  refresh();
};
['#s-label', '#s-w', '#s-h', '#s-color'].forEach(sel => $(sel).addEventListener('change', selPatch));

const withSel = fn => () => {
  if (state.selectedId == null) return;
  pushUndo(state); fn(state, state.selectedId); refresh();
};
$('#s-rotate').addEventListener('click', withSel(rotateItem));
$('#s-dup').addEventListener('click', withSel(duplicateItem));
$('#s-del').addEventListener('click', withSel(deleteItem));

// ---------- 鍵盤 ----------
window.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (undo(state)) refresh({ room: true }); }
  else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); if (redo(state)) refresh({ room: true }); }
  else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); withSel(duplicateItem)(); }
  else if (e.key.toLowerCase() === 'r') withSel(rotateItem)();
  else if (e.key === 'Delete' || e.key === 'Backspace') withSel(deleteItem)();
  else if (e.key === 'Escape') { state.selectedId = null; refresh(); }
});

// ---------- 檔案 ----------
$('#btn-download').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(serialize(state), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gym-layout.json';
  a.click();
  URL.revokeObjectURL(a.href);
});

$('#file-load').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const layout = JSON.parse(rd.result);
      pushUndo(state);
      const fresh = createState(layout);
      state.roomW = fresh.roomW; state.roomL = fresh.roomL; state.wallH = fresh.wallH;
      state.items = fresh.items; state.selectedId = null;
      $('#room-w').value = state.roomW; $('#room-l').value = state.roomL;
      updateAreaNote();
      refresh({ room: true });
      editor.frameRoom();
      $('#src-note').textContent = `資料源：${f.name}（手動載入）`;
    } catch { alert('JSON 解析失敗'); }
  };
  rd.readAsText(f);
  e.target.value = '';
});

// 還原自動存檔
if (localStorage.getItem(AUTOSAVE_KEY)) $('#btn-restore').style.display = '';
$('#btn-restore').addEventListener('click', () => {
  try {
    const layout = JSON.parse(localStorage.getItem(AUTOSAVE_KEY));
    pushUndo(state);
    const fresh = createState(layout);
    state.roomW = fresh.roomW; state.roomL = fresh.roomL; state.wallH = fresh.wallH;
    state.items = fresh.items; state.selectedId = null;
    $('#room-w').value = state.roomW; $('#room-l').value = state.roomL;
    updateAreaNote();
    refresh({ room: true });
    editor.frameRoom();
    $('#src-note').textContent = '資料源：自動存檔（localStorage）';
  } catch { alert('自動存檔毀損'); }
});

// ---------- 視角 / 顯示 ----------
$('#btn-frame').addEventListener('click', () => editor.frameRoom());
$('#btn-topview').addEventListener('click', () => editor.topView());
let labelsOn = true;
$('#btn-labels').addEventListener('click', e => {
  labelsOn = !labelsOn;
  editor.setLabels(labelsOn);
  e.target.textContent = '標籤：' + (labelsOn ? '開' : '關');
});

// ---------- 深/淺色 ----------
function renderThemeBtn() {
  // 按鈕顯示「按下去會變成什麼」
  $('#btn-theme').textContent = themeName === 'dark' ? '☀️ 淺色' : '🌙 深色';
}
function setTheme(name) {
  themeName = storeTheme(name);
  applyDocumentTheme(themeName);
  editor.setTheme(themeName);
  minimap.setTheme(themeName);
  renderThemeBtn();
}
renderThemeBtn();
$('#btn-theme').addEventListener('click', () => setTheme(otherTheme(themeName)));

// 拖曳鎖：預設鎖定，點擊僅選取；解鎖後才能拖動器材
let dragOn = false;
$('#btn-drag').addEventListener('click', e => {
  dragOn = !dragOn;
  editor.setDragEnabled(dragOn);
  e.target.textContent = dragOn ? '🟢 拖曳：開啟' : '🔒 拖曳：鎖定';
  e.target.classList.toggle('accent', dragOn);
  $('#hint').textContent = dragOn
    ? '點器材 = 選取拖曳 · 點空地 = 轉視角 · R 旋轉 · Ctrl+Z 復原'
    : '點器材 = 選取 · 點空地 = 轉視角 · 滾輪縮放 · 要移動器材先解鎖左上角「拖曳」';
});

// ---------- go ----------
refresh({ room: true });
