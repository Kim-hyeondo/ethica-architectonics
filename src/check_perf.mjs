// check_perf.mjs — ★★★254 성능 검사(2026.12.27) · 실행: node src/check_perf.mjs
//  잠그는 것 — "빨라졌지만 그림은 같다"를 화면 없이 무는 부분:
//   ⓐ 관 묶음: 색인 범위가 빈틈·겹침 없이 전체를 덮는다 · 묶음 상자 ⊇ 그 범위가 가리키는 정점 전부 · 전제가 깨지면 던진다 · 묶음 기하는 버퍼를 나눠 쓴다
//   ⓑ 옮김 상자: 분위기 정점 셰이더(ribMood.MOOD_VERT_BODY)가 옮긴 정점이 displacedBox 안에 전부 든다(셰이더의 JS 사본으로 정점마다 대조)
//   ⓒ 절두체 판정 = three의 Frustum.intersectsBox와 같은 답(보수적 — 안에 점이 하나라도 있으면 그린다)
//   ⓓ 집행기 통째: 실제 배치(9고리 × 72기)에서 여러 자리·방향의 카메라마다 "절두체 안에 정점이 하나라도 있는 묶음 × 리브"가 **전부** 그리기 목록에 있다 · 올린 행렬 = 원본 행렬
//   ⓔ 예산: 웨이포인트마다 그려지는 바깥 리브 삼각형 ≤ 상한(되돌아가면 여기서 걸린다)
//   ⓕ 배선: 스위치 · 렌더 직전 훅 · 끄면 구판 경로 · 개발 손잡이
//  화면이 한 픽셀도 달라지지 않는다는 것 자체는 실화면 켬/끔 대조가 문다(DESIGN ★254 — 12자리 0픽셀).
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { R_BASE, R_TOP, H, KNEE, WIDTH, SHELL_RIB_R, RIB_RADIAL_SEG, OUTER_PER_MAX, OUTER_CULL_ON, OUTER_CULL_CHUNKS, OUTER_DRAW_ORDER, OUTER_RINGS_MAX, PERF_OUTER_TRI_MAX, PERF_OUTER_TRI_MEAN, BAKE_FILE_ON, PERF_BAKE_REPLAY_MAX, DEV_STRICT_MODE } from './constants.js'
import { bakeSession, bakeLoad, bakeRecord, bakeDump, bakeDisable, bakeState } from './bakeMemo.js'
import { bakeKey, bakeKeyFiles, bakeFresh } from './bakeKey.mjs'
import { OUTER_TUNE, ringShape, outerRibCurve, outerNorm, outerRibLayout, outerRibMatrix } from './outerRibs.js'
import { RIB_TUB_SEG } from './ribGeometry.js'
import { tubeChunks, displacedBox, boxCorners, cornersOutside, frustumPlanes, OuterCuller } from './outerCull.js'
import { MOOD_VERT_BODY, MOOD_VERT_PARS, MOOD_OPTS } from './ribMood.js'
import { WAYPOINTS, EYE } from './waypoints.js'

let n = 0, fail = 0
const ok = (c, msg) => { n++; if (!c) { fail++; console.error(`  ✗ [${n}] ${msg}`) } else console.log(`  ✓ [${n}] ${msg}`) }
console.log('\n── ★254 성능 — 바깥 리브 시야 컬링 ──')

// ── 실제 배치를 짓는다(Dome.jsx makeOuterRig와 같은 재료: 모양 · 관 인자 · 행렬) ──
const NORM = outerNorm(OUTER_TUNE), LAY = outerRibLayout(OUTER_TUNE)
const rings = []
for (let k = 1; k <= NORM.RINGS; k++) { const s = ringShape(k, OUTER_TUNE)
  const geo = new THREE.TubeGeometry(outerRibCurve(s), RIB_TUB_SEG, SHELL_RIB_R, RIB_RADIAL_SEG, false)
  const rs = LAY.filter((r) => r.ring === k), mats = new Float32Array(rs.length * 16), m = new THREE.Matrix4()
  rs.forEach((r, i) => outerRibMatrix(r.d, r.phi, m).toArray(mats, i * 16))
  rings.push({ ring: k, geo, s, rg: [1 - s.a, s.dK, s.w - 1], chunks: tubeChunks(geo, RIB_TUB_SEG, RIB_RADIAL_SEG, OUTER_CULL_CHUNKS), mats, n: rs.length }) }
const TOTAL = rings.reduce((a, r) => a + r.n * r.geo.index.count / 3, 0)

// ⓐ 관 묶음
{ let cover = true, inside = true, worst = 0
  for (const r of rings) { const idx = r.geo.index.array, pos = r.geo.attributes.position.array; let at = 0
    for (const c of r.chunks) { if (c.start !== at || c.count <= 0 || c.count % 3) cover = false; at += c.count
      for (let i = c.start; i < c.start + c.count; i++) { const v = idx[i] * 3
        for (let a = 0; a < 3; a++) { const o = Math.max(c.box[a * 2] - pos[v + a], pos[v + a] - c.box[a * 2 + 1]); if (o > 0) { inside = false; if (o > worst) worst = o } } } }
    if (at !== idx.length) cover = false }
  ok(cover, `ⓐ 묶음 ${rings[0].chunks.length}개의 색인 범위 = 빈틈·겹침 없이 전체(고리 ${rings.length}개 · 리브당 삼각형 ${rings[0].geo.index.count / 3})`)
  ok(inside, `ⓐ 묶음 상자 ⊇ 그 색인 범위가 가리키는 정점 전부(넘침 최대 ${worst.toExponential(1)})`)
  let threw = 0
  try { tubeChunks(new THREE.TubeGeometry(outerRibCurve(rings[0].s), 40, SHELL_RIB_R, RIB_RADIAL_SEG, false), RIB_TUB_SEG, RIB_RADIAL_SEG, 4) } catch { threw++ }
  try { tubeChunks(new THREE.BoxGeometry(1, 1, 1), RIB_TUB_SEG, RIB_RADIAL_SEG, 4) } catch { threw++ }
  ok(threw === 2, 'ⓐ 관 배열 전제(마디 수·단면 수)가 다르면 던진다 — 조용히 틀린 범위를 그리지 않는다')
  const C = new OuterCuller(new THREE.Group(), new THREE.MeshBasicMaterial(), 4, {}), cg = C.chunkGeos(rings[0].geo, rings[0].chunks)
  ok(cg.every((g, i) => g.index === rings[0].geo.index && g.attributes.position === rings[0].geo.attributes.position && g.drawRange.start === rings[0].chunks[i].start && g.drawRange.count === rings[0].chunks[i].count),
    'ⓐ 묶음 기하 = 고리 기하의 정점·색인 버퍼를 그대로 나눠 쓴다(사본 0 · 그릴 범위만 다르다)') }

// ── 분위기 정점 셰이더의 JS 사본(리브 로컬: x = 축에서의 수평 거리 · y = 높이 · z = 자오면 수직) ──
const fr = Math.fround
function lowerX(x, t0, rg, low) {            // ethMoodLower의 위치 부분(check_mood의 lower와 같은 식 · Float32 흉내)
  const dA = fr((R_BASE - R_TOP) * 0.5 * (1 - rg[0])), Kk = fr(KNEE * H + rg[1]), Ww = fr(WIDTH * H * (1 + rg[2]))
  let t = t0, th, se, r, d1, d2
  if (Math.abs(t - Kk) < 7 * Ww + 8) for (let i = 0; i < 5; i++) {
    th = fr(Math.tanh((t - Kk) / Ww)); se = fr(1 - th * th); r = fr(R_BASE - dA * (1 + th)); d1 = fr(-dA * se / Ww); d2 = fr(2 * dA * se * th / (Ww * Ww))
    t = fr(t - ((r - x) * d1 + (t - t0)) / Math.max(d1 * d1 + (r - x) * d2 + 1, 0.25)) }
  th = fr(Math.tanh((t - Kk) / Ww)); se = fr(1 - th * th); r = fr(R_BASE - dA * (1 + th)); d1 = fr(-dA * se / Ww)
  const il = 1 / Math.sqrt(1 + d1 * d1), ox = x - r, oy = t0 - t, dn = ox * il - oy * d1 * il, dt = ox * d1 * il + oy * il
  const gx = Math.min(1, Math.max(0, (t - low[1]) / (low[2] - low[1])))
  const X = fr(R_BASE - dA * (1 + Math.tanh(-Kk / Ww)) - low[0] * gx * gx * gx * (gx * (gx * 6 - 15) + 10)), X1 = -low[0] * 30 * gx * gx * (gx - 1) * (gx - 1) / (low[2] - low[1]), il2 = 1 / Math.sqrt(1 + X1 * X1)
  return [X + dn * il2 + dt * X1 * il2, t - dn * X1 * il2 + dt * il2]
}
/** 정점 (x, y, z) → 셰이더가 옮긴 자리. geo = uMoodGeo[4] · low = uMoodLow[4] (MOOD_VERT_BODY의 사본) */
function moved(x, y, z, rg, geo, low) {
  const lo = y < 0 && (geo[2] > 0.5 || geo[3] > 1), hi = y > geo[1] && geo[0] > 1
  if (!lo && !hi) return [x, y, z]
  let xs = [x, -y]
  if (lo) { if (geo[2] > 0.5) xs = lowerX(x, -y, rg, low); if (xs[1] > low[3] && geo[3] > 1) xs[1] = low[3] + (xs[1] - low[3]) * geo[3] }
  else xs[1] = -(geo[1] + (y - geo[1]) * geo[0])
  return [xs[0], -xs[1], z]
}
/** ribMood.moodCullDisp와 같은 변환(유니폼 값 → 상자 넓힘 범위) — 저쪽은 개발 서버에서만 값을 내므로 여기서 같은 식을 쓴다(식이 갈리면 ⓑ가 문다) */
const dispOf = (geo, low) => { const hi = geo[0] > 1 ? { y: geo[1], s: geo[0] } : null, lo = (geo[2] > 0.5 || geo[3] > 1) ? { fold: geo[2] > 0.5, w: low[3], s: Math.max(1, geo[3]), rMax: R_BASE + SHELL_RIB_R } : null
  return hi || lo ? { hi, lo, key: [...geo, ...low].join(',') } : null }
const OPT = (g, k) => MOOD_OPTS[g].items[k][1]
const GEO0 = [1, 640, 0, 1], LOW0 = [0, 200, 900, 640]
const MODES = { '끔(공개 빌드)': [GEO0, LOW0] }
for (const top of Object.keys(MOOD_OPTS.top.items)) for (const lw of Object.keys(MOOD_OPTS.low.items)) { const g = [...GEO0], l = [...LOW0], a = OPT('top', top), b = OPT('low', lw)
  if (a.Geo_top) { g[0] = a.Geo_top[0]; g[1] = a.Geo_top[1] } if (b.Geo_low) { g[2] = b.Geo_low[0]; g[3] = b.Geo_low[1] } if (b.Low) l.splice(0, 4, ...b.Low)
  MODES[`위 ${top} · 아래 ${lw}`] = [g, l] }

// ⓑ 옮긴 정점 ⊂ 옮김 상자
{ ok(/ethXS\.y = uMoodLow\.w \+ \(ethXS\.y - uMoodLow\.w\) \* uMoodGeo\.w/.test(MOOD_VERT_BODY) && /ethXS\.y = -\(uMoodGeo\.y \+ \(ethW\.y - uMoodGeo\.y\) \* uMoodGeo\.x\)/.test(MOOD_VERT_BODY)
    && /bool ethLo = ethW\.y < 0\.0 && \(uMoodGeo\.z > 0\.5 \|\| uMoodGeo\.w > 1\.0\), ethHi = ethW\.y > uMoodGeo\.y && uMoodGeo\.x > 1\.0/.test(MOOD_VERT_BODY) && /for \(int i = 0; i < 5; i\+\+\)/.test(MOOD_VERT_PARS),
    'ⓑ 셰이더의 옮김 식 = 이 검사의 사본이 베낀 식 그대로(셰이더를 고치면 여기서 걸린다 → 사본과 상자 범위를 함께 고친다)')
  for (const [name, [geo, low]] of Object.entries(MODES)) { const disp = dispOf(geo, low); let worst = -Infinity, cnt = 0
    for (const r of rings) { const idx = r.geo.index.array, pos = r.geo.attributes.position.array
      for (const c of r.chunks) { const b = displacedBox(c.box, disp)
        for (let i = c.start; i < c.start + c.count; i++) { const v = idx[i] * 3, p = moved(pos[v], pos[v + 1], pos[v + 2], r.rg, geo, low); cnt++
          for (let a = 0; a < 3; a++) { const o = Math.max(b[a * 2] - p[a], p[a] - b[a * 2 + 1]); if (o > worst) worst = o } } } }
    ok(worst <= 0, `ⓑ [${name}] 옮긴 정점이 전부 상자 안(가장 가까운 여유 ${(-worst).toFixed(3)} · 정점 참조 ${(cnt / 1e6).toFixed(2)}M)`) } }

// ⓒ 절두체 판정 = three Frustum.intersectsBox
const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 3000)
const aim = (x, y, z, yaw, pitch) => { cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert() }
{ let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const pl = new Float64Array(24), F = new THREE.Frustum(), M = new THREE.Matrix4(), I = new THREE.Matrix4().elements, c8 = new Float32Array(24), B = new THREE.Box3()
  let same = 0, tot = 0, culled = 0
  for (let q = 0; q < 40; q++) { aim((rnd() - 0.5) * 600, rnd() * 400, (rnd() - 0.5) * 600, rnd() * 6.283, (rnd() - 0.5) * 3)
    frustumPlanes(cam, pl); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    for (let i = 0; i < 500; i++) { const cx = (rnd() - 0.5) * 2400, cy = (rnd() - 0.3) * 2400, cz = (rnd() - 0.5) * 2400, hx = 1 + rnd() * 200, hy = 1 + rnd() * 400, hz = 1 + rnd() * 200
      boxCorners([cx - hx, cx + hx, cy - hy, cy + hy, cz - hz, cz + hz], I, c8, 0); B.min.set(cx - hx, cy - hy, cz - hz); B.max.set(cx + hx, cy + hy, cz + hz)
      const mine = cornersOutside(pl, c8, 0); tot++; if (mine) culled++; if (mine === !F.intersectsBox(B)) same++ } }
  ok(same === tot && culled > tot * 0.2 && culled < tot * 0.95, `ⓒ 절두체 판정 = three Frustum.intersectsBox와 같은 답(${tot}상자 · 그중 ${culled}개 버림)`) }

// ⓓ 집행기 통째 — 절두체 안에 정점이 있는 묶음 × 리브는 전부 그리기 목록에 있다
const group = new THREE.Group(), culler = new OuterCuller(group, new THREE.MeshBasicMaterial(), OUTER_PER_MAX, { outerRibs: true })
culler.setRings(rings.map((r) => ({ ring: r.ring, geo: r.geo, chunks: r.chunks, mats: r.mats, n: r.n })))
const wp = (id) => WAYPOINTS.find((w) => w.id === id)
const VIEWS = []
for (const id of ['terrace-land', 'lookout', 'gat-lid', 'lamproom', 'hub', 'corridor', 'woldae', 'reveal']) { const w = wp(id); if (!w) continue
  VIEWS.push([id, w.x, w.y + EYE, w.z, w.yaw, w.pitch]); VIEWS.push([id + '↑', w.x, w.y + EYE, w.z, w.yaw + 1.3, 1.25]); VIEWS.push([id + '↓', w.x, w.y + EYE, w.z, w.yaw - 2.1, -1.1]) }
function exactNeed(geo, low) {        // 무차별: 묶음 × 리브마다 "옮긴 정점 가운데 절두체 안에 든 것이 있나"
  const pl = culler.pl, need = []
  for (const r of rings) { const pos = r.geo.attributes.position.array, ring = RIB_RADIAL_SEG + 1, K = r.chunks.length, mv = new Float32Array(pos.length)
    for (let v = 0; v < pos.length; v += 3) { const p = moved(pos[v], pos[v + 1], pos[v + 2], r.rg, geo, low); mv[v] = p[0]; mv[v + 1] = p[1]; mv[v + 2] = p[2] }
    const out = new Uint8Array(r.n * K)
    for (let i = 0; i < r.n; i++) { const e = r.mats.subarray(i * 16, i * 16 + 16)
      for (let c = 0; c < K; c++) { const j0 = Math.floor(c * RIB_TUB_SEG / K), j1 = Math.floor((c + 1) * RIB_TUB_SEG / K); let hit = 0
        for (let v = j0 * ring * 3; v < (j1 + 1) * ring * 3 && !hit; v += 3) { const x = mv[v], y = mv[v + 1], z = mv[v + 2]
          const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14]; let inside = 1
          for (let p = 0; p < 24; p += 4) if (pl[p] * wx + pl[p + 1] * wy + pl[p + 2] * wz + pl[p + 3] < 0) { inside = 0; break }
          hit = inside }
        out[i * K + c] = hit } }
    need.push(out) }
  return need
}
const tight = {}
for (const [name, [geo, low]] of [['끔(공개 빌드)', MODES['끔(공개 빌드)']], ['위 inf · 아래 straight', MODES['위 inf · 아래 straight']]]) { const disp = dispOf(geo, low)
  let miss = 0, needed = 0, drawn = 0, matsOk = true, countOk = true
  for (const [, x, y, z, yaw, pitch] of VIEWS) { aim(x, y, z, yaw, pitch); culler.update(cam, () => disp)
    const need = exactNeed(geo, low)
    rings.forEach((r, ri) => { const R = culler.rings[ri], K = R.K
      for (let c = 0; c < K; c++) { const L = R.lists[c], set = new Set(L), m = R.meshes[c]
        if (m.count !== L.length && !(L.length === 0 && !m.visible)) countOk = false
        for (let k = 0; k < L.length && matsOk; k += 7) for (let q = 0; q < 16; q++) if (m.instanceMatrix.array[k * 16 + q] !== r.mats[L[k] * 16 + q]) { matsOk = false; break }
        for (let i = 0; i < r.n; i++) { if (need[ri][i * K + c]) { needed += R.triPer[c]; if (!set.has(i)) miss++ } }
        drawn += L.length * R.triPer[c] } }) }
  tight[name] = drawn / Math.max(1, needed)
  ok(miss === 0, `ⓓ [${name}] ${VIEWS.length}시점: 절두체 안에 정점이 있는 묶음 × 리브가 전부 그리기 목록에 있다(빠진 것 ${miss})`)
  ok(matsOk && countOk, `ⓓ [${name}] 묶음 메시에 올린 행렬 = 원본 행렬 그대로 · 개수 = 목록 길이`)
  ok(tight[name] < 3, `ⓓ [${name}] 헐거움: 그린 삼각형 ÷ 꼭 필요한 삼각형 = ${tight[name].toFixed(2)}배(상자 판정의 여분 — 3배를 넘으면 상자가 지나치게 크다)`) }
{ culler.setEnabled(false); const all0 = culler.rings.every((R) => R.meshes.every((m) => !m.visible && m.count === 0)); culler.setEnabled(true)
  ok(all0, 'ⓓ 끄면 묶음 메시가 전부 숨는다(구판 고리 메시가 대신 그린다 — Dome setCull)') }

// ⓔ 예산 — 공개 빌드 조건(옮김 없음)에서 웨이포인트마다 그려지는 바깥 리브 삼각형
{ const seen = new Set(), rows = []
  for (const w of WAYPOINTS) { if (seen.has(w.id)) continue; seen.add(w.id); aim(w.x, w.y + EYE, w.z, w.yaw, w.pitch); culler.update(cam, null); rows.push([w.id, culler.stat.tris]) }
  rows.sort((a, b) => b[1] - a[1]); const max = rows[0][1], mean = rows.reduce((a, r) => a + r[1], 0) / rows.length
  ok(max <= PERF_OUTER_TRI_MAX, `ⓔ 웨이포인트 ${rows.length}곳 가운데 가장 무거운 곳 ${rows[0][0]} = ${(max / 1e3).toFixed(0)}k ≤ 상한 ${(PERF_OUTER_TRI_MAX / 1e3).toFixed(0)}k (전부 그리던 때 ${(TOTAL / 1e3).toFixed(0)}k)`)
  ok(mean <= PERF_OUTER_TRI_MEAN, `ⓔ 평균 ${(mean / 1e3).toFixed(0)}k ≤ 상한 ${(PERF_OUTER_TRI_MEAN / 1e3).toFixed(0)}k (= 전체의 ${(100 * mean / TOTAL).toFixed(0)} %)`)
  console.log('     무거운 순: ' + rows.slice(0, 6).map((r) => `${r[0]} ${(r[1] / 1e3).toFixed(0)}k`).join(' · ') + ' … 가벼운 곳: ' + rows.slice(-3).map((r) => `${r[0]} ${(r[1] / 1e3).toFixed(0)}k`).join(' · ')) }

// ⓕ 배선
{ const dome = readFileSync(new URL('./Dome.jsx', import.meta.url), 'utf8')
  const seg = (a, b) => { const i = dome.indexOf(a); return i < 0 ? '' : dome.slice(i, dome.indexOf(b, i + a.length)) }
  const bR = seg('function makeOuterRig()', '\nexport function OuterRibs'), bO = seg('export function OuterRibs()', '\n// ── 탐험 리')
  ok(OUTER_CULL_ON === true && Number.isInteger(OUTER_CULL_CHUNKS) && OUTER_CULL_CHUNKS >= 1 && OUTER_CULL_CHUNKS <= RIB_TUB_SEG, `ⓕ 스위치 OUTER_CULL_ON = ${OUTER_CULL_ON} · 묶음 수 ${OUTER_CULL_CHUNKS}(1 ~ 관 마디 ${RIB_TUB_SEG})`)
  ok(/const cull = OUTER_CULL_ON \? new OuterCuller\(group, mat, OUTER_PER_MAX, \{ outerRibs: true \}\) : null/.test(bR) && /mesh\.visible = !culling/.test(bR) && /tubeChunks\(g, RIB_TUB_SEG, RIB_RADIAL_SEG, OUTER_CULL_CHUNKS\)/.test(bR),
    'ⓕ 집행기 = 같은 재질 · 같은 묶음(group) · 고리 기하에서 묶음을 뜬다 / 스위치를 끄면 집행기가 없다 = 구판 경로(고리 메시가 직접 그린다)')
  ok(/cull\.setRings\(meshes\.slice\(0, n\.RINGS\)\.map\(/.test(bR) && /mats: x\.instanceMatrix\.array/.test(bR) && /if \(cull\) cull\.dropGeo\(g\); g\.dispose\(\)/.test(bR),
    'ⓕ 배치를 다시 깔 때(튜너 O · 분위기 프리셋)마다 집행기에 같은 행렬 배열을 넘긴다 · 버리는 기하의 묶음도 함께 버린다')
  ok(/sc\.onBeforeRender = function \(r, s, cam, rt\) \{ prev\.call\(this, r, s, cam, rt\); cullUpdate\(cam\) \}/.test(bR) && /return \(\) => \{ sc\.onBeforeRender = prev \}/.test(bR) && /rig\.hookScene\(scene\)/.test(bO) && /return unhook/.test(bO),
    'ⓕ 박자 = scene.onBeforeRender(카메라 행렬 확정 뒤 · 투영 앞 — 그 프레임의 카메라로 고른다) · 앞서 걸린 훅을 먼저 부른다 · 떼면 되돌린다')
  ok(/cull\.update\(camera, MOOD_DEV \? moodCullDisp : null\)/.test(bR) && /import\.meta\.env\.DEV && typeof window !== 'undefined'\) \{ window\.__ethOuterCull = /.test(bO),
    'ⓕ 옮김 범위 = ribMood.moodCullDisp(개발 서버의 분위기 후보일 때만 · 공개 빌드는 옮김 없음) · 켬/끔 손잡이 __ethOuterCull은 개발 서버 전용') }

// ⓖ 그리는 순서(★254-b) — 바깥 리브는 다른 불투명 물체 뒤 · 가까운 고리부터
{ const dome = readFileSync(new URL('./Dome.jsx', import.meta.url), 'utf8'), oc = readFileSync(new URL('./outerCull.js', import.meta.url), 'utf8')
  ok(OUTER_DRAW_ORDER > 0 && OUTER_DRAW_ORDER + OUTER_RINGS_MAX / 100 < 19, `ⓖ OUTER_DRAW_ORDER = ${OUTER_DRAW_ORDER} > 0(기본 불투명 물체 0의 뒤) · 고리 ${OUTER_RINGS_MAX}개까지 더해도 19(렌즈 빛무리)·20(렌즈) 앞`)
  ok(/const orderOf = \(k\) => \(ordered \? OUTER_DRAW_ORDER \+ k \/ 100 : 0\)/.test(dome) && /mesh\.renderOrder = orderOf\(k\)/.test(dome) && /order: x\.renderOrder/.test(dome) && /m\.renderOrder = r\.order \|\| 0/.test(oc),
    'ⓖ 고리 메시(구판 경로)와 묶음 메시(컬링 경로)가 같은 순서 값을 받는다 — 고리 번호가 클수록(바깥) 나중')
  const g2 = new THREE.Group(), c2 = new OuterCuller(g2, new THREE.MeshBasicMaterial(), OUTER_PER_MAX, {})
  c2.setRings(rings.slice(0, 3).map((r) => ({ ring: r.ring, geo: r.geo, chunks: r.chunks, mats: r.mats, n: r.n, order: OUTER_DRAW_ORDER + r.ring / 100 })))
  ok(c2.rings.every((R, i) => R.meshes.every((m) => m.renderOrder === OUTER_DRAW_ORDER + (i + 1) / 100)) && c2.rings[0].meshes[0].renderOrder < c2.rings[2].meshes[0].renderOrder, 'ⓖ 집행기가 받은 순서 값을 묶음 메시 전부에 건다(고리 1 < 고리 3)') }

// ══ ★254-② 굽기 영속 메모(bakeMemo.js) — '표에서 읽은 값 = 즉석 계산한 값'을 떠받치는 성질들 ══
console.log('\n── ★254-② 굽기 파일 ──')
{ const f = (p, nn, x) => Math.sin(p[0] * 1.7 + p[1]) * Math.cos(p[2] - nn[0]) + nn[1] * 0.25 + nn[2] / 3 + x * 0.125      // 임의의 순수 함수(점·법선·덧붙임 → 수)
  let seed = 4242; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const pts = []; for (let i = 0; i < 6000; i++) pts.push([[rnd() * 500 - 250, rnd() * 900, rnd() * 500 - 250], [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], i % 3])
  // ⓗ 표 없음 = 창구 없음(즉석 계산) · 녹화 → 담기 → 싣기 → 재생 왕복 = 비트 동일
  bakeDisable('검사 시작'); ok(bakeSession('T') === null && bakeState().mode === 'live', 'ⓗ 굽기 파일이 없으면 창구가 null이다 — 패스는 원래 함수로 즉석 계산한다(구판 경로)')
  bakeRecord(); const R = bakeSession('T'); let calls = 0
  for (const [p, nn, x] of pts) R.pn('f', p, nn, x, () => { calls++; return f(p, nn, x) })
  for (const [p, nn, x] of pts.slice(0, 500)) R.pn('f', p, nn, x, () => f(p, nn, x))                                       // 같은 입력 재질의(패스들은 같은 정점을 여러 번 묻는다)
  const D = bakeDump('검사열쇠', { note: 'check_perf' })
  ok(calls === 6000 && D.entries === 6000 && D.dropped === 0 && D.log.repeat === 500 && D.log.collide === 0 && D.log.impure.length === 0, `ⓗ 녹화: ${D.entries}항(서로 다른 입력 6000) · 같은 입력 재질의 ${D.log.repeat}회는 한 항 · 해시 충돌 ${D.log.collide}`)
  const L = bakeLoad(D.bytes.slice().buffer)
  ok(L.ok && L.key === '검사열쇠' && L.entries === 6000 && bakeState().mode === 'replay', 'ⓗ 담은 파일을 다시 실으면 재생 모드 · 열쇠와 항 수가 그대로')
  const P = bakeSession('T'); let live = 0, same = 0
  for (const [p, nn, x] of pts) if (Object.is(P.pn('f', p, nn, x, () => { live++; return NaN }), f(p, nn, x))) same++
  ok(same === 6000 && live === 0, `ⓗ 재생: 6000점 전부 표에서 읽고(즉석 계산 ${live}회) 값이 즉석 계산과 **비트 동일**(Object.is ${same})`)
  // ⓘ 입력이 한 비트라도 다르면 표에 없다(= 그 점만 즉석 계산) · −0과 +0도 다른 입력
  { const [p, nn, x] = pts[7]; const f64 = new Float64Array([p[0]]), u = new BigUint64Array(f64.buffer); u[0] += 1n; let c = 0
    const v1 = P.pn('f', [f64[0], p[1], p[2]], nn, x, () => { c++; return -7 }), v2 = P.pn('f', p, [nn[0], nn[1], nn[2]], x + 1, () => { c++; return -8 }), v3 = P.pn('f', [0, 0, 0], [0, 0, 0], 0, () => { c++; return -9 }), v4 = P.pn('g', p, nn, x, () => { c++; return -10 })
    ok(v1 === -7 && v2 === -8 && v3 === -9 && v4 === -10 && c === 4 && bakeState().stats['T/f'].miss === 3, 'ⓘ 입력이 끝자리 한 비트만 달라도 · 덧붙임 수가 달라도 · 없는 표여도 → 표에 없는 것으로 보고 즉석 계산한다(틀린 값을 내주지 않는다)') }
  // ⓙ 패스마다 한 번만(재굽기 = 즉석 계산) · 버리면 끝
  ok(bakeSession('T') === null && bakeSession('U') !== null && bakeSession('U') === null, 'ⓙ 창구는 패스마다 페이지당 한 번 — 두 번째부터 null(튜너·방 사건 전환의 재굽기는 늘 즉석 계산)')
  bakeDisable('검사'); ok(bakeState().mode === 'live' && bakeState().tables.length === 0 && bakeSession('V') === null, 'ⓙ 표를 버리면(핫 리로드) 그 뒤는 전부 즉석 계산')
  // ⓚ 순수하지 않은 함수(같은 입력 → 다른 값)는 표에 싣지 않는다 · 수가 아닌 값·NaN도
  bakeRecord(); const R2 = bakeSession('W'); let k = 0
  R2.pn('h', [1, 2, 3], [0, 1, 0], 0, () => ++k); R2.pn('h', [1, 2, 3], [0, 1, 0], 0, () => ++k); R2.pn('h', [4, 5, 6], [0, 1, 0], 0, () => NaN); R2.pn('h', [7, 8, 9], [0, 1, 0], 0, () => 0.5)
  const D2 = bakeDump('k2'); ok(D2.entries === 1 && D2.dropped === 2 && D2.log.impure.length === 1, `ⓚ 같은 입력에 다른 값을 낸 항 · NaN 항은 버린다(실린 것 ${D2.entries} · 버린 것 ${D2.dropped}) — 표는 순수 함수의 값만 담는다`)
  // ⓛ 깨진 파일 = 조용히 즉석 계산
  const bad = bakeLoad(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]).buffer); ok(!bad.ok && bakeState().mode !== 'replay', 'ⓛ 굽기 파일이 아닌 바이트 → 싣지 않는다(즉석 계산)')
  bakeDisable('검사 끝') }

// ⓜ 열쇠 — 굽기 결과를 바꿀 수 있는 소스 전부
{ const fs = bakeKeyFiles(), key = bakeKey()
  ok(/^[0-9a-f]{32}$/.test(key) && key === bakeKey(), `ⓜ 열쇠 = 소스 ${fs.length}개 파일의 해시(${key.slice(0, 8)}…) · 다시 재도 같다`)
  ok(['src/constants.js', 'src/lightingModel.js', 'src/bakeMemo.js', 'src/ZoneI.jsx', 'src/Room.jsx', 'src/Corridor.jsx', 'src/App.jsx', 'src/main.jsx', 'package-lock.json'].every((f) => fs.includes(f)) && !fs.some((f) => /check_|_probe_|render_views|\.md$/.test(f)),
    'ⓜ 열쇠에 드는 것: 상수·조명 수학·굽기 패스·진입점·package-lock(three·CSG 버전) / 안 드는 것: 검사·프로브·문서') }

// ⓝ 배선 — 패스 넷이 제 이름으로 창구를 받는다 · 진입점이 굽기 파일을 먼저 받는다 · 서버는 열쇠가 맞을 때만 내준다 · 도구는 자기 대조에 통과해야 파일을 낸다
{ const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
  const zi = src('./ZoneI.jsx'), co = src('./Corridor.jsx'), rm = src('./Room.jsx'), mn = src('./main.jsx'), pl = src('./bakePlugin.mjs'), bb = src('./bakeBuild.mjs'), bm = src('./bakeMemo.js')
  //  세 파일 모두 같은 어법: 즉석 계산 원본을 모듈 수준 상수(…Live)로 붙잡고, 패스 안에서 **같은 이름의 창구**가 가린다 → 패스 본문(동결 구획의 본문 지문 포함)은 한 글자도 안 바뀐다.
  ok(/const ziShadeLive = zoneIShadeAt, ziVisLive = zoneIVisibleFromInside, ziTreadLive = zoneITreadTone/.test(zi) && /const BM = bakeSession\('ZI'\)/.test(zi)
    && /const zoneIShadeAt = BM \? \(p, n, ray, Bx, emitter = false, fill = false\) => BM\.pn\(Bx === B \? 'shade' : 'shadeS', p, n, \(emitter \? 1 : 0\) \+ \(fill \? 2 : 0\), \(\) => ziShadeLive\(p, n, ray, Bx, emitter, fill\)\) : ziShadeLive/.test(zi)
    && /const zoneIVisibleFromInside = BM \? \(c, n, ray, pts, Z, d, underD\) => \{ const q = BM\.pn\('vis', c, n, underD === undefined \? -1 : underD/.test(zi) && /return \{ inward: q >= 4, side: \(q & 3\) - 1 \} \} : ziVisLive/.test(zi)
    && /const zoneITreadTone = BM \? \(p, n, ray, Bx\) => BM\.pn\('tread', p, n, 0, \(\) => ziTreadLive\(p, n, ray, Bx\)\) : ziTreadLive/.test(zi)
    && zi.indexOf("const BM = bakeSession('ZI')") < zi.indexOf('const bvh = new MeshBVH(soup)') && zi.indexOf('const zoneITreadTone = BM') < zi.indexOf('const shadeInstance ='),
    'ⓝ 구역 I: 음영(본 굽기·평활용 표를 가른다 · 발광·채움 여부가 열쇠에 든다) · 가시성(판 밑 거리가 열쇠에 든다) · 걷는 판 톤 = 같은 이름의 창구 · 첫 사용보다 앞에서 가린다')
  ok(/const dskResolveLive = dskirtResolve, dskMixLive = dskirtShadeMix, dskAtLive = dskirtShadeAt/.test(co) && /const BM = bakeSession\('DSK'\)/.test(co)
    && /const dskirtResolve = BM \? \(sp, cast\) => dskResolveLive\(sp, \(o, d, near\) => \{ const q = BM\.pn\('ray', o, d, near, \(\) => \{ const r = cast\(o, d, near\); return r === null \? -1 : r \}\); return q < 0 \? null : q \}\) : dskResolveLive/.test(co)
    && /const dskirtShadeMix = BM \? \(p, n, sm, eR, sp, D, rib\) => BM\.pn\('mix', p, n, rib \? 1 : 0, \(\) => dskMixLive\(p, n, sm, eR, sp, D, rib\)\) : dskMixLive/.test(co)
    && /const dskirtShadeAt = BM \? \(p, n, sm, eR\) => BM\.pn\('at', p, n, 0, \(\) => dskAtLive\(p, n, sm, eR\)\) : dskAtLive/.test(co)
    && co.indexOf("const BM = bakeSession('DSK')") < co.indexOf('const strands = dskirtResolve(spec, raycast)'),
    'ⓝ 갓 치마: 가닥 광선(안 맞음 = −1) · 정점 음영 둘 = 같은 이름의 창구(리브 몸통 여부가 열쇠에 든다) · 가닥을 풀기 전에 가린다')
  ok(/const zoneAShadeLive = zoneAShadeAt, brdDimPLive = brdDimP, sftShadeLive = sftShadeAt/.test(rm) && /const BMA = bakeSession\('BAKE_A'\)/.test(rm) && /const zoneAShadeAt = BMA \? \(p, n, Z\) => BMA\.pn\('a', p, n, 0, \(\) => zoneAShadeLive\(p, n, Z\)\) : zoneAShadeLive/.test(rm)
    && /const BMC = bakeSession\('BAKE_C'\)/.test(rm) && /const brdDimP = BMC \? \(p, n, base\) => \(base === undefined \? BMC\.pn\('dim', p, n, 0, \(\) => brdDimPLive\(p, n\)\) : BMC\.pn\('dimS', p, n, base, \(\) => brdDimPLive\(p, n, base\)\)\) : brdDimPLive/.test(rm)
    && /const sftShadeAt = BMC \? \(p, n, F, k\) => BMC\.pn\('sft', p, n, k === null \|\| k === undefined \? -1 : k, \(\) => sftShadeLive\(p, n, F, k\)\) : sftShadeLive/.test(rm),
    'ⓝ 방 A·C: zoneAShadeAt · 감광 램프(바닥값 인자가 있으면 그 값이 열쇠에 든다) · 샤프트 음영(자기 디딤 번호가 열쇠에 든다) = 같은 이름의 창구')
  ok(/if \(BAKE_FILE_ON\) bakeFetch\(import\.meta\.env\.BASE_URL \+ 'ethica-bake\.bin'\)\.then\(start, \(\) => start\(null\)\)/.test(mn) && /else start\(null\)/.test(mn) && typeof BAKE_FILE_ON === 'boolean',
    `ⓝ 진입점: 굽기 파일을 받은 뒤에 앱을 올린다 · 못 받아도 올린다 · 스위치 BAKE_FILE_ON = ${BAKE_FILE_ON}(false = 받지도 않는다)`)
  ok(/r\.status !== 200 \|\| !r\.body \|\| !\/octet-stream\//.test(bm) && /import\.meta\.hot\.on\('vite:beforeUpdate', \(\) => bakeDisable/.test(bm) && /if \(S\.used\.has\(pass\)\) return null/.test(bm),
    'ⓝ 적재: 200 + 바이너리일 때만 싣는다(없는 주소가 index.html을 돌려줘도 안 속는다) · 핫 리로드 = 표 버림 · 패스당 한 번')
  ok(/const st = mode === 'skip' \? \{[^}]*\} : bakeFresh\(\)/.test(pl) && /if \(!st\.fresh\) \{[\s\S]{0,400}res\.statusCode = 204/.test(pl) && /if \(st\.fresh\) this\.emitFile\(\{ type: 'asset', fileName: BAKE_URL/.test(pl) && /process\.env\.VERCEL \|\| process\.env\.CI \|\| mode === 'build'/.test(pl) && /ethicaBake\(\)/.test(readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8')),
    'ⓝ 서버·빌드: 열쇠가 맞을 때만 내준다/싣는다(낡으면 없음) · Vercel·CI에서는 빌드 때 스스로 굽는다 · vite.config에 플러그인이 걸려 있다')
  ok(/for \(const k of keys\) if \(R1\.snap\[k\] !== R2\.snap\[k\]\) bad\.push\(k\)/.test(bb) && /if \(bad\.length\) return \{ ok: false/.test(bb) && bb.indexOf('if (bad.length) return') < bb.indexOf('writeFileSync(BAKE_BIN'),
    'ⓝ 굽기 도구: 표로 다시 구운 결과 지문이 즉석 계산과 하나라도 다르면 파일을 내지 않는다(자기 대조가 쓰기보다 먼저)')
  const gi = readFileSync(new URL('../.gitignore', import.meta.url), 'utf8'), pj = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  ok(/^\.bake$/m.test(gi) && pj.scripts.bake === 'node src/bakeBuild.mjs', 'ⓝ 굽기 파일은 git 밖(.gitignore `.bake`) · `npm run bake`로 만든다') }

// ⓟ ★254-③ 개발 서버의 StrictMode 스위치 — 렌더·useMemo(형태 만들기)의 두 번 돌기를 끈다(공개 빌드는 원래 한 번)
{ const mn = readFileSync(new URL('./main.jsx', import.meta.url), 'utf8')
  ok(typeof DEV_STRICT_MODE === 'boolean' && /render\(DEV_STRICT_MODE \? <StrictMode><App \/><\/StrictMode> : <App \/>\)/.test(mn) && (mn.match(/createRoot\(/g) || []).length === 1,
    `ⓟ 진입점: DEV_STRICT_MODE = ${DEV_STRICT_MODE} — true면 StrictMode로 감싸고 false면 앱만 올린다(올리는 곳은 한 군데)`) }

// ⓠ 예산 — 굽기 파일이 지금 소스의 것일 때만(낡았으면 이 항은 알림만 낸다: 검사가 "다시 구워라"를 강요하지는 않는다)
{ const st = bakeFresh()
  if (st.fresh) { const i = st.info
    ok(i.miss === 0 && i.fingerprints >= 1900 && i.dropped === 0, `ⓠ 굽기 파일(열쇠 ${i.key.slice(0, 8)}): 자기 대조 지문 ${i.fingerprints}개 · 재생 빗나감 ${i.miss} · 버린 항 ${i.dropped}`)
    ok(i.replayMs <= PERF_BAKE_REPLAY_MAX, `ⓠ 굽기 파일로 굽는 시간 ${(i.replayMs / 1000).toFixed(1)} s ≤ 상한 ${(PERF_BAKE_REPLAY_MAX / 1000).toFixed(0)} s (즉석 계산 ${(i.liveMs / 1000).toFixed(1)} s · ${i.entries.toLocaleString()}항 · ${(i.gzBytes / 1048576).toFixed(2)} MB) — 패스별 ${Object.entries(i.replayPass).map(([k, v]) => k + ' ' + v).join(' · ')}`) }
  else console.log(`  · ⓠ 건너뜀 — 굽기 파일이 지금 소스의 것이 아니다(${st.why}). 예산을 물리려면 npm run bake 뒤 다시.`) }

console.log(`\n  ${n - fail}/${n} 통과` + (fail ? ` · ✗ ${fail}` : ''))
process.exit(fail ? 1 : 0)
