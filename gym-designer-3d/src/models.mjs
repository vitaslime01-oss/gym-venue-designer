// models.mjs — glb 模型槽：models/model-map.json 登記 → 載入快取 → fit footprint
// 缺檔 / 載入失敗 → 回傳 null，呼叫端 fallback 幾何造型
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
let modelMap = {};                 // type → 檔名
const cache = new Map();           // 檔名 → Promise<THREE.Group|null>

export async function initModelMap(base = 'models/') {
  try {
    const r = await fetch(base + 'model-map.json', { cache: 'no-store' });
    if (r.ok) modelMap = await r.json();
  } catch { /* 無對照表 = 全走幾何造型 */ }
  return modelMap;
}

function loadGlb(file) {
  if (!cache.has(file)) {
    cache.set(file, new Promise(resolve => {
      loader.load('models/' + file,
        gltf => resolve(gltf.scene),
        undefined,
        () => { console.warn(`[models] 載入失敗，fallback 幾何造型: ${file}`); resolve(null); });
    }));
  }
  return cache.get(file);
}

// item 級 model 欄位優先於 type 級對照
export function modelFileFor(it) {
  return it.model || modelMap[it.type] || null;
}

// 取得已縮放、落地、置中的 clone；無模型回傳 null
export async function getModelFigure(it) {
  const file = modelFileFor(it);
  if (!file) return null;
  const src = await loadGlb(file);
  if (!src) return null;

  const g = src.clone(true);
  // 先依 rot 轉向，再量 bbox 貼合 footprint（順序不能反）
  g.rotation.y = -((it.rot || 0) * Math.PI) / 180;
  g.updateMatrixWorld(true);
  // fit：均勻縮放塞進 footprint（w × d），底貼地、中心對齊
  const box = new THREE.Box3().setFromObject(g);
  const size = new THREE.Vector3(); box.getSize(size);
  if (size.x < 1e-6 || size.z < 1e-6) return null;
  const s = Math.min(it.w / size.x, it.h / size.z);
  g.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(g);
  const c = new THREE.Vector3(); box2.getCenter(c);
  g.position.x -= c.x;
  g.position.z -= c.z;
  g.position.y -= box2.min.y;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}
