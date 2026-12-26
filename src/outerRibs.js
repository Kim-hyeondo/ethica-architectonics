// outerRibs.js — ★★★242 바깥 리브(2026.09.25 현도 — 조형) · 모양·배치·행렬·교차·돌출 판정의 정본(순수 모듈 — Dome·검사·도구가 같은 함수를 부른다)
//  ★242-b(현도 스케치 09.25 · 방식 (나) 확정): 고리마다 모양이 다르다 — **고리 번호에 따라 낙차는 줄고, 꺾임은 넓어지고, 꺾이는 높이는 올라간다**.
//   고리 k의 윤곽(자오면): r_k(u) = R_BASE + d_k − (R_BASE−R_TOP)·a_k · ½(1 + tanh((u − (KNEE + ΔK_k/H)) / (WIDTH·w_k)))
//    · k = 0(기존 72기): a = 1 · ΔK = 0 · w = 1 → rOf(u)와 **같은 식**(check_outer가 항등을 문다)
//    · a_k = FLOOR + (1 − FLOOR)·e^{−DECAY·(k−1)}  (낙차 비 — 바닥값만큼은 끝까지 기운 채 남는다: 그림 #5~#9 ≈ 0.1)
//    · w_k = 1 + (WMAX − 1)·(1 − e^{−WRATE·k})       (꺾임 폭 배율 — 그림 2.1 → 3 안팎에서 포화)
//    · ΔK_k = UP0 + UPSTEP·(k − 1)                   (꺾이는 높이 이동 — 그림 +37 · +46 · +59 · +80)
//   규칙의 **식 모양은 Claude 선택**(규율 12 · 현도 그림의 경향을 세 노브 쌍으로 옮긴 것) · 초기값 = 그림 실측(constants 주석) · 값은 튜너 `O`로 현도가 잡는다.
//   ⚠그림에 있었으나 규칙에 없는 것: 맨 바깥 곡선의 바깥 불룩(#9 · 4.5) — tanh 가족은 만들지 못한다(현도 확인 대기).
//  배치: 고리 k의 수평 이동 d_k = D0 + (k−1)·STEP · 방위 align / stagger / golden(★244 고리마다 황금비 칸 위상) / random(시드). 기하 = 고리마다 튜브 하나(모양이 달라 공유 불가) × 방위 인스턴스.
import * as THREE from 'three'
import {
  rOf, H, R_BASE, R_TOP, KNEE, WIDTH, MERIDIANS, SHELL_RIB_R, MIR_ON, MIR_DEPTH_F,
  OUTER_D0, OUTER_STEP, OUTER_RINGS, OUTER_PER, OUTER_MODE, OUTER_SEED, OUTER_RINGS_MAX, OUTER_PER_MAX,
  OUTER_DECAY, OUTER_FLOOR, OUTER_WMAX, OUTER_WRATE, OUTER_UP0, OUTER_UPSTEP,
} from './constants.js'

//  ★244(2026.12.26 Claude 제안 — 후보 · 기본값 아님): 'golden' = 고리마다 방위를 황금비(0.618…)칸씩 민다 → **어느 두 고리도 같은 방위에 서지 않는다**.
//   근거(측정 · 테라스 시점 수평 단면): align/stagger는 고리가 한 줄(또는 두 줄)로 겹쳐 서서 앞 고리가 뒤를 가린다 — 25고리를 세워도 1% 넘게 보이는 고리는 3~5개.
//   golden + 성긴 고리(48기) + 넓은 간격(30)은 같은 리브 수(768기)로 7겹이 보이고 11번째 고리까지 닿는다. random과 달리 고리 안은 등간격이라 같은 고리끼리 안 뚫는다.
export const OUTER_GOLDEN = (Math.sqrt(5) - 1) / 2
export const OUTER_MODES = ['align', 'stagger', 'golden', 'random']
export const OUTER_SHAPE_KEYS = ['DECAY', 'FLOOR', 'WMAX', 'WRATE', 'UP0', 'UPSTEP']
export const OUTER_TUNE = { D0: OUTER_D0, STEP: OUTER_STEP, RINGS: OUTER_RINGS, PER: OUTER_PER, MODE: OUTER_MODE, SEED: OUTER_SEED,
  DECAY: OUTER_DECAY, FLOOR: OUTER_FLOOR, WMAX: OUTER_WMAX, WRATE: OUTER_WRATE, UP0: OUTER_UP0, UPSTEP: OUTER_UPSTEP }

//  ── 돌출 부재 봉투(실측 스냅샷 2026.09.25 · _probe_outer `--env` 로 다시 뽑는다) ──
//   [|y|(1 단위), 그 높이의 돌출 부재 최대 수평 반경]. 기존 리브 봉투 밖으로 나간 정점만 · 리브 제외 · 거울 대칭(|y|)으로 보수 적용 ·
//   DrumSkirt(투명 재질 — 덤프 밖) r318.3 · y ≤ 66 합침. 돌출 방위는 정면 ±13°·등불 방 57~63°뿐이나 **방위 무관으로 보수 적용**.
export const OUTER_PROTRUDE_ENV = [[0,318.3],[1,318.3],[2,318.3],[3,318.3],[4,318.3],[5,318.3],[6,318.3],[7,318.3],[8,318.3],[9,318.3],[10,318.3],[11,318.3],[12,318.3],[13,318.3],[14,318.3],[15,318.3],[16,318.3],[17,318.3],[18,318.3],[19,318.3],[20,318.3],[21,318.3],[22,318.3],[23,318.3],[24,318.3],[25,318.3],[26,318.3],[27,318.3],[28,318.3],[29,318.3],[30,318.3],[31,318.3],[32,318.3],[33,318.3],[34,318.3],[35,318.3],[36,318.3],[37,318.3],[38,318.3],[39,318.3],[40,318.3],[41,318.3],[42,318.3],[43,318.3],[44,318.3],[45,318.3],[46,318.3],[47,318.3],[48,318.3],[49,318.3],[50,318.3],[51,318.3],[52,318.3],[53,318.3],[54,318.3],[55,318.3],[56,318.3],[57,318.3],[58,318.3],[59,318.3],[60,318.3],[61,318.3],[62,318.3],[63,318.3],[64,318.3],[65,318.3],[66,318.3],[67,318.3],[68,317.45],[69,317.49],[70,317.36],[71,317.52],[72,317.27],[73,317.49],[74,317.17],[75,317.52],[76,317.49],[77,317.42],[78,317.52],[79,317.33],[80,317.49],[81,317.24],[82,317.52],[83,317.14],[84,317.49],[85,317.52],[86,317.45],[87,317.49],[88,317.3],[89,317.52],[90,317.21],[91,317.49],[92,317.11],[93,317.52],[94,317.49],[95,317.42],[96,317.52],[97,317.27],[98,317.49],[99,317],[100,317.52],[101,317.49],[102,317.49],[103,317.52],[104,317.39],[105,317.49],[106,317],[107,317.52],[108,315.74],[109,317.49],[110,317.52],[111,317.45],[112,317.49],[113,317],[114,317.52],[115,317.12],[116,317.52],[117,317.12],[118,317.12],[119,317.12],[120,317.12],[121,317.12],[122,317.12],[123,317.12],[124,317.12],[125,317.12],[126,317.12],[127,317.12],[128,317.12],[129,317.12],[130,317.12],[131,317.12],[132,317.12],[133,317.12],[134,317.12],[135,317.12],[136,317.12],[137,317.12],[138,317.12],[139,317.12],[140,317.12],[141,317.12],[142,317.12],[143,317.12],[144,317.12],[145,317.12],[146,317.12],[147,317.12],[148,317.12],[149,317.12],[150,317.12],[151,317.12],[152,317.12],[153,317.12],[154,317.12],[155,317.12],[156,317.12],[157,317.12],[158,317.12],[159,317.12],[160,317.12],[161,317.12],[162,317.12],[163,317.12],[164,317.12],[165,317.12],[166,317.12],[167,317.12],[168,317.12],[169,317.12],[170,317.12],[171,317.12],[172,317.12],[173,317.12],[174,317.12],[175,317.12],[176,317.12],[177,317.12],[178,317.12],[179,317.12],[180,317.12],[181,317.12],[182,317.12],[183,317.12],[184,317.12],[185,317.12],[186,317.12],[187,317.12],[188,317.12],[189,317.12],[190,317.12],[191,317.12],[192,317.12],[193,317.12],[194,317.12],[195,317.12],[196,317.12],[197,317.12],[198,317.12],[199,317.12],[200,317.12],[201,317.12],[202,317.12],[203,317.12],[204,317.12],[205,317.12],[206,317.12],[207,317.12],[208,317.12],[209,317.12],[210,317.12],[211,317.12],[212,317.12],[213,317.12],[271,179.9],[272,179.9],[273,179.9],[274,179.9],[275,179.9],[276,179.9],[277,179.9],[278,179.9],[279,179.9],[280,179.9],[281,179.9],[282,179.9],[283,179.9]]

export const shapeKey = (s) => `${s.a.toFixed(6)}|${s.dK.toFixed(4)}|${s.w.toFixed(6)}`
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(+v) ? +v : lo))
//  고리 k(0 = 기존)의 모양 — 튜너 값 정규화 포함
export function ringShape(k, t = OUTER_TUNE) {
  if (k <= 0) return { a: 1, dK: 0, w: 1 }
  const decay = num(t.DECAY, 0, 10), floor = num(t.FLOOR, 0, 1), wmax = num(t.WMAX, 1, 20), wrate = num(t.WRATE, 0, 10)
  return { a: floor + (1 - floor) * Math.exp(-decay * (k - 1)), dK: num(t.UP0, -200, 600) + num(t.UPSTEP, -100, 200) * (k - 1), w: 1 + (wmax - 1) * (1 - Math.exp(-wrate * k)) }
}
//  윤곽 반경(수평 이동 d 제외) — u = |y|/H
export function ringR(s, u) {
  return R_BASE - (R_BASE - R_TOP) * s.a * 0.5 * (1 + Math.tanh((u - (KNEE + s.dK / H)) / (WIDTH * s.w)))
}
//  곡선 — makeRibCurve와 **같은 표본 격자**(u = i/seg · 거울 포함 · 같은 CatmullRom). k=0 모양이면 점이 rOf 곡선과 일치한다.
export function outerRibCurve(s, seg = 160) {
  const f = MIR_ON ? MIR_DEPTH_F : 0, mSeg = Math.round(seg * f), pts = []
  for (let i = -mSeg; i <= seg; i++) { const u = i / seg; pts.push(new THREE.Vector3(ringR(s, Math.abs(u)), H * u, 0)) }
  return new THREE.CatmullRomCurve3(pts)
}

export function mulberry32(seed) {
  let a = (seed >>> 0) || 1
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

//  ── 돌출 판정: 점 (ρ, y)에서 곡선 ρ = ringR(s, |y|/H) + d까지 자오면 부호 거리(바깥 +). 최근접 표본(±60 · 0.25) + 곡선 법선 부호 ──
function protrudeSD(s, d, rho, y) {
  y = Math.abs(y); let best = Infinity, by = y, br = 0
  for (let yy = Math.max(0, y - 60); yy <= Math.min(H, y + 60); yy += 0.25) { const r = ringR(s, yy / H) + d, q = (rho - r) ** 2 + (y - yy) ** 2; if (q < best) { best = q; by = yy; br = r } }
  const h = 0.05, dr = (ringR(s, Math.min(H, by + h) / H) - ringR(s, Math.max(0, by - h) / H)) / (2 * h)
  return Math.sign((rho - br) - (y - by) * dr) * Math.sqrt(best)
}
//  모양 s의 고리가 수평 이동 d일 때 돌출 부재에 대한 최소 여유(관 표면 기준 — 음수 = 관이 부재를 뚫는다)
export function protrudeClearance(s, d) {
  let m = Infinity
  for (const [y, rho] of OUTER_PROTRUDE_ENV) m = Math.min(m, -protrudeSD(s, d, rho, y) - SHELL_RIB_R)
  return m
}
//  모양 s의 고리가 돌출 부재를 전부 관 안쪽에 두는 최소 수평 이동(이분법 · 캐시)
const _pmin = new Map()
export function protrudeMinD(s) {
  const key = shapeKey(s); if (_pmin.has(key)) return _pmin.get(key)
  let lo = 0, hi = 400
  for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (protrudeClearance(s, c) < 0) lo = c; else hi = c }
  _pmin.set(key, hi); return hi
}

//  튜너 값 정규화 — 첫 고리 하한 = **그 모양**의 돌출 최소 이동(모양 노브를 바꾸면 하한도 따라 바뀐다)
export function outerNorm(t = OUTER_TUNE) {
  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)))
  const dmin = protrudeMinD(ringShape(1, t))
  return {
    D0: Math.max(dmin, +t.D0 || 0), D0_MIN: dmin,
    STEP: Math.max(2 * SHELL_RIB_R, +t.STEP || 0),
    RINGS: int(t.RINGS, 0, OUTER_RINGS_MAX),
    PER: int(t.PER, 1, OUTER_PER_MAX),
    MODE: OUTER_MODES.includes(t.MODE) ? t.MODE : 'align',
    SEED: int(t.SEED, 1, 1e9),
  }
}

export function outerRibLayout(t = OUTER_TUNE) {
  const n = outerNorm(t), out = [], rnd = mulberry32(n.SEED), P = n.PER
  for (let k = 1; k <= n.RINGS; k++) {
    const d = n.D0 + (k - 1) * n.STEP
    for (let j = 0; j < P; j++) {
      const phi = n.MODE === 'random' ? rnd() * 2 * Math.PI
        : (j + (n.MODE === 'stagger' ? (k % 2 ? 0.5 : 0) : n.MODE === 'golden' ? (k * OUTER_GOLDEN) % 1 : 0)) * 2 * Math.PI / P
      out.push({ ring: k, d, phi })
    }
  }
  return out
}

//  인스턴스 행렬: 고리 곡선(φ=0 평면) → +x로 d → 방위 φ. 위치 = (d·cosφ, 0, d·sinφ) · 회전 Y축 −φ(Dome.jsx HALL_SKIP 규약과 같음)
export function outerRibMatrix(d, phi, m = new THREE.Matrix4()) {
  return m.makeRotationY(-phi).setPosition(d * Math.cos(phi), 0, d * Math.sin(phi))
}

//  ── 교차 판정(관 반경 R 둘 → 중심선 거리 < 2R면 관끼리 뚫는다) ──
//   고리 모양마다 반경을 0.25 격자(상반부 전체)로 미리 구한다(거울 대칭이라 하반부 거리는 같다).
const KDY = 0.25, KN = Math.round(H / KDY) + 1
function ringTable(s) { const R = new Float64Array(KN); for (let i = 0; i < KN; i++) R[i] = ringR(s, i * KDY / H); return R }
//  꺾임 띠(두 고리 모두 수직에서 벗어난 높이) — tanh는 ±4·폭에서 0.9993에 닿는다. 밖은 r 상수라 최근접 = 같은 높이 현.
function kneeBand(sa, sb) {
  const lo = (s) => (KNEE + s.dK / H - 4 * WIDTH * s.w) * H, hi = (s) => (KNEE + s.dK / H + 4 * WIDTH * s.w) * H
  return [Math.max(0, Math.min(lo(sa), lo(sb))), Math.min(H, Math.max(hi(sa), hi(sb)))]
}
//  두 리브(모양 표·수평 이동·방위) 중심선 최소 거리
export function ribPairDistance(A, B, stopBelow = -Infinity) {
  const ca = Math.cos(A.phi), sa = Math.sin(A.phi), cb = Math.cos(B.phi), sb = Math.sin(B.phi)
  const chordAt = (i) => { const ra = A.R[i] + A.d, rb = B.R[i] + B.d; return Math.hypot(ra * ca - rb * cb, ra * sa - rb * sb) }
  let best = Math.min(chordAt(0), chordAt(KN - 1))
  if (best < stopBelow) return best
  const [y0, y1] = kneeBand(A.s, B.s)
  if (y1 > y0) {
    const i0 = Math.floor(y0 / KDY), i1 = Math.min(KN - 1, Math.ceil(y1 / KDY)), st = Math.max(1, Math.round((i1 - i0) / 120))
    best = Math.min(best, chordAt(i0), chordAt(i1))
    let bi = i0, bj = i0, bk = Infinity
    for (let i = i0; i <= i1; i += st) { const r1 = A.R[i] + A.d, x1 = r1 * ca, z1 = r1 * sa, yy = i * KDY
      for (let j = i0; j <= i1; j += st) { const r2 = B.R[j] + B.d, q = (x1 - r2 * cb) ** 2 + (yy - j * KDY) ** 2 + (z1 - r2 * sb) ** 2; if (q < bk) { bk = q; bi = i; bj = j } } }
    for (let i = Math.max(i0, bi - 2 * st); i <= Math.min(i1, bi + 2 * st); i++) { const r1 = A.R[i] + A.d, x1 = r1 * ca, z1 = r1 * sa, yy = i * KDY
      for (let j = Math.max(i0, bj - 2 * st); j <= Math.min(i1, bj + 2 * st); j++) { const r2 = B.R[j] + B.d, q = (x1 - r2 * cb) ** 2 + (yy - j * KDY) ** 2 + (z1 - r2 * sb) ** 2; if (q < bk) bk = q } }
    best = Math.min(best, Math.sqrt(bk))
  }
  return best
}
//  리브 기술자(검사·도구가 모양 표와 함께 만든다)
export function ribDesc(k, d, phi, t = OUTER_TUNE, cache = new Map()) {
  const s = ringShape(k, t), key = shapeKey(s)
  if (!cache.has(key)) cache.set(key, ringTable(s))
  return { ring: k, d, phi, s, R: cache.get(key) }
}
//  고리 쌍 하한: 자오면 두 곡선 ρ_a(y)+d_a, ρ_b(y)+d_b 사이 거리 ≥ G/√(1+L²) (G = 수평 간격의 최솟값 · L = 두 곡선 기울기 최대 · 부호가 바뀌면 G = 0)
function pairLowerBound(A, B) {
  let g = Infinity, sgn = 0, L = 0
  for (let i = 0; i < KN; i += 4) { const v = (B.R[i] + B.d) - (A.R[i] + A.d); if (sgn === 0) sgn = Math.sign(v); if (Math.sign(v) !== sgn) return 0; g = Math.min(g, Math.abs(v)) }
  for (let i = 1; i < KN; i++) L = Math.max(L, Math.abs(A.R[i] - A.R[i - 1]) / KDY, Math.abs(B.R[i] - B.R[i - 1]) / KDY)
  return Math.max(0, g - 0.5) / Math.hypot(1, L)   // 표본 간격(1 · 기울기 ≤ 4.4)이 놓칠 수 있는 몫 0.5를 먼저 뺀다
}
export function outerClash(layout = outerRibLayout(), t = OUTER_TUNE) {
  const D = 2 * SHELL_RIB_R, cache = new Map()
  const base = Array.from({ length: MERIDIANS }, (_, k) => ribDesc(0, 0, k * 2 * Math.PI / MERIDIANS, t, cache))
  const all = base.concat(layout.map((r) => ribDesc(r.ring, r.d, r.phi, t, cache)))
    .map((r) => ({ ...r, a: ((r.phi % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) }))
  all.sort((p, q) => p.a - q.a)
  //  고리 쌍 하한(고리 번호·이동이 같으면 같은 값 — 쌍마다 한 번)
  const lb = new Map(), lbOf = (A, B) => { const k = A.ring < B.ring ? `${A.ring}|${B.ring}` : `${B.ring}|${A.ring}`; if (!lb.has(k)) lb.set(k, A.ring === B.ring ? 0 : pairLowerBound(A, B)); return lb.get(k) }
  const win = Math.asin(Math.min(1, D / R_TOP)) + 1e-9     // 모든 고리의 최소 반경 ≥ R_TOP(d ≥ 0 · 낙차 ≤ 120) — 현 ≥ R_TOP·sin|Δφ|
  let pairs = 0, withBase = 0, checked = 0, minGap = Infinity
  const n = all.length
  for (let i = 0; i < n; i++) for (let s2 = 1; s2 < n; s2++) {
    const j = (i + s2) % n, da = (all[j].a - all[i].a + 2 * Math.PI) % (2 * Math.PI)
    if (da > win) break
    const A = all[i], B = all[j]
    if (lbOf(A, B) >= D) continue
    checked++
    const g = ribPairDistance(A, B, D) - D
    if (g < minGap) minGap = g
    if (g < -1e-6) { pairs++; if (A.ring === 0 || B.ring === 0) withBase++ }
  }
  //  돌출 부재: 고리별 최소 여유(음수 = 그 고리가 정면 부채꼴·등불 방 부재를 뚫는다 — 방위 무관 보수 판정)
  const rings = [...new Set(layout.map((r) => r.ring))].map((k) => { const r = layout.find((q) => q.ring === k); return { k, c: protrudeClearance(ringShape(k, t), r.d) } })
  const pierce = rings.filter((r) => r.c < 0)
  return { pairs, withBase, checked, minGap, ribs: layout.length, pierce: pierce.length, pierceMin: pierce.length ? Math.min(...pierce.map((r) => r.c)) : null }
}

export function outerTuneLine(t = OUTER_TUNE) {
  const n = outerNorm(t), f = (v) => +(+v).toFixed(3)
  return `OUTER_D0 = ${f(n.D0)} · OUTER_STEP = ${f(n.STEP)} · OUTER_RINGS = ${n.RINGS} · OUTER_PER = ${n.PER} · OUTER_MODE = '${n.MODE}' · OUTER_SEED = ${n.SEED} · ` +
    `OUTER_DECAY = ${f(t.DECAY)} · OUTER_FLOOR = ${f(t.FLOOR)} · OUTER_WMAX = ${f(t.WMAX)} · OUTER_WRATE = ${f(t.WRATE)} · OUTER_UP0 = ${f(t.UP0)} · OUTER_UPSTEP = ${f(t.UPSTEP)}`
}
export const outerRibsRef = { rOf }   // 검사용: k=0 모양 = rOf 항등 대조 대상
