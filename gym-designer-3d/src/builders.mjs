// builders.mjs — 內建幾何造型（glb 缺檔時的 fallback，亦是預設外觀）
// 每個 builder 回傳 Group：footprint 中心為原點、底貼地，w = X 向、d = Z 向
import * as THREE from 'three';
import { itemHeight } from './state.mjs';
import { THEMES } from './theme.mjs';

const M = (c, r = 0.8, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const MAT = {
  steel: M(0x9aa3b0, 0.4, 0.85),
  frameDark: M(0x1f2530, 0.55, 0.5),
  wood: M(0xb98a4e, 0.8),
};

const B = {};

B.rack = (w, d, col) => {
  const g = new THREE.Group(), H = 2.4, t = 0.08;
  const ix = w / 2 - t, iz = d / 2 - t;
  [[-ix, -iz], [ix, -iz], [-ix, iz], [ix, iz]].forEach(([x, z]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(t, H, t), MAT.frameDark);
    p.position.set(x, H / 2, z); g.add(p);
  });
  [-iz, iz].forEach(z => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(ix * 2, t, t), MAT.frameDark);
    b.position.set(0, H - t / 2, z); g.add(b);
  });
  const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, iz * 2, 12), MAT.steel);
  pull.rotation.x = Math.PI / 2; pull.position.set(0, H - 0.06, 0); g.add(pull);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, w + 0.7, 12), MAT.steel);
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.05, -iz + 0.15); g.add(bar);
  [-1, 1].forEach(sgn => {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), M(col, 0.85));
    pl.rotation.z = Math.PI / 2; pl.position.set(sgn * (w / 2 + 0.18), 1.05, -iz + 0.15); g.add(pl);
  });
  return g;
};

B.bench = (w, d, col) => {
  const g = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.09, d * 0.7), M(col, 0.85));
  pad.position.y = 0.42; g.add(pad);
  const legG = new THREE.BoxGeometry(0.06, 0.38, 0.06);
  [[-w * 0.32, -d * 0.18], [w * 0.32, -d * 0.18], [-w * 0.32, d * 0.18], [w * 0.32, d * 0.18]]
    .forEach(([x, z]) => { const l = new THREE.Mesh(legG, MAT.frameDark); l.position.set(x, 0.19, z); g.add(l); });
  return g;
};

B.plyobox = (w, d, col) => {
  const g = new THREE.Group(), H = 0.6;
  const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, H, d * 0.92), M(col, 0.9));
  box.position.y = H / 2; g.add(box);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.05, d * 0.92), M(0xe8e2d2, 0.9));
  top.position.y = H + 0.025; g.add(top);
  return g;
};

B.platetree = (w, d, col) => {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.08, d * 0.9), MAT.frameDark);
  base.position.y = 0.04; g.add(base);
  [-w * 0.25, w * 0.25].forEach(x => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 12), MAT.frameDark);
    post.position.set(x, 0.63, 0); g.add(post);
    [0.35, 0.62, 0.89].forEach((y, i) => {
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.03, 0.16 - i * 0.03, 0.09, 20), M(col, 0.8));
      pl.position.set(x, y, 0); g.add(pl);
    });
  });
  return g;
};

B.keiser = (w, d, col) => {
  const g = new THREE.Group(), H = 2.3;
  const tw = Math.min(w, 0.45);
  [-d / 2 + 0.25, d / 2 - 0.25].forEach(z => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, H, 0.4), M(col, 0.7, 0.15));
    tower.position.set(0, H / 2, z); g.add(tower);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 10), MAT.steel);
    arm.rotation.z = Math.PI / 2; arm.position.set(tw * 0.5, 1.5, z); g.add(arm);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.12, Math.max(d - 0.4, 0.3)), MAT.frameDark);
  beam.position.set(0, H - 0.06, 0); g.add(beam);
  return g;
};

B.multistation = (w, d, col) => {
  const g = new THREE.Group(), H = 2.2;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, 0.5), H, d * 0.9), MAT.frameDark);
  frame.position.y = H / 2; g.add(frame);
  const stack = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, 0.5) * 0.7, 0.9, d * 0.3), M(col, 0.6, 0.3));
  stack.position.set(0, 0.5, 0); g.add(stack);
  return g;
};

B.storage = (w, d, col) => {
  const g = new THREE.Group(), H = 1.8;
  [-w / 2 + 0.04, w / 2 - 0.04].forEach(x => {
    [-d / 2 + 0.04, d / 2 - 0.04].forEach(z => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, H, 0.06), M(col, 0.8));
      p.position.set(x, H / 2, z); g.add(p);
    });
  });
  [0.35, 0.9, 1.45].forEach(y => {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.05, d * 0.96), M(col, 0.85));
    sh.position.y = y; g.add(sh);
  });
  return g;
};

B.counter = (w, d, col) => {
  const g = new THREE.Group(), H = 1.05;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, H, d * 0.55), M(col, 0.85));
  body.position.set(0, H / 2, -d * 0.15); g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.06, d * 0.62), MAT.wood);
  top.position.set(0, H + 0.03, -d * 0.15); g.add(top);
  const mon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.03), M(0x11141a, 0.4, 0.3));
  mon.position.set(0, H + 0.28, -d * 0.15); g.add(mon);
  return g;
};

B.lounge = (w, d, col) => {
  const g = new THREE.Group();
  const sw = w * 0.6, sd = d * 0.42;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.32, sd), M(col, 0.95));
  seat.position.set(-w * 0.15, 0.22, -d * 0.2); g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.4, 0.14), M(col, 0.95));
  back.position.set(-w * 0.15, 0.55, -d * 0.2 - sd / 2 + 0.07); g.add(back);
  [-1, 1].forEach(sgn => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, sd), M(col, 0.95));
    arm.position.set(-w * 0.15 + sgn * (sw / 2 + 0.07), 0.46, -d * 0.2); g.add(arm);
  });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24), MAT.wood);
  table.position.set(w * 0.25, 0.4, d * 0.22); g.add(table);
  const tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 12), MAT.frameDark);
  tleg.position.set(w * 0.25, 0.19, d * 0.22); g.add(tleg);
  return g;
};

B.restroom = (w, d, col) => {
  const g = new THREE.Group(), H = 2.2, t = 0.08;
  const mat = M(col, 0.9);
  const wall = (ww, dd, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, H, dd), mat);
    m.position.set(x, H / 2, z); g.add(m);
  };
  wall(w, t, 0, -d / 2 + t / 2);
  wall(t, d, -w / 2 + t / 2, 0);
  wall(t, d, w / 2 - t / 2, 0);
  wall(w * 0.55, t, -w * 0.225, d / 2 - t / 2); // 前牆右側留門
  return g;
};

B.turf = (w, d, col) => {
  const g = new THREE.Group();
  const mat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), M(col, 0.95));
  mat.position.y = 0.02; g.add(mat);
  const n = Math.max(2, Math.floor(d / 2));
  for (let i = 1; i < n; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.005, 0.05), M(0xe8ecc0, 0.9));
    line.position.set(0, 0.043, -d / 2 + (d / n) * i); g.add(line);
  }
  return g;
};

B.platform = (w, d, col) => {
  const g = new THREE.Group(), H = 0.1;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), M(col, 0.9));
  deck.position.y = H / 2; g.add(deck);
  [-1, 1].forEach(sgn => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(w * 0.25, H + 0.005, d), M(0x2a2d33, 0.95));
    side.position.set(sgn * w * 0.375, H / 2 + 0.002, 0); g.add(side);
  });
  return g;
};

B.barrack = (w, d, col) => { // 槓鈴架：底座 + 直立槓數支
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.1, d * 0.95), M(col, 0.8));
  base.position.y = 0.05; g.add(base);
  const n = Math.max(3, Math.floor(w / 0.35));
  for (let i = 0; i < n; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 10), MAT.steel);
    bar.position.set(-w / 2 + (w / (n + 1)) * (i + 1), 0.67, 0); g.add(bar);
  }
  return g;
};

B.bike = (w, d, col) => { // 飛輪車（示意）
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, 0.25), 0.6, d * 0.75), M(col, 0.7, 0.2));
  frame.position.y = 0.55; g.add(frame);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), MAT.frameDark);
  wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.32, -d * 0.22); g.add(wheel);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.2), MAT.frameDark);
  seat.position.set(0, 0.95, d * 0.22); g.add(seat);
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 10), MAT.steel);
  hb.rotation.z = Math.PI / 2; hb.position.set(0, 1.05, -d * 0.28); g.add(hb);
  return g;
};

B.cylinder = (w, d, col, h) => {
  const g = new THREE.Group();
  const r = Math.min(w, d) / 2 * 0.95;
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), M(col, 0.8));
  c.position.y = h / 2; g.add(c);
  return g;
};

B.fallback = (w, d, col, h) => {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h, d * 0.94), M(col, 0.85));
  b.position.y = h / 2; g.add(b);
  return g;
};

// 幾何造型入口：依 shape/type 分派
export function buildGeometryFigure(it) {
  const col = new THREE.Color(it.color || '#90a4ae');
  const h = itemHeight(it);
  let g;
  if (it.shape === 'circle') g = B.cylinder(it.w, it.h, col, h);
  else if (B[it.type]) g = B[it.type](it.w, it.h, col);
  else g = B.fallback(it.w, it.h, col, h);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// 標籤 sprite
export function makeLabel(text, color, labelPal = THEMES.dark.label) {
  const pad = 14, fs = 40;
  const cv = document.createElement('canvas');
  const cx = cv.getContext('2d');
  cx.font = `600 ${fs}px "Microsoft JhengHei", sans-serif`;
  const w = Math.ceil(cx.measureText(text).width) + pad * 2, h = fs + pad * 1.4;
  cv.width = w; cv.height = h;
  cx.font = `600 ${fs}px "Microsoft JhengHei", sans-serif`;
  cx.fillStyle = labelPal.bg;
  cx.beginPath(); cx.roundRect(0, 0, w, h, 14); cx.fill();
  cx.strokeStyle = color; cx.lineWidth = 4;
  cx.beginPath(); cx.roundRect(2, 2, w - 4, h - 4, 14); cx.stroke();
  cx.fillStyle = labelPal.text; cx.textBaseline = 'middle'; cx.textAlign = 'center';
  cx.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  const sc = 0.010;
  sp.scale.set(w * sc, h * sc, 1);
  return sp;
}
