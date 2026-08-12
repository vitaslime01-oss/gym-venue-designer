// editor.mjs — three.js 場景 + 3D 直接編輯（raycast 選取/拖曳）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildGeometryFigure, makeLabel } from './builders.mjs';
import { getModelFigure } from './models.mjs';
import { itemHeight, moveItem, pushUndo, aisleWarnings } from './state.mjs';
import { paletteOf } from './theme.mjs';

const M = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

// 影響外觀的欄位簽名——變了才重建 figure
const sigOf = it => JSON.stringify([it.w, it.h, it.type, it.color, it.shape, it.height, it.label, it.model, it.rot]);

export function createEditor(container, state, { onEdit, theme = 'dark' }) {
  let pal = paletteOf(theme);

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(pal.scene.bg);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2.02;
  controls.minDistance = 2;
  controls.maxDistance = 80;

  const hemi = new THREE.HemisphereLight(pal.lights.hemiSky, pal.lights.hemiGround, pal.lights.hemiInt);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(pal.lights.keyColor, pal.lights.keyInt);
  key.position.set(10, 14, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1; key.shadow.camera.far = 60;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(pal.lights.fillColor, pal.lights.fillInt);
  fill.position.set(-8, 9, -7);
  scene.add(fill);

  // ---------- room ----------
  let roomGroup = null;
  let floorMesh = null;

  function rebuildRoom() {
    if (roomGroup) { scene.remove(roomGroup); }
    roomGroup = new THREE.Group();
    const RW = state.roomW, RL = state.roomL, WH = state.wallH;
    const shadowHalf = Math.max(RW, RL) / 2 + 2;
    key.shadow.camera.left = -shadowHalf; key.shadow.camera.right = shadowHalf;
    key.shadow.camera.top = shadowHalf; key.shadow.camera.bottom = -shadowHalf;
    key.shadow.camera.updateProjectionMatrix();

    floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(RW, RL), M(pal.scene.floor, 0.95));
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    roomGroup.add(floorMesh);

    const grid = new THREE.GridHelper(Math.max(RW, RL), Math.max(RW, RL), pal.scene.gridMain, pal.scene.gridSub);
    grid.scale.set(RW / Math.max(RW, RL), 1, RL / Math.max(RW, RL));
    grid.position.y = 0.01;
    roomGroup.add(grid);

    // 牆用 BoxGeometry 六面材質陣列：頂/底面設 invisible——
    // 底面與地板完全共面會 z-fighting（地板閃爍的元兇）
    const sideMat = new THREE.MeshStandardMaterial({ color: pal.scene.wall, roughness: 0.92, side: THREE.BackSide });
    const hiddenMat = new THREE.MeshBasicMaterial({ visible: false });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(RW, WH, RL),
      [sideMat, sideMat, hiddenMat, hiddenMat, sideMat, sideMat]); // +x,-x,+y(頂),-y(底),+z,-z
    walls.position.y = WH / 2; walls.receiveShadow = true;
    roomGroup.add(walls);
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(RW, WH, RL)),
      new THREE.LineBasicMaterial({ color: pal.scene.edge }));
    edge.position.y = WH / 2; roomGroup.add(edge);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(RW + 40, RL + 40), M(pal.scene.ground, 1));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true;
    roomGroup.add(ground);

    scene.add(roomGroup);
  }

  // ---------- items ----------
  const itemsGroup = new THREE.Group();
  scene.add(itemsGroup);
  const wrappers = new Map(); // id → { group, sig, label }
  let labelsVisible = true;

  const planToWorld = it => ({
    x: it.x + it.w / 2 - state.roomW / 2,
    z: it.y + it.h / 2 - state.roomL / 2,
  });

  function makeFigure(wrap, it) {
    // 先放幾何造型（立即可見），glb 載到後熱替換
    const sig = sigOf(it);
    const geo = buildGeometryFigure(it);
    wrap.group.add(geo);
    wrap.figure = geo;
    getModelFigure(it).then(model => {
      if (!model) return;
      if (wrappers.get(it.id) !== wrap || wrap.sig !== sig) return; // 已過期
      wrap.group.remove(wrap.figure);
      wrap.group.add(model); // rot 已在 models.mjs fit 前套用

      wrap.figure = model;
    });
  }

  function syncItems() {
    const alive = new Set();
    for (const it of state.items) {
      alive.add(it.id);
      let wrap = wrappers.get(it.id);
      const sig = sigOf(it);
      if (!wrap) {
        wrap = { group: new THREE.Group(), sig: null, label: null, figure: null };
        wrap.group.userData.itemId = it.id;
        itemsGroup.add(wrap.group);
        wrappers.set(it.id, wrap);
      }
      if (wrap.sig !== sig) {
        // 標籤 sprite 的 CanvasTexture 要自己 dispose，否則反覆重建（換主題、改名）會累積在 GPU
        if (wrap.label) { wrap.label.material.map?.dispose(); wrap.label.material.dispose(); }
        wrap.group.clear();
        wrap.sig = sig;
        makeFigure(wrap, it);
        wrap.label = makeLabel(it.label || it.type, it.color || '#999', pal.label);
        wrap.label.position.y = itemHeight(it) + 0.45;
        wrap.label.visible = labelsVisible;
        wrap.group.add(wrap.label);
      }
      const p = planToWorld(it);
      wrap.group.position.set(p.x, 0, p.z);
    }
    for (const [id, wrap] of wrappers) {
      if (!alive.has(id)) { itemsGroup.remove(wrap.group); wrappers.delete(id); }
    }
    syncSelection();
  }

  // ---------- selection ----------
  let selBox = null;
  function syncSelection() {
    if (selBox) { scene.remove(selBox); selBox = null; }
    const wrap = state.selectedId != null ? wrappers.get(state.selectedId) : null;
    if (wrap) {
      selBox = new THREE.BoxHelper(wrap.group, pal.scene.selection);
      scene.add(selBox);
    }
  }

  // ---------- aisle warnings ----------
  const warnGroup = new THREE.Group();
  scene.add(warnGroup);
  const warnMat = new THREE.MeshBasicMaterial({
    color: pal.scene.warn, transparent: true, opacity: pal.scene.warnOpacity, depthWrite: false,
  });

  function syncWarnings() {
    warnGroup.clear();
    for (const r of aisleWarnings(state)) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), warnMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(r.x + r.w / 2 - state.roomW / 2, 0.015, r.y + r.h / 2 - state.roomL / 2);
      warnGroup.add(p);
    }
  }

  // ---------- raycast drag ----------
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let drag = null; // { id, offX, offZ, moved }
  let dragEnabled = false; // 預設鎖定：點擊僅選取，需明確開啟才能拖曳

  function ptrFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ptr, camera);
  }

  function hitItem(e) {
    ptrFromEvent(e);
    const hits = ray.intersectObjects(itemsGroup.children, true);
    for (const h of hits) {
      let o = h.object;
      while (o && o.userData.itemId == null) o = o.parent;
      if (o) return { id: o.userData.itemId, point: h.point };
    }
    return null;
  }

  function floorPoint() {
    const v = new THREE.Vector3();
    return ray.ray.intersectPlane(floorPlane, v) ? v : null;
  }

  renderer.domElement.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const hit = hitItem(e);
    if (hit) {
      state.selectedId = hit.id;
      if (dragEnabled) {
        const wrap = wrappers.get(hit.id);
        pushUndo(state);
        drag = {
          id: hit.id, moved: false,
          offX: hit.point.x - wrap.group.position.x,
          offZ: hit.point.z - wrap.group.position.z,
        };
        controls.enabled = false;
        try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* 合成事件無效 pointerId */ }
      }
      onEdit('select');
    } else {
      if (state.selectedId != null) { state.selectedId = null; onEdit('select'); }
    }
  });

  renderer.domElement.addEventListener('pointermove', e => {
    if (!drag) return;
    ptrFromEvent(e);
    const fp = floorPoint();
    if (!fp) return;
    const it = state.items.find(i => i.id === drag.id);
    if (!it) return;
    const nx = fp.x - drag.offX - it.w / 2 + state.roomW / 2;
    const ny = fp.z - drag.offZ - it.h / 2 + state.roomL / 2;
    const before = `${it.x},${it.y}`;
    moveItem(state, drag.id, nx, ny);
    if (`${it.x},${it.y}` !== before) { drag.moved = true; onEdit('move'); }
  });

  const endDrag = () => {
    if (!drag) return;
    if (!drag.moved) state.undoStack.pop(); // 沒真的移動就收回快照
    drag = null;
    controls.enabled = true;
  };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointercancel', endDrag);

  // ---------- camera ----------
  function frameRoom() {
    controls.target.set(0, 0.8, 0);
    camera.position.set(state.roomW * 1.1, Math.max(state.roomW, state.roomL) * 0.62, state.roomL * 0.72);
    controls.update();
  }
  function topView() {
    camera.position.set(0.001, Math.max(state.roomW, state.roomL) * 1.5, 0.001);
    controls.target.set(0, 0, 0);
    controls.update();
  }
  function focusAt(px, py) { // 平面座標 → 視角跳過去
    const wx = px - state.roomW / 2, wz = py - state.roomL / 2;
    const off = camera.position.clone().sub(controls.target);
    controls.target.set(wx, 0.8, wz);
    camera.position.copy(controls.target).add(off);
    controls.update();
  }

  // ---------- loop / resize ----------
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  (function tick() {
    controls.update();
    if (selBox) selBox.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  })();

  // ---------- public ----------
  function sync(structural = true) {
    if (structural) rebuildRoom();
    syncItems();
    syncWarnings();
  }

  rebuildRoom();
  frameRoom();

  // 換主題：光與背景就地改，房間與器材靠 sig 失效重建（標籤底色隨主題）
  function setTheme(name) {
    pal = paletteOf(name);
    scene.background.set(pal.scene.bg);
    hemi.color.set(pal.lights.hemiSky);
    hemi.groundColor.set(pal.lights.hemiGround);
    hemi.intensity = pal.lights.hemiInt;
    key.color.set(pal.lights.keyColor); key.intensity = pal.lights.keyInt;
    fill.color.set(pal.lights.fillColor); fill.intensity = pal.lights.fillInt;
    warnMat.color.set(pal.scene.warn); warnMat.opacity = pal.scene.warnOpacity;
    for (const w of wrappers.values()) w.sig = null;
    sync(true);
  }

  return {
    sync, frameRoom, topView, focusAt, setTheme,
    setLabels(v) { labelsVisible = v; for (const w of wrappers.values()) if (w.label) w.label.visible = v; },
    setDragEnabled(v) { dragEnabled = v; if (!v) endDrag(); },
    setSpin(v) { controls.autoRotate = v; controls.autoRotateSpeed = 0.9; },
  };
}
