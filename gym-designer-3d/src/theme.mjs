// theme.mjs — 深/淺色主題單一真相
// 純資料 + 純函式為主；碰 DOM/localStorage 的一律包在函式裡（模組載入時不碰），
// 因此可直接在 node --test 下 import。
export const THEME_KEY = 'gym3d_theme_v1';
export const DEFAULT_THEME = 'dark';
export const THEME_NAMES = ['dark', 'light'];

export const THEMES = {
  dark: {
    name: 'dark',
    scene: {
      bg: 0x14171c,
      floor: 0x23262c,
      ground: 0x0e1116,
      gridMain: 0x30353d,
      gridSub: 0x22262d,
      wall: 0x3a4048,
      edge: 0x59616d,
      warn: 0xe53935,
      warnOpacity: 0.32,
      selection: 0xd7e04b,
    },
    lights: {
      hemiSky: 0xbfd6ff, hemiGround: 0x2a2620, hemiInt: 0.6,
      keyColor: 0xfff2dc, keyInt: 2.0,
      fillColor: 0x88a0ff, fillInt: 0.45,
    },
    label: { bg: 'rgba(14,16,20,.82)', text: '#eef1f6' },
    minimap: { room: '#1b1f26', stroke: '#59616d', selection: '#d7e04b' },
  },
  light: {
    name: 'light',
    scene: {
      bg: 0xe9edf3,
      floor: 0xe4e7ec,
      ground: 0xd3d8e0,
      gridMain: 0xb4bcc8,
      gridSub: 0xcdd3dc,
      wall: 0xdadfe6,
      edge: 0x98a1af,
      warn: 0xd32f2f,
      warnOpacity: 0.26,
      // 選取框走 LineBasicMaterial 但仍吃 ACES tone mapping，會被提亮；
      // 故取比 UI 強調色（#4d7c0f）更深的值，實際畫出來才對得起來
      selection: 0x2e4a08,
    },
    lights: {
      // 淺色場景靠環境光鋪底、方向光收斂，避免白地板被打爆成一片死白
      hemiSky: 0xffffff, hemiGround: 0xc6ccd6, hemiInt: 1.05,
      keyColor: 0xfff6e8, keyInt: 1.35,
      fillColor: 0xdce6ff, fillInt: 0.3,
    },
    label: { bg: 'rgba(255,255,255,.9)', text: '#1c2230' },
    minimap: { room: '#eef1f5', stroke: '#98a1af', selection: '#4d7c0f' },
  },
};

/** 任何來路不明的值都收斂成合法主題名 */
export function normalizeTheme(name) {
  return THEME_NAMES.includes(name) ? name : DEFAULT_THEME;
}

export function paletteOf(name) {
  return THEMES[normalizeTheme(name)];
}

export function otherTheme(name) {
  return normalizeTheme(name) === 'dark' ? 'light' : 'dark';
}

/** storage 可注入以便測試；讀不到或壞掉一律退預設 */
export function readStoredTheme(storage = globalThis.localStorage) {
  try { return normalizeTheme(storage?.getItem(THEME_KEY)); } catch { return DEFAULT_THEME; }
}

export function storeTheme(name, storage = globalThis.localStorage) {
  const t = normalizeTheme(name);
  try { storage?.setItem(THEME_KEY, t); } catch { /* 無痕模式等寫不進去，不影響本次切換 */ }
  return t;
}

/** 掛到 <html data-theme>，CSS 變數靠這個切換 */
export function applyDocumentTheme(name, doc = globalThis.document) {
  const t = normalizeTheme(name);
  if (doc?.documentElement) doc.documentElement.dataset.theme = t;
  return t;
}
