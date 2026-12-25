// heads.js: a grid of heads in one picture, a hero a column, a view a row (heads.sh sets window.__heads)
const sw = window.__sw, THREE = await import('three'), { ModelFigure } = await import('/sw3d/model.js'), L = window.__heads, R = sw.renderer; window.__manual = true;
const S = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe6c4, 2.4); S.background = new THREE.Color(0x8fa0b8); S.add(new THREE.HemisphereLight(0xdfe8ff, 0x55604a, 1)); sun.position.set(-30, 46, 40); S.add(sun);
const ids = L.ids === 'all' ? Object.keys(sw.HEROES) : L.ids.split(','), C = Math.min(L.cols || 10, ids.length), V = L.views || [[0.3, 1.25, 0, -0.045, 20]], W = 2000, tw = Math.floor(W / C), th = L.th || Math.floor(tw * 1.12), H = th * V.length * Math.ceil(ids.length / C);
R.setPixelRatio(1); R.setSize(W, H, false); R.setScissorTest(true); R.shadowMap.enabled = false; R.autoClear = true;
const cam = new THREE.PerspectiveCamera(20, tw / th, 0.05, 50), at = new THREE.Vector3(), errs = [], t0 = performance.now();
ids.forEach((id, i) => {
  try {
    const f = new ModelFigure(sw.HEROES[id]); f.plant = 'stand'; f.snap(f.stance); if (f.sign && f.sign.o) f.sign.o.visible = false; S.add(f.root); f.root.position.set(0, 0, 0); f.root.rotation.set(0, 0, 0); f.root.updateMatrixWorld(true); f.setExpr(L.expr || 'calm');
    f.b.head.getWorldPosition(at); at.y += 0.1; const way = new THREE.Vector3(0, 0, 1).applyQuaternion(f.b.head.getWorldQuaternion(new THREE.Quaternion())), yaw = Math.atan2(way.x, way.z);
    V.forEach(([a, far, up, dy, fov], k) => { const x = (i % C) * tw, y = H - (Math.floor(i / C) * V.length + k + 1) * th; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(at.x + Math.sin(a + yaw) * far, at.y + up, at.z + Math.cos(a + yaw) * far); cam.lookAt(at.x, at.y + dy, at.z); R.setViewport(x, y, tw, th); R.setScissor(x, y, tw, th); R.render(S, cam); });
    S.remove(f.root); f.dispose();
  } catch (e) { errs.push(id + ': ' + e.message.slice(0, 120)); }
});
await sw.save(L.name); return JSON.stringify({ heroes: ids.length, secs: +((performance.now() - t0) / 1000).toFixed(1), size: [W, H], errs });
