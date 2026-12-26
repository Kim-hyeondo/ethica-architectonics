// ── ★246 분위기 후보의 정점 변형 검증(실모듈 import) — node src/check_mood.mjs ──
//  정점 셰이더(ribMood.js `ethMoodLower` · 위 늘림)가 하는 일을 같은 식의 JS(Float32 흉내)로 실제 리브 기하 전 정점에 돌려 본다.
//   ① 아래 절반을 편 뒤에도 관이 관인가(새 중심선에서의 거리 = 관 반경) ② 뉴턴 5회가 충분한가 ③ 적도에서 이어지는가(y ≥ 0은 손대지 않는다)
//   ④ 늘리는 구간이 정말 수직인가(72기 + 바깥 고리 전부) ⑤ 아래 새 윤곽이 드럼 하판 둘레(|y| < 150)에서 리브를 안 옮기는가.
//  ⚠GLSL과 이 JS는 **사본 관계**다 — 셰이더 식을 고치면 여기도 같이 고친다(아래 `lower`가 `ethMoodLower`의 줄 단위 사본).
import * as THREE from 'three'
import { H, R_BASE, R_TOP, KNEE, WIDTH, SHELL_RIB_R, RIB_RADIAL_SEG, RIB_WALL_T, rOf, OUTER_RINGS } from './constants.js'
import { makeRibCurve, RIB_TUB_SEG } from './ribGeometry.js'
import { ringShape, outerRibCurve, ringR } from './outerRibs.js'
import { MOOD_OPTS, MOOD_U, MOOD_VERT_PARS } from './ribMood.js'

let n = 0, bad = 0
const ok = (c, msg) => { n++; if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + msg) }
const fr = Math.fround
//  셰이더 문자열에 박힌 상수가 이 검사의 상수와 같은가(사본 어긋남 방지 — 값이 바뀌면 여기서 걸린다)
ok(MOOD_VERT_PARS.includes(((R_BASE - R_TOP) * 0.5).toFixed(6)) && MOOD_VERT_PARS.includes((KNEE * H).toFixed(6)) && MOOD_VERT_PARS.includes((WIDTH * H).toFixed(6)) && MOOD_VERT_PARS.includes(R_BASE.toFixed(6)),
  `셰이더 상수 = constants 파생값(ΔR/2 ${(R_BASE - R_TOP) / 2} · 무릎 ${KNEE * H} · 폭 ${WIDTH * H} · R_BASE ${R_BASE})`)
ok(/for \(int i = 0; i < 5; i\+\+\)/.test(MOOD_VERT_PARS), '셰이더 뉴턴 횟수 = 5(이 검사의 ITER와 같다)')
const ITER = 5

/** ethMoodLower 사본 — xs = [수평 거리, 깊이], nq = 법선 [수평, 깊이], rg = [1−a, ΔK, w−1], low = uMoodLow. f32 = Float32 흉내 */
function lower(xs, nq, rg, low, iter = ITER, f32 = true) {
  const F = f32 ? fr : (v) => v
  const dA = F((R_BASE - R_TOP) * 0.5 * (1 - rg[0])), Kk = F(KNEE * H + rg[1]), Ww = F(WIDTH * H * (1 + rg[2]))
  let t = xs[1], th, se, r, d1, d2
  if (Math.abs(t - Kk) < 7 * Ww + 8 || !f32) for (let i = 0; i < iter; i++) {     // 셰이더는 어깨 띠에서만 뉴턴을 돈다(기준 계산 = Float64는 어디서나 돈다 → 띠 밖 생략이 옳은지도 같이 문다)
    th = F(Math.tanh((t - Kk) / Ww)); se = F(1 - th * th); r = F(R_BASE - dA * (1 + th)); d1 = F(-dA * se / Ww); d2 = F(2 * dA * se * th / (Ww * Ww))
    t = F(t - ((r - xs[0]) * d1 + (t - xs[1])) / Math.max(d1 * d1 + (r - xs[0]) * d2 + 1, 0.25))
  }
  th = F(Math.tanh((t - Kk) / Ww)); se = F(1 - th * th); r = F(R_BASE - dA * (1 + th)); d1 = F(-dA * se / Ww)
  const il = 1 / Math.sqrt(1 + d1 * d1), N0 = [il, -d1 * il], T0 = [d1 * il, il], o = [xs[0] - r, xs[1] - t]
  const gx = Math.min(1, Math.max(0, (t - low[1]) / (low[2] - low[1])))
  const X = F(R_BASE - dA * (1 + Math.tanh(-Kk / Ww)) - low[0] * gx * gx * gx * (gx * (gx * 6 - 15) + 10)), X1 = -low[0] * 30 * gx * gx * (gx - 1) * (gx - 1) / (low[2] - low[1])
  const il2 = 1 / Math.sqrt(1 + X1 * X1), N1 = [il2, -X1 * il2], T1 = [X1 * il2, il2]
  const dn = o[0] * N0[0] + o[1] * N0[1], dt = o[0] * T0[0] + o[1] * T0[1]
  const an = nq[0] * N0[0] + nq[1] * N0[1], at = nq[0] * T0[0] + nq[1] * T0[1]
  return { xs: [F(X + dn * N1[0] + dt * T1[0]), F(t + dn * N1[1] + dt * T1[1])], nq: [an * N1[0] + at * T1[0], an * N1[1] + at * T1[1]], t, X, X1, dn, dt }
}
//  새 중심선(깊이 s의 함수)까지의 자오면 거리 — 촘촘한 표본 + 국소 정밀화
const newX = (s, rg, low) => { const gx = Math.min(1, Math.max(0, (s - low[1]) / (low[2] - low[1])))
  return R_BASE - (R_BASE - R_TOP) * 0.5 * (1 - rg[0]) * (1 + Math.tanh(-(KNEE * H + rg[1]) / (WIDTH * H * (1 + rg[2])))) - low[0] * gx * gx * gx * (gx * (gx * 6 - 15) + 10) }
function distNew(x, s, rg, low) {
  let best = Infinity, bs = s
  for (let q = s - 8; q <= s + 8; q += 0.25) { const d = (x - newX(q, rg, low)) ** 2 + (s - q) ** 2; if (d < best) { best = d; bs = q } }
  for (let q = bs - 0.25; q <= bs + 0.25; q += 0.005) { const d = (x - newX(q, rg, low)) ** 2 + (s - q) ** 2; if (d < best) best = d }
  return Math.sqrt(best)
}

const LOWS = Object.entries(MOOD_OPTS.low.items).filter(([, it]) => it[1].Low).map(([k, it]) => [k, it[1].Low, it[1].Geo_low])
const RINGS = [[0, { a: 1, dK: 0, w: 1 }, makeRibCurve()]]
for (let k = 1; k <= OUTER_RINGS; k++) { const s = ringShape(k); RINGS.push([k, s, outerRibCurve(s)]) }
ok(LOWS.length >= 2, `아래 후보 ${LOWS.map((l) => l[0]).join(' · ')}`)

for (const [name, low] of LOWS) {
  console.log(`\n[아래 = ${name} · 안으로 ${low[0]} · 깊이 ${low[1]}~${low[2]} 사이에서 든다 · 늘림 시작 ${low[3]}]`)
  let worstR = 0, worstIt = 0, worstN = 0, worstEq = 0, worstT = 0, cnt = 0
  for (const [k, s, curve] of RINGS) {
    const rg = [1 - s.a, s.dK, s.w - 1]
    for (const rad of k === 0 ? [SHELL_RIB_R, SHELL_RIB_R - RIB_WALL_T] : [SHELL_RIB_R]) {      // 여정 리브의 안벽(살 두께만큼 안쪽 관)도 같은 사상을 탄다
      const g = new THREE.TubeGeometry(curve, RIB_TUB_SEG, rad, RIB_RADIAL_SEG, false), P = g.attributes.position.array, N = g.attributes.normal.array
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2]
        if (y >= 0) continue
        cnt++
        const m = lower([x, -y], [N[i], -N[i + 1]], rg, low), ref = lower([x, -y], [N[i], -N[i + 1]], rg, low, 40, false)
        worstIt = Math.max(worstIt, Math.abs(m.t - ref.t))
        worstT = Math.max(worstT, Math.abs(ref.dt))                                              // 가장 가까운 점이 맞다면 접선 방향 어긋남 = 0
        const d = Math.hypot(distNew(m.xs[0], m.xs[1], rg, low), z)
        worstR = Math.max(worstR, Math.abs(d - rad))
        //  법선: 새 중심선에서 바깥(또는 안)으로 — 새 중심점에서 본 방향과의 각
        const cx = m.xs[0] - (newX(m.t, rg, low)), cs = m.xs[1] - m.t, L = Math.hypot(cx, cs, z) || 1, nl = Math.hypot(m.nq[0], m.nq[1], N[i + 2]) || 1
        const cosA = (cx * m.nq[0] + cs * m.nq[1] + z * N[i + 2]) / (L * nl)
        worstN = Math.max(worstN, Math.acos(Math.min(1, Math.abs(cosA))) * 180 / Math.PI)
        if (y > -2) worstEq = Math.max(worstEq, Math.hypot(m.xs[0] - x, m.xs[1] + y))
      }
      g.dispose()
    }
  }
  ok(worstR < 0.02, `펴진 뒤에도 관 — 새 중심선에서의 거리 = 관 반경 ± ${worstR.toExponential(2)} (기존 72기 바깥면·안벽 + 바깥 고리 ${OUTER_RINGS} · 아래 정점 ${cnt})`)
  ok(worstIt < 2e-3, `뉴턴 ${ITER}회(Float32) vs 40회(Float64) — 가장 가까운 점 차 ≤ ${worstIt.toExponential(2)}`)
  ok(worstT < 1e-6, `가장 가까운 점 맞음 — 접선 방향 어긋남 ≤ ${worstT.toExponential(2)}`)
  ok(worstN < 1.0, `법선이 새 관의 반경 방향 — 최대 ${worstN.toFixed(3)}°`)
  ok(worstEq < 2e-3, `적도 이음 — y ∈ (−2, 0) 정점의 이동 ≤ ${worstEq.toExponential(2)} (y ≥ 0은 셰이더가 손대지 않는다)`)
  //  드럼 하판 둘레(|y| < 150)에서 새 윤곽 = 옛 윤곽
  let dv = 0; for (let s = 0; s <= 150; s += 1) dv = Math.max(dv, Math.abs(newX(s, [0, 0, 0], low) - rOf(s / H)))
  ok(dv < 0.05, `|y| ≤ 150에서 새 윤곽 = 옛 윤곽(차 ≤ ${dv.toExponential(2)}) — 드럼 하판·띠 기둥 둘레의 리브는 그 자리`)
  //  아래 늘림 시작 깊이에서 수직인가(늘림은 수직 구간에만 정확하다) — 새 윤곽 기울기 × 배율 여유
  const yb = low[3], sl = Math.abs(newX(yb + 0.5, [0, 0, 0], low) - newX(yb - 0.5, [0, 0, 0], low))
  ok(sl < 1e-6, `아래 늘림 시작 깊이 ${yb}에서 수직(기울기 ${sl.toExponential(1)}) — 늘림이 관 단면을 안 일그러뜨린다`)
  const smax = low[0] * 1.875 / (low[2] - low[1])
  ok(smax < 0.2, `새 윤곽의 최대 기울기 ${smax.toFixed(3)} (${(Math.atan(smax) * 180 / Math.PI).toFixed(1)}° · 거울 어깨는 72°)`)
}

console.log('\n[위 늘림]')
const TOP = MOOD_OPTS.top.items.inf[1].Geo_top
{ let w = 0, wk = 0
  for (const [k, s] of RINGS) for (let y = TOP[1]; y <= H; y += 1) { const sl = Math.abs(ringR(s, (y + 0.5) / H) - ringR(s, (y - 0.5) / H)); if (sl > w) { w = sl; wk = k } }
  ok(w < 2e-3, `늘림 시작 높이 ${TOP[1]} 위는 수직 — 최대 기울기 ${w.toExponential(2)} (고리 ${wk} · 72기 + 바깥 고리 전부)`)
  ok(Math.abs(ringR({ a: 1, dK: 0, w: 1 }, TOP[1] / H) - R_TOP) < 1e-6, `기존 72기는 그 높이에서 목 반경 ${R_TOP}`)
  ok(MOOD_U.uMoodGeo.value.x === 1 && MOOD_U.uMoodGeo.value.z === 0 && MOOD_U.uMoodGeo.value.w === 1 && MOOD_U.uMoodVeilT.value.x === 0 && MOOD_U.uMoodVeilB.value.x === 0, '유니폼 기본값 = 변형 없음·빛 안개 없음(스위치를 켜야 움직인다)')
  console.log(`  위 끝 y ${H} → ${TOP[1] + (H - TOP[1]) * TOP[0]} (배율 ${TOP[0]})`) }

console.log(bad ? `\n✗ ${bad}/${n}항 실패` : `\n전체 ${n}항 통과 ✅`)
process.exit(bad ? 1 : 0)
