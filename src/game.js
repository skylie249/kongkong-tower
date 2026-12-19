// 콩콩펫 구름탑: 블록 인형 콩콩펫 친구가 탑 바깥 발판을 뛰어오르는 3D 플랫포머
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight,
  Group, Mesh, BufferAttribute, BoxGeometry, CylinderGeometry, CircleGeometry, ConeGeometry, SphereGeometry,
  MeshLambertMaterial, MeshBasicMaterial, Raycaster, Vector3, SRGBColorSpace
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GAME_VER = '1.4';
const SAVE_KEY = 'kongTower.save', SAVE_V = 4;

// ---------- 저장 (버전 관리) ----------
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { s = null; }
  const def = { v: SAVE_V, pet: 'crested', best: 0, clears: 0, wins: 0, snd: 1, topFloor: 0, gems: 0, own: [], wear: { hat: '', face: '', back: '', shirt: '' } };
  if (!s || typeof s !== 'object') return def;
  // 앞으로 저장 형식이 바뀌면 여기서 옛 저장을 새 형식으로 옮김 (MIGRATE[옛 v](s))
  const MIGRATE = {
    // v1(3층 탑) → v2(10층 탑): 탑 높이가 바뀌어 최고 기록만 새로 잼. 친구 선택·1등 횟수·소리는 그대로
    1: o => Object.assign({}, o, { v: 2, best: 0, best3: o.best || 0, note: o.best ? 1 : 0 }),
    // v2 → v3: 보석·옷장 추가. 기존 기록은 그대로 두고 새 칸만 만듦
    2: o => Object.assign({}, o, { v: 3, gems: 0, own: [], wear: { hat: '', face: '', back: '', shirt: '' } }),
    // v3 → v4: 100층 탑. 10층 최고 기록만 새로 잼(보석·옷·1등 횟수는 그대로)
    3: o => Object.assign({}, o, { v: 4, best: 0, best10: o.best || 0, note: o.best ? 1 : o.note || 0, topFloor: 0 }),
  };
  while (s.v < SAVE_V && MIGRATE[s.v]) s = MIGRATE[s.v](s);
  const o = Object.assign({}, def, s, { v: SAVE_V });
  if (!PETS[o.pet]) o.pet = 'crested';
  if (!(o.best >= 0)) o.best = 0;
  if (!(o.gems >= 0)) o.gems = 0;
  if (!Array.isArray(o.own)) o.own = [];
  o.own = o.own.filter(id => ITEM[id]);
  o.wear = Object.assign({ hat: '', face: '', back: '', shirt: '' }, o.wear || {});
  for (const k in o.wear) if (o.wear[k] && (!ITEM[o.wear[k]] || !o.own.includes(o.wear[k]))) o.wear[k] = '';
  return o;
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }

// ---------- 친구들 (사람 몸 + 콩콩펫 얼굴) ----------
const PETS = {
  crested: { n: '크레스티드 게코', b: 0xf29a4a, d: 0xc9692a, l: 0xffd99c, kind: 'gecko', shirt: 0xff7fa8, pants: 0x4a6fa5, ui: '#ff6f9f' },
  leopard: { n: '레오파드 게코', b: 0xf5cf4c, d: 0x3b2a1a, l: 0xfff3c8, kind: 'gecko', spots: 1, shirt: 0x5fa8ff, pants: 0x3b4f7a, ui: '#4f9dff' },
  cat: { n: '치즈 고양이', b: 0xf5b26b, d: 0xd9853a, l: 0xfff3e2, kind: 'cat', shirt: 0x7fd47c, pants: 0x6b5a8f, ui: '#3fae6a' },
  dog: { n: '진돗개', b: 0xe0b07a, d: 0x9c6536, l: 0xfff4e6, kind: 'dog', shirt: 0xb48cff, pants: 0x4a4a5a, ui: '#9b6cf0' },
  fattail: { n: '펫테일 게코', b: 0xc98a55, d: 0x6e4325, l: 0xf6e3c8, kind: 'gecko', bands: 1, shirt: 0xffc94a, pants: 0x5a4a3a, ui: '#e0a020' },
  bluecat: { n: '러시안 블루', b: 0x8f9bb0, d: 0x6f7b90, l: 0xc9d2e0, kind: 'cat', shirt: 0xff9f6b, pants: 0x3b4f7a, ui: '#ff8a4c' },
  samoyed: { n: '사모예드', b: 0xfbfbf7, d: 0xe3ddd0, l: 0xffffff, kind: 'dog', up: 1, shirt: 0x4fc9c0, pants: 0x4a6fa5, ui: '#2fb3a8' },
  snake: { n: '콘스네이크', b: 0xf08a4b, d: 0xc0392b, l: 0xfff1d6, kind: 'snake', shirt: 0xd9e86a, pants: 0x4a4a5a, ui: '#a8b82a' },
};
// 컴퓨터 친구 옷 색(겹치지 않게)과 이름
const BOT_SHIRTS = [[0x5fa8ff, '#4f9dff'], [0x7fd47c, '#3fae6a'], [0xb48cff, '#9b6cf0'], [0xffc94a, '#e0a020'], [0xff9f6b, '#ff8a4c'], [0x4fc9c0, '#2fb3a8'], [0xd9e86a, '#a8b82a'], [0xf27373, '#e04848'], [0x8a8fa8, '#6a7088'], [0x6fe0ff, '#28b8e0']];
const BOT_NAMES = ['콩이', '몽이', '나비', '스르르', '방울', '보리', '두부', '호두', '모카', '별이'];
const NB = 10;
const PET_IDS = Object.keys(PETS);
const SKIN = 0xffd9b8, SHOE = 0xffffff, SOLE = 0x8a6a50;
const matCache = {};
function mat(c) { return matCache[c] || (matCache[c] = new MeshLambertMaterial({ color: c })); }
function box(w, h, d, c, x, y, z, parent) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat(c));
  m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
// ---------- 옷장 아이템 (보석으로 사요) ----------
const ITEMS = [
  { id: 'cap', slot: 'hat', n: '야구 모자', p: 10, e: '🧢' },
  { id: 'ribbon', slot: 'hat', n: '큰 리본', p: 12, e: '🎀' },
  { id: 'flower', slot: 'hat', n: '꽃 머리핀', p: 15, e: '🌼' },
  { id: 'wizard', slot: 'hat', n: '마법사 모자', p: 30, e: '🪄' },
  { id: 'crown', slot: 'hat', n: '반짝 왕관', p: 45, e: '👑' },
  { id: 'glasses', slot: 'face', n: '동그란 안경', p: 10, e: '👓' },
  { id: 'shades', slot: 'face', n: '선글라스', p: 20, e: '🕶️' },
  { id: 'starcheek', slot: 'face', n: '별 스티커', p: 8, e: '⭐' },
  { id: 'bag', slot: 'back', n: '작은 가방', p: 15, e: '🎒' },
  { id: 'cape', slot: 'back', n: '영웅 망토', p: 25, e: '🦸' },
  { id: 'wings', slot: 'back', n: '천사 날개', p: 50, e: '🪽' },
  { id: 'rocket', slot: 'back', n: '장난감 로켓', p: 60, e: '🚀' },
  ...[['s_red', 0xf25c5c, '빨강'], ['s_orange', 0xff9f45, '주황'], ['s_yellow', 0xffd84a, '노랑'], ['s_mint', 0x6fe0b8, '민트'],
    ['s_sky', 0x6fc3ff, '하늘'], ['s_purple', 0xa98cff, '보라'], ['s_black', 0x3a3a48, '까망'], ['s_white', 0xf4f4f4, '하양']]
    .map(([id, c, n]) => ({ id, slot: 'shirt', n: n + ' 티셔츠', p: 5, c })),
];
const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const SLOTS = [['hat', '모자'], ['face', '얼굴'], ['back', '등'], ['shirt', '옷 색']];
function addWear(P, wear, head, body, H, ey, ez) {
  const hat = wear.hat, face = wear.face, back = wear.back;
  if (hat === 'cap') { box(0.9, 0.18, 0.76, 0xf25c5c, 0, H + 0.09, 0, head); box(0.6, 0.05, 0.32, 0xf25c5c, 0, H + 0.02, 0.5, head); box(0.12, 0.06, 0.12, 0xffffff, 0, H + 0.2, 0, head); }
  if (hat === 'ribbon') { const a = box(0.3, 0.22, 0.08, 0xff6f9f, -0.17, H + 0.1, 0.1, head); a.rotation.z = 0.4; const b2 = box(0.3, 0.22, 0.08, 0xff6f9f, 0.17, H + 0.1, 0.1, head); b2.rotation.z = -0.4; box(0.12, 0.12, 0.1, 0xff3f7f, 0, H + 0.1, 0.1, head); }
  if (hat === 'flower') { for (const [x, y] of [[0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]]) box(0.12, 0.12, 0.05, 0xffffff, 0.3 + x, H - 0.02 + y, 0.37, head); box(0.08, 0.08, 0.06, 0xffd23f, 0.3, H - 0.02, 0.38, head); }
  if (hat === 'wizard') { box(1.05, 0.05, 0.95, 0x6b4fc8, 0, H + 0.02, 0, head); [0.62, 0.48, 0.34, 0.2].forEach((w, i) => box(w, 0.18, w, 0x7b5fd8, i * 0.03, H + 0.12 + i * 0.17, -i * 0.03, head)); box(0.14, 0.14, 0.04, 0xffd23f, 0, H + 0.25, 0.32, head).rotation.z = Math.PI / 4; }
  if (hat === 'crown') { box(0.72, 0.14, 0.62, 0xffc83a, 0, H + 0.07, 0, head); for (const x of [-0.26, 0, 0.26]) box(0.12, 0.14, 0.12, 0xffc83a, x, H + 0.2, 0.25, head); for (const x of [-0.26, 0.26]) box(0.12, 0.14, 0.12, 0xffc83a, x, H + 0.2, -0.25, head); box(0.1, 0.1, 0.03, 0xff4f7a, 0, H + 0.07, 0.32, head); }
  if (face === 'glasses') for (const sx of [-1, 1]) { const x = sx * 0.2; box(0.26, 0.035, 0.02, 0x3b2414, x, ey + 0.13, ez + 0.03, head); box(0.26, 0.035, 0.02, 0x3b2414, x, ey - 0.13, ez + 0.03, head); box(0.035, 0.26, 0.02, 0x3b2414, x - 0.13, ey, ez + 0.03, head); box(0.035, 0.26, 0.02, 0x3b2414, x + 0.13, ey, ez + 0.03, head); if (sx > 0) box(0.14, 0.035, 0.02, 0x3b2414, 0, ey + 0.05, ez + 0.03, head); }
  if (face === 'shades') { for (const sx of [-1, 1]) box(0.28, 0.2, 0.03, 0x1e1e2a, sx * 0.2, ey, ez + 0.03, head); box(0.7, 0.04, 0.03, 0x1e1e2a, 0, ey + 0.08, ez + 0.03, head); box(0.06, 0.05, 0.035, 0xffffff, -0.27, ey + 0.04, ez + 0.04, head); }
  if (face === 'starcheek') { const a = box(0.12, 0.12, 0.02, 0xffd23f, 0.3, ey - 0.15, ez + 0.02, head); a.rotation.z = Math.PI / 4; box(0.12, 0.12, 0.02, 0xffd23f, 0.3, ey - 0.15, ez + 0.025, head); }
  if (back === 'bag') { box(0.46, 0.46, 0.2, 0xff9f45, 0, 1.02, -0.27, body); box(0.3, 0.16, 0.04, 0xffc98a, 0, 0.92, -0.38, body); }
  if (back === 'cape') { const c = box(0.62, 0.8, 0.04, 0xe8405a, 0, 0.85, -0.22, body); c.rotation.x = 0.18; box(0.62, 0.08, 0.1, 0xffd23f, 0, 1.26, -0.17, body); }
  if (back === 'wings') for (const sx of [-1, 1]) { const w = box(0.5, 0.36, 0.05, 0xffffff, sx * 0.33, 1.15, -0.28, body); w.rotation.y = sx * 0.5; w.rotation.z = sx * 0.3; const w2 = box(0.36, 0.2, 0.05, 0xe6f2ff, sx * 0.42, 0.95, -0.3, body); w2.rotation.y = sx * 0.5; }
  if (back === 'rocket') for (const sx of [-1, 1]) { box(0.17, 0.5, 0.17, 0xc9d2e0, sx * 0.15, 1.02, -0.3, body); box(0.12, 0.12, 0.12, 0xf25c5c, sx * 0.15, 1.33, -0.3, body).rotation.y = Math.PI / 4; box(0.12, 0.1, 0.12, 0xffa020, sx * 0.15, 0.72, -0.3, body); }
}
function makePet(id, shirt, wear) {
  const P = Object.assign({}, PETS[id]); if (shirt) P.shirt = shirt;
  if (wear && wear.shirt && ITEM[wear.shirt]) P.shirt = ITEM[wear.shirt].c;
  const g = new Group(), body = new Group();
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
    if (P.bands) for (const z of [0.15, -0.15]) box(0.84, 0.03, 0.12, P.l, 0, H + 0.005, z, head);
    if (P.spots) for (const [x, y, z] of [[-0.2, 0.5, 0.3], [0.25, 0.4, 0.36], [0, 0.61, -0.1], [0.3, 0.61, 0.1], [-0.3, 0.61, -0.2]]) box(0.09, 0.03, 0.09, P.d, x, y, z, head);
  } else if (P.kind === 'cat') {
    for (const sx of [-1, 1]) {
      const e = box(0.24, 0.24, 0.12, P.b, sx * 0.26, H + 0.04, 0.05, head); e.rotation.z = Math.PI / 4;
      const i2 = box(0.12, 0.12, 0.02, 0xffb0b8, sx * 0.26, H + 0.03, 0.115, head); i2.rotation.z = Math.PI / 4;
    }
    for (const x of [-0.18, 0, 0.18]) box(0.08, 0.02, 0.3, P.d, x, H + 0.005, -0.1, head);
  } else if (P.kind === 'snake') {
    box(0.86, 0.12, 0.74, P.d, 0, H - 0.04, 0, head);
    for (const [x, z] of [[-0.2, 0.15], [0.22, -0.1], [-0.05, -0.25]]) box(0.16, 0.04, 0.14, P.l, x, H + 0.03, z, head);
    box(0.05, 0.03, 0.16, 0xe8406a, 0, 0.1, ez + 0.07, head);
    box(0.06, 0.03, 0.05, 0xe8406a, -0.03, 0.1, ez + 0.17, head); box(0.06, 0.03, 0.05, 0xe8406a, 0.03, 0.1, ez + 0.17, head);
  } else if (P.up) {
    for (const sx of [-1, 1]) {
      const e = box(0.2, 0.26, 0.12, P.b, sx * 0.26, H + 0.06, 0, head); e.rotation.z = sx * 0.25;
      box(0.1, 0.14, 0.02, 0xffc0c8, sx * 0.26, H + 0.05, 0.065, head).rotation.z = sx * 0.25;
    }
    box(0.34, 0.2, 0.14, P.l, 0, ey - 0.15, ez + 0.05, head);
    box(0.1, 0.07, 0.04, 0x2b1a10, 0, ey - 0.08, ez + 0.12, head);
  } else {
    for (const sx of [-1, 1]) { const e = box(0.14, 0.36, 0.22, P.d, sx * 0.45, H - 0.18, 0, head); e.rotation.z = sx * 0.15; }
    box(0.34, 0.2, 0.14, P.l, 0, ey - 0.15, ez + 0.05, head);
    box(0.1, 0.07, 0.04, 0x2b1a10, 0, ey - 0.08, ez + 0.12, head);
  }
  if (wear) addWear(P, wear, head, body, H, ey, ez);
  g.userData = { legL, legR, armL, armR, head, body };
  for (const part of [body, legL, legR, armL, armR, head]) bake(part);
  return g;
}
// 한 부분의 상자들을 하나로 합쳐(정점 색) 그리기 횟수를 줄임: 친구 11명이어도 가볍게
const vcMat = new MeshLambertMaterial({ vertexColors: true });
function bake(group) {
  const ms = group.children.filter(c => c.isMesh);
  if (!ms.length) return;
  const geos = ms.map(m => {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix), n = g.attributes.position.count, col = new Float32Array(n * 3), c = m.material.color;
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new BufferAttribute(col, 3));
    m.geometry.dispose(); return g;
  });
  for (const m of ms) group.remove(m);
  group.add(new Mesh(mergeGeometries(geos), vcMat));
}
function animPet(g, t, speed, air) {
  const u = g.userData, k = Math.min(1, speed / 4), sw = air ? 0.6 : Math.sin(t * 11) * k * 0.9;
  u.legL.rotation.x = air ? -0.6 : sw; u.legR.rotation.x = air ? 0.35 : -sw;
  u.armL.rotation.x = air ? -2.6 : -sw * 0.9; u.armR.rotation.x = air ? -2.6 : sw * 0.9;
  u.body.position.y = air ? 0 : Math.abs(Math.sin(t * 11)) * k * 0.06;
  u.head.rotation.z = air ? 0 : Math.sin(t * 5.5) * k * 0.05;
}

// ---------- 세상 ----------
// 100층 탑. 발판은 층마다 정해진 씨앗으로 만들어서 언제나 같은 탑(이어하기에 필요)
const NF = 100, FLOOR_Y = Array.from({ length: NF + 1 }, (_, i) => i * 10);
const TOWER_ID = 'T100-1';
const FR = 6.5, PR_RING = 9.5, PILLAR = 2.2, WALK_A = 1.3;
const FLOOR_A = [];       // 층 f에 올라서는 각도
const cols = [];          // 충돌체
const vanishers = [], movers = [];
// 높이 10m(한 층)마다 나눠 둠: 가까운 층만 충돌 검사·그리기
const bucket = y => y < 0 ? 0 : y >= NF * 10 ? NF : Math.floor(y / 10);
const colsBy = Array.from({ length: NF + 1 }, () => []), solidsBy = Array.from({ length: NF + 1 }, () => []), gemsBy = Array.from({ length: NF + 1 }, () => []);
let groups = [];
let goal = null;

const cv = document.getElementById('cv');
const renderer = new WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = SRGBColorSpace;
const scene = new Scene();
const SKY = [[0, new Color(0x9fd8f7)], [400, new Color(0xb8e4ff)], [650, new Color(0xffc9a8)], [850, new Color(0xb08ad8)], [1000, new Color(0x6a6ab8)]];
scene.background = new Color(0x9fd8f7);
scene.fog = new Fog(0x9fd8f7, 40, 110);
const camera = new PerspectiveCamera(60, 1, 0.1, 200);
scene.add(new HemisphereLight(0xffffff, 0xd8c8a8, 2.6));
const sun = new DirectionalLight(0xffffff, 1.5); sun.position.set(20, 40, 15); scene.add(sun);
function skyAt(y) {
  for (let i = 1; i < SKY.length; i++) if (y <= SKY[i][0]) { scene.background.copy(SKY[i - 1][1]).lerp(SKY[i][1], (y - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0])); scene.fog.color.copy(scene.background); return; }
}

function addCol(c) {
  cols.push(c);
  for (let b = bucket(c.y0 + 0.01); b <= bucket(c.y1); b++) colsBy[b].push(c);
  if (c.mesh && !c.noCam) solidsBy[bucket(c.y1 - 0.01)].push(c.mesh);
}
function addCyl(x, y1, z, r, th, color, opt = {}) {
  const m = new Mesh(new CylinderGeometry(r, r, th, opt.seg || 20), mat(color));
  m.position.set(x, y1 - th / 2, z); groups[bucket(y1 - 0.01)].add(m);
  const rim = new Mesh(new CylinderGeometry(r * 0.86, r * 0.86, 0.04, opt.seg || 20), mat(opt.top || lighten(color)));
  rim.position.y = th / 2 + 0.01; m.add(rim);
  const c = Object.assign({ type: 'cyl', x, z, r, y1, y0: y1 - th, mesh: m, on: true, dx: 0, dy: 0, dz: 0 }, opt);
  addCol(c);
  return c;
}
function lighten(c) { const k = new Color(c); k.lerp(new Color(0xffffff), 0.35); return k.getHex(); }

// 층 f(0~99)의 발판 계획: 위로 갈수록 틈이 넓고, 발판이 작고, 움직이는 발판이 빠르고 많아짐
function floorPlan(f) {
  const rnd = mulberry(9000 + f * 7), d = f / (NF - 1), last = f === NF - 1;
  const LASTK = ['m', 'x', 't', 'xv', 'x', 'm', 'xv', 'x', 't', 'x', 'u', 'x', 'm', 'xv', 'x', 't'];
  const n = last ? LASTK.length : f >= 80 ? 8 : 9;
  const pads = [];
  for (let i = 0; i < n; i++) {
    let k = 's';
    // 마지막 층: 아주 작은 발판, 빠르게 움직이는 발판과 사라지는 발판이 번갈아 나옴
    if (last) k = LASTK[i];
    else if (f >= 2) {
      const w = { s: Math.max(0, 1 - 1.35 * d) + (f < 10 ? 0.8 : 0), x: f >= 1 ? 0.2 + d : 0, m: f >= 2 ? 0.25 + d : 0, v: f >= 3 ? 0.2 + d : 0, u: f >= 4 ? 0.2 + d : 0, t: f >= 7 ? 0.2 + d : 0 };
      let sum = 0; for (const q in w) sum += w[q];
      let x = rnd() * sum; for (const q in w) { x -= w[q]; if (x <= 0) { k = q; break; } }
      // 위아래 발판 두 개 연속, 사라지는 발판 바로 다음 위아래 발판은 없음 (기다릴 수 없는 곳은 안 만듦)
      if (k === 'u' && pads[i - 1] && (pads[i - 1].k === 'u' || pads[i - 1].vanish)) k = 'x';
    }
    const p = { k, r: 1.15 - 0.4 * d, gap: 0.8 + 1.9 * d + (rnd() - 0.5) * 0.2 + (f >= 90 ? 0.1 : 0) };
    const lastV = k === 'xv'; if (lastV) p.k = k = 'x';
    if (k === 'x') p.r = Math.max(0.55, p.r * 0.72);
    if (last) { p.r = k === 'x' ? 0.45 : 0.55; p.gap = 2.5; }
    if (k === 'm') p.move = { rad: 0.9 + 0.8 * d, ay: 0, ang: 0, w: 1.0 + 1.1 * d + rnd() * 0.2, ph: rnd() * 6 };
    if (k === 'u') p.move = { rad: 0, ay: 0.4 + 0.2 * d, ang: 0, w: 1.0 + 0.9 * d, ph: rnd() * 6 };
    if (k === 't') p.move = { rad: 0, ay: 0, ang: 0.06 + 0.07 * d, w: 1.1 + 1.0 * d, ph: rnd() * 6 };
    // 높은 층: 움직이는 발판이 사라지기도 함
    if (k === 'v' || (k === 'x' && !last && rnd() < (d - 0.45) * 1.3) || lastV) p.vanish = { shake: Math.max(0.55, 1.0 - 0.45 * d), gone: 2.2 + 1.0 * d };
    if (last && p.move) p.move.w = 2.3;
    if (i === 0) p.gap = 0;
    pads.push(p);
  }
  // 사라지는 발판 다음이 움직이는 발판이면 기다릴 수가 없으니 사라지지 않게 함 (어렵지만 언제나 갈 수 있게)
  for (let i = 0; i < pads.length - 1; i++) if (pads[i].vanish && pads[i + 1].move) { pads[i].vanish = null; if (pads[i].k === 'v') pads[i].k = 's'; }
  return pads;
}

function buildWorld() {
  groups = Array.from({ length: NF + 1 }, () => { const g = new Group(); scene.add(g); return g; });
  // 땅 (1층 바닥)
  const ground = new Mesh(new CylinderGeometry(45, 45, 1, 48), mat(0x8fd16a));
  ground.position.y = -0.5; groups[0].add(ground);
  addCol({ type: 'cyl', x: 0, z: 0, r: 45, y1: 0, y0: -1, on: true, dx: 0, dy: 0, dz: 0, floor: 0, ground: 1, mesh: ground });
  const rnd = mulberry(7);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = 15 + rnd() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (rnd() < 0.5) {
      const t = new Group(); t.position.set(x, 0, z);
      box(0.5, 1.4, 0.5, 0x9c6b3e, 0, 0.7, 0, t);
      box(1.8, 1.4, 1.8, [0x6cc46a, 0x7fd47c, 0xffb7d0][i % 3], 0, 2, 0, t);
      box(1.2, 0.8, 1.2, [0x8bdc87, 0x9ae397, 0xffcfe0][i % 3], 0, 3, 0, t);
      groups[0].add(t);
    } else box(0.25, 0.25, 0.25, [0xff8fb0, 0xffe066, 0xffffff, 0xb79cff][i % 4], x, 0.13, z, groups[0]);
  }
  // 구름 (높이 따라 흩어 둠)
  for (let i = 0; i < 160; i++) {
    const a = rnd() * Math.PI * 2, r = 22 + rnd() * 30, cl = new Group(), y = 6 + rnd() * 1000;
    cl.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    for (let k = 0; k < 4; k++) box(2 + rnd() * 2.5, 1 + rnd(), 2 + rnd() * 2, 0xffffff, (k - 1.5) * 1.6, rnd() * 0.6, rnd() * 1.2, cl);
    groups[bucket(y)].add(cl);
  }
  const floorCol = [0x9fe3c9, 0xc9b6ff, 0xffc79f, 0xa8dcff, 0xffb3c9, 0xd7f08a, 0xffd59a, 0xb8c4ff, 0xf7b8ff, 0xffe27a];
  const pillarCol = [0xf3e3c8, 0xe9ddff, 0xffe6d2, 0xdff1ff, 0xffe3ec, 0xeef8d6, 0xfff0dc, 0xe5e9ff, 0xfbe5ff, 0xfff6cc];
  const COL = { m: 0x5d8dff, u: 0x47c8c0, t: 0xffa24c, v: 0xff8fb8, x: 0xb3e98a };
  const sCol = [0x7fd0f5, 0xffe27a, 0xa8e6a1];
  FLOOR_A[0] = -Math.PI / 2;
  for (let f = 0; f < NF; f++) {
    const plan = floorPlan(f), list = [];
    let a = FLOOR_A[f] + WALK_A, prevR = 0;
    const n = plan.length, F = FLOOR_Y[f];
    for (let i = 0; i < n; i++) {
      const p = plan[i];
      if (i > 0) a += (p.gap + prevR + p.r) / PR_RING;
      prevR = p.r;
      const y = F + 1 + i * (9 / n) + 0.1;
      const opt = { pad: 1, floorOf: f, kind: p.k, move: p.move, vanish: p.vanish ? 1 : 0, vShake: p.vanish && p.vanish.shake, vGone: p.vanish && p.vanish.gone };
      const color = p.vanish ? COL.v : COL[p.k] || sCol[(i + f) % 3];
      const c = addCyl(Math.cos(a) * PR_RING, y, Math.sin(a) * PR_RING, p.r, 0.5, color, opt);
      c.ang = a; c.baseY = y; c.gapPrev = p.gap;
      if (p.move) movers.push(c);
      if (p.vanish) { c.vt = 0; c.state = 0; vanishers.push(c); c.mesh.material = c.mesh.material.clone(); c.mesh.material.transparent = true; if (p.move) c.mesh.children[0].material = mat(COL[p.k]); }
      list.push(c);
    }
    PADS[f] = list;
    FLOOR_A[f + 1] = a + 0.12;
    // 층 바닥 + 기둥 + 창문
    const top = f + 1 === NF, ten = (f + 1) % 10 === 0;
    const fc = addCyl(0, FLOOR_Y[f + 1], 0, top ? 7 : FR, 0.6, top ? 0xffe27a : ten ? 0xffd23f : floorCol[(f + 1) % 10], { floor: f + 1, seg: 36 });
    if (top) goal = fc;
    addCyl(0, FLOOR_Y[f + 1] - 0.6, 0, PILLAR, 10 - 0.6, pillarCol[f % 10], { seg: 18, pillar: 1 });
    for (let k = 0; k < 4; k++) {
      const wa = k / 4 * Math.PI * 2 + f * 0.5, w = box(0.7, 1.1, 0.1, 0x6e8fb8, Math.sin(wa) * (PILLAR + 0.01), F + 5, Math.cos(wa) * (PILLAR + 0.01), groups[f]);
      w.rotation.y = wa;
    }
    // 보석: 작은 보석 4개 + 어려운 발판 위 큰 별
    const gi = [1, 3, 5, 7].filter(i => i < n);
    for (const i of gi) addGem(list[i], 1);
    const hard = list.filter((c, i) => c.kind !== 's' && !gi.includes(i));
    addGem(hard.length ? hard[f % hard.length] : list[n - 1], 5);
    // 깃발(체크포인트). 10층마다 큰 금색 깃발
    if (!top) {
      const fl = new Group(), fa = FLOOR_A[f + 1] - 0.45;
      fl.position.set(Math.cos(fa) * 4.6, FLOOR_Y[f + 1], Math.sin(fa) * 4.6);
      box(0.12, ten ? 3 : 2, 0.12, 0xffffff, 0, ten ? 1.5 : 1, 0, fl); box(ten ? 1.4 : 0.9, ten ? 0.8 : 0.55, 0.05, ten ? 0xffc83a : 0xff6f9f, ten ? 0.72 : 0.48, ten ? 2.6 : 1.7, 0, fl);
      groups[f + 1].add(fl);
    }
  }
  // 꼭대기 별
  const star = new Group(); star.position.set(0, FLOOR_Y[NF], 0);
  box(0.3, 2.2, 0.3, 0xffffff, 0, 1.1, 0, star);
  const s1 = box(1.4, 1.4, 0.3, 0xffd23f, 0, 3, 0, star); s1.rotation.z = Math.PI / 4;
  box(1.4, 1.4, 0.3, 0xffd23f, 0, 3, 0, star);
  groups[NF].add(star); goal.star = star;
}
let visB = -99;
function showNear(y) {
  const cb = bucket(y); if (cb === visB) return; visB = cb;
  groups.forEach((g, b) => g.visible = Math.abs(b - cb) <= 3);
}
const gems = [];
const gemGeo = new BoxGeometry(0.34, 0.34, 0.34), starGeo = new BoxGeometry(0.7, 0.7, 0.18);
const gemMats = [new MeshLambertMaterial({ color: 0x3fd8ff, emissive: 0x0a5070 }), new MeshLambertMaterial({ color: 0xff6fb0, emissive: 0x701040 }), new MeshLambertMaterial({ color: 0x8f7bff, emissive: 0x2a1a70 })];
const starMat = new MeshLambertMaterial({ color: 0xffd23f, emissive: 0x806000 });
function addGem(c, val) {
  const g = new Group();
  if (val > 1) { const a = new Mesh(starGeo, starMat), b = new Mesh(starGeo, starMat); a.rotation.z = Math.PI / 4; g.add(a, b); }
  else { const m = new Mesh(gemGeo, gemMats[gems.length % 3]); m.rotation.set(Math.PI / 4, 0, Math.PI / 4); g.add(m); }
  const b = bucket(c.y1);
  groups[b].add(g); const o = { g, c, val, taken: false, ph: gems.length, id: gems.length };
  gems.push(o); gemsBy[b].push(o);
}
function updateGems(t) {
  for (let b = Math.max(0, visB - 3); b <= Math.min(NF, visB + 3); b++) for (const o of gemsBy[b]) {
    if (o.taken) continue;
    o.g.position.set(o.c.x, o.c.y1 + 1.0 + Math.sin(t * 3 + o.ph) * 0.12, o.c.z);
    o.g.rotation.y = t * 2 + o.ph;
  }
}
function pickGems(r) {
  const b = r.b, cb = bucket(b.y);
  for (let k = Math.max(0, cb - 1); k <= Math.min(NF, cb + 1); k++) for (const o of gemsBy[k]) {
    if (o.taken) continue;
    const p = o.g.position, dx = p.x - b.x, dz = p.z - b.z, dy = p.y - (b.y + 0.9);
    if (dx * dx + dz * dz < 0.8 && Math.abs(dy) < 1.1) {
      // 먹는 즉시 저장 (갑자기 꺼져도 남음)
      o.taken = true; o.g.visible = false; runGems += o.val; S.gems += o.val; save();
      sfx(o.val > 1 ? 'star' : 'gem'); if (o.val > 1) say('큰 별! 보석 +5', 1.1);
    }
  }
}
let runGems = 0;
const PADS = [];
// 층 f에 올라서는 각도 (발판 나선이 끝나는 곳)
function spiralStart(f) { return FLOOR_A[f]; }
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
      c.mesh.material.opacity = 0.4 + 0.6 * Math.max(0, c.vt / c.vShake);
      if (c.vt <= 0) { c.state = 2; c.vt = c.vGone; c.on = false; c.mesh.visible = false; }
    } else if (c.state === 2) {
      c.vt -= dt; if (c.vt <= 0) { c.state = 0; c.on = true; c.mesh.visible = true; c.mesh.position.x = c.x; c.mesh.material.opacity = 1; }
    }
  }
  if (goal.star) { goal.star.rotation.y = t * 1.2; }
  updateGems(t);
}
// 사라지는 발판은 내가 밟을 때만 사라짐 (컴퓨터 친구 10명이 다 없애 버리지 않게)
function stepOn(c) { if (c && c.vanish && c.state === 0) { c.state = 1; c.vt = c.vShake; sfx('shake'); } }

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
  const b0 = bucket(b.y - 1), b1 = bucket(b.y + BH + 0.5);
  for (let k = b0; k <= b1; k++) for (const c of colsBy[k]) {
    if (!c.on) continue;
    const dx = b.x - c.x, dz = b.z - c.z, d2 = dx * dx + dz * dz, R = c.r + BR;
    if (d2 >= R * R) continue;
    if (b.y >= c.y1 || b.y + BH <= c.y0) continue;
    const d = Math.sqrt(d2);
    // 위에서 내려옴 → 착지 (작은 턱은 올라섬)
    if (py >= c.y1 - 0.08 - Math.max(0, c.dy) || (c.y1 - b.y < 0.35 && was && b.vy <= 0.1 && d < c.r + BR * 0.2)) {
      b.y = c.y1; if (b.vy < 0) b.vy = 0; b.ground = c; continue;
    }
    if (py + BH <= c.y0 + 0.05 && b.vy > 0) { b.y = c.y0 - BH; b.vy = 0; continue; }
    // 옆으로 밀어냄
    const kk = d > 1e-4 ? (R - d) / d : 0;
    if (d > 1e-4) { b.x += dx * kk; b.z += dz * kk; const vn = (b.vx * dx + b.vz * dz) / d; if (vn < 0) { b.vx -= vn * dx / d; b.vz -= vn * dz / d; } }
    else b.x += R;
  }
  // 바닥에 붙어 있게: 땅 바로 위에 살짝 떠 있으면 내려붙임
  if (!b.ground && was && b.vy <= 0) {
    const g = groundUnder(b.x, b.z, b.y + 0.05);
    if (g && b.y - g.y1 < 0.25) { b.y = g.y1; b.vy = 0; b.ground = g; }
  }
  if (b.ground) { b.air = 0; if (b.ground !== was && b.isMe) stepOn(b.ground); b.lastGround = b.ground; } else b.air += dt;
}
function groundUnder(x, z, y) {
  let best = null;
  const cb = bucket(y);
  for (let k = Math.max(0, cb - 1); k <= cb; k++) for (const c of colsBy[k]) {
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
    else if (k === 'gem') { tone(1046, 1568, 0.09, 'square', 0.05); tone(1568, 2093, 0.1, 'square', 0.04, 0.07); }
    else if (k === 'star') { [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.1, 'square', 0.05, i * 0.06)); }
    else if (k === 'buy') { [659, 880, 1319].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.1, i * 0.08)); }
    else if (k === 'no') tone(220, 160, 0.2, 'triangle', 0.1);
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

function makeRunner(pet, isBot, idx, hat) {
  const shirt = isBot ? BOT_SHIRTS[idx - 1] : null;
  // 컴퓨터 친구도 가끔 모자를 씀
  const hats = ['', '', 'cap', 'ribbon', 'flower', 'wizard', 'crown'];
  if (hat == null) hat = hats[(Math.random() * hats.length) | 0];
  const mesh = makePet(pet, shirt && shirt[0], isBot ? { hat } : S.wear); scene.add(mesh);
  const sh = new Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  const [da, r] = SLOT[idx], a = spiralStart(0) + da;
  const b = makeBody(Math.cos(a) * r, 0, Math.sin(a) * r);
  return { pet, isBot, mesh, sh, b, check: 0, finish: 0, floor: 0, coy: 0, buf: 0, held: false, anim: 0, wp: 0, think: 0, mistake: 0, name: isBot ? BOT_NAMES[idx - 1] : '나', ui: shirt ? shirt[1] : PETS[pet].ui, idx, hat };
}
// 출발 자리: 나는 맨 앞 가운데, 컴퓨터 친구는 두 줄로
const SLOT = [[0, 6.3], [-0.36, 6.3], [-0.24, 6.3], [-0.12, 6.3], [0.12, 6.3], [0.24, 6.3], [-0.3, 7.7], [-0.15, 7.7], [0, 7.7], [0.15, 7.7], [0.3, 7.7]];
function clearRunners() { for (const r of all) if (r) { scene.remove(r.mesh); scene.remove(r.sh); } }
function resetWorld() {
  for (const o of gems) { o.taken = false; o.g.visible = true; }
  runGems = 0;
  for (const c of vanishers) { c.state = 0; c.on = true; c.mesh.visible = true; c.mesh.material.opacity = 1; c.mesh.position.x = c.x; }
}

// ---------- 이어하기: 층에 오를 때마다·몇 초마다·화면이 꺼질 때 진행을 저장 ----------
const RUN_KEY = 'kongTower.run';
function loadRun() {
  try { const r = JSON.parse(localStorage.getItem(RUN_KEY)); if (r && r.tid === TOWER_ID && r.bots && r.bots.length === NB && PETS[r.pet]) return r; } catch (e) {}
  return null;
}
function saveRun() {
  if (!me || me.finish || state === 'title' || state === 'end') return;
  const r = { tid: TOWER_ID, pet: me.pet, check: me.check, t: +runT.toFixed(1), gems: runGems, taken: gems.filter(o => o.taken).map(o => o.id),
    bots: bots.map(b => ({ pet: b.pet, name: b.name, idx: b.idx, hat: b.hat, speed: b.speed, bad: b.bad, check: b.check, finish: b.finish })), res: results };
  try { localStorage.setItem(RUN_KEY, JSON.stringify(r)); } catch (e) {}
}
function clearRun() { try { localStorage.removeItem(RUN_KEY); } catch (e) {} }
let runSaveT = 0;

function startGame(resume) {
  const R = resume ? loadRun() : null;
  if (!R) clearRun();
  clearRunners(); resetWorld(); results.length = 0;
  if (R) {
    // 저장된 친구로 이어함 (옷장에서 바꾼 옷은 그대로 반영)
    me = makeRunner(R.pet, false, 0); me.b.isMe = true;
    bots = R.bots.map(o => { const r = makeRunner(o.pet, true, o.idx, o.hat); Object.assign(r, { name: o.name, speed: o.speed, bad: o.bad, check: o.check, finish: o.finish }); r.wps = buildWaypoints(); return r; });
    for (const id of R.taken) { const o = gems[id]; if (o) { o.taken = true; o.g.visible = false; } }
    runGems = R.gems || 0; results.push(...(R.res || []));
    all = [me, ...bots];
    me.check = R.check;
    for (const r of all) { if (r.finish) { r.check = NF; Object.assign(r.b, { x: 0, z: 0, y: FLOOR_Y[NF] }); r.wp = r.wps ? r.wps.length : 0; } else if (r.check > 0) respawn(r, true); }
    makeDots();
    const p0 = PADS[me.check][0];
    for (const r of all) r.b.face = Math.atan2(p0.x - r.b.x, p0.z - r.b.z);
    camYaw = me.b.face + Math.PI; camPitch = 0.38; camDist = 8; camCur = 8;
    runT = R.t || 0; state = 'count'; countT = 3.2;
    document.body.classList.add('playing');
    for (const o of ['ovTitle', 'ovEnd', 'ovPause']) $(o).classList.remove('on');
    updateHud(); say((me.check + 1) + '층부터 이어해요', 1.4);
    return;
  }
  const others = PET_IDS.filter(p => p !== S.pet);
  me = makeRunner(S.pet, false, 0); me.b.isMe = true;
  others.sort(() => Math.random() - 0.5);
  // 고르지 않은 친구 7종 + 모자라는 만큼 다시 (옷 색으로 구분). 속도와 실수 확률은 저마다 다름
  const pets = []; while (pets.length < NB) pets.push(...others.slice().sort(() => Math.random() - 0.5));
  const names = BOT_NAMES.map((_, i) => i).sort(() => Math.random() - 0.5);
  bots = pets.slice(0, NB).map((pet, i) => {
    const r = makeRunner(pet, true, i + 1); const k = names[i] / (NB - 1);
    r.name = BOT_NAMES[names[i]]; r.speed = 0.95 - k * 0.17 + Math.random() * 0.02; r.bad = 0.05 + k * 0.17; r.wps = buildWaypoints(); return r;
  });
  all = [me, ...bots];
  const p0 = PADS[0][0];
  for (const r of all) r.b.face = Math.atan2(p0.x - r.b.x, p0.z - r.b.z);
  makeDots();
  camYaw = me.b.face + Math.PI; camPitch = 0.38; camDist = 8; camCur = 8;
  runT = 0; state = 'count'; countT = 3.2;
  document.body.classList.add('playing');
  for (const o of ['ovTitle', 'ovEnd', 'ovPause']) $(o).classList.remove('on');
  updateHud(); say('준비…', 1); saveRun();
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
    for (let i = 1; i <= steps; i++) { const a = sa + da * i / steps; w.push({ c: floorC, x: Math.cos(a) * 4.7, z: Math.sin(a) * 4.7, walk: 1, fi: f }); }
    for (const p of PADS[f]) w.push({ c: p, fi: f });
    const up = cols.find(c => c.floor === f + 1);
    const a2 = spiralStart(f + 1);
    w.push({ c: up, x: Math.cos(a2) * 4.7, z: Math.sin(a2) * 4.7, walk: 1, land: 1, fi: f });
  }
  return w;
}

function botThink(r, dt) {
  const b = r.b, wps = r.wps;
  if (r.wp >= wps.length) return [0, 0, false];
  let w = wps[r.wp];
  if (r.hold > 0 && b.ground && !(b.ground.vanish && b.ground.state)) { r.hold -= dt; return [0, 0, false]; }
  // 떨어져서 아래 층이나 앞 발판에 내려앉았으면 거기서부터 다시 길을 찾음
  const g0 = b.ground;
  if (g0 && g0 !== w.c) {
    const F = g0.ground ? 0 : g0.floor;
    // 아래 층으로 떨어졌거나, 같은 층 발판을 오르다 떨어져 층 바닥에 내려앉음 → 그 층 걷기부터 다시
    const padStart = F != null ? wps.findIndex(x => x.fi === F && x.c.pad) : -1;
    if (F != null && (F < w.fi || (F === w.fi && r.wp > padStart))) { r.wp = wps.findIndex(x => x.fi === F); w = wps[r.wp]; }
    else if (g0.pad) { const j = wps.findIndex(x => x.c === g0); if (j >= 0 && j < r.wp - 1) { r.wp = j + 1; w = wps[r.wp]; } }
  }
  const tx = w.x != null ? w.x : w.c.x, tz = w.x != null ? w.z : w.c.z;
  // 도착 판정
  if (b.ground === w.c) {
    const d = Math.hypot(tx - b.x, tz - b.z);
    if (!w.walk || d < 0.9 || w.land) {
      r.wp++; r.jumped = false;
      if (r.isBot && w.c.pad) r.hold = (1 - r.speed) * 1.4 + (1 - (r.boost || 1)) * 3 + Math.random() * 0.25;
      return botThink(r, 0);
    }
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
    // 너무 높이 올라간 발판은 내려올 때까지 기다림
    if (higher > 1.55 || (higher > 1.4 && !offEdge)) return [0, 0, false];
    // 움직이는 발판이 멀리 가 있으면 가까워질 때까지 끝에서 기다림
    const hm = c => c.move && (c.move.rad || c.move.ang);
    const padGap = Math.hypot(w.c.x - g.x, w.c.z - g.z) - g.r - w.c.r;
    if ((hm(w.c) || hm(g)) && g.pad && w.c.gapPrev != null && padGap > w.c.gapPrev + 0.35) return [0, 0, false];
    const toward = b.vx * dx + b.vz * dz, atEdge = Math.hypot(b.x - g.x, b.z - g.z) > g.r - 0.12;
    if ((near || offEdge) && (toward > RUN * 0.6 || atEdge || near && edge < 1.0) && edge < 4.2 && (!w.c.vanish || w.c.on)) {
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
function stepAll() {
  worldT += STEP;
        updateWorld(worldT, STEP);
        const [mx, mz] = state === 'play' ? readMove() : [0, 0];
        const jp = jumpPressT >= 0; jumpPressT = -1;
        if (window.__autoMe && !me.finish) { me.wps = me.wps || buildWaypoints(); me.speed = 1; me.boost = 1; me.bad = 0; const [ax, az, aj] = botThink(me, STEP); me.auto = true; updateRunner(me, ax, az, aj, true, STEP); }
        else updateRunner(me, mx, mz, jp && state === 'play', jumpHeld, STEP);
        // 봇: 뒤처지면 살짝 빨라지고, 너무 앞서면 느려짐
        for (const bot of bots) {
          const gap = me.b.y - bot.b.y;
          bot.boost = gap > 6 ? 1.12 : gap > 2 ? 1.05 : gap < -15 ? 0.55 : gap < -8 ? 0.7 : gap < -3 ? 0.88 : 1;
          const [bx, bz, bj] = bot.finish ? [0, 0, false] : botThink(bot, STEP);
          updateRunner(bot, bx, bz, bj, true, STEP);
        }
}
let worldT = 0;

const STEP = 1 / 120;
let acc = 0;
function updateRunner(r, mx, mz, jumpNow, jumpHold, dt) {
  const b = r.b;
  if (r.finish) { mx = mz = 0; jumpNow = false; }
  // 컴퓨터 친구의 느림은 층 바닥을 걸을 때와 발판 위에서 머뭇거리는 시간으로만 냄 (점프 거리는 똑같이)
  const sp = r.isBot && b.ground && !b.ground.pad ? RUN * Math.min(1, r.speed * r.boost) : RUN;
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
  if (!r.isBot && !r.finish) pickGems(r);
  // 층 도착 (체크포인트)
  if (b.ground && b.ground.floor > r.check) {
    r.check = b.ground.floor;
    if (r.check === NF) finish(r);
    else if (!r.isBot) {
      sfx('check'); say(r.check + 1 + '층! 깃발 저장', 1.6);
      if (r.check > (S.topFloor || 0)) S.topFloor = r.check;
      save(); saveRun();
    }
  }
  // 떨어지면 마지막 층에서 다시
  const cy = FLOOR_Y[Math.min(r.check, NF)];
  if (r.check > 0 && b.y < cy - 5) respawn(r);
  if (b.y < -10) respawn(r);
}
function respawn(r, quiet) {
  const a = spiralStart(r.check) + (r.check === 0 ? SLOT[r.idx][0] : (r.idx - 5) * 0.09), rr = r.check === 0 ? SLOT[r.idx][1] : 4.4;
  Object.assign(r.b, { x: Math.cos(a) * rr, z: Math.sin(a) * rr, y: FLOOR_Y[r.check] + 0.5, vx: 0, vy: 0, vz: 0, ground: null });
  if (r.isBot || r.auto) { // 그 층의 웨이포인트부터 다시
    const fc = r.check === 0 ? cols.find(c => c.ground) : cols.find(c => c.floor === r.check);
    let i = r.wps.findIndex(w => w.c === fc && !w.land); r.wp = Math.max(0, i);
  }
  if (!r.isBot && !quiet) { sfx('fall'); say('앗! 다시 해 봐요', 1.2); }
}
const results = [];
function finish(r) {
  r.finish = Math.round(runT * 10) / 10;
  results.push({ name: r.name, t: r.finish, me: !r.isBot, pet: r.pet, ui: r.ui });
  if (!r.isBot) {
    sfx('goal'); say('꼭대기 도착!', 2);
    const win = results[0].me;
    S.clears++; if (win) S.wins++;
    clearRun();
    const newBest = !S.best || r.finish < S.best; if (newBest) S.best = r.finish;
    save();
    state = 'done'; doneT = 2.2; doneBest = newBest;
  } else if (!me.finish && results.length === 1) say(r.name + ' 먼저 도착!', 1.8);
}
let doneT = 0, doneBest = false;
const fmtT = t => t >= 60 ? Math.floor(t / 60) + '분 ' + Math.floor(t % 60) + '초' : t.toFixed(1) + '초';
function showEnd() {
  document.body.classList.remove('playing');
  const list = results.slice();
  for (const b of bots.filter(b => !b.finish).sort((a, b) => b.b.y - a.b.y)) list.push({ name: b.name, t: 0, pet: b.pet, ui: b.ui, floor: Math.min(NF, b.check + 1) });
  $('eTitle').textContent = list[0].me ? '1등! 꼭대기 도착!' : '꼭대기 도착!';
  $('eRank').innerHTML = list.map((x, i) => `<div class="${x.me ? 'me' : ''}"><b>${['🥇', '🥈', '🥉'][i] || (i + 1) + '등'}</b><i style="width:14px;height:14px;border-radius:50%;background:${x.ui}"></i>${x.name} <small>${PETS[x.pet].n}</small><em>${x.t ? fmtT(x.t) : x.floor + '층 오르는 중'}</em></div>`).join('');
  $('eGems').textContent = '💎 보석 +' + runGems + ' (모두 ' + S.gems + '개)';
  $('eBest').textContent = (doneBest ? '새 최고 기록! ' : '') + '최고 기록 ' + fmtT(S.best) + ' · 1등 ' + S.wins + '번';
  $('ovEnd').classList.add('on');
}

let msgT = 0;
function say(t, d) { $('msg').textContent = t; $('msg').classList.add('on'); msgT = d; }

function progress(r) { // 0~1 높이
  return clamp(r.b.y / FLOOR_Y[NF], 0, 1);
}
function makeDots() {
  const bar = $('bar'); bar.querySelectorAll('b,i').forEach(e => e.remove());
  for (let f = 10; f < NF; f += 10) { const i = document.createElement('i'); i.style.top = (100 - f / NF * 100) + '%'; bar.append(i); }
  for (const r of [...bots].reverse().concat(me)) { const d = document.createElement('b'); d.style.background = r.ui; if (r === me) d.className = 'me'; bar.append(d); r.dot = d; }
}
function updateHud() {
  if (!me) return;
  $('hFloor').textContent = Math.min(NF, me.check + 1) + '층 / ' + NF + '층';
  $('hTime').textContent = fmtT(runT);
  $('hGem').textContent = '💎 ' + runGems;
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
  const cb = bucket(b.y + 1.5), near = [];
  for (let k = Math.max(0, cb - 1); k <= Math.min(NF, cb + 1); k++) near.push(...solidsBy[k]);
  const hit = ray.intersectObjects(near, false)[0];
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
      while (acc >= STEP) { acc -= STEP; stepAll(); }
      if (state === 'play') { runSaveT += dt; if (runSaveT > 4) { runSaveT = 0; saveRun(); } }
      if (state === 'done') { doneT -= dt; if (doneT <= 0) { state = 'end'; showEnd(); } }
    } else updateWorld(worldT, 0);
    showNear(me.b.y); skyAt(me.b.y);
    for (const r of all) drawRunner(r); updateCamera(dt); updateHud();
  } else if (state === 'title' || state === 'end') {
    worldT += dt; updateWorld(worldT, dt);
    const a = T * 0.12, h = 8 + (0.5 - 0.5 * Math.cos(T * 0.06)) * 90;
    camera.position.set(Math.cos(a) * 30, h + 6, Math.sin(a) * 30); camera.lookAt(0, h, 0);
    showNear(h); skyAt(h);
    for (const r of all) drawRunner(r);
  }
  if (wardOpen) { wardRot += dt * 1.2; snap(S.pet, S.wear, $('wPrev'), wardRot); }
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
// 화면이 꺼지거나 앱이 닫힐 때 바로 저장
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveRun(); save(); pause(); } });
addEventListener('pagehide', () => { saveRun(); save(); });
function goHome() {
  saveRun();
  state = 'title'; document.body.classList.remove('playing');
  for (const o of ['ovEnd', 'ovPause']) $(o).classList.remove('on');
  $('ovTitle').classList.add('on'); showBest();
}
function showBest() {
  $('tVer').textContent = 'v' + GAME_VER;
  $('bWard').innerHTML = '👕 옷장 <small>💎 ' + S.gems + '</small>';
  const parts = [];
  if (S.topFloor) parts.push(`가장 높이 ${Math.min(NF, S.topFloor + 1)}층`);
  if (S.best) parts.push(`최고 기록 ${fmtT(S.best)}`);
  if (S.wins) parts.push(`1등 ${S.wins}번`);
  let t = parts.join(' · ');
  if (S.note) t = '탑이 100층으로 높아져서 최고 기록은 새로 재요. ' + t;
  $('tBest').textContent = t;
  const R = loadRun();
  $('bCont').style.display = R ? '' : 'none';
  if (R) $('bCont').textContent = `▶ 이어하기 · ${R.check + 1}층부터`;
  $('bStart').textContent = R ? '새로 시작' : '출발!';
  $('bStart').className = R ? 'sub' : 'big';
}
function sndLabel() { $('bSnd').textContent = S.snd ? '소리 켜짐' : '소리 꺼짐'; }

$('bStart').onclick = () => { if (S.note) { S.note = 0; save(); } sfx('check'); startGame(); };
$('bCont').onclick = () => { if (S.note) { S.note = 0; save(); } sfx('check'); startGame(true); };
$('bAgain').onclick = () => { results.length = 0; startGame(); };
$('bRetry').onclick = () => { results.length = 0; startGame(); };
$('bHome').onclick = goHome; $('bHome2').onclick = goHome;
$('bPause').onclick = pause; $('bResume').onclick = resume;
$('bSnd').onclick = () => { S.snd = S.snd ? 0 : 1; save(); sndLabel(); };

// 친구 고르기 그림 (작은 렌더러로 한 번만 그림)
// 친구 고르기 그림·옷장 미리보기 (작은 렌더러 하나를 같이 씀)
let pr = null, ps = null, pc = null;
function prevSetup() {
  pr = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  pr.outputColorSpace = SRGBColorSpace; pr.setSize(220, 220, false);
  ps = new Scene(); ps.add(new HemisphereLight(0xffffff, 0xbfa080, 2.2)); const d = new DirectionalLight(0xffffff, 1.4); d.position.set(2, 3, 4); ps.add(d);
  pc = new PerspectiveCamera(30, 1, 0.1, 20); pc.position.set(2.0, 2.4, 5.4); pc.lookAt(0, 1.08, 0);
}
function snap(id, wear, canvas, rot) {
  const m = makePet(id, null, wear); m.rotation.y = rot; ps.add(m);
  pr.render(ps, pc);
  const x = canvas.getContext('2d'); x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(pr.domElement, 0, 0, canvas.width, canvas.height);
  ps.remove(m); m.traverse(o => o.geometry && o.geometry.dispose());
}
function buildPicker() {
  const wrap = $('pets'); wrap.innerHTML = '';
  for (const id of PET_IDS) {
    const b = document.createElement('button'); b.className = 'pet'; b.setAttribute('aria-pressed', id === S.pet);
    const c = document.createElement('canvas'); c.width = c.height = 220;
    snap(id, S.wear, c, 0.35);
    b.append(c, PETS[id].n);
    b.onclick = () => { S.pet = id; save(); for (const x of wrap.children) x.setAttribute('aria-pressed', x === b); };
    wrap.append(b);
  }
}
// ---------- 옷장 ----------
let wardOpen = false, wardTab = 'hat', wardRot = 0;
function openWard() { wardOpen = true; $('ovTitle').classList.remove('on'); $('ovWard').classList.add('on'); drawWard(); }
function closeWard() { wardOpen = false; $('ovWard').classList.remove('on'); $('ovTitle').classList.add('on'); buildPicker(); showBest(); }
function drawWard() {
  $('wGems').textContent = S.gems;
  $('wTabs').innerHTML = SLOTS.map(([k, n]) => `<button class="sub" aria-pressed="${k === wardTab}" data-k="${k}">${n}</button>`).join('');
  for (const b of $('wTabs').children) b.onclick = () => { wardTab = b.dataset.k; drawWard(); };
  const list = ITEMS.filter(i => i.slot === wardTab);
  $('wItems').innerHTML = list.map(i => {
    const own = S.own.includes(i.id), on = S.wear[i.slot] === i.id;
    const ic = i.c != null ? `<span class="sw" style="background:#${i.c.toString(16).padStart(6, '0')}"></span>` : `<span class="ic">${i.e}</span>`;
    return `<button class="item${on ? ' on' : ''}${!own && S.gems < i.p ? ' poor' : ''}" data-id="${i.id}">${ic}<span>${i.n}</span><em>${on ? '입는 중 (벗기)' : own ? '입기' : '💎 ' + i.p}</em></button>`;
  }).join('');
  for (const b of $('wItems').children) b.onclick = () => tapItem(ITEM[b.dataset.id]);
}
function tapItem(i) {
  if (S.wear[i.slot] === i.id) { S.wear[i.slot] = ''; }
  else if (S.own.includes(i.id)) { S.wear[i.slot] = i.id; }
  else if (S.gems >= i.p) { S.gems -= i.p; S.own.push(i.id); S.wear[i.slot] = i.id; sfx('buy'); }
  else { sfx('no'); $('wMsg').textContent = '보석이 ' + (i.p - S.gems) + '개 더 필요해요. 탑에서 모아 와요!'; setTimeout(() => $('wMsg').textContent = '', 2200); return; }
  save(); drawWard();
}
$('bWard').onclick = openWard; $('bWardOk').onclick = closeWard;

prevSetup();
buildWorld(); resize(); buildPicker(); showBest(); sndLabel();
requestAnimationFrame(frame);
window.__tower = { get me() { return me; }, get bots() { return bots; }, get state() { return state; }, cols, PADS, GAME_VER, setCam(y, p) { camYaw = y; camPitch = p; }, sim(sec) { for (let i = 0; i < sec * 120 && state === 'play' && !me.finish; i++) { stepAll(); runT += STEP; } return [me.check, me.b.y]; }, tp(f) { me.wps = me.wps || buildWaypoints(); me.auto = true; me.check = f; respawn(me, true); }, tpAll(f) { me.wps = me.wps || buildWaypoints(); me.auto = true; for (const r of all) { r.check = f; respawn(r, true); } }, saveRun, FLOOR_A };

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  // 새 버전이 받아지면 처음 화면에 있을 때 바로 새로고침 (게임 중이면 다음에 처음 화면으로 갈 때)
  let swNew = false; const hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadSW) return; swNew = true; if (state === 'title') location.reload(); });
  setInterval(() => { if (swNew && state === 'title' && !wardOpen) location.reload(); }, 2000);
}
