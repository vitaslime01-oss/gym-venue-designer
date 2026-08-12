// theme.test.mjs — 主題資料與讀寫的純邏輯測試（node --test，不需 DOM）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  THEMES, THEME_KEY, THEME_NAMES, DEFAULT_THEME,
  normalizeTheme, paletteOf, otherTheme,
  readStoredTheme, storeTheme, applyDocumentTheme,
} from '../src/theme.mjs';

const fakeStorage = (init = {}) => {
  const map = { ...init };
  return {
    getItem: k => (k in map ? map[k] : null),
    setItem: (k, v) => { map[k] = String(v); },
    _map: map,
  };
};

test('normalizeTheme 把來路不明的值收斂成預設', () => {
  assert.equal(normalizeTheme('light'), 'light');
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('LIGHT'), DEFAULT_THEME);
  assert.equal(normalizeTheme(null), DEFAULT_THEME);
  assert.equal(normalizeTheme(undefined), DEFAULT_THEME);
  assert.equal(normalizeTheme('{}'), DEFAULT_THEME);
  assert.equal(DEFAULT_THEME, 'dark'); // 預設維持深色＝原行為不變
});

test('otherTheme 兩主題互為對方', () => {
  assert.equal(otherTheme('dark'), 'light');
  assert.equal(otherTheme('light'), 'dark');
  assert.equal(otherTheme('亂填'), 'light'); // 先收斂成 dark 再取反
});

test('兩個主題的欄位結構完全一致（漏填會被抓到）', () => {
  assert.deepEqual(THEME_NAMES, ['dark', 'light']);
  const shape = obj => Object.entries(obj)
    .map(([k, v]) => (v && typeof v === 'object' ? `${k}:{${Object.keys(v).sort().join(',')}}` : k))
    .sort().join('|');
  assert.equal(shape(THEMES.dark), shape(THEMES.light));
});

test('兩個主題的顏色確實不同（不是複製貼上忘了改）', () => {
  const d = THEMES.dark, l = THEMES.light;
  assert.notEqual(d.scene.bg, l.scene.bg);
  assert.notEqual(d.scene.floor, l.scene.floor);
  assert.notEqual(d.label.bg, l.label.bg);
  assert.notEqual(d.minimap.room, l.minimap.room);
  // 淺色的背景要比深色亮（數值大）——擋住把兩組值寫反
  assert.ok(l.scene.bg > d.scene.bg);
});

test('paletteOf 回傳對應主題，非法值退預設', () => {
  assert.equal(paletteOf('light').name, 'light');
  assert.equal(paletteOf('dark').name, 'dark');
  assert.equal(paletteOf('沒這個').name, DEFAULT_THEME);
});

test('readStoredTheme：讀得到就用、壞值與例外都退預設', () => {
  assert.equal(readStoredTheme(fakeStorage({ [THEME_KEY]: 'light' })), 'light');
  assert.equal(readStoredTheme(fakeStorage({ [THEME_KEY]: 'neon' })), DEFAULT_THEME);
  assert.equal(readStoredTheme(fakeStorage()), DEFAULT_THEME);
  assert.equal(readStoredTheme(undefined), DEFAULT_THEME);
  const throwing = { getItem() { throw new Error('SecurityError'); } };
  assert.equal(readStoredTheme(throwing), DEFAULT_THEME);
});

test('storeTheme：寫入正規化後的值，寫不進去也不炸', () => {
  const s = fakeStorage();
  assert.equal(storeTheme('light', s), 'light');
  assert.equal(s._map[THEME_KEY], 'light');
  assert.equal(storeTheme('胡亂', s), DEFAULT_THEME);
  assert.equal(s._map[THEME_KEY], DEFAULT_THEME);
  const throwing = { setItem() { throw new Error('QuotaExceeded'); } };
  assert.equal(storeTheme('light', throwing), 'light'); // 仍回傳，讓本次切換照樣生效
});

test('applyDocumentTheme 掛上 data-theme，無 document 也不炸', () => {
  const doc = { documentElement: { dataset: {} } };
  assert.equal(applyDocumentTheme('light', doc), 'light');
  assert.equal(doc.documentElement.dataset.theme, 'light');
  assert.equal(applyDocumentTheme('壞值', doc), DEFAULT_THEME);
  assert.equal(doc.documentElement.dataset.theme, DEFAULT_THEME);
  assert.equal(applyDocumentTheme('light', undefined), 'light');
});
