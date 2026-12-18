// 콩콩펫 구름탑: 블록 인형 콩콩펫 친구가 탑 바깥 발판을 뛰어오르는 3D 플랫포머
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight,
  Group, Mesh, BoxGeometry, CylinderGeometry, CircleGeometry, ConeGeometry, SphereGeometry,
  MeshLambertMaterial, MeshBasicMaterial, Raycaster, Vector3, SRGBColorSpace
} from 'three';

const GAME_VER = '1.1';
const SAVE_KEY = 'kongTower.save', SAVE_V = 2;

// ---------- 저장 (버전 관리) ----------
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { s = null; }
  const def = { v: SAVE_V, pet: 'crested', best: 0, clears: 0, wins: 0, snd: 1 };
  if (!s || typeof s !== 'object') return def;
  // 앞으로 저장 형식이 바뀌면 여기서 옛 저장을 새 형식으로 옮김 (MIGRATE[옛 v](s))
  const MIGRATE = {
    // v1(3층 탑) → v2(10층 탑): 탑 높이가 바뀌어 최고 기록만 새로 잼. 친구 선택·1등 횟수·소리는 그대로
    1: o => Object.assign({}, o, { v: 2, best: 0, best3: o.best || 0, note: o.best ? 1 : 0 }),
  };
  while (s.v < SAVE_V && MIGRATE[s.v]) s = MIGRATE[s.v](s);
  const o = Object.assign({}, def, s, { v: SAVE_V });
  if (!PETS[o.pet]) o.pet = 'crested';
  if (!(o.best >= 0)) o.best = 0;
  return o;
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

// ---------- 친구들 (사람 몸 + 콩콩펫 얼굴) ----------
const PETS = {
  crested: { n: '크레스티드 게코', b: 0xf29a4a, d: 0xc9692a, l: 0xffd99c, kind: 'gecko', shirt: 0xff7fa8, pants: 0x4a6fa5, ui: '#ff6f9f' },
  leopard: { n: '레오파드 게코', b: 0xf5cf4c, d: 0x3b2a1a, l: 0xfff3c8, kind: 'gecko', spots: 1, shirt: 0x5fa8ff, pants: 0x3b4f7a, ui: '#4f9dff' },
  cat: { n: '치즈 고양이', b: 0xf5b26b, d: 0xd9853a, l: 0xfff3e2, kind: 'cat', shirt: 0x7fd47c, pants: 0x6b5a8f, ui: '#3fae6a' },
  dog: { n: '진돗개', b: 0xe0b07a, d: 0x9c6536, l: 0xfff4e6, kind: 'dog', shirt: 0xb48cff, pants: 0x4a4a5a, ui: '#9b6cf0' },
};
const PET_IDS = Object.keys(PETS);
const SKIN = 0xffd9b8, SHOE = 0xffffff, SOLE = 0x8a6a50;
const matCache = {};
function mat(c) { return matCache[c] || (matCache[c] = new MeshLambertMaterial({ color: c })); }
function box(w, h, d, c, x, y, z, parent) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat(c));
  m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
function makePet(id) {
  const P = PETS[id], g = new Group(), body = new Group();
  g.add(body);
  const legL = new Group(), legR = new Group(), armL = new Group(), armR = new Group(), head = new Group();
  // 다리: 바지 + 운동화
  for (const [lg, sx] of [[legL, -1], [legR, 1]]) {
    lg.position.set(sx * 0.15, 0.62, 0);
    box(0.26, 0.5, 0.28, P.pants, 0, -0.25, 0, lg);
    box(0.28, 0.12, 0.36, SHOE, 0, -0.56, 0.04, lg);
    box(0.29, 0.04, 0.37, SOLE, 0, -0.61, 0.04, lg);
    body.add(lg);
  }
  // 몸통: 티셔츠 + 바지 허리
  box(0.6, 0.18, 0.32, P.pants, 0, 0.7, 0, body);
  box(0.62, 0.52, 0.34, P.shirt, 0, 1.04, 0, body);
  box(0.22, 0.22, 0.02, lighten(P.shirt), 0, 1.06, 0.18, body); // 가슴 무늬
  box(0.1, 0.1, 0.02, P.b, 0, 1.06, 0.195, body);
  // 팔: 소매 + 손
  for (const [am, sx] of [[armL, -1], [armR, 1]]) {
    am.position.set(sx * 0.41, 1.26, 0);
    box(0.2, 0.26, 0.24, P.shirt, 0, -0.1, 0, am);
    box(0.17, 0.26, 0.2, SKIN, 0, -0.35, 0, am);
    body.add(am);
  }
  // 머리: 콩콩펫 얼굴
  head.position.set(0, 1.3, 0); body.add(head);
  const H = P.kind === 'gecko' ? 0.6 : 0.64;
  box(0.82, H, 0.7, P.b, 0, H / 2, 0, head);
  const ey = H * 0.55, ez = 0.355;
  for (const sx of [-1, 1]) {
    box(0.17, 0.2, 0.03, 0x2b1a10, sx * 0.2, ey, ez, head);
    box(0.06, 0.06, 0.03, 0xffffff, sx * 0.2 + 0.04, ey + 0.05, ez + 0.01, head);
    box(0.13, 0.07, 0.02, 0xff8fa0, sx * 0.3, ey - 0.17, ez, head);
  }
  box(0.12, 0.04, 0.02, 0x5a3020, 0, ey - 0.16, ez + 0.005, head);
  if (P.kind === 'gecko') {
    box(0.5, 0.1, 0.05, P.l, 0, 0.09, ez, head);
    if (id === 'crested') for (let i = 0; i < 4; i++) box(0.08, 0.1, 0.1, P.d, (i % 2 ? 1 : -1) * 0.27, H + 0.04, 0.2 - i * 0.16, head);
    if (P.spots) for (const [x, y, z] of [[-0.2, 0.5, 0.3], [0.25, 0.4, 0.36], [0, 0.61, -0.1], [0.3, 0.61, 0.1], [-0.3, 0.61, -0.2]]) box(0.09, 0.03, 0.09, P.d, x, y, z, head);
  } else if (P.kind === 'cat') {
    for (const sx of [-1, 1]) {
      const e = box(0.24, 0.24, 0.12, P.b, sx * 0.26, H + 0.04, 0.05, head); e.rotation.z = Math.PI / 4;
      const i2 = box(0.12, 0.12, 0.02, 0xffb0b8, sx * 0.26, H + 0.03, 0.115, head); i2.rotation.z = Math.PI / 4;
    }
    for (const x of [-0.18, 0, 0.18]) box(0.08, 0.02, 0.3, P.d, x, H + 0.005, -0.1, head);
  } else {
    for (const sx of [-1, 1]) { const e = box(0.14, 0.36, 0.22, P.d, sx * 0.45, H - 0.18, 0, head); e.rotation.z = sx * 0.15; }
    box(0.34, 0.2, 0.14, P.l, 0, ey - 0.15, ez + 0.05, head);
    box(0.1, 0.07, 0.04, 0x2b1a10, 0, ey - 0.08, ez + 0.12, head);
  }
  g.userData = { legL, legR, armL, armR, head, body };
  return g;
}
function animPet(g, t, speed, air) {
  const u = g.userData, k = Math.min(1, speed / 4), sw = air ? 0.6 : Math.sin(t * 11) * k * 0.9;
  u.legL.rotation.x = air ? -0.6 : sw; u.legR.rotation.x = air ? 0.35 : -sw;
  u.armL.rotation.x = air ? -2.6 : -sw * 0.9; u.armR.rotation.x = air ? -2.6 : sw * 0.9;
  u.body.position.y = air ? 0 : Math.abs(Math.sin(t * 11)) * k * 0.06;
  u.head.rotation.z = air ? 0 : Math.sin(t * 5.5) * k * 0.05;
}

// ---------- 세상 ----------
const NF = 10, FLOOR_Y = Array.from({ length: NF + 1 }, (_, i) => i * 10);
const FR = 6.5, PR_RING = 9.5, PILLAR = 2.2;
const cols = [];          // 충돌체
const solids = [];        // 카메라가 피할 메시
const vanishers = [], movers = [];
let goal = null;

const cv = document.getElementById('cv');
const renderer = new WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = SRGBColorSpace;
const scene = new Scene();
scene.background = new Color(0x9fd8f7);
scene.fog = new Fog(0x9fd8f7, 40, 110);
const camera = new PerspectiveCamera(60, 1, 0.1, 200);
scene.add(new HemisphereLight(0xffffff, 0xd8c8a8, 2.6));
const sun = new DirectionalLight(0xffffff, 1.5); sun.position.set(20, 40, 15); scene.add(sun);

function addCyl(x, y1, z, r, th, color, opt = {}) {
  const m = new Mesh(new CylinderGeometry(r, r, th, opt.seg || 24), mat(color));
  m.position.set(x, y1 - th / 2, z); scene.add(m);
  // 윗면 테두리(경계가 잘 보이게)
  const rim = new Mesh(new CylinderGeometry(r * 0.86, r * 0.86, 0.04, opt.seg || 24), mat(opt.top || lighten(color)));
  rim.position.y = th / 2 + 0.01; m.add(rim);
  const c = Object.assign({ type: 'cyl', x, z, r, y1, y0: y1 - th, mesh: m, on: true, dx: 0, dy: 0, dz: 0 }, opt);
  cols.push(c); if (!opt.noCam) solids.push(m);
  return c;
}
function lighten(c) { const k = new Color(c); k.lerp(new Color(0xffffff), 0.35); return k.getHex(); }

function buildWorld() {
  // 땅 (1층 바닥)
  const ground = new Mesh(new CylinderGeometry(45, 45, 1, 48), mat(0x8fd16a));
  ground.position.y = -0.5; scene.add(ground);
  cols.push({ type: 'cyl', x: 0, z: 0, r: 45, y1: 0, y0: -1, on: true, dx: 0, dy: 0, dz: 0, floor: 0, ground: 1 });
  solids.push(ground);
  // 꽃밭·나무
  const rnd = mulberry(7);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = 15 + rnd() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (rnd() < 0.5) {
      const t = new Group(); t.position.set(x, 0, z);
      box(0.5, 1.4, 0.5, 0x9c6b3e, 0, 0.7, 0, t);
      box(1.8, 1.4, 1.8, [0x6cc46a, 0x7fd47c, 0xffb7d0][i % 3], 0, 2, 0, t);
      box(1.2, 0.8, 1.2, [0x8bdc87, 0x9ae397, 0xffcfe0][i % 3], 0, 3, 0, t);
      scene.add(t);
    } else {
      box(0.25, 0.25, 0.25, [0xff8fb0, 0xffe066, 0xffffff, 0xb79cff][i % 4], x, 0.13, z, scene);
    }
  }
  // 구름
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2, r = 22 + rnd() * 30, cl = new Group();
    cl.position.set(Math.cos(a) * r, 6 + rnd() * 100, Math.sin(a) * r);
    for (let k = 0; k < 4; k++) box(2 + rnd() * 2.5, 1 + rnd(), 2 + rnd() * 2, 0xffffff, (k - 1.5) * 1.6, rnd() * 0.6, rnd() * 1.2, cl);
    scene.add(cl);
  }
  const floorCol = [0, 0x9fe3c9, 0xc9b6ff, 0xffc79f, 0xa8dcff, 0xffb3c9, 0xd7f08a, 0xffd59a, 0xb8c4ff, 0xf7b8ff, 0xffe27a];
  const pillarCol = [0xf3e3c8, 0xe9ddff, 0xffe6d2, 0xdff1ff, 0xffe3ec, 0xeef8d6, 0xfff0dc, 0xe5e9ff, 0xfbe5ff, 0xfff6cc];
  // 층 바닥 + 기둥
  for (let f = 1; f <= NF; f++) {
    const c = addCyl(0, FLOOR_Y[f], 0, f === NF ? 7 : FR, 0.6, floorCol[f], { floor: f, seg: 40 });
    if (f === NF) goal = c;
  }
  for (let f = 0; f < NF; f++) {
    addCyl(0, FLOOR_Y[f + 1] - 0.6, 0, PILLAR, 10 - 0.6, pillarCol[f], { seg: 20, pillar: 1 });
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + f * 0.5, w = box(0.7, 1.1, 0.1, 0x6e8fb8, Math.sin(a) * (PILLAR + 0.01), FLOOR_Y[f] + 5, Math.cos(a) * (PILLAR + 0.01), scene);
      w.rotation.y = a;
    }
  }
  // 꼭대기 별
  const star = new Group(); star.position.set(0, FLOOR_Y[NF], 0);
  box(0.3, 2.2, 0.3, 0xffffff, 0, 1.1, 0, star);
  const s1 = box(1.4, 1.4, 0.3, 0xffd23f, 0, 3, 0, star); s1.rotation.z = Math.PI / 4;
  box(1.4, 1.4, 0.3, 0xffd23f, 0, 3, 0, star);
  scene.add(star); goal.star = star;
  // 층마다 체크포인트 깃발 + 층 번호 블록
  for (let f = 1; f < NF; f++) {
    const fl = new Group(); fl.position.set(0, FLOOR_Y[f], 0);
    const a = spiralStart(f) + Math.PI * 0.5;
    fl.position.x = Math.cos(a) * 4.6; fl.position.z = Math.sin(a) * 4.6;
    box(0.12, 2, 0.12, 0xffffff, 0, 1, 0, fl); box(0.9, 0.55, 0.05, 0xff6f9f, 0.48, 1.7, 0, fl);
    scene.add(fl);
  }
  // 발판: 층마다 바깥을 빙글빙글. 층마다 섞이는 발판 종류
  //  s 고정, m 앞뒤로 움직임, u 위아래, t 옆으로 미끄러짐, v 사라짐, x 작은 발판
  const PLAN = [
    'sssssssss', 'sssxsssxs', 'smsmsmsms', 'svsvsvsvs', 'sustsusts',
    'smvsmvsus', 'xsxsxsxsx', 'stvtsvtst', 'mvumvumvs', 'xvmxvtuvs'];
  const ARC = [3.0, 3.2, 3.3, 3.1, 3.2, 3.3, 3.0, 3.2, 3.3, 3.3];
  const COL = { s: null, m: 0x5d8dff, u: 0x47c8c0, t: 0xffa24c, v: 0xff8fb8, x: 0xb3e98a };
  const sCol = [[0x7fd0f5, 0xffe27a, 0xa8e6a1], [0xffe27a, 0xa8e6a1], [0xa8e6a1], [0xb3e98a], [0xffe27a], [0xa8e6a1], [0x7fd0f5], [0xffe27a], [0xa8e6a1], [0x7fd0f5]];
  for (let f = 0; f < NF; f++) {
    const plan = PLAN[f], n = plan.length, dA = ARC[f] / PR_RING, a0 = spiralStart(f + 1) - (n + 0.3) * dA;
    const list = [];
    for (let i = 0; i < n; i++) {
      const k = plan[i], a = a0 + i * dA, y = FLOOR_Y[f] + 1 + i * (9 / n) + 0.1;
      const r = k === 'x' ? 0.85 : 1.15, opt = { pad: 1, floorOf: f, kind: k };
      if (k === 'm') opt.move = { rad: 1.3, ay: 0, ang: 0, w: 1.2 + i * 0.07, ph: i };
      if (k === 'u') opt.move = { rad: 0, ay: 0.9, ang: 0, w: 1.1, ph: i };
      if (k === 't') opt.move = { rad: 0, ay: 0, ang: 0.09, w: 1.3, ph: i * 1.7 };
      if (k === 'v') opt.vanish = 1;
      const color = COL[k] || sCol[f][i % sCol[f].length];
      const c = addCyl(Math.cos(a) * PR_RING, y, Math.sin(a) * PR_RING, r, 0.5, color, opt);
      c.ang = a; c.baseY = y;
      if (opt.move) movers.push(c);
      if (opt.vanish) { c.vt = 0; c.state = 0; vanishers.push(c); c.mesh.material = c.mesh.material.clone(); c.mesh.material.transparent = true; }
      list.push(c);
    }
    PADS[f] = list;
  }
}
const PADS = [];
// 층 f의 발판이 끝나고 다음 층으로 올라서는 각도 (층마다 반 바퀴씩 돌아감)
function spiralStart(f) { return -Math.PI / 2 + f * Math.PI * 1.15; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function updateWorld(t, dt) {
  for (const c of movers) {
    const m = c.move, s = Math.sin(t * m.w + m.ph);
    const r = PR_RING + s * m.rad, an = c.ang + s * m.ang, nx = Math.cos(an) * r, nz = Math.sin(an) * r, ny = c.baseY + s * m.ay;
    c.dx = nx - c.x; c.dz = nz - c.z; c.dy = ny - c.y1;
    c.x = nx; c.z = nz; c.y1 = ny; c.y0 = ny - 0.5;
    c.mesh.position.set(nx, ny - 0.25, nz);
  }
  for (const c of vanishers) {
    if (c.state === 1) { // 흔들림
      c.vt -= dt; c.mesh.position.x = c.x + Math.sin(t * 60) * 0.06;
      if (c.vt <= 0) { c.state = 2; c.vt = 2.4; c.on = false; c.mesh.visible = false; }
    } else if (c.state === 2) {
      c.vt -= dt; if (c.vt <= 0) { c.state = 0; c.on = true; c.mesh.visible = true; c.mesh.position.x = c.x; c.mesh.material.opacity = 1; }
    }
    if (c.state === 1) c.mesh.material.opacity = 0.4 + 0.6 * (c.vt / 0.9);
  }
  if (goal.star) { goal.star.rotation.y = t * 1.2; }
}
function stepOn(c) { if (c && c.vanish && c.state === 0) { c.state = 1; c.vt = 0.9; sfx('shake'); } }

// ---------- 물리 (원기둥 몸통 vs 원기둥 발판) ----------
const G = 26, JUMP_V = 9.6, RUN = 6.2, BR = 0.36, BH = 1.8, COYOTE = 0.12, BUFFER = 0.13;
function makeBody(x, y, z) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, ground: null, lastGround: null, air: 0, face: 0, fall: 0 };
}
function physStep(b, wantX, wantZ, dt, speed) {
  // 발판이 움직였으면 같이 실려 감
  if (b.ground && b.ground.on) { b.x += b.ground.dx; b.z += b.ground.dz; if (b.ground.dy > 0) b.y += b.ground.dy; }
  const tx = wantX * speed, tz = wantZ * speed, acc = b.ground ? 40 : 18;
  b.vx += clamp(tx - b.vx, -acc * dt, acc * dt);
  b.vz += clamp(tz - b.vz, -acc * dt, acc * dt);
  b.vy = Math.max(b.vy - G * dt, -30);
  const py = b.y;
  b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
  const was = b.ground; b.ground = null;
  for (const c of cols) {
    if (!c.on) continue;
    const dx = b.x - c.x, dz = b.z - c.z, d2 = dx * dx + dz * dz, R = c.r + BR;
    if (d2 >= R * R) continue;
    if (b.y >= c.y1 || b.y + BH <= c.y0) {
      continue;
    }
    const d = Math.sqrt(d2);
    // 위에서 내려옴 → 착지 (작은 턱은 올라섬)
    if (py >= c.y1 - 0.08 - Math.max(0, c.dy) || (c.y1 - b.y < 0.35 && was && b.vy <= 0.1 && d < c.r + BR * 0.2)) {
      b.y = c.y1; if (b.vy < 0) b.vy = 0; b.ground = c; continue;
    }
    if (py + BH <= c.y0 + 0.05 && b.vy > 0) { b.y = c.y0 - BH; b.vy = 0; continue; }
    // 옆으로 밀어냄
    const k = d > 1e-4 ? (R - d) / d : 0;
    if (d > 1e-4) { b.x += dx * k; b.z += dz * k; const vn = (b.vx * dx + b.vz * dz) / d; if (vn < 0) { b.vx -= vn * dx / d; b.vz -= vn * dz / d; } }
    else b.x += R;
  }
  // 바닥에 붙어 있게: 땅 바로 위에 살짝 떠 있으면 내려붙임
  if (!b.ground && was && b.vy <= 0) {
    const g = groundUnder(b.x, b.z, b.y + 0.05);
    if (g && b.y - g.y1 < 0.25) { b.y = g.y1; b.vy = 0; b.ground = g; }
  }
  if (b.ground) { b.air = 0; if (b.ground !== was) stepOn(b.ground); b.lastGround = b.ground; } else b.air += dt;
}
function groundUnder(x, z, y) {
  let best = null;
  for (const c of cols) {
    if (!c.on || c.y1 > y + 0.01) continue;
    const dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz > (c.r + BR * 0.5) ** 2) continue;
    if (!best || c.y1 > best.y1) best = c;
  }
  return best;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- 소리 ----------
let ac = null;
function sfx(k) {
  if (!S.snd) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const now = ac.currentTime;
    const tone = (f1, f2, d, type = 'square', vol = 0.08, at = 0) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now + at); o.frequency.exponentialRampToValueAtTime(f2, now + at + d);
      g.gain.setValueAtTime(vol, now + at); g.gain.exponentialRampToValueAtTime(0.001, now + at + d);
      o.connect(g); g.connect(ac.destination); o.start(now + at); o.stop(now + at + d + 0.02);
    };
    if (k === 'jump') tone(380, 760, 0.14, 'square', 0.05);
    else if (k === 'land') tone(160, 90, 0.08, 'triangle', 0.08);
    else if (k === 'shake') tone(600, 300, 0.25, 'sawtooth', 0.03);
    else if (k === 'fall') tone(500, 120, 0.5, 'triangle', 0.1);
    else if (k === 'check') { [523, 659, 784].forEach((f, i) => tone(f, f, 0.15, 'triangle', 0.1, i * 0.1)); }
    else if (k === 'goal') { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'square', 0.06, i * 0.12)); }
    else if (k === 'lose') { [392, 349, 330].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.15)); }
  } catch (e) {}
}

// ---------- 상태 ----------
const S = loadSave();
const $ = id => document.getElementById(id);
let state = 'title', T = 0, runT = 0;
let me = null, bots = [], all = [];
const shadowMat = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
const shadowGeo = new CircleGeometry(0.45, 20);

function makeRunner(pet, isBot, idx) {
  const mesh = makePet(pet); scene.add(mesh);
  const sh = new Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  const a = spiralStart(0) + SLOT[idx], r = 6.5;
  const b = makeBody(Math.cos(a) * r, 0, Math.sin(a) * r);
  return { pet, isBot, mesh, sh, b, check: 0, finish: 0, floor: 0, coy: 0, buf: 0, held: false, anim: 0, wp: 0, think: 0, mistake: 0, name: isBot ? '컴퓨터 ' + PETS[pet].n : '나', idx };
}
const SLOT = [0.3, 0.1, -0.1, -0.3];
const BOT_SKILL = [[0.93, 0.07], [0.87, 0.12], [0.81, 0.18]]; // 속도, 실수 확률
function clearRunners() { for (const r of all) if (r) { scene.remove(r.mesh); scene.remove(r.sh); } }
function resetWorld() {
  for (const c of vanishers) { c.state = 0; c.on = true; c.mesh.visible = true; c.mesh.material.opacity = 1; c.mesh.position.x = c.x; }
}

function startGame() {
  clearRunners(); resetWorld();
  const others = PET_IDS.filter(p => p !== S.pet);
  me = makeRunner(S.pet, false, 0);
  others.sort(() => Math.random() - 0.5);
  bots = others.map((pet, i) => { const r = makeRunner(pet, true, i + 1); r.speed = BOT_SKILL[i][0] + Math.random() * 0.03; r.bad = BOT_SKILL[i][1]; r.wps = buildWaypoints(); return r; });
  all = [me, ...bots];
  const p0 = PADS[0][0];
  for (const r of all) r.b.face = Math.atan2(p0.x - r.b.x, p0.z - r.b.z);
  makeDots();
  camYaw = me.b.face + Math.PI; camPitch = 0.38; camDist = 8; camCur = 8;
  runT = 0; state = 'count'; countT = 3.2;
  document.body.classList.add('playing');
  for (const o of ['ovTitle', 'ovEnd', 'ovPause']) $(o).classList.remove('on');
  updateHud(); say('준비…', 1);
}
let countT = 0;

// ---------- 봇 경로 (웨이포인트) ----------
function buildWaypoints() {
  const w = [];
  for (let f = 0; f < NF; f++) {
    const floorC = cols.find(c => f === 0 ? c.ground : c.floor === f);
    const first = PADS[f][0];
    // 층 위를 기둥을 돌아 첫 발판 쪽 끝까지 걸어감
    const sa = f === 0 ? spiralStart(0) : spiralStart(f);
    const ea = Math.atan2(first.z, first.x);
    let da = ea - sa; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const steps = Math.max(1, Math.ceil(Math.abs(da) / 0.7));
    for (let i = 1; i <= steps; i++) { const a = sa + da * i / steps; w.push({ c: floorC, x: Math.cos(a) * 4.7, z: Math.sin(a) * 4.7, walk: 1 }); }
    for (const p of PADS[f]) w.push({ c: p });
    const up = cols.find(c => c.floor === f + 1);
    const a2 = spiralStart(f + 1);
    w.push({ c: up, x: Math.cos(a2) * 4.7, z: Math.sin(a2) * 4.7, walk: 1, land: 1 });
  }
  return w;
}

function botThink(r, dt) {
  const b = r.b, wps = r.wps;
  if (r.wp >= wps.length) return [0, 0, false];
  let w = wps[r.wp];
  const tx = w.x != null ? w.x : w.c.x, tz = w.x != null ? w.z : w.c.z;
  // 도착 판정
  if (b.ground === w.c) {
    const d = Math.hypot(tx - b.x, tz - b.z);
    if (!w.walk || d < 0.9 || w.land) { r.wp++; r.jumped = false; return botThink(r, 0); }
  }
  let dx = tx - b.x, dz = tz - b.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  let jump = false;
  if (b.ground && b.ground !== w.c) {
    const edge = Math.hypot(w.c.x - b.x, w.c.z - b.z) - w.c.r;
    // 발판 끝: 조금 앞이 허공이면 뜀
    const ax = b.x + dx * 0.55, az = b.z + dz * 0.55, g = b.ground;
    const offEdge = Math.hypot(ax - g.x, az - g.z) > g.r;
    const higher = w.c.y1 - b.y;
    const near = edge < 1.3 + Math.max(0, -higher) * 0.3;
    if ((near || offEdge) && edge < 4.2 && (!w.c.vanish || w.c.on)) {
      if (r.think <= 0) {
        r.think = 0.05 + Math.random() * 0.15;
        // 실수: 가끔 너무 일찍/옆으로 뜀
        r.mistake = Math.random() < r.bad ? (Math.random() - 0.5) * 1.4 : 0;
        jump = true;
      }
    }
    // 사라진 발판을 기다림
    if (w.c.vanish && !w.c.on && edge < 2) return [0, 0, false];
  }
  if (r.think > 0) r.think -= dt;
  if (b.air > 0 && r.mistake) { const c = Math.cos(r.mistake), s = Math.sin(r.mistake); const nx = dx * c - dz * s, nz = dx * s + dz * c; dx = nx; dz = nz; }
  // 공중에서 목표 위에 거의 왔으면 감속
  if (!b.ground && d < 0.4) { dx *= d / 0.4; dz *= d / 0.4; }
  return [dx, dz, jump];
}

// ---------- 입력 ----------
const keys = {};
let stickId = null, stickX = 0, stickY = 0, stickOX = 0, stickOY = 0, camId = null, camLX = 0, camLY = 0, jumpHeld = false, jumpPressT = -1;
let camYaw = 0, camPitch = 0.38, camDist = 8, camCur = 8, lastCamInput = -10;
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') e.preventDefault();
  if ((e.code === 'Space') && !e.repeat) { jumpHeld = true; jumpPressT = T; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play' || state === 'count') pause(); else if (state === 'pause') resume(); }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') jumpHeld = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; jumpHeld = false; });

const stickEl = $('stick'), stickKnob = stickEl.querySelector('i'), SR = 50;
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') document.body.classList.add('touch');
  if (state !== 'play' && state !== 'count') return;
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && stickId == null) {
    stickId = e.pointerId; stickOX = e.clientX; stickOY = e.clientY; stickX = stickY = 0;
    stickEl.style.left = stickOX + 'px'; stickEl.style.top = stickOY + 'px'; stickEl.style.display = 'block'; stickKnob.style.transform = '';
    document.body.classList.add('moved');
  } else if (camId == null) { camId = e.pointerId; camLX = e.clientX; camLY = e.clientY; }
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId === stickId) {
    let dx = e.clientX - stickOX, dy = e.clientY - stickOY; const d = Math.hypot(dx, dy);
    if (d > SR) { dx *= SR / d; dy *= SR / d; }
    stickX = dx / SR; stickY = dy / SR;
    stickKnob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === camId) {
    const k = e.pointerType === 'mouse' ? 0.006 : 0.008;
    camYaw -= (e.clientX - camLX) * k; camPitch = clamp(camPitch + (e.clientY - camLY) * k * 0.8, -0.15, 1.2);
    camLX = e.clientX; camLY = e.clientY; lastCamInput = T;
  }
});
function endPtr(e) {
  if (e.pointerId === stickId) { stickId = null; stickX = stickY = 0; stickEl.style.display = 'none'; }
  if (e.pointerId === camId) camId = null;
}
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { camDist = clamp(camDist + Math.sign(e.deltaY) * 0.8, 4, 13); e.preventDefault(); }, { passive: false });
const bJ = $('bJump');
bJ.addEventListener('pointerdown', e => { e.preventDefault(); jumpHeld = true; jumpPressT = T; bJ.classList.add('dn'); try { bJ.setPointerCapture(e.pointerId); } catch (_) {} });
const jUp = () => { jumpHeld = false; bJ.classList.remove('dn'); };
bJ.addEventListener('pointerup', jUp); bJ.addEventListener('pointercancel', jUp);
bJ.addEventListener('contextmenu', e => e.preventDefault());
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

function readMove() {
  let x = 0, y = 0;
  if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
  if (keys.KeyW || keys.ArrowUp) y += 1; if (keys.KeyS || keys.ArrowDown) y -= 1;
  if (stickId != null) { x = stickX; y = -stickY; }
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  if (m < 0.15) return [0, 0];
  // 카메라 기준 방향
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  return [fx * y + rx * x, fz * y + rz * x];
}

// ---------- 한 프레임 ----------
const STEP = 1 / 120;
let acc = 0;
function updateRunner(r, mx, mz, jumpNow, jumpHold, dt) {
  const b = r.b;
  if (r.finish) { mx = mz = 0; jumpNow = false; }
  const sp = r.isBot ? RUN * r.speed * r.boost : RUN;
  if (b.ground) r.coy = COYOTE; else r.coy -= dt;
  if (jumpNow) r.buf = BUFFER; else r.buf -= dt;
  if (r.buf > 0 && r.coy > 0 && b.vy <= 0.5) {
    b.vy = JUMP_V; if (b.ground && b.ground.dy > 0) b.vy += b.ground.dy / dt * 0.5;
    b.ground = null; r.coy = 0; r.buf = 0; r.jumping = true;
    if (!r.isBot) sfx('jump');
  }
  // 점프 단추를 일찍 떼면 낮게
  if (r.jumping && !jumpHold && b.vy > 3) { b.vy *= 0.55; r.jumping = false; }
  if (b.vy <= 0) r.jumping = false;
  const wasAir = !b.ground;
  physStep(b, mx, mz, dt, sp);
  if (wasAir && b.ground && !r.isBot && b.fall > 0.25) sfx('land');
  b.fall = b.ground ? 0 : b.fall + dt;
  if (mx || mz) { const want = Math.atan2(mx, mz); let d = want - b.face; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; b.face += d * Math.min(1, dt * 14); }
  // 층 도착 (체크포인트)
  if (b.ground && b.ground.floor > r.check) {
    r.check = b.ground.floor;
    if (r.check === NF) finish(r);
    else if (!r.isBot) { sfx('check'); say(r.check + 1 + '층! 깃발 저장', 1.6); }
  }
  // 떨어지면 마지막 층에서 다시
  const cy = FLOOR_Y[r.check];
  if (r.check > 0 && b.y < cy - 5) respawn(r);
  if (b.y < -10) respawn(r);
}
function respawn(r) {
  const a = spiralStart(r.check) + SLOT[r.idx] * (r.check === 0 ? 1 : 1.5), rr = r.check === 0 ? 6.5 : 4.4;
  Object.assign(r.b, { x: Math.cos(a) * rr, z: Math.sin(a) * rr, y: FLOOR_Y[r.check] + 0.5, vx: 0, vy: 0, vz: 0, ground: null });
  if (r.isBot || r.auto) { // 그 층의 웨이포인트부터 다시
    const fc = r.check === 0 ? cols.find(c => c.ground) : cols.find(c => c.floor === r.check);
    let i = r.wps.findIndex(w => w.c === fc && !w.land); r.wp = Math.max(0, i);
  }
  if (!r.isBot) { sfx('fall'); say('앗! 다시 해 봐요', 1.2); }
}
const results = [];
function finish(r) {
  r.finish = Math.round(runT * 10) / 10;
  results.push({ name: r.name, t: r.finish, me: !r.isBot, pet: r.pet });
  if (!r.isBot) {
    sfx('goal'); say('꼭대기 도착!', 2);
    const win = results[0].me;
    S.clears++; if (win) S.wins++;
    const newBest = !S.best || r.finish < S.best; if (newBest) S.best = r.finish;
    save();
    state = 'done'; doneT = 2.2; doneBest = newBest;
  } else if (!me.finish) say(r.name + ' 먼저 도착!', 1.8);
}
let doneT = 0, doneBest = false;
function showEnd() {
  document.body.classList.remove('playing');
  const list = results.slice();
  for (const b of bots.filter(b => !b.finish).sort((a, b) => b.b.y - a.b.y)) list.push({ name: b.name, t: 0, pet: b.pet, floor: Math.min(NF, b.check + 1) });
  $('eTitle').textContent = list[0].me ? '1등! 꼭대기 도착!' : '꼭대기 도착!';
  $('eRank').innerHTML = list.map((x, i) => `<div class="${x.me ? 'me' : ''}"><b>${['🥇', '🥈', '🥉', '4등'][i]}</b><i style="width:14px;height:14px;border-radius:50%;background:${PETS[x.pet].ui}"></i>${x.name}${x.me ? ' (' + PETS[x.pet].n + ')' : ''}<em>${x.t ? x.t.toFixed(1) + '초' : x.floor + '층 오르는 중'}</em></div>`).join('');
  $('eBest').textContent = (doneBest ? '새 최고 기록! ' : '') + '최고 기록 ' + S.best.toFixed(1) + '초 · 1등 ' + S.wins + '번';
  $('ovEnd').classList.add('on');
}

let msgT = 0;
function say(t, d) { $('msg').textContent = t; $('msg').classList.add('on'); msgT = d; }

function progress(r) { // 0~1 높이
  return clamp(r.b.y / FLOOR_Y[NF], 0, 1);
}
function makeDots() {
  const bar = $('bar'); bar.querySelectorAll('b,i').forEach(e => e.remove());
  for (let f = 1; f < NF; f++) { const i = document.createElement('i'); i.style.top = (100 - f / NF * 100) + '%'; bar.append(i); }
  for (const r of [...bots].reverse().concat(me)) { const d = document.createElement('b'); d.style.background = PETS[r.pet].ui; if (r === me) d.className = 'me'; bar.append(d); r.dot = d; }
}
function updateHud() {
  if (!me) return;
  $('hFloor').textContent = Math.min(NF, me.check + 1) + '층 / ' + NF + '층';
  $('hTime').textContent = runT.toFixed(1) + '초';
  for (const r of all) r.dot.style.top = (100 - progress(r) * 100) + '%';
}

const ray = new Raycaster(), v1 = new Vector3(), v2 = new Vector3();
function updateCamera(dt) {
  const b = me.b;
  if (keys.KeyQ) { camYaw += dt * 2.2; lastCamInput = T; } if (keys.KeyE) { camYaw -= dt * 2.2; lastCamInput = T; }
  // 오래 카메라를 안 만지고 달리면 살짝 등 뒤로 따라감
  const sp = Math.hypot(b.vx, b.vz);
  if (T - lastCamInput > 1.5 && sp > 2 && b.ground) {
    const behind = b.face + Math.PI; let d = behind - camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) < 2.2) camYaw += d * dt * 0.6;
  }
  v1.set(b.x, b.y + 1.5, b.z);
  const cp = Math.cos(camPitch);
  v2.set(Math.sin(camYaw) * cp, Math.sin(camPitch), Math.cos(camYaw) * cp);
  ray.set(v1, v2); ray.far = camDist;
  const hit = ray.intersectObjects(solids, false)[0];
  const want = hit ? Math.max(1.2, hit.distance - 0.35) : camDist;
  camCur = want < camCur ? want : camCur + (want - camCur) * Math.min(1, dt * 3);
  camera.position.copy(v1).addScaledVector(v2, camCur);
  camera.lookAt(v1);
}

function drawRunner(r) {
  const b = r.b;
  r.mesh.position.set(b.x, b.y, b.z); r.mesh.rotation.y = b.face;
  r.anim += 1 / 60;
  animPet(r.mesh, T, Math.hypot(b.vx, b.vz), !b.ground);
  const g = groundUnder(b.x, b.z, b.y + 0.05);
  if (g) { r.sh.visible = true; r.sh.position.set(b.x, g.y1 + 0.03, b.z); const s = clamp(1 - (b.y - g.y1) * 0.08, 0.4, 1); r.sh.scale.setScalar(s); } else r.sh.visible = false;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state === 'pause') dt = 0;
  T += dt;
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').classList.remove('on'); }
  if (me && (state === 'play' || state === 'count' || state === 'done')) {
    if (state === 'count') {
      const before = Math.ceil(countT); countT -= dt; const after = Math.ceil(countT);
      if (after !== before && after > 0) { say(after + '', 0.9); sfx('jump'); }
      if (countT <= 0) { state = 'play'; say('출발!', 0.9); sfx('check'); }
    }
    if (state === 'play' || state === 'done') {
      if (state === 'play' && !me.finish) runT += dt;
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        updateWorld(T, STEP);
        const [mx, mz] = state === 'play' ? readMove() : [0, 0];
        const jp = jumpPressT >= 0; jumpPressT = -1;
        if (window.__autoMe && !me.finish) { me.wps = me.wps || buildWaypoints(); me.speed = 1; me.boost = 1; me.bad = 0; const [ax, az, aj] = botThink(me, STEP); me.auto = true; updateRunner(me, ax, az, aj, true, STEP); }
        else updateRunner(me, mx, mz, jp && state === 'play', jumpHeld, STEP);
        // 봇: 뒤처지면 살짝 빨라지고, 너무 앞서면 느려짐
        for (const bot of bots) {
          const gap = me.b.y - bot.b.y;
          bot.boost = gap > 6 ? 1.12 : gap > 2 ? 1.05 : gap < -6 ? 0.8 : gap < -2 ? 0.92 : 1;
          const [bx, bz, bj] = bot.finish ? [0, 0, false] : botThink(bot, STEP);
          updateRunner(bot, bx, bz, bj, true, STEP);
        }
      }
      if (state === 'done') { doneT -= dt; if (doneT <= 0) { state = 'end'; showEnd(); } }
    } else updateWorld(T, 0);
    for (const r of all) drawRunner(r); updateCamera(dt); updateHud();
  } else if (state === 'title' || state === 'end') {
    updateWorld(T, dt);
    const a = T * 0.12, h = 8 + (0.5 - 0.5 * Math.cos(T * 0.06)) * 90;
    camera.position.set(Math.cos(a) * 30, h + 6, Math.sin(a) * 30); camera.lookAt(0, h, 0);
    for (const r of all) drawRunner(r);
  }
  renderer.render(scene, camera);
}

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w * h > 1.2e6 ? 1.25 : 1.75));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 72 : 60; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function pause() { if (state !== 'play' && state !== 'count') return; pausedFrom = state; state = 'pause'; $('ovPause').classList.add('on'); }
let pausedFrom = 'play';
function resume() { if (state !== 'pause') return; state = pausedFrom; $('ovPause').classList.remove('on'); last = performance.now(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
function goHome() {
  state = 'title'; document.body.classList.remove('playing');
  for (const o of ['ovEnd', 'ovPause']) $(o).classList.remove('on');
  $('ovTitle').classList.add('on'); showBest();
}
function showBest() {
  let t = S.best ? `최고 기록 ${S.best.toFixed(1)}초 · 1등 ${S.wins}번` : (S.wins ? `1등 ${S.wins}번` : '');
  if (S.note) t = '탑이 10층으로 높아져서 최고 기록은 새로 재요. ' + t;
  $('tBest').textContent = t;
}
function sndLabel() { $('bSnd').textContent = S.snd ? '소리 켜짐' : '소리 꺼짐'; }

$('bStart').onclick = () => { if (S.note) { S.note = 0; save(); } sfx('check'); results.length = 0; startGame(); };
$('bAgain').onclick = () => { results.length = 0; startGame(); };
$('bRetry').onclick = () => { results.length = 0; startGame(); };
$('bHome').onclick = goHome; $('bHome2').onclick = goHome;
$('bPause').onclick = pause; $('bResume').onclick = resume;
$('bSnd').onclick = () => { S.snd = S.snd ? 0 : 1; save(); sndLabel(); };

// 친구 고르기 그림 (작은 렌더러로 한 번만 그림)
function buildPicker() {
  const wrap = $('pets');
  const pr = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  pr.outputColorSpace = SRGBColorSpace; pr.setSize(192, 192, false);
  const ps = new Scene(); ps.add(new HemisphereLight(0xffffff, 0xbfa080, 2.2)); const d = new DirectionalLight(0xffffff, 1.4); d.position.set(2, 3, 4); ps.add(d);
  const pc = new PerspectiveCamera(32, 1, 0.1, 20); pc.position.set(1.6, 1.9, 3.6); pc.lookAt(0, 0.95, 0);
  for (const id of PET_IDS) {
    const m = makePet(id); m.rotation.y = 0.35; ps.add(m);
    pr.render(ps, pc);
    const b = document.createElement('button'); b.className = 'pet'; b.setAttribute('aria-pressed', id === S.pet);
    const c = document.createElement('canvas'); c.width = c.height = 192; c.getContext('2d').drawImage(pr.domElement, 0, 0);
    b.append(c, PETS[id].n);
    b.onclick = () => { S.pet = id; save(); for (const x of wrap.children) x.setAttribute('aria-pressed', x === b); };
    wrap.append(b); ps.remove(m);
  }
  pr.dispose(); try { pr.forceContextLoss(); } catch (e) {}
}

buildWorld(); resize(); buildPicker(); showBest(); sndLabel();
requestAnimationFrame(frame);
window.__tower = { get me() { return me; }, get bots() { return bots; }, get state() { return state; }, cols, PADS, GAME_VER, setCam(y, p) { camYaw = y; camPitch = p; } };

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
