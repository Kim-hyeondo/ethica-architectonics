// check_outer.mjs — ★★★242 바깥 리브 검사(2026.09.25 · ★242-b 고리별 모양) · 실행: node src/check_outer.mjs
//  잠그는 것: ⓐ 관 인자·재질 = DomeRibs와 같다 ⓑ k=0 모양 = rOf 항등(윤곽·곡선 점) ⓒ 행렬 = 수평 평행 이동 ⓓ 배치 규칙·시드(+ ★244 golden 위상)
//  ⓔ 모양 규칙(식·단조·정규화) ⓕ 초기값 = 현도 그림 실측 ⓖ 돌출: 봉투 표 ↔ 장면 실측 정합 · 모양별 하한 경계 양쪽
//  ⓗ 쌍 거리 = 조밀 격자 ⓘ 가지치기 = 무차별 대입과 같은 결과 ⓙ 같은 모양·같은 방위 교차 경계 ⓚ 기본값 교차·관통 0 ⓛ 배선
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { rOf, H, R_TOP, SHELL_RIB_R, OUTER_ON, OUTER_PROTRUDE_D, OUTER_D0, OUTER_STEP, OUTER_RINGS, OUTER_PER, OUTER_MODE,
  OUTER_DECAY, OUTER_FLOOR, OUTER_WMAX, OUTER_WRATE, OUTER_UP0, OUTER_UPSTEP, OUTER_RINGS_MAX } from './constants.js'
import { OUTER_TUNE, OUTER_MODES, OUTER_GOLDEN, OUTER_PROTRUDE_ENV, ringShape, ringR, outerRibCurve, outerNorm, outerRibLayout, outerRibMatrix, ribPairDistance, ribDesc,
  outerClash, protrudeMinD, protrudeClearance, mulberry32 } from './outerRibs.js'
import { makeRibCurve } from './ribGeometry.js'

let n = 0, fail = 0
const ok = (c, msg) => { n++; if (!c) { fail++; console.error(`  ✗ [${n}] ${msg}`) } else console.log(`  ✓ [${n}] ${msg}`) }
console.log('\n── ★242 바깥 리브 ──')
const ID = { DECAY: 0, FLOOR: 1, WMAX: 1, WRATE: 0, UP0: 0, UPSTEP: 0 }   // 모양 항등(모든 고리 = 기존 모양 → ★242 1차 평행 이동)

// ⓐ 관 인자·재질 — OuterRibs의 튜브 인자 꼬리 = DomeRibs의 인자 꼬리 · 재질 = RIB_MAT + DoubleSide + ribTintOBC
const dome = readFileSync(new URL('./Dome.jsx', import.meta.url), 'utf8')
const seg = (a, b) => { const i = dome.indexOf(a); return i < 0 ? '' : dome.slice(i, dome.indexOf(b, i + a.length)) }
const bD = seg('export function DomeRibs()', '\nexport function'), bR = seg('function makeOuterRig()', '\nexport function OuterRibs'), bO = seg('export function OuterRibs()', '\n// ── 탐험 리브')
const tailD = (bD.match(/<tubeGeometry args=\{\[curve, ([^\]]*)\]\}/) || [])[1], tailO = (bR.match(/new THREE\.TubeGeometry\(outerRibCurve\(s\), ([^)]*)\)/) || [])[1]
ok(tailD && tailD === tailO, `ⓐ 관 인자 = DomeRibs와 같다 (${tailO || '없음'})`)
ok(/new THREE\.MeshStandardMaterial\(\{ \.\.\.RIB_MAT, side: THREE\.DoubleSide \}\)/.test(bR) && /mat\.onBeforeCompile = ribTintOBC/.test(bR) && /\{\.\.\.RIB_MAT\} side=\{THREE\.DoubleSide\} onBeforeCompile=\{ribTintOBC\}/.test(bD), 'ⓐ 재질 = DomeRibs와 같은 구성(RIB_MAT · DoubleSide · ribTintOBC)')

// ⓑ k=0 모양 = rOf 항등(윤곽) · 곡선 점 = makeRibCurve(같은 격자 · 같은 거울)
{ let e = 0; for (let i = 0; i <= 2000; i++) e = Math.max(e, Math.abs(ringR(ringShape(0), i / 2000) - rOf(i / 2000)))
  const a = outerRibCurve(ringShape(0)).points, b = makeRibCurve().points; let ep = a.length === b.length ? 0 : Infinity; a.forEach((p, i) => { if (b[i]) ep = Math.max(ep, p.distanceTo(b[i])) })
  ok(e < 1e-9 && ep < 1e-9, `ⓑ 기존 모양(k=0) = rOf 항등(윤곽 ${e.toExponential(1)} · 곡선 점 ${a.length}개 ${ep.toExponential(1)})`)
  const s1 = ringShape(3, ID); let e2 = 0; for (let i = 0; i <= 500; i++) e2 = Math.max(e2, Math.abs(ringR(s1, i / 500) - rOf(i / 500)))
  ok(e2 < 1e-9, `ⓑ 모양 항등 노브 → 모든 고리 = 기존 모양(${e2.toExponential(1)} · ★242 1차 복귀 경로)`) }

// ⓒ 행렬 = 수평 평행 이동
{ let eR = 0, eA = 0, eY = 0, eS = 0
  for (const d of [0, 44, 137.5]) for (const phi of [0, 0.3, 2.5, -1.2]) { const m = outerRibMatrix(d, phi), sc = new THREE.Vector3(); m.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc)
    eS = Math.max(eS, Math.abs(sc.x - 1), Math.abs(sc.y - 1), Math.abs(sc.z - 1))
    for (const y of [-960, -241, 0, 120, 241, 300, 600, 960]) { const s = ringShape(2), r0 = ringR(s, Math.abs(y) / H), p = new THREE.Vector3(r0, y, 0).applyMatrix4(m)
      eR = Math.max(eR, Math.abs(Math.hypot(p.x, p.z) - (r0 + d))); eY = Math.max(eY, Math.abs(p.y - y))
      const ph = Math.atan2(p.z, p.x); eA = Math.max(eA, Math.abs(Math.atan2(Math.sin(ph - phi), Math.cos(ph - phi)))) } }
  ok(eR < 1e-9 && eA < 1e-9 && eY < 1e-9 && eS < 1e-9, `ⓒ 행렬 = 평행 이동(반경 +d ${eR.toExponential(1)} · 방위 ${eA.toExponential(1)} · y ${eY.toExponential(1)} · 크기 ${eS.toExponential(1)})`)
  const o = new THREE.Object3D(); o.rotation.set(0, 0.7, 0); o.updateMatrix()
  ok(new THREE.Vector3(288, 0, 0).applyMatrix4(o.matrix).distanceTo(new THREE.Vector3(288, 0, 0).applyMatrix4(outerRibMatrix(0, -0.7))) < 1e-9, 'ⓒ 방위 규약 = DomeRibs(rotation a → 방위 −a)') }

// ⓓ 배치 규칙
{ const T = { ...OUTER_TUNE, D0: 250, STEP: 25, RINGS: 3, PER: 8, MODE: 'align', SEED: 7 }
  const A = outerRibLayout(T), S = outerRibLayout({ ...T, MODE: 'stagger' }), R1 = outerRibLayout({ ...T, MODE: 'random' }), R2 = outerRibLayout({ ...T, MODE: 'random' }), R3 = outerRibLayout({ ...T, MODE: 'random', SEED: 8 })
  ok(A.length === 24 && A.every((r) => r.d === 250 + (r.ring - 1) * 25), 'ⓓ 개수 = 고리 × 고리당 · 고리 k 이동 = D0 + (k−1)·STEP')
  ok(A.every((r, i) => Math.abs(r.phi - (i % 8) * Math.PI / 4) < 1e-12) && S.every((r, i) => Math.abs(r.phi - ((i % 8) + (r.ring % 2 ? 0.5 : 0)) * Math.PI / 4) < 1e-12), 'ⓓ align = 방위 j·360°/PER · stagger = 홀수 고리 반 칸')
  ok(R1.every((r, i) => r.phi === R2[i].phi && r.phi >= 0 && r.phi < 2 * Math.PI) && R1.some((r, i) => r.phi !== R3[i].phi), 'ⓓ random = 시드 결정론')
  //  ★244 golden: 고리 k의 위상 = frac(k·황금비) 칸. ① 식 그대로 ② 고리 안은 등간격(= 같은 고리끼리 안 뚫는다) ③ 최대 고리 수까지 **어느 두 고리도 위상이 겹치지 않는다**
  { const G = outerRibLayout({ ...T, MODE: 'golden' }), fr = (k) => (k * OUTER_GOLDEN) % 1
    ok(Math.abs(OUTER_GOLDEN - 0.6180339887498949) < 1e-15 && OUTER_MODES.includes('golden') && G.every((r, i) => Math.abs(r.phi - ((i % 8) + fr(r.ring)) * Math.PI / 4) < 1e-12), 'ⓓ golden = 방위 (j + frac(k·0.618…))·360°/PER — 고리 안 등간격')
    let mn = Infinity; for (let a = 1; a <= OUTER_RINGS_MAX; a++) for (let b = a + 1; b <= OUTER_RINGS_MAX; b++) { const d = Math.abs(fr(a) - fr(b)); mn = Math.min(mn, d, 1 - d) }
    ok(mn > 0.01, `ⓓ golden: 고리 1~${OUTER_RINGS_MAX} 위상 최소 간격 ${mn.toFixed(4)}칸 > 0.01(어느 두 고리도 같은 방위에 서지 않는다 — align 0 · stagger 0과 대조)`) }
  const rnd = mulberry32(1), xs = Array.from({ length: 20000 }, rnd), mean = xs.reduce((a, b) => a + b) / xs.length
  ok(Math.abs(mean - 0.5) < 0.01, `ⓓ 난수 원천 균등(평균 ${mean.toFixed(4)})`) }

// ⓔ 모양 규칙
{ const t = { DECAY: 0.7, FLOOR: 0.2, WMAX: 4, WRATE: 0.5, UP0: 30, UPSTEP: 10 }
  const good = [1, 2, 3, 7].every((k) => { const s = ringShape(k, t)
    return Math.abs(s.a - (0.2 + 0.8 * Math.exp(-0.7 * (k - 1)))) < 1e-12 && Math.abs(s.w - (1 + 3 * (1 - Math.exp(-0.5 * k)))) < 1e-12 && Math.abs(s.dK - (30 + 10 * (k - 1))) < 1e-12 })
  const seq = Array.from({ length: 12 }, (_, i) => ringShape(i + 1, OUTER_TUNE))
  const mono = seq.every((s, i) => i === 0 || (s.a <= seq[i - 1].a + 1e-12 && s.w >= seq[i - 1].w - 1e-12 && s.dK >= seq[i - 1].dK))
  ok(good && mono && Math.abs(seq[11].a - OUTER_FLOOR) < 0.02, 'ⓔ 모양 식(낙차 감쇠·꺾임 폭 포화·꺾이는 높이 선형) · 기본 노브에서 낙차↓·폭↑·높이↑ 단조 · 바닥값으로 수렴')
  //  윤곽의 기하 의미(식 모양과 독립): 반낙차 높이 = KNEE·H + ΔK(위로 이동) · 10~90% 폭 = 기존 × w · 전체 낙차 = 120·a
  { let eH = 0, eW = 0, eA = 0
    for (let k = 1; k <= 5; k++) { const sk = ringShape(k), top = ringR(sk, 1), bot = ringR(sk, 0), drop = bot - top
      const cross = (f) => { let lo = 0, hi = H; for (let i = 0; i < 60; i++) { const c = (lo + hi) / 2; if (bot - ringR(sk, c / H) < f * drop) lo = c; else hi = c } return hi }
      eH = Math.max(eH, Math.abs(cross(0.5) - (0.25 * H + sk.dK))); eW = Math.max(eW, Math.abs((cross(0.9) - cross(0.1)) - 2 * Math.atanh(0.8) * 0.02 * H * sk.w)); eA = Math.max(eA, Math.abs(drop - 120 * sk.a)) }
    ok(eH < 0.01 && eW < 0.01 && eA < 0.01, `ⓔ 윤곽 기하: 반낙차 높이 = 무릎 + ΔK(${eH.toExponential(1)}) · 꺾임 폭 = 기존 × w(${eW.toExponential(1)}) · 낙차 = 120·a(${eA.toExponential(1)})`) }
  const cl = ringShape(2, { DECAY: -5, FLOOR: 3, WMAX: 0, WRATE: -1, UP0: 9999, UPSTEP: 0 })
  ok(cl.a <= 1 && cl.a >= 0 && cl.w >= 1 && cl.dK <= 600, 'ⓔ 모양 노브 정규화(범위 밖 값 → 범위 안)') }

// ⓕ 초기값 = 현도 그림 실측(10곡선 트레이스 — ① 현도 그림) — 규칙이 그림의 경향을 재현하는가
{ const SK = { a: [0.97, 0.64, 0.45, 0.27], w: [2.1, 2.6, 2.6, 2.7], up: [37, 46, 59, 80], floor: [0.07, 0.08, 0.11, 0.11, 0.10] }
  let ea = 0, ew = 0, eu = 0; for (let k = 1; k <= 4; k++) { const s = ringShape(k); ea = Math.max(ea, Math.abs(s.a - SK.a[k - 1])); ew = Math.max(ew, Math.abs(s.w - SK.w[k - 1])); eu = Math.max(eu, Math.abs(s.dK - SK.up[k - 1])) }
  const fm = SK.floor.reduce((a, b) => a + b) / SK.floor.length
  ok(ea <= 0.1 && ew <= 0.3 && eu <= 8 && Math.abs(OUTER_FLOOR - fm) <= 0.02, `ⓕ 모양 초기값 ≈ 그림(고리 1~4 낙차 차 ${ea.toFixed(2)} · 폭 ${ew.toFixed(2)} · 높이 ${eu.toFixed(1)} · 바닥 ${OUTER_FLOOR} vs 그림 ${fm.toFixed(3)})`)
  ok(OUTER_D0 === 23 && OUTER_STEP === 19 && OUTER_RINGS === 9, 'ⓕ 배치 초기값 = 그림(첫 +23 · 평균 간격 19 · 바깥 고리 9)')
  ok(OUTER_TUNE.DECAY === OUTER_DECAY && OUTER_TUNE.FLOOR === OUTER_FLOOR && OUTER_TUNE.WMAX === OUTER_WMAX && OUTER_TUNE.WRATE === OUTER_WRATE && OUTER_TUNE.UP0 === OUTER_UP0 && OUTER_TUNE.UPSTEP === OUTER_UPSTEP
    && OUTER_TUNE.D0 === OUTER_D0 && OUTER_TUNE.STEP === OUTER_STEP && OUTER_TUNE.RINGS === OUTER_RINGS && OUTER_TUNE.PER === OUTER_PER && OUTER_TUNE.MODE === OUTER_MODE, 'ⓕ 튜너 초기값 = constants') }

// ⓖ 돌출: 봉투 표 ↔ 장면 실측 · 경계 양쪽 · 정규화가 하한을 따른다
{ const env = OUTER_PROTRUDE_ENV
  ok(env.length > 100 && env[0][0] === 0 && env.every((e, i) => i === 0 || e[0] > env[i - 1][0]) && Math.max(...env.map((e) => e[1])) < 330, `ⓖ 봉투 표 ${env.length}칸 · |y| ${env[0][0]}~${env.at(-1)[0]} · 최대 반경 ${Math.max(...env.map((e) => e[1]))}`)
  const b0 = protrudeMinD(ringShape(0))
  ok(Math.abs(b0 - OUTER_PROTRUDE_D) <= 0.2 && b0 >= OUTER_PROTRUDE_D - 1e-9, `ⓖ 봉투 표로 잰 기존 모양 하한 ${b0.toFixed(2)} ≈ 장면 실측 ${OUTER_PROTRUDE_D}(보수 쪽)`)
  const s1 = ringShape(1), b1 = protrudeMinD(s1)
  ok(protrudeClearance(s1, b1 + 0.05) >= 0 && protrudeClearance(s1, b1 - 0.5) < 0, `ⓖ 기본 모양 첫 고리 하한 ${b1.toFixed(2)} — 경계 양쪽(+0.05 통과 · −0.5 관통)`)
  const nn = outerNorm({ ...OUTER_TUNE, D0: 0 })
  ok(nn.D0 === b1 && nn.D0_MIN === b1 && outerNorm({ ...OUTER_TUNE, D0: b1 + 30 }).D0 === b1 + 30, 'ⓖ 정규화: 첫 고리 이동 ≥ 그 모양의 하한(모양 노브를 따라 움직인다)') }

// ⓗ 쌍 거리 = 조밀 격자(모양이 다른 쌍 포함)
{ const dense = (A, B) => { let m = 1e9; for (let y1 = 0; y1 <= H; y1 += 0.25) { const r1 = ringR(A.s, y1 / H) + A.d
    for (let y2 = Math.max(0, y1 - 40); y2 <= Math.min(H, y1 + 40); y2 += 0.25) { const r2 = ringR(B.s, y2 / H) + B.d
      const q = Math.hypot(r1 * Math.cos(A.phi) - r2 * Math.cos(B.phi), y1 - y2, r1 * Math.sin(A.phi) - r2 * Math.sin(B.phi)); if (q < m) m = q } } return m }
  const C = new Map(), T = OUTER_TUNE
  const cases = [[ribDesc(0, 0, 0, T, C), ribDesc(1, 45, 0, T, C)], [ribDesc(0, 0, 0, T, C), ribDesc(1, 45, 0.04, T, C)], [ribDesc(1, 45, 0.01, T, C), ribDesc(2, 64, 0.03, T, C)], [ribDesc(3, 90, 1, T, C), ribDesc(4, 100, 1.02, T, C)], [ribDesc(0, 0, 0, ID, C), ribDesc(1, 40, 0, ID, C)]]
  let e = 0; for (const [a, b] of cases) e = Math.max(e, Math.abs(ribPairDistance(a, b) - dense(a, b)))
  ok(e < 0.02, `ⓗ 쌍 거리 = 조밀 격자 대조 최대 차 ${e.toExponential(2)}(모양이 다른 쌍 포함)`) }

// ⓘ 가지치기(방위 창 · 고리 쌍 하한) = 무차별 대입과 같은 결과
{ const brute = (L, T) => { const C = new Map(), D = 2 * SHELL_RIB_R
    const all = Array.from({ length: 72 }, (_, k) => ribDesc(0, 0, k * Math.PI / 36, T, C)).concat(L.map((r) => ribDesc(r.ring, r.d, r.phi, T, C)))
    let pairs = 0, minGap = Infinity
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const g = ribPairDistance(all[i], all[j]) - D; if (g < minGap) minGap = g; if (g < -1e-6) pairs++ }
    return { pairs, minGap } }
  const cfgs = [{ ...OUTER_TUNE, D0: 45, STEP: 13, RINGS: 3, PER: 24, MODE: 'random', SEED: 3 }, { ...OUTER_TUNE, ...ID, D0: 45, STEP: 30, RINGS: 3, PER: 36, MODE: 'align' }, { ...OUTER_TUNE, D0: 41, STEP: 12, RINGS: 3, PER: 36, MODE: 'stagger' }, { ...OUTER_TUNE, D0: 41, STEP: 14, RINGS: 4, PER: 30, MODE: 'golden' }]
  let agree = true, msg = []
  for (const T of cfgs) { const L = outerRibLayout(T), a = outerClash(L, T), b = brute(L, T)
    const gOk = a.pairs > 0 ? true : Math.abs(a.minGap - b.minGap) < 1e-9 || (!Number.isFinite(a.minGap) && b.minGap >= 0)
    if (a.pairs !== b.pairs || !gOk) agree = false; msg.push(`${T.MODE} ${a.pairs}/${b.pairs}`) }
  ok(agree, `ⓘ 가지치기 결과 = 무차별 대입(교차 쌍 ${msg.join(' · ')})`) }

// ⓙ 같은 모양·같은 방위 이웃 고리 교차 경계(★242 1차 실측 38.36 — 모양 항등 노브에서)
{ const C = new Map(), D = 2 * SHELL_RIB_R; let a = D, b = 80
  for (let i = 0; i < 50; i++) { const c = (a + b) / 2; if (ribPairDistance(ribDesc(0, 60, 0, ID, C), ribDesc(0, 60 + c, 0, ID, C)) < D) a = c; else b = c }
  ok(Math.abs(b - 38.36) < 0.05, `ⓙ 같은 모양·같은 방위 교차 경계 ${b.toFixed(2)}(기록 38.36)`) }

// ⓚ 기본값 = 교차 0 · 돌출 관통 0 — ⚠현도가 교차·관통을 받아들이는 값을 고르면 이 항을 그 결정으로 고친다
{ const c = outerClash(outerRibLayout(OUTER_TUNE), OUTER_TUNE), nn = outerNorm(OUTER_TUNE)
  ok(c.pairs === 0 && c.pierce === 0, `ⓚ 기본 배치(${OUTER_MODE} · D0 ${OUTER_D0}→실효 ${nn.D0.toFixed(2)} · STEP ${OUTER_STEP} · ${OUTER_RINGS}×${OUTER_PER}) 교차 ${c.pairs}쌍 · 관통 고리 ${c.pierce} · 최소 여유 ${c.minGap.toFixed(2)}`) }

// ⓛ 배선
{ const app = readFileSync(new URL('./App.jsx', import.meta.url), 'utf8')
  ok(/<OuterRibs \/>/.test(app) && /import \{[^}]*\bOuterRibs\b[^}]*\} from '\.\/Dome'/.test(app), 'ⓛ App: OuterRibs 임포트·마운트')
  ok(/mesh\.raycast = noRaycast/.test(bR) && /const noRaycast = \(\) => \{\}/.test(dome) && /mesh\.frustumCulled = false/.test(bR), 'ⓛ raycast 비움 · 컬링 끔(고리 메시마다)')
  ok(/OUTER_ON \? makeOuterRig\(\) : null/.test(bO) && /<primitive object=\{rig\.group\} \/>/.test(bO) && typeof OUTER_ON === 'boolean', `ⓛ 스위치 OUTER_ON = ${OUTER_ON} · 명령형 묶음 마운트`)
  ok(/outerRibLayout\(OUTER_TUNE\)/.test(bR) && /outerRibMatrix\(r\.d, r\.phi, m\)/.test(bR) && /ringShape\(k, OUTER_TUNE\)/.test(bR), 'ⓛ 모양·배치·행렬 = outerRibs 정본(사본 아님)')
  ok(/import\.meta\.env && import\.meta\.env\.DEV/.test(bO) && /KeyO/.test(bO), 'ⓛ 튜너 = 개발 서버 전용 · O 키')
  ok(R_TOP > 0, '참고 — 모든 고리의 최소 반경 ≥ R_TOP(방위 창 가지치기의 전제: d ≥ 0 · 낙차 ≤ 120)') }

console.log(`\n  ${n - fail}/${n} 통과` + (fail ? ` · ✗ ${fail}` : ''))
process.exit(fail ? 1 : 0)
