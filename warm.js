// warm.js (2026-12-24): every shader a fight can need, built while the select screen stands. The first shark, the first
// flame and the first copy of a hero each held the frame while the graphics card built its shader: 0.1 to 0.6 s apiece,
// 2 to 3 s for the animals' skin, 3 s in Rook's ultimate (nine at once). 89 shaders are used in the whole game.
// How: one sample of each thing is made (one a frame), its shaders are sent to be built (the driver does it on threads of
// its own and the page goes on), and once they are ready the sample is drawn for two frames far under the floor, because
// the first draw has work of its own. Then it is thrown away. Nothing here is seen, and a test that drives the game by
// hand never runs it. What is still missing: tools/check/late.sh lists every shader first used in the middle of a fight.
import * as THREE from 'three';
import { KINDS, GEO, mat, mesh } from './energy.js';
import { SHAPES, make } from './shapes.js';
import { SwingTrail, Scuff } from './trail.js';
import { LINK } from './props.js';
import { hide, inkM } from './skinkit.js';
import { Sign } from './sign.js';
import { road, skyWord, shutter } from './disaster.js';
import { biteMats } from './stagekit.js';

const DEEP = -80, AT_ONCE = 5, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Warm {
  // o: { g, scene, fx, renderer, composer, camera, HEROES, figure(hero), copy(hero), samples: [[name, () => object], ...] }
  constructor(o) { Object.assign(this, o); this.todo = this.list(); this.total = this.todo.length; this.waiting = []; this.shown = []; this.done = false; this.failed = []; }

  // what fx and skill functions put into the scene, taken out again before anything has seen it
  caught(fn) {
    const { g, fx, scene } = this, n = scene.children.length, live = fx.live.length, T = g.timers.length, B = (g.bigs || []).length, sh = fx.shake, st = fx.style;
    try { fn(V(0, DEEP, 0), ['#ffffff', '#ffffff', '#888888']); } finally { fx.live.length = live; g.timers.length = T; if (g.bigs) g.bigs.length = B; fx.shake = sh; fx.style = st; for (const L of fx.lights || []) { L.intensity = 0; L.userData.until = 0; } }
    const made = scene.children.slice(n), G = new THREE.Group(); for (const m of made) { scene.remove(m); G.add(m); } return G;
  }

  list() {
    const { fx, g, HEROES } = this, C = ['#ffffff', '#ffffff', '#888888'], one = (geo, m) => new THREE.Mesh(geo, m), box = new THREE.BoxGeometry(1, 1, 1), M4 = new THREE.Matrix4();
    const inst = (m, colour) => { const I = new THREE.InstancedMesh(box, m, 1); I.setMatrixAt(0, M4); if (colour) I.setColorAt(0, new THREE.Color(1, 1, 1)); I.castShadow = I.receiveShadow = true; return I; };
    const L = [
      ['an animal', () => make('palm', C)], ['an object', () => make('iceshard', C)],
      ['many of an object', () => { const G = new THREE.Group(), geo = LINK().geo; for (const m of [hide({ rim: C[0], rimk: 0.4 }), inkM(0.8)]) { const I = new THREE.InstancedMesh(geo, m, 1); I.setMatrixAt(0, M4); G.add(I); } return G; }],
      ['energy', () => { const G = new THREE.Group(); for (const k of KINDS) G.add(mesh(GEO.quad(), mat(k, C))); return G; }],
      ['energy, one side', () => { const G = new THREE.Group(); for (const k of ['flame', 'water', 'strand', 'twist']) for (const side of [THREE.FrontSide, THREE.BackSide]) G.add(mesh(GEO.quad(), mat(k, C, { side }))); return G; }],
      ['a whirlwind of fire', () => make('tornado', Object.assign(['#ff8030', '#ffd080', '#802000'], { hero: { style: 'fire' } }))],
      ['effects', () => this.caught(() => fx.warm())],
      ['effects 2', () => this.caught((p, c) => { const q = V(1, DEEP + 1, 0); fx.decal(p, 1, 0x1a1410, 1); fx.crack(p, 1, 1); fx.mark(p, 1, c[0], 1); fx.line(p, q, c[0], 0.1, 1); fx.bolt(p, q, c[0], 1); fx.tether(c[0], 0.1, 1, 0.2).set?.(p, q); fx.rays(p, 1, 1); fx.orb(c[0], 0.3); fx.cutLine(p, q, 1); fx.bladeArc(p, V(0, 1, 0), 2, 1); fx.frost(p, V(1, 0, 0)); })],
      ['what heroes carry', () => { const G = new THREE.Group(); for (const id of ['kael', 'rue', 'maren', 'coda', 'ume', 'isa', 'tessa', 'vega', 'elixa', 'pyra', 'lux']) if (HEROES[id]) new Sign(HEROES[id], { b: {}, root: G }, fx); return G; }],
      ['a word in the sky', () => new THREE.Mesh(GEO.quad(), skyWord())],
      ['a lamp going out', () => new THREE.Mesh(GEO.quad(), shutter())],
      ['a road', () => this.caught(() => road(this.g, [V(0, DEEP, 0), V(1, DEEP, 1), V(2, DEEP + 1, 2)], 1, 1))],
      ['a wall that melts away and grows back', () => { const { skin, ink, shade } = biteMats(), geo = box.clone(), n = geo.attributes.position.count, G = new THREE.Group(), a = one(geo, skin); for (const [k, v] of [['color', 1], ['aOut', 0]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(v), 3)); a.receiveShadow = true; a.customDepthMaterial = shade; G.add(a, one(geo, ink)); return G; }],      // the first block to vanish in a town held the frame for 0.1 s
      ['trails', () => { const box2 = { add: () => {} }, a = new SwingTrail(box2, C), b = new Scuff(box2), G = new THREE.Group(); a.m.visible = b.m.visible = true; G.add(a.m, b.m); return G; }],
      ['plain', () => { const G = new THREE.Group(); G.add(one(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshToonMaterial()), one(box, new THREE.MeshStandardMaterial({ transparent: true })), one(box, new THREE.MeshBasicMaterial({ fog: false })), one(box, new THREE.MeshBasicMaterial({ side: THREE.BackSide })), one(box, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true })), inst(new THREE.MeshStandardMaterial({ flatShading: true })), inst(new THREE.MeshStandardMaterial({ flatShading: true }), true), inst(new THREE.MeshBasicMaterial({ side: THREE.BackSide }))); const cv = document.createElement('canvas'); cv.width = cv.height = 4; for (const fog of [true, false]) G.add(one(box, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide, fog }))); const slab = inst(new THREE.MeshStandardMaterial({ flatShading: true, vertexColors: true })); slab.geometry = GEO.rock(0); G.add(slab); return G; }],
    ];
    for (const id of ['noct', 'vesper', 'moro', 'convergence', 'kael', 'fenn', 'aldric', 'sable']) if (HEROES[id])      // these eight have between them every material a copy of any hero is made of (Rue copies whoever stands across from her)
      L.push(['a copy of ' + id, () => this.copy(HEROES[id]).root]);
    for (const s of this.samples || []) L.push(s);
    for (const id of ['aldric', 'mako', 'fenn', 'kova', 'pell', 'sable', 'dyna', 'kael']) if (HEROES[id]) L.push([id, () => this.figure(HEROES[id]).root]);
    for (const s of SHAPES) L.push(['the ' + s, () => make(s, C)]);      // the rest of the things a skill throws: their models are built here too, not in the fight
    return L;
  }

  ready(m) { const P = this.renderer.properties.get(m).programs; if (!P) return true; for (const p of P.values()) if (!p.isReady()) return false; return true; }
  // once a frame, from the game's own loop
  step() {
    if (this.done) return;
    for (const s of [...this.shown]) if (--s.frames <= 0) { this.scene.remove(s.root); this.shown.splice(this.shown.indexOf(s), 1); }
    for (const s of [...this.waiting]) { for (const m of s.mats) if (this.ready(m)) s.mats.delete(m); else break; if (!s.mats.size) { this.waiting.splice(this.waiting.indexOf(s), 1); s.frames = 3; this.scene.add(s.root); this.shown.push(s); break; } }      // one a frame is shown for the first time
    if (this.todo.length && this.waiting.length < AT_ONCE) {
      const [name, build] = this.todo.shift(), R = this.renderer;
      try {
        const root = new THREE.Group(); root.add(build()); root.position.y = DEEP; root.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; });
        const was = R.getRenderTarget(); R.setRenderTarget(this.composer.renderTarget1); const mats = R.compile(root, this.camera, this.scene); R.setRenderTarget(was); this.waiting.push({ name, root, mats });
      } catch (e) { this.failed.push(name + ': ' + e.message); }
    }
    this.done = !this.todo.length && !this.waiting.length && !this.shown.length; if (this.failed.length && this.done) console.warn('warm:', this.failed.join('; '));
  }
}
