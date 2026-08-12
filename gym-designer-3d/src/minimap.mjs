// minimap.mjs — 俯視小地圖：即時同步 + 點擊 view-jump
import { paletteOf } from './theme.mjs';

export function createMinimap(canvas, state, onJump, theme = 'dark') {
  const ctx = canvas.getContext('2d');
  let pal = paletteOf(theme).minimap;

  function draw() {
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const pad = 8;
    const sc = Math.min((W - pad * 2) / state.roomW, (H - pad * 2) / state.roomL);
    const ox = (W - state.roomW * sc) / 2, oy = (H - state.roomL * sc) / 2;

    // 房間
    ctx.fillStyle = pal.room;
    ctx.fillRect(ox, oy, state.roomW * sc, state.roomL * sc);
    ctx.strokeStyle = pal.stroke; ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, state.roomW * sc, state.roomL * sc);

    // 物件
    for (const it of state.items) {
      ctx.fillStyle = it.color || '#888';
      if (it.shape === 'circle') {
        const r = Math.min(it.w, it.h) / 2 * sc;
        ctx.beginPath();
        ctx.arc(ox + (it.x + it.w / 2) * sc, oy + (it.y + it.h / 2) * sc, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(ox + it.x * sc, oy + it.y * sc, it.w * sc, it.h * sc);
      }
      if (it.id === state.selectedId) {
        ctx.strokeStyle = pal.selection; ctx.lineWidth = 2;
        ctx.strokeRect(ox + it.x * sc - 1, oy + it.y * sc - 1, it.w * sc + 2, it.h * sc + 2);
      }
    }
    minimapMeta = { sc, ox, oy };
  }

  let minimapMeta = null;
  canvas.addEventListener('pointerdown', e => {
    if (!minimapMeta) return;
    const rect = canvas.getBoundingClientRect();
    const { sc, ox, oy } = minimapMeta;
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const x = (px - ox) / sc, y = (py - oy) / sc;
    if (x >= 0 && y >= 0 && x <= state.roomW && y <= state.roomL) onJump(x, y);
  });

  return {
    draw,
    setTheme(name) { pal = paletteOf(name).minimap; draw(); },
  };
}
