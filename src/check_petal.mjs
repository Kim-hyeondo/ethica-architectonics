// ── ★252 빛 구획 B 후보(접촉 음영) 검증(실모듈 import) — node src/check_petal.mjs ──
//  ① 식의 정확성 — 정확값이 알려진 경우(머리 위 정사각판 · 긴 벽 · 지평선 아래로 묻힌 벽)
//  ② 상자가 실제 살과 맞는가 — 실제 기하(buildP4Frames · buildP2Backs)의 정점이 제 상자 안/면 위(1p2의 굽은 처마는 밑면 판 **위**) · 틀의 구멍은 비어 있는가 · 이음면 · 가림막
//  ③ 기준 계산과의 대조 — 실제 메시에 광선(코사인 가중 몬테카를로 · three-mesh-bvh)을 쏜 가림 몫 ↔ 해석식(거리 감쇠 없이) — **바닥**과 **몸 겉면** 둘 다
//  ④ JS ↔ GLSL 두 벌이 같은 식인가(면 목록·상수·결합·가림막) · 유니폼 포장 ⑤ 배선 · 기본값(후보 = 'off')
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as K from './constants.js'
import * as P from './petalLight.js'
import { buildP2Backs, buildP4Frames } from './radialEventsGeometry.js'

let n = 0, bad = 0
const ok = (c, msg) => { n++; if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + `[${n}] ` + msg) }
const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
const occ = (p, nv, boxes) => 1 - P.pblVisibility(p, nv, boxes, { fade: false })

console.log('── ① 식의 정확성 ──')
{
  const sq = { center: [0, 1.01, 0], quat: [0, 0, 0, 1], half: [1, 0.01, 1], radius: 1.5 }, x = 1 / Math.SQRT2, exact = (4 / Math.PI) * x * Math.atan(x)
  ok(Math.abs(occ([0, 0, 0], [0, 1, 0], [sq]) - exact) < 2e-4, `머리 위 1m의 2×2 판: ${occ([0, 0, 0], [0, 1, 0], [sq]).toFixed(4)} = 정확값 ${exact.toFixed(4)}(부호·크기)`)
  ok(occ([0, 0, 0], [0, -1, 0], [sq]) === 0, '같은 판을 등지면 0(지평선 아래 전부 잘림)')
  const wall = (y0) => ({ center: [0, (y0 + 100) / 2, -0.5], quat: [0, 0, 0, 1], half: [500, (100 - y0) / 2, 0.5], radius: 600 })
  let mx = 0, mxB = 0
  for (const d of [0.05, 0.5, 1, 2, 5, 10, 20]) { const ex = (1 - Math.cos(Math.atan(100 / d))) / 2
    mx = Math.max(mx, Math.abs(occ([0, 0, d], [0, 1, 0], [wall(0)]) - ex)); mxB = Math.max(mxB, Math.abs(occ([0, 0, d], [0, 1, 0], [wall(-0.8)]) - ex)) }
  ok(mx < 3e-3, `긴 벽(높이 100) 앞 바닥점 7거리: 정확값 (1 − cos α)/2 와의 최대 차 ${mx.toExponential(1)} — 밑동에서 0.5`)
  ok(mxB < 3e-3, `같은 벽이 바닥 아래 0.8까지 묻혀도 같은 값(최대 차 ${mxB.toExponential(1)}) = 지평선 자르기가 정확하다(구조물은 EMBED만큼 묻혀 있다)`)
  const b = { center: [0, 0, 0], quat: [0, 0, 0, 1], half: [1, 2, 0.5], radius: 3 }
  ok(occ([0.3, 1.0, 0.5], [0, 0, 1], [b]) === 0 && occ([1, 0, 0.2], [1, 0, 0], [b]) === 0 && occ([0.3, 1.0, 0.5 + 1e-6], [0, 0, 1], [b]) < 1e-6 && occ([0.3, 1.0, 0.5 - 1e-6], [0, 0, 1], [b]) === 0, '상자의 제 면 위(±1e-6)에서 제 법선을 가진 점 = 0(제 몸에 가려지지 않는다 — 여유 ε 없이 지평선 자르기만으로)')
  //  상자 속(묻힌 자리) = 가장 가까운 면 바로 바깥의 극한값 — 바깥의 식과 이어진다(MSAA가 구조물 밑 자리에서 바닥을 계산해도 밑동의 그늘값이 나온다)
  { const inF = occ([0.2, -0.4, 0.5 - 1e-3], [0, 1, 0], [b]), outF = occ([0.2, -0.4, 0.5 + 1e-3], [0, 1, 0], [b]), deep = occ([0.2, -0.4, 0.1], [0, 1, 0], [b]), mk = occ([0.2, -0.4, 0.45], [0, 1, 0], [{ ...b, mask: 63 - 16 }])
    ok(inF === 0.5 && Math.abs(outF - inF) < 0.02 && deep === 0.5 && mk === 0, `상자 속의 바닥 점: 면 안쪽 0.001 = ${inF} ↔ 면 바깥 0.001 = ${outF.toFixed(4)}(이어진다) · 가장 가까운 면이 이음면이면 0`) }
  //  회전(사원수) — 상자와 수신점을 함께 돌리면 값이 같다
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -0.4)), rv = (v) => new THREE.Vector3(...v).applyQuaternion(q).toArray()
  const b0 = { center: [0, 3, 0], quat: [0, 0, 0, 1], half: [1.2, 2.5, 0.4], radius: 3 }, b1 = { ...b0, center: rv(b0.center), quat: [q.x, q.y, q.z, q.w] }
  const p0 = [1.5, 0.2, 2.2], n0 = [0, 1, 0]
  ok(Math.abs(occ(p0, n0, [b0]) - occ(rv(p0), rv(n0), [b1])) < 1e-9 && occ(p0, n0, [b0]) > 0.02, `회전 불변(상자·수신점을 같이 돌려도 ${occ(p0, n0, [b0]).toFixed(4)})`)
}

console.log('── ② 상자가 실제 살과 맞는가 ──')
const world = (geo, M) => { const g = geo.clone(); g.applyMatrix4(M); return g }
const local = (p, b) => { const qc = new THREE.Quaternion(-b.quat[0], -b.quat[1], -b.quat[2], b.quat[3]); return new THREE.Vector3(p[0] - b.center[0], p[1] - b.center[1], p[2] - b.center[2]).applyQuaternion(qc) }
const inBox = (p, b, tol) => { const v = local(p, b); return Math.abs(v.x) <= b.half[0] + tol && Math.abs(v.y) <= b.half[1] + tol && Math.abs(v.z) <= b.half[2] + tol }
const B4 = P.petalOccluders(['p4frames']), B2 = P.petalOccluders(['p2backs'])
const M4 = P.petalMatrix(3), M2 = P.petalMatrix(1).multiply(new THREE.Matrix4().makeRotationY(K.P2_SHEAR_AZ))
const F4 = buildP4Frames(), F2 = buildP2Backs()
const G4 = F4.geos.map((g) => world(g, M4)), G2 = [world(F2.geoA, M2), world(F2.geoB, M2)]
const NE = K.PBL_EAVE_SEG * (K.PBL_EAVE_CUTS.length + 1), WALL0 = 3, EAVE0 = WALL0 + 2 * K.PBL_SEG, MIDW = WALL0 + 2 * Math.floor(K.PBL_SEG / 2)      // 1p2 상자의 자리: 평벽 · 평판 · 평판 밑면 | 원호 벽(마디마다 안쪽 반·바깥 반) | 처마 밑면 판 · MIDW = 가운데 마디의 안쪽 반
{
  const verts = (g) => { const a = g.attributes.position.array, out = []; for (let i = 0; i < a.length; i += 3) out.push([a[i], a[i + 1], a[i + 2]]); return out }
  //  1p4: 바닥 위의 살은 전부 상자 안/면 위(바닥 아래로 묻힌 살 — 틀의 문지방 띠 · 밑동 — 은 보이지도 가리지도 않는다)
  let out4 = 0, n4 = 0; for (const g of G4) for (const p of verts(g)) { if (p[1] < K.P_FLOOR_TOP - 1e-3) continue; n4++; if (!B4.some((b) => inBox(p, b, 2e-3))) out4++ }
  ok(B4.length === 13 && out4 === 0 && new Set(B4.map((b) => b.bodyIndex)).size === 7, `1p4: 상자 ${B4.length}(판 4 + 틀 3 × 문설주 2·인방 1) · 몸 7 — 바닥 위 실제 정점 ${n4}개 전부 상자 안/면 위(밖 ${out4})`)
  //  1p2 A(평벽 + 평판)와 B의 원호 벽(반경 ≥ 안면)은 전부 상자 안/면 위
  const I2 = M2.clone().invert(), Bm = F2.meta.B, rOf = (p) => { const l = new THREE.Vector3(...p).applyMatrix4(I2); return Math.hypot(l.x - Bm.cx, l.z - Bm.cz) }
  let outA = 0, nA = 0; for (const p of verts(G2[0])) { nA++; if (!B2.slice(0, 2).some((b) => inBox(p, b, 2e-3))) outA++ }
  let outW = 0, nW = 0, lowE = 0, nE = 0, worst = Infinity, worstW = 0; const hA = (Bm.thB - Bm.thA) / K.PBL_SEG / 2, sagW = Bm.Rb * (1 - Math.cos(hA))
  for (const p of verts(G2[1])) {
    //  원호 벽: 상자의 드러난 면은 실제 면보다 **방 쪽으로 나오지 않는다**(나오면 그 사이의 바닥 점이 상자 속이 되어 제 벽을 잃는다) — 실제 정점은 상자 밖으로 처짐만큼만 나온다
    if (rOf(p) >= Bm.Ri - 1e-3) { nW++; const d = Math.min(...B2.slice(WALL0, EAVE0).map((b) => { const v = local(p, b); return Math.max(Math.abs(v.x) - b.half[0], Math.abs(v.y) - b.half[1], Math.abs(v.z) - b.half[2]) })); worstW = Math.max(worstW, d); if (d > sagW + 2e-3) outW++; continue }
    //  굽은 처마의 살: 제 발밑의 밑면 판보다 **아래로** 나오지 않는다(판의 밑면 = 실제 밑면의 아래쪽 덮개 → 실제 밑면 위의 점은 제 판의 밑면을 '보지' 않는다)
    nE++; for (const b of B2.slice(EAVE0)) { const v = local(p, b); if (Math.abs(v.x) <= b.half[0] && Math.abs(v.z) <= b.half[2]) { worst = Math.min(worst, v.y - b.half[1]); if (v.y < b.half[1] + 5e-3) lowE++ } } }
  ok(B2.length === 3 + 2 * K.PBL_SEG + NE && new Set(B2.map((b) => b.bodyIndex)).size === 1 && outA === 0 && outW === 0,
    `1p2: 상자 ${B2.length}(평벽 1 · 평판 1 · 평판 밑면 1 · 원호 벽 ${K.PBL_SEG} × 2 · 처마 밑면 ${K.PBL_EAVE_SEG} × 현 ${K.PBL_EAVE_CUTS.length + 1}) · 합 묶음 1 — A의 정점 ${nA}개 전부 상자 안/면 위 · B의 벽 정점 ${nW}개는 상자에서 처짐(${sagW.toFixed(3)}) 안(가장 멀리 ${worstW.toFixed(3)})`)
  //  상자의 드러난 면이 실제 벽면보다 방 쪽으로 나오지 않는다: 실제 벽면 바로 앞(0.004)의 바닥 점은 어느 상자 속에도 들지 않는다(안면 · 등 면 · 양 끝면 × 촘촘한 각)
  { let inside = 0, cnt = 0; const pt = (r, t) => new THREE.Vector3(Bm.cx + r * Math.cos(t), K.P_FLOOR_TOP, Bm.cz + r * Math.sin(t)).applyMatrix4(M2).toArray()
    for (let k = 0; k <= 240; k++) { const t = Bm.thA + (Bm.thB - Bm.thA) * k / 240; for (const r of [Bm.Ri - 0.004, Bm.Rb + 0.004]) { cnt++; if (B2.some((b) => inBox(pt(r, t), b, 0))) inside++ } }
    for (let k = 0; k <= 40; k++) { const r = Bm.Ri + (Bm.Rb - Bm.Ri) * k / 40; for (const t of [Bm.thA - 0.004 / r, Bm.thB + 0.004 / r]) { cnt++; if (B2.some((b) => inBox(pt(r, t), b, 0))) inside++ } }
    ok(inside === 0, `1p2 원호 벽: 실제 벽면 0.004 앞의 바닥 점 ${cnt}개 가운데 상자 속에 든 것 ${inside}(벽 밑동을 따라 밝은 조각이 생기지 않는다)`) }
  ok(nE > 300 && lowE === 0 && B2.slice(EAVE0).every((b) => Math.abs(b.half[1] - 0.01) < 1e-12), `1p2 굽은 처마: 살의 정점 ${nE}개가 모두 제 발밑 판의 **위**(세지 않는 윗면 쪽 · 가장 가까이 ${worst.toFixed(3)}) — 판 속에도 아래에도 들지 않는다 · 계단 상자가 아니라 밑면을 따라 기운 얇은 판(두께 0.02)`)
  //  틀의 구멍은 비어 있다: 뚫린 몸마다 구멍 한가운데(밑동에서 높이 3 · 두께 중심)가 어느 상자에도 안 든다
  const holes = F4.meta.filter((m) => m.pierced).map((m) => { const wx = Math.cos(m.yaw), wz = -Math.sin(m.yaw), sg = m.lean[0] * wx + m.lean[1] * wz >= 0 ? 1 : -1
    return new THREE.Vector3(0, 3, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(-sg * m.tilt)).applyMatrix4(new THREE.Matrix4().makeRotationY(m.yaw)).add(new THREE.Vector3(m.x, K.P_FLOOR_TOP, m.z)).applyMatrix4(M4).toArray() })
  ok(holes.length === 3 && holes.every((h) => !B4.some((b) => inBox(h, b, 0))), '1p4: 틀 셋의 구멍 한가운데는 어느 상자에도 들지 않는다(구멍 밑 바닥이 막힌 판처럼 어두워지지 않는다)')
  const ALL = P.petalOccluders()
  ok(ALL.length === B4.length + B2.length && ALL.length <= K.PBL_MAX && ALL.every((b, i) => i === 0 || b.bodyIndex >= ALL[i - 1].bodyIndex) && new Set(ALL.map((b) => b.bodyIndex)).size === 8, `상자 합계 ${ALL.length} ≤ PBL_MAX ${K.PBL_MAX} · 합 묶음 번호가 구조물 너머로 이어지고 같은 묶음끼리 이웃한다(묶음 8 = 1p4 일곱 + 1p2 하나)`)
  const bit = (f) => 1 << P.PBL_FACES.indexOf(f), m = (...skip) => 63 - skip.reduce((a, f) => a + bit(f), 0), jn = (i, N) => (i > 0 ? bit('-z') : 0) + (i < N - 1 ? bit('+z') : 0)
  ok(B4.filter((b) => b.mask !== 63).length === 3 && B4.filter((b) => b.mask !== 63).every((b) => b.mask === m('+x', '-x')) && B2[0].mask === 63 && B2[1].mask === m('+z', '-y') && B2[2].mask === bit('-y')
    && B2.slice(WALL0, EAVE0).every((b, k) => b.mask === m(k % 2 ? '-x' : '+x', '+y') - jn(Math.floor(k / 2), K.PBL_SEG))
    && B2.slice(EAVE0).every((b) => b.mask === bit('-y')),
    '이음면 가림표: 틀의 인방 양 끝 · 평판의 벽 쪽 면(밑면은 따로 한 장) · 원호 마디끼리 · 안팎 두 상자끼리 맞닿는 면과 윗면 · 처마 판의 윗면(살 쪽)과 판끼리 맞닿는 면은 세지 않는다 — 처마 판은 밑면 한 장만(옆 마구리도 뺀다) · 원호 벽은 안면·등 면과 양 끝면만 남는다')
  ok([...B4, ...B2].every((b) => Math.abs(Math.hypot(...b.quat) - 1) < 1e-9 && b.half.every((h) => h > 0) && Math.abs(b.radius - Math.hypot(...b.half)) < 1e-9), '상자마다 단위 사원수 · 양의 반치수 · 둘레 반경 = 반대각선')
  //  가림막(1p2의 두 벽 — 벽 너머는 안 보인다)
  const L2 = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M2).toArray(), A = F2.meta.A, yF = K.P_FLOOR_TOP, th = (Bm.thA + Bm.thB) / 2, onB = (r, y) => L2(Bm.cx + r * Math.cos(th), y, Bm.cz + r * Math.sin(th))
  const sees = (p, nv, k) => 1 - P.pblVisibility(p, nv, [B2[k]], { fade: false })
  const nW2 = (v) => new THREE.Vector3(...v).transformDirection(M2).toArray(), up = [0, 1, 0]
  ok(B4.every((b) => b.gate[3] === 0) && B2.every((b) => b.gate[3] !== 0) && B2.slice(0, 2).every((b) => b.gate[3] < 0) && B2.slice(2).every((b) => b.gate[3] > 0) && B2.slice(WALL0, EAVE0).every((b) => Math.abs(b.gate[3] - (A.yT - 0.05)) < 1e-9), '가림막: 1p4에는 없다 · 1p2는 상자마다 하나(A의 벽·평판 = 원통 안 · 나머지 = 수직 평면 · B의 벽은 A의 꼭대기 아래에서만)')
  ok(sees(L2(0, yF, (A.ze + A.zw) / 2), up, 2) > 0.3 && sees(L2(0, yF, A.zb + 1.3), up, 2) === 0 && sees(L2(0, A.yA - 1, A.zw), nW2([0, 0, -1]), 2) > 0.2,
    `① 평판의 밑면: 처마 밑 바닥에서는 보인다(${sees(L2(0, yF, (A.ze + A.zw) / 2), up, 2).toFixed(2)}) · 제 벽 앞면 위에서도 보인다(${sees(L2(0, A.yA - 1, A.zw), nW2([0, 0, -1]), 2).toFixed(2)} — 가림막은 벽 두께 한가운데) · 벽 너머 골에서는 없다(0)`)
  ok(sees(onB(Bm.Ri - 3, yF), up, EAVE0 + NE - 2) > 0.005 && B2.slice(EAVE0).every((_, k) => sees(onB(Bm.Rb + 1.3, yF), up, EAVE0 + k) === 0) && sees(onB(Bm.Ri, Bm.ySp - 0.5), nW2([-Math.cos(th), 0, -Math.sin(th)]), EAVE0 + NE - 2) > 0.01,
    '② 처마의 밑면 판: 처마 밑 바닥 · 벽 안면 위에서는 보인다 · 벽 뒤 골에서는 열둘 모두 없다(0)')
  ok(sees(onB(Bm.Ri - 2, yF), up, 0) === 0 && sees(onB(Bm.Ri, 3 + yF), nW2([-Math.cos(th), 0, -Math.sin(th)]), 0) === 0 && sees(onB(Bm.Rb + 0.8, yF), up, 0) > 0.05 && sees(onB(Bm.Rb, 3 + yF), nW2([Math.cos(th), 0, Math.sin(th)]), 0) > 0.3,
    `③ A의 평벽: B의 처마 밑 바닥 · B의 벽 안면에서는 없다(0) · 골의 바닥과 B의 등 면에서는 보인다(${sees(onB(Bm.Rb, 3 + yF), nW2([Math.cos(th), 0, Math.sin(th)]), 0).toFixed(2)})`)
  ok(sees(L2(0, yF, A.zw - 2), up, MIDW + 1) === 0 && sees(L2(0, yF, A.zb + 0.8), up, MIDW + 1) > 0.05 && sees(L2(0, A.yT, A.zw - 2), up, MIDW + 1) > 0.02,
    `④ B의 벽: A의 처마 밑 바닥에서는 없다(0) · 골에서는 보인다 · A의 평판 윗면(제 꼭대기 높이)에서는 더 높은 B의 등이 보인다(${sees(L2(0, A.yT, A.zw - 2), up, MIDW + 1).toFixed(3)} — 높이 한계)`)
}

console.log('── ③ 실제 메시 광선 기준과의 대조(거리 감쇠 없이) ──')
{
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const strip = (g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(c.attributes)) if (k !== 'position') c.deleteAttribute(k); return c }
  //  코사인 가중 반구 광선. 아래로 가는 광선이 바닥 면(껍질 = 빛)에 먼저 닿으면 가림이 아니다 — 묻힌 밑동은 바닥이 덮는다.
  const mc = (bvh, p, nv, N) => { let hit = 0; const nn = new THREE.Vector3(...nv), o = new THREE.Vector3(...p).addScaledVector(nn, 2e-3), ray = new THREE.Ray(o, new THREE.Vector3())
    const t = new THREE.Vector3().crossVectors(Math.abs(nn.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), nn).normalize(), b = new THREE.Vector3().crossVectors(nn, t)
    for (let i = 0; i < N; i++) { const u = rnd(), v = rnd(), r = Math.sqrt(u), a = 2 * Math.PI * v; ray.direction.set(0, 0, 0).addScaledVector(t, r * Math.cos(a)).addScaledVector(b, r * Math.sin(a)).addScaledVector(nn, Math.sqrt(1 - u))
      const h = bvh.raycastFirst(ray, THREE.DoubleSide); if (h && (ray.direction.y >= 0 || h.distance < (K.P_FLOOR_TOP - o.y) / ray.direction.y)) hit++ }
    return hit / N }
  const stat = (rows) => { rows.sort((a, b) => b[0] - a[0]); const c = rows.length; return { cnt: c, mean: rows.reduce((s, r) => s + Math.abs(r[0]), 0) / c, bias: rows.reduce((s, r) => s + r[0], 0) / c, over: rows[0][0], under: rows[c - 1][0], mxO: Math.max(...rows.map((r) => r[2])) } }
  const fmt = (r) => `평균|차| ${r.mean.toFixed(4)} · 치우침 ${r.bias >= 0 ? '+' : ''}${r.bias.toFixed(4)} · 가장 큰 과대 +${r.over.toFixed(3)} · 과소 ${r.under.toFixed(3)} · 가림 최대 ${r.mxO.toFixed(2)}`
  const run = (geos, boxes, M, NP, NR) => {
    const merged = mergeGeometries(geos.map(strip)), bvh = new MeshBVH(merged), pos = merged.attributes.position.array
    //  (가) 바닥: 방 바닥 원판의 고른 표본(몸 속에 든 자리는 건너뛴다)
    const fl = []
    for (let i = 0; fl.length < NP && i < NP * 20; i++) { const r = 11.2 * Math.sqrt(rnd()), a = 2 * Math.PI * rnd(), p = new THREE.Vector3(r * Math.cos(a), K.P_FLOOR_TOP, r * Math.sin(a)).applyMatrix4(M).toArray()
      if (boxes.some((b) => inBox(p, b, 0.05))) continue
      const e = occ(p, [0, 1, 0], boxes), m = mc(bvh, p, [0, 1, 0], NR); fl.push([e - m, e, m]) }
    //  (나) 몸 겉면: 실제 삼각형의 면적 가중 표본(바닥 위만) — 제 몸이 제 몸을 가리는 자리(처마 밑 · 틀 속)와 거짓 그늘을 문다
    const tri = [], acc = []; let tot = 0
    for (let i = 0; i < pos.length; i += 9) { const a = new THREE.Vector3().fromArray(pos, i), b = new THREE.Vector3().fromArray(pos, i + 3), c = new THREE.Vector3().fromArray(pos, i + 6), nn = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)); tot += nn.length() / 2; acc.push(tot); tri.push([a, b, c, nn.normalize()]) }
    const bd = []
    for (let k = 0; bd.length < NP && k < NP * 30; k++) { const x = rnd() * tot; let lo = 0, hi = tri.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (acc[md] < x) lo = md + 1; else hi = md }
      const [a, b, c, nn] = tri[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v }
      const p = a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v); if (p.y < K.P_FLOOR_TOP + 0.02) continue
      const e = occ(p.toArray(), nn.toArray(), boxes), m = mc(bvh, p.toArray(), nn.toArray(), NR); bd.push([e - m, e, m]) }
    //  (다) 실제 겉면의 점은 상자 **속**에서 값을 받지 않는다(속 규칙은 묻힌 자리용 — 겉면이 상자 속으로 들어가면 가까운 면의 극한값이 거짓 그늘이 된다): 촘촘한 표본으로 센다
    let deep = 0, nS = 0
    for (let k = 0; k < 60000; k++) { const x = rnd() * tot; let lo = 0, hi = tri.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (acc[md] < x) lo = md + 1; else hi = md }
      const [a, b, c, nn] = tri[lo]; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v }
      const p = a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v); if (p.y < K.P_FLOOR_TOP + 0.02) continue
      nS++; for (const bx of boxes) { const q = local(p.toArray(), bx); if (bx.half[0] - Math.abs(q.x) > 1e-4 && bx.half[1] - Math.abs(q.y) > 1e-4 && bx.half[2] - Math.abs(q.z) > 1e-4) { const qc = new THREE.Quaternion(-bx.quat[0], -bx.quat[1], -bx.quat[2], bx.quat[3]), nl = nn.clone().applyQuaternion(qc)
        if (P.pblBoxOcc(q.toArray(), nl.toArray(), bx.half, bx.mask) > 0.02) deep++ } } }
    return { floor: stat(fl), body: stat(bd), deep, nS } }
  const r4 = run(G4, B4, M4, 160, 3000), r2 = run(G2, B2, M2, 160, 3000)
  //  ⚠식의 한계(머리 주석): 상자끼리의 앞뒤를 모른다 — 1p4의 묶음 일곱은 '독립'으로 곱한다(한 몸이 다른 몸 뒤에 숨는 자리는 과대 · 나란히 보이는 자리는 과소) · 1p2는 가림막 + 합. 문턱 = 실측에 여유를 둔 값.
  ok(r4.floor.mean < 0.04 && r4.floor.over < 0.12 && r4.floor.under > -0.12 && Math.abs(r4.floor.bias) < 0.02, `1p4 바닥 ${r4.floor.cnt}점: 해석식 − 광선 기준 = ${fmt(r4.floor)}`)
  ok(r4.body.mean < 0.035 && r4.body.over < 0.17 && r4.body.under > -0.12 && Math.abs(r4.body.bias) < 0.03, `1p4 몸 겉면 ${r4.body.cnt}점: ${fmt(r4.body)}`)
  ok(r2.floor.mean < 0.03 && r2.floor.over < 0.17 && r2.floor.under > -0.12 && Math.abs(r2.floor.bias) < 0.02, `1p2 바닥 ${r2.floor.cnt}점: ${fmt(r2.floor)}`)
  ok(r4.deep === 0 && r2.deep === 0, `실제 겉면의 표본 ${r4.nS} + ${r2.nS}점 가운데 상자 속에서 값(> 0.02)을 받는 점: 1p4 ${r4.deep} · 1p2 ${r2.deep}(겉면은 상자의 면 위이거나 밖이다)`)
  ok(r2.body.mean < 0.02 && r2.body.over < 0.10 && r2.body.under > -0.10 && Math.abs(r2.body.bias) < 0.015, `1p2 몸 겉면 ${r2.body.cnt}점: ${fmt(r2.body)} — 처마 밑 벽의 거짓 그늘 띠(계단 상자 판 +0.43) · 골의 과대(+0.13) 없음`)
}

console.log('── ④ 두 벌(JS ↔ GLSL) · 유니폼 ──')
{
  const G = P.pblGLSL(), js = src('./petalLight.js')
  const faces = (s) => [...s.matchAll(/F \+= (?:quadClip|pblQuadClip)\( ?q, n, ([^;\n]*?)\) ?;?\n/g)].map((m) => m[1].replace(/vec3\(|\)|\[|\]|\s/g, ''))
  const fj = faces(js.slice(js.indexOf('export function pblBoxOcc'), js.indexOf('const smooth'))), fg = faces(G.fn)
  ok(fj.length === 6 && fg.length === 6 && fj.every((f, i) => f === fg[i]), 'JS와 GLSL의 여섯 면 꼭짓점 순서가 글자까지 같다')
  ok(G.fn.includes('if ( pen.x > 0.0 && pen.y > 0.0 && pen.z > 0.0 ) {') && G.fn.includes('return ( mask & bit ) != 0 ? 0.5 * ( 1.0 - nf ) : 0.0;') && js.includes('if (px > 0 && py > 0 && pz > 0) {') && js.includes('return (mask & bit) ? 0.5 * (1 - nf) : 0')
    && G.fn.includes('if ( pen.x < pen.y && pen.x < pen.z ) { nf = n.x * sign( q.x ); bit = q.x > 0.0 ? 1 : 2; } else if ( pen.y < pen.z ) { nf = n.y * sign( q.y ); bit = q.y > 0.0 ? 4 : 8; } else { nf = n.z * sign( q.z ); bit = q.z > 0.0 ? 16 : 32; }')
    && js.includes('if (px < py && px < pz) { nf = n[0] * Math.sign(q[0]); bit = q[0] > 0 ? 1 : 2 } else if (py < pz) { nf = n[1] * Math.sign(q[1]); bit = q[1] > 0 ? 4 : 8 } else { nf = n[2] * Math.sign(q[2]); bit = q[2] > 0 ? 16 : 32 }')
    && !/q\.[xyz] [<>] -?[xyz] [+-] /.test(G.fn), '상자 속 규칙이 두 벌에서 같다 · 면 여유 ε가 없다')
  ok(G.fn.includes(K.PBL_R0.toFixed(6)) && G.fn.includes(K.PBL_R1.toFixed(6)) && G.decl.includes(`[${K.PBL_MAX}]`) && G.fn.includes(`i < ${K.PBL_MAX}`), 'GLSL에 박힌 상수 = constants(R0 · R1 · MAX)')
  ok(G.fn.includes('if ( bi != cur ) { vis *= 1.0 - min( 1.0, acc ); acc = 0.0; cur = bi; }') && G.fn.includes('return vis * ( 1.0 - min( 1.0, acc ) );') && js.includes('if (bi !== cur) { vis *= 1 - Math.min(1, acc); acc = 0; cur = bi }') && js.includes('return vis * (1 - Math.min(1, acc))'), '결합 규칙이 두 벌에서 같다: 같은 묶음 = 합 · 묶음 사이 = 곱')
  ok(G.decl.includes(`uPblGate[${K.PBL_MAX}]`) && G.fn.includes('if ( g.w < 0.0 ) { vec2 e = p.xz - g.xy; if ( p.y < - g.w && dot( e, e ) < g.z ) continue; } else if ( g.w > 0.0 && p.y < g.w && g.x * p.x + g.y * p.z + g.z > 0.0 ) continue;')
    && js.includes('if (g && g[3] < 0) { const ex = p[0] - g[0], ez = p[2] - g[1]; if (p[1] < -g[3] && ex * ex + ez * ez < g[2]) continue } else if (g && g[3] > 0 && p[1] < g[3] && g[0] * p[0] + g[1] * p[2] + g[2] > 0) continue')
    && G.fn.indexOf('vec4 g = uPblGate[ i ];') > G.fn.indexOf('if ( bi != cur )') && G.fn.indexOf('vec4 g = uPblGate[ i ];') < G.fn.indexOf('vec3 d = p - uPblCtr[ i ].xyz;'), '가림막 규칙이 두 벌에서 같다(부호 = 종류 · 크기 = 높이 한계) · 몸 바뀜 처리 뒤 · 거리 계산 앞')
  ok(G.fn.includes('F * 0.15915494') && Math.abs(0.15915494 - 1 / (2 * Math.PI)) < 1e-8 && G.fn.includes('clamp( dot( a, b ), -0.9999, 0.9999 )') && js.includes('Math.min(0.9999, Math.max(-0.9999, dot(a, b)))'), '1/2π · 각 계산의 죔값이 두 벌에서 같다')
  ok(G.apply.includes('if ( uPblK > 0.0 )') && G.apply.includes('diffuseColor.rgb *= 1.0 - uPblK * ( 1.0 - pblVis(') && G.apply.includes('inverseTransformDirection( normal, viewMatrix )') && THREE.ShaderChunk.common.includes('vec3 inverseTransformDirection('),
    '적용 줄: 세기 0이면 식을 건너뛴다(화면 값 불변) · 재질색 × [1 − K·(1 − 보이는 몫)] · 월드 법선 = three 정본 함수')
  const U = P.pblUniformArrays(B4), U2 = P.pblUniformArrays(B2)
  ok(U.gate.length === K.PBL_MAX && U.gate.every((g) => g.x === 0 && g.y === 0 && g.z === 0 && g.w === 0) && B2.every((b, i) => U2.gate[i].toArray().every((v, k) => v === b.gate[k])) && U2.gate[B2.length].w === 0, '유니폼 포장: 가림막 넷째 배열(없는 칸 = 0 넷)')
  ok(U.n === 13 && U.ctr.length === K.PBL_MAX && U.q.length === K.PBL_MAX && U.half.length === K.PBL_MAX && U.ctr[0].w === B4[0].radius && U.q[0].x === -B4[0].quat[0] && U.q[0].w === B4[0].quat[3] && U.ctr[20].w === 0
    && B4.every((b, i) => U.half[i].w === b.mask + 64 * b.bodyIndex && Math.floor(U.half[i].w / 64) === b.bodyIndex && U.half[i].w % 64 === b.mask),
    '유니폼 포장: 고정 길이 PBL_MAX · 사원수는 켤레(월드 → 상자 로컬) · 반치수.w = 가림표 + 64 × 묶음 번호 · 남는 칸 0')
  let thr = false; try { P.pblUniformArrays(new Array(K.PBL_MAX + 1).fill(B4[0])) } catch { thr = true }
  ok(thr, '상자가 PBL_MAX를 넘으면 throw(조용히 잘라 먹지 않는다)')
  //  거리 감쇠: R1 밖 상자는 0 · R0 안은 온전
  const far = { center: [0, 5, -(K.PBL_R1 + 1.5)], quat: [0, 0, 0, 1], half: [2, 5, 0.5], radius: Math.hypot(2, 5, 0.5) }, near = { ...far, center: [0, 5, -2] }
  ok(P.pblVisibility([0, 0, 0], [0, 1, 0], [far]) === 1 && Math.abs(P.pblVisibility([0, 0, 0], [0, 1, 0], [near]) - P.pblVisibility([0, 0, 0], [0, 1, 0], [near], { fade: false })) < 1e-12 && K.PBL_R0 < K.PBL_R1 && K.PBL_R1 < 12.5,
    `거리 감쇠: 겉에서 ${K.PBL_R1} 밖 = 0 · ${K.PBL_R0} 안 = 온전 · R1 < 방 반지름 12.5`)
}

console.log('── ⑤ 배선 · 기본값 ──')
{
  const app = src('./App.jsx'), pl = src('./PetalLight.jsx'), rad = src('./Radial.jsx'), ev = src('./RadialEvents.jsx')
  ok(K.PBL_MODE === 'off', `PBL_MODE = '${K.PBL_MODE}' — 후보다(채택 선언 전에는 'off' = 기본 화면 불변)`)
  ok(pl.includes('const DEV = !!(import.meta.env && import.meta.env.DEV)') && pl.includes("const ACTIVE = PBL_MODE === 'on' || DEV") && pl.includes('if (!ACTIVE) return') && pl.includes("uPblK: { value: PBL_MODE === 'on' ? PBL_K : 0 }") && pl.includes('uPblGate: { value: A0.gate }') && pl.includes('A.gate.forEach((v, i) => PBL_U.uPblGate.value[i].copy(v))'), "PetalLight: 배포판은 'on'일 때만 재질에 손댄다 · 세기 기본 0('off') · 유니폼 배열 넷을 모두 싣는다")
  ok(pl.includes(".replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\\n' + G.apply)") && pl.includes("throw new Error('★252: normal_fragment_maps / begin_vertex 청크 없음") && THREE.ShaderLib.standard.fragmentShader.includes('#include <normal_fragment_maps>'),
    '끼우는 자리 = normal_fragment_maps 뒤(법선 확정 · 조명 앞) · 대상 청크 없으면 throw · three 정본에 그 청크가 있다')
  ok(pl.includes("ev.code === 'KeyU'") && pl.includes('if (!DEV) return') && [...src('./ZoneI.jsx').matchAll(/'KeyU'/g)].length === 0, '비교 키 U = 개발 서버 전용(다른 키와 겹치지 않는다)')
  ok(app.includes('<PetalLight />') && app.indexOf('<PetalLight />') > app.indexOf('<RadialEvents />'), 'App: RadialEvents 뒤에 마운트')
  ok((rad.match(/pbl: true/g) || []).length === 1 && rad.includes('userData={{ walkable: true, pbl: true }}') && (ev.match(/pbl: true/g) || []).length === 3 && ev.includes("userData={{ pblOcc: 'p2backs' }}") && ev.includes("userData={{ pblOcc: 'p4frames' }}"),
    '표지: 꽃잎 방 바닥(4방 공통 한 줄) · 1p2 몸 둘 · 1p4 몸들 — 묶음 표지 p2backs · p4frames(서 있을 때만 그늘)')
  ok(Object.keys(P.PBL_BUILDERS).sort().join() === 'p2backs,p4frames' && pl.includes('PBL_BUILDERS[u.pblOcc]'), '묶음 이름 = 빌더 표의 열쇠(없는 이름은 무시)')
}

console.log(bad ? `\n✗ check_petal: ${bad}/${n} 실패` : `\n✅ check_petal: ${n}/${n} 통과`)
process.exit(bad ? 1 : 0)
