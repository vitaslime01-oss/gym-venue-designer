// state.test.mjs — 純邏輯層測試（node --test）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, serialize, addItem, getItem, moveItem, rotateItem,
  duplicateItem, deleteItem, updateItem, setRoom, pushUndo, undo, redo,
  aisleWarnings, snap, GRID, itemHeight, HEIGHT_MAP,
} from '../src/state.mjs';

const base = () => createState({ roomW: 7, roomL: 16, items: [] });

test('snap 吸附 0.5m 網格', () => {
  assert.equal(snap(1.24), 1.0);
  assert.equal(snap(1.26), 1.5);
  assert.equal(snap(0), 0);
  assert.equal(GRID, 0.5);
});

test('createState 預設值與舊檔相容', () => {
  const s = createState({ roomW: 7, roomL: 16, items: [{ x: 1, y: 2, w: 2, h: 2, type: 'rack' }] });
  assert.equal(s.wallH, 2.7);
  assert.equal(s.items[0].rot, 0);
  assert.ok(s.items[0].id != null);
});

test('addItem 置中、吸附、選取', () => {
  const s = base();
  const it = addItem(s, { type: 'rack', label: '深蹲架', w: 2, h: 2, color: '#e57373' });
  assert.equal(it.x, 2.5);   // (7-2)/2 = 2.5
  assert.equal(it.y, 7);     // (16-2)/2 = 7
  assert.equal(s.selectedId, it.id);
  assert.equal(s.items.length, 1);
});

test('moveItem 吸附 + 出界 clamp', () => {
  const s = base();
  const it = addItem(s, { w: 2, h: 2 });
  moveItem(s, it.id, 1.24, 3.3);
  assert.equal(it.x, 1);
  assert.equal(it.y, 3.5);
  moveItem(s, it.id, 99, -5);
  assert.equal(it.x, 5);     // 7-2
  assert.equal(it.y, 0);
});

test('rotateItem 對調 w/h 並累加 rot', () => {
  const s = base();
  const it = addItem(s, { w: 2, h: 0.5 });
  rotateItem(s, it.id);
  assert.equal(it.w, 0.5);
  assert.equal(it.h, 2);
  assert.equal(it.rot, 90);
  rotateItem(s, it.id); rotateItem(s, it.id); rotateItem(s, it.id);
  assert.equal(it.rot, 0);
  assert.equal(it.w, 2);
});

test('rotate 後出界要 clamp 回房內', () => {
  const s = base();
  const it = addItem(s, { w: 6, h: 1 });
  moveItem(s, it.id, 0.5, 15);     // 貼底
  rotateItem(s, it.id);            // 變 1×6，y=15 會出界
  assert.ok(it.y + it.h <= s.roomL);
});

test('duplicateItem 偏移一格且成為選取', () => {
  const s = base();
  const a = addItem(s, { w: 1, h: 1 });
  moveItem(s, a.id, 1, 1);
  const b = duplicateItem(s, a.id);
  assert.equal(b.x, 1.5);
  assert.equal(b.y, 1.5);
  assert.notEqual(a.id, b.id);
  assert.equal(s.selectedId, b.id);
  assert.equal(s.items.length, 2);
});

test('deleteItem 移除並清選取', () => {
  const s = base();
  const it = addItem(s, { w: 1, h: 1 });
  assert.ok(deleteItem(s, it.id));
  assert.equal(s.items.length, 0);
  assert.equal(s.selectedId, null);
  assert.equal(deleteItem(s, 99999), false);
});

test('setRoom 縮小房間會把物件 clamp 進來', () => {
  const s = base();
  const it = addItem(s, { w: 2, h: 2 });
  moveItem(s, it.id, 5, 14);
  setRoom(s, 4, 6);
  assert.ok(it.x + it.w <= 4);
  assert.ok(it.y + it.h <= 6);
});

test('undo/redo 快照制', () => {
  const s = base();
  pushUndo(s);
  const it = addItem(s, { w: 1, h: 1 }); // 置中 → x=3, y=7.5
  pushUndo(s);
  moveItem(s, it.id, 1, 1);
  assert.equal(getItem(s, it.id).x, 1);
  undo(s);
  assert.equal(s.items[0].x, 3);             // 回到 move 前（置中位）
  undo(s);
  assert.equal(s.items.length, 0);           // 回到 add 前
  redo(s);
  assert.equal(s.items.length, 1);
  redo(s);
  assert.equal(s.items[0].x, 1);
});

test('undo 後刪掉的選取要清空', () => {
  const s = base();
  pushUndo(s);
  addItem(s, { w: 1, h: 1 });
  undo(s);
  assert.equal(s.selectedId, null);
});

test('serialize roundtrip 相容 v2.4 欄位', () => {
  const s = createState({
    roomW: 7, roomL: 16,
    items: [{ id: 5, x: 5, y: 4, w: 2, h: 2, color: '#e57373', label: '深蹲架', type: 'rack', shape: '' }],
  });
  const out = serialize(s);
  assert.equal(out.roomW, 7);
  assert.deepEqual(
    Object.keys(out.items[0]).sort(),
    ['color', 'h', 'id', 'label', 'shape', 'type', 'w', 'x', 'y'].sort(),
  ); // 沒動過的物件不長出新欄位
  const s2 = createState(out);
  assert.equal(s2.items[0].x, 5);
  assert.equal(s2.items[0].label, '深蹲架');
});

test('serialize 保留 rot/model/height/wallH', () => {
  const s = base();
  s.wallH = 3.2;
  const it = addItem(s, { w: 2, h: 1, height: 1.5, model: 'rack-a.glb' });
  rotateItem(s, it.id);
  const out = serialize(s);
  assert.equal(out.wallH, 3.2);
  assert.equal(out.items[0].rot, 90);
  assert.equal(out.items[0].model, 'rack-a.glb');
  assert.equal(out.items[0].height, 1.5);
});

test('itemHeight：自訂 > type 對照 > 預設', () => {
  assert.equal(itemHeight({ type: 'rack' }), HEIGHT_MAP.rack);
  assert.equal(itemHeight({ type: 'rack', height: 9 }), 9);
  assert.equal(itemHeight({ type: 'unknown-x' }), 1.0);
});

test('aisleWarnings：水平窄縫', () => {
  const s = base();
  const a = addItem(s, { w: 2, h: 2 }); moveItem(s, a.id, 0, 0);
  const b = addItem(s, { w: 2, h: 2 }); moveItem(s, b.id, 2.5, 1);
  const warns = aisleWarnings(s);       // 縫 0.5 < 1.0、Y 重疊 1
  assert.equal(warns.length, 1);
  assert.equal(warns[0].x, 2);
  assert.equal(warns[0].w, 0.5);
  assert.equal(warns[0].h, 1);
});

test('aisleWarnings：縫夠寬或無重疊不警示、門檻 0 = 關', () => {
  const s = base();
  const a = addItem(s, { w: 2, h: 2 }); moveItem(s, a.id, 0, 0);
  const b = addItem(s, { w: 2, h: 2 }); moveItem(s, b.id, 3.5, 0); // 縫 1.5
  assert.equal(aisleWarnings(s).length, 0);
  moveItem(s, b.id, 2.5, 10);  // 窄縫但 Y 不重疊
  assert.equal(aisleWarnings(s).length, 0);
  moveItem(s, b.id, 2.5, 1);
  s.aisleMin = 0;
  assert.equal(aisleWarnings(s).length, 0);
});

test('aisleWarnings：垂直窄縫', () => {
  const s = base();
  const a = addItem(s, { w: 2, h: 2 }); moveItem(s, a.id, 0, 0);
  const b = addItem(s, { w: 2, h: 2 }); moveItem(s, b.id, 1, 2.5);
  const warns = aisleWarnings(s);
  assert.equal(warns.length, 1);
  assert.equal(warns[0].y, 2);
  assert.equal(warns[0].h, 0.5);
});

test('updateItem patch 後仍 clamp', () => {
  const s = base();
  const it = addItem(s, { w: 1, h: 1 });
  moveItem(s, it.id, 6, 15);
  updateItem(s, it.id, { w: 3, h: 3 });
  assert.ok(it.x + it.w <= s.roomW);
  assert.ok(it.y + it.h <= s.roomL);
});
