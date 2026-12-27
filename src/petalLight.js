// ★★★252 빛 구획 B 후보 — "빛나는 껍질 + 접촉 음영" (2026.12.27 · 현도 02:46 "그래 진행해줘" · ⚠후보 = 기본 화면 불변 · 개발 키 U)
//  읽기(Claude 제안 · 헌장 B행 '보류'의 한 안): 꽃잎 방의 지금 인상 = **고르게 밝은 흰 껍질**. 그 껍질(벽·천장·바닥)을 공급지로 읽으면
//   한 점이 받는 빛 = "그 점의 반구 중 구조물에 가리지 않은 몫"이다 — 새 광원 0 · 새 색 0. 구조물이 서 있는 **밑동 · 틈 · 처마 밑**만 부드럽게 가라앉는다.
//  수학(순수 모듈 — 컴포넌트·검사·기준 계산이 같은 정본을 쓴다):
//   · 구조물 = 방향 있는 상자들. 규칙: 상자의 드러난 면은 실제 면과 **같거나 그보다 물러나** 있다 — 실제 겉면의 점은 제 상자의 면 위이거나 밖이고(속에 들지 않는다),
//     제 면은 지평선 자르기가 0으로 만든다(제 몸에 가려지지 않는다). 굽은 면(1p2의 원호 벽 · 굽은 처마)은 현/접평면 상자와 밑면 판으로 잇는다.
//   · 상자 하나가 가리는 몫 = 수신점에서 보이는 면(최대 셋)을 **수신면의 지평선에 잘라**(사각형 → 최대 오각형) 람베르트의 다각형 식
//     E = (1/2π)·Σ변 각(a, b)·(a×b)/|a×b|·n 으로 구한다 = 코사인 가중 입체각의 **정확값**(근사 없음).
//     ⛔첫 판의 구 근사 (|F|² + F·n)/(|F| + 1)은 큰 벽에서 16~27% 과대(실측: 무한 벽 밑동 0.584 · 1m 앞 0.627 ↔ 정확 0.5 · 0.495) → 자르기로 교체.
//   · 한 몸을 여러 상자로 나눈 곳의 **맞닿은 면(이음면)은 세지 않는다**(면 가림표) — 살 속에 묻힌 면까지 세면 과대(실측: 1p2 원호 벽 마디 끝면 때문에 평균 +0.07).
//   · 결합: 같은 **묶음**(body)의 상자끼리는 **합** — 수신점에서 볼 때 서로 겹쳐 보이지 않는 상자들(한 몸의 조각 · 가림막으로 앞뒤가 정리된 이웃 몸)
//     · 묶음과 묶음 사이는 보이는 몫의 **곱**(앞뒤로 겹칠 수 있다 — 독립 가정). 1p4의 판·틀 일곱은 저마다 한 묶음 · 1p2의 두 몸은 한 묶음
//     (실측: 두 벽 사이 골의 바닥은 양쪽 벽이 서로 다른 쪽 하늘을 가린다 = 합이 정확 · 곱은 0.13 덜 어둡다).
//   · 가림막(gate): 이 식은 상자끼리의 앞뒤(누가 누구 뒤에 숨는가)를 모른다 — 벽 **너머**의 면까지 세면 벽 뒤가 거짓으로 어두워진다
//     (실측: 1p2 두 벽 사이 골에서 식 0.85~0.92 ↔ 광선 0.72~0.79 — 평판의 밑면을 제 벽 너머에서 '보았다'). 그래서 상자마다 평면 하나:
//     "이 수직 평면 너머(또는 이 수직 원통 안)의 수신점에게 이 상자는 없다"(벽이 가린다는 것을 구조에서 아는 곳에만 건다 — 1p2의 벽 둘).
//   · 상자 **속**의 수신점(묻힌 자리): 가장 가까운 면 f의 바로 바깥에서의 극한값 (1 − n·n_f)/2 를 준다(바닥 = 0.5 · 제 면 위 = 0 — 바깥의 식과 이어진다).
//     ⛔속을 0(안 가림)으로 두었던 판은 화면에서 틀렸다: 구조물과 바닥이 만나는 선의 픽셀은 계단 방지(MSAA)가 바닥 조각을 **픽셀 한가운데 = 구조물 밑 자리**에서 계산해 섞는다
//       → 밑동을 따라 밝은 점선(실화면 확대로 확인). 같은 까닭으로 '면에서 ε는 나와야 보인다'는 여유도 없앴다(ε 폭의 밝은 실선 — 제 면 위의 점은 지평선 자르기가 이미 0으로 만든다).
//   · 거리 감쇠 f: 상자 겉에서 R0~R1 사이 0으로 — '접촉' 음영만 남기고 먼 곳의 옅은 전체 어둠은 버린다(껍질은 고르게 밝다).
//   · 화면 = 재질색 × [1 − K·(1 − 보이는 몫)] · K = 세기 노브.
//  ⚠GLSL(pblGLSL)과 JS(pblVisibility)는 **같은 식의 두 벌**이다 — 한쪽을 고치면 다른 쪽도(check_petal이 문자열·수치로 문다).
import * as THREE from 'three'
import { RAD_ANG0, RAD_R, P_FLOOR_TOP, P2_SHEAR_AZ, P4G_T, P4G_W, P4G_H, P4G_EMBED, P4G_BORDER,
  PBL_R0, PBL_R1, PBL_SEG, PBL_EAVE_SEG, PBL_EAVE_CUTS, PBL_MAX } from './constants.js'
import { buildP2Backs, buildP4Frames } from './radialEventsGeometry.js'

/** 꽃잎 k의 배치 행렬(RadialEvents PetalFrame · Radial 꽃잎 그룹과 같은 변환) */
export function petalMatrix(k) {
  const ang = RAD_ANG0 + k * Math.PI / 2
  return new THREE.Matrix4().makeTranslation(RAD_R * Math.cos(ang), 0, RAD_R * Math.sin(ang)).multiply(new THREE.Matrix4().makeRotationY(-ang))
}
export const PBL_FACES = ['+x', '-x', '+y', '-y', '+z', '-z']          // 면 가림표의 비트 순서(1 = 센다)
const maskOf = (skip) => PBL_FACES.reduce((m, f, i) => m + (skip.includes(f) ? 0 : 1 << i), 0)
//  M = 그 몸의 로컬 → 월드 · c = 로컬 중심 · h = 반치수 · rot = 로컬 안의 추가 회전 · skip = 세지 않을 면(이음면) · body = 그 구조물 안의 합 묶음 번호
//  gate(로컬 = M 기준 · 월드로 바꿔 싣는다 — 넷째 값의 부호가 종류: 0 없음 · 양 = 수직 평면 · 음 = 수직 원통 안 · 크기 = 높이 한계):
//   { at: 한 점, n: 수평 법선, below? } → [n.x, n.z, d, +높이]: n 쪽(n.x·x + n.z·z + d > 0)에 있고 그 높이보다 **낮은** 수신점에게 이 상자는 없다
//   { axis: 축이 지나는 점, r: 반경, below? } → [c.x, c.z, r², −높이]: 그 원통 안((x − c.x)² + (z − c.z)² < r²)에 있고 그 높이보다 낮은 수신점에게 이 상자는 없다
//   below(월드 높이 · 벽의 꼭대기)를 안 주면 한계 없음(PBL_SKY). ⚠월드 높이가 양수인 장면 전용(꽃잎 방 바닥 = 98).
const NO_GATE = [0, 0, 0, 0], PBL_SKY = 1e6
const box = (group, body, M, c, h, { rot = null, skip = [], gate = null } = {}) => {
  const L = new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]); if (rot) L.multiply(rot)
  const W = M.clone().multiply(L), pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); W.decompose(pos, q, s)
  let g = NO_GATE
  if (gate && !((gate.below ?? PBL_SKY) > 0)) throw new Error('★252: 가림막의 높이 한계는 양수여야 한다')
  if (gate && gate.axis) { const c = new THREE.Vector3(...gate.axis).applyMatrix4(M); g = [c.x, c.z, gate.r * gate.r, -(gate.below ?? PBL_SKY)] }
  else if (gate) { const n = new THREE.Vector3(...gate.n).transformDirection(M), at = new THREE.Vector3(...gate.at).applyMatrix4(M); if (Math.abs(n.y) > 1e-9) throw new Error('★252: 가림막 평면은 수직이어야 한다'); g = [n.x, n.z, -(n.x * at.x + n.z * at.z), gate.below ?? PBL_SKY] }
  return { group, body, center: pos.toArray(), quat: [q.x, q.y, q.z, q.w], half: h.slice(), radius: Math.hypot(h[0], h[1], h[2]), mask: maskOf(skip), gate: g }
}

/** 1p4 '뚫린 틀 셋 · 막힌 판 넷' — 판 = 상자 하나 · 틀 = 문설주 둘 + 인방(구멍은 비운다 · 인방의 양 끝면 = 이음면). 좌표 = buildP4Frames meta 그대로.
 *   틀 밑의 묻힌 문지방 띠(바닥 아래 0.3~0.8)는 싣지 않는다 — 바닥 아래라 누구도 가리지 않고 누구에게도 안 보인다. */
export function p4FramesOccluders() {
  const { meta } = buildP4Frames(), R = petalMatrix(3), hAll = P4G_H + P4G_EMBED, out = []
  meta.forEach((it, bi) => {
    const wx = Math.cos(it.yaw), wz = -Math.sin(it.yaw), sgn = it.lean[0] * wx + it.lean[1] * wz >= 0 ? 1 : -1
    //  빌더: rotateZ(−sgn·tilt) → rotateY(yaw) → translate(x, 바닥, z)
    const M = R.clone().multiply(new THREE.Matrix4().makeTranslation(it.x, P_FLOOR_TOP, it.z)).multiply(new THREE.Matrix4().makeRotationY(it.yaw)).multiply(new THREE.Matrix4().makeRotationZ(-sgn * it.tilt))
    const cy = P4G_H - hAll / 2
    if (!it.pierced) out.push(box('p4frames', bi, M, [0, cy, 0], [P4G_W / 2, hAll / 2, P4G_T / 2]))
    else {
      const jx = P4G_W / 2 - P4G_BORDER / 2
      out.push(box('p4frames', bi, M, [-jx, cy, 0], [P4G_BORDER / 2, hAll / 2, P4G_T / 2]), box('p4frames', bi, M, [jx, cy, 0], [P4G_BORDER / 2, hAll / 2, P4G_T / 2]),
        box('p4frames', bi, M, [0, P4G_H - P4G_BORDER / 2, 0], [P4G_W / 2 - P4G_BORDER, P4G_BORDER / 2, P4G_T / 2], { skip: ['+x', '-x'] }))
    }
  })
  return out
}

/** 1p2 '등 돌린 두 처마'(두 몸 = 한 묶음 · 가림막으로 앞뒤를 정리했으니 합) — A: 평벽 + 평판 · 평판의 밑면은 따로 한 장(제 벽 너머에서는 안 보인다).
 *   B: 원호 벽 = PBL_SEG 마디 × 상자 둘(안쪽 반 = 안면이 드러난 높이까지 · 바깥 반 = 등 면이 꼭대기까지)
 *            · 굽은 처마의 **밑면** = 사분 타원을 현으로 이은 기운 판(반경 방향 현 × PBL_EAVE_SEG 마디).
 *   ⛔처마를 '살을 덮는 계단 상자'로 쌓았던 첫 판은 틀렸다: 계단의 밑면들은 아래에서 보면 서로 앞뒤로 겹치는데 같은 몸끼리는 **합**이라 겹친 만큼 더 센다
 *     (실측: 처마 바로 밑 벽 안면에서 식 0.49~0.73 ↔ 광선 0.21~0.30 = 거짓 그늘 띠). 오목한 밑면을 따라 놓은 판들은 밑에서 볼 때 서로 겹치지 않는다(오목 = 서로 마주 본다).
 *     살(밑면 위)은 싣지 않는다 — 판의 윗면은 세지 않고(제 밑면 위의 점이 제 판에 가려지지 않게), 살의 옆 단면은 바닥에서 11 이상 위의 12㎡라 몫 0.01 미만.
 *   가림막(두 벽이 등을 맞대고 서 있다 — 벽 너머는 안 보인다):
 *     ① A의 밑면 판 ← A의 벽 너머(B 쪽)에서는 없다   ② B의 처마 밑면 판 ← 제 마디의 벽 너머(벽 뒤)에서는 없다
 *     ③ A의 벽·평판 ← B의 벽 안쪽(원통 안 = B의 처마 밑)에서는 없다   ④ B의 벽·뿌리 ← A의 벽 너머(A의 처마 밑)에서는 없다
 *     ⛔③을 '원호 한가운데의 접평면'으로 걸었던 판은 틀렸다 — 원호 끝 쪽의 **등 면**(접평면보다 중심 쪽으로 휘어 들어온다)까지 걸려 골의 그늘이 통째로 사라졌다(실측: 식 0 ↔ 광선 0.48~0.75). */
export function p2BacksOccluders() {
  const { meta } = buildP2Backs(), { A, B, y0 } = meta, M = petalMatrix(1).multiply(new THREE.Matrix4().makeRotationY(P2_SHEAR_AZ)), out = []
  const mid = (a, b) => (a + b) / 2, hf = (a, b) => Math.abs(b - a) / 2
  const span = B.thB - B.thA, er = (th) => [Math.cos(th), 0, Math.sin(th)], on = (th, r) => [B.cx + r * Math.cos(th), 0, B.cz + r * Math.sin(th)]
    //   ⚠가림막은 **벽 두께의 한가운데**에 세운다 — 벽의 겉면에 딱 맞춰 세우면 그 면 위의 점이 부동소수 오차로 넘어가 제 처마의 그늘을 잃는다(실측: 평벽 앞면에서 식 0 ↔ 광선 0.21~0.49)
  const zMid = mid(A.zw, A.zb), rMid = mid(B.Ri, B.Rb)
  const gB = { at: [0, 0, zMid], n: [0, 0, -1], below: A.yT - 0.05 }      // ④ A의 벽 앞쪽(처마 밑) — A의 꼭대기보다 낮은 점만(평판 윗면에서는 더 높은 B의 등이 보인다 · 실측 0.11~0.17)
  const gA = { axis: [B.cx, 0, B.cz], r: rMid }                           // ③ B의 벽 안쪽(중심 쪽)
  const plate = [[mid(A.x0, A.x1), mid(A.yA, A.yT), mid(A.ze, A.zw)], [hf(A.x0, A.x1), hf(A.yA, A.yT), hf(A.ze, A.zw)]]
  out.push(box('p2backs', 0, M, [mid(A.x0, A.x1), mid(y0, A.yT), mid(A.zw, A.zb)], [hf(A.x0, A.x1), hf(y0, A.yT), hf(A.zw, A.zb)], { gate: gA }))            // 평벽
  out.push(box('p2backs', 0, M, ...plate, { skip: ['+z', '-y'], gate: gA }))                                                                                   // 평판(윗면·옆·끝) — 벽에 닿는 면은 이음면
  out.push(box('p2backs', 0, M, ...plate, { skip: ['+x', '-x', '+y', '+z', '-z'], gate: { at: [0, 0, zMid], n: [0, 0, 1] } }))                                // 평판의 밑면 한 장 — ①
  //  B의 원호 벽: 마디마다 상자 둘(안쪽 반 · 바깥 반). 로컬 +x = 반경 바깥(cos th, 0, sin th) · 로컬 +z = 각이 커지는 쪽.
  //   ⛔마디마다 상자 하나(안면 = 현 · 등 면 = 접평면)였던 판은 틀렸다: 상자가 실제 벽면보다 방 쪽으로 처짐(0.034)만큼 나와, 그 사이에 든 **바닥 점이 상자 속**이 되어 제 벽을 잃었다
  //     (실측: 벽 밑동 바로 앞 바닥에서 식 0.18 ↔ 광선 0.68 = 벽 밑동을 따라 밝은 조각). 규칙: **상자의 드러난 면은 실제 면보다 방 쪽으로 나오지 않는다**(실제 면 위의 점이 제 상자의 면을 스치듯 보는 몫은 sin²(반각) ≈ 0.01 미만).
  //   안쪽 반: 안면 = 마디 한가운데의 접평면(반경 Ri) — 이웃 마디의 안면과 모서리에서 딱 만난다(반폭 Ri·tan 반각) · 높이 = 안면이 드러난 데까지(처마 밑동 ySp)
  //   바깥 반: 등 면 = 현(반경 Rb·cos 반각) — 이웃과 딱 만난다(반폭 Rb·sin 반각) · 높이 = 벽 꼭대기까지(등 면은 처마 뿌리까지 한 장). 원호 양 끝에서는 실제 끝면 밖으로 나오지 않게 그쪽 반폭만 줄인다.
  //   마디끼리 맞닿는 ±z 면 · 안팎 두 상자가 맞닿는 면 · 윗면은 이음면(양 끝 마디의 바깥쪽 끝면만 센다).
  const ends = (i, N, skip) => { if (i > 0) skip.push('-z'); if (i < N - 1) skip.push('+z'); return skip }
  { const N = PBL_SEG, dth = span / N, hA = dth / 2, wi = B.Ri * Math.tan(hA), wo = B.Rb * Math.sin(hA), we = rMid * Math.tan(hA), xo = B.Rb * Math.cos(hA)
    for (let i = 0; i < N; i++) { const th = B.thA + (i + 0.5) * dth, rot = new THREE.Matrix4().makeRotationY(-th), et = [-Math.sin(th), 0, Math.cos(th)]
      const put = (xa, xb, ya, yb, wn, wp, skip) => { const xc = mid(xa, xb), zc = (wp - wn) / 2
        out.push(box('p2backs', 0, M, [B.cx + xc * Math.cos(th) + zc * et[0], mid(ya, yb), B.cz + xc * Math.sin(th) + zc * et[2]], [hf(xa, xb), hf(ya, yb), (wn + wp) / 2], { rot, skip: ends(i, N, skip), gate: gB })) }
      put(B.Ri, rMid, y0, B.ySp, wi, wi, ['+x', '+y'])
      put(rMid, xo, y0, B.yTopRoot - 0.03, i === 0 ? we : wo, i === N - 1 ? we : wo, ['-x', '+y']) } }      // 꼭대기를 0.03 낮춘다 — 지붕 면의 점이 상자 **속**에 들지 않게(속 규칙이 등 쪽 모서리·끝에서 거짓 0.5를 준다 · 실측)
  //  굽은 처마의 밑면: 벽 안면에서 d만큼 들어온 자리의 밑면 높이 = ySp + (yB − ySp)·√(1 − (1 − d/깊이)²) (사분 타원 · 벽에서 수직으로 떠나 끝에서 눕는다)
  //   현 j: (d1, h1) → (d2, h2). 판의 로컬 +x = 현을 따라 벽 쪽(바깥·아래)으로 · +y = 살 쪽(위·바깥) · −y = 드러난 밑면. 판은 얇다(두께 T = 0.02 · 밑면 한 장만 센다).
  //   판의 윗면을 현에서 제 법선으로 s = (마디 가장자리의 반경 처짐) × |sin 기울기| + 여유 0.01 만큼 내려 놓는다 — 평평한 판이 회전면의 가장자리에서 실제 밑면 위로 올라오지 않게
  //   (실제 살의 점은 늘 판의 **위** = 세지 않는 윗면 쪽 → 제 판이 안 보인다. 판 속에 들지도 않는다 — 속 규칙이 처마 밑면에 얼룩을 만들지 않게).
  //   ⛔판의 옆 마구리(원호 양 끝의 0.02 띠)를 세었던 판은 화면에서 틀렸다: 원호 끝의 실제 면이 그 띠를 0.01 앞에서 스쳐 지나가는 자리마다 1~2픽셀의 검은 점(식 0.44 ↔ 둘레 0.2). ⇒ 판은 **밑면 한 장만** 센다.
  const depth = B.Ri - B.Re, hgt = (d) => { const sn = Math.min(1, Math.max(0, 1 - d / depth)); return (B.yB - B.ySp) * Math.sqrt(1 - sn * sn) }
  const ds = [0, ...PBL_EAVE_CUTS.filter((d) => d > 1e-6 && d < depth - 1e-6), depth], dth = span / PBL_EAVE_SEG, tH = Math.tan(dth / 2), T = 0.02, sag = B.Ri * (1 - Math.cos(dth / 2))
  for (let j = 0; j + 1 < ds.length; j++) { const d1 = ds[j], d2 = ds[j + 1], h1 = hgt(d1), h2 = hgt(d2), len = Math.hypot(d2 - d1, h2 - h1), al = Math.atan2(h1 - h2, d2 - d1), rm = B.Ri - mid(d1, d2), ym = B.ySp + mid(h1, h2)
    const off = -T / 2 - sag * Math.abs(Math.sin(al)) - 0.01, rc = rm - Math.sin(al) * off, yc = ym + Math.cos(al) * off                 // 중심 = 현의 중점 + (로컬 +y) × off
    for (let i = 0; i < PBL_EAVE_SEG; i++) { const th = B.thA + (i + 0.5) * dth, skip = ['+x', '-x', '+y', '+z', '-z']
      out.push(box('p2backs', 0, M, [B.cx + rc * Math.cos(th), yc, B.cz + rc * Math.sin(th)], [len / 2, T / 2, rm * tH],
        { rot: new THREE.Matrix4().makeRotationY(-th).multiply(new THREE.Matrix4().makeRotationZ(al)), skip, gate: { at: on(th, rMid), n: er(th) } })) } }      // ②
  return out
}
export const PBL_BUILDERS = { p4frames: p4FramesOccluders, p2backs: p2BacksOccluders }
/** 지금 장면에 서 있는 구조물(이름 목록)의 상자 전부 — 합 묶음 번호를 구조물 너머로 이어 붙인다(같은 묶음의 상자는 이웃해 놓인다 = 셰이더가 묶음 단위로 합친다) */
export function petalOccluders(groups = Object.keys(PBL_BUILDERS)) {
  const out = []; let base = 0
  for (const g of [...groups].sort()) { const bs = PBL_BUILDERS[g](), ids = [...new Set(bs.map((b) => b.body))].sort((a, b) => a - b)
    for (const id of ids) for (const b of bs) if (b.body === id) out.push({ ...b, bodyIndex: base + ids.indexOf(id) })
    base += ids.length }
  return out
}

// ── 같은 식의 JS 정본(검사·기준 계산용) ──
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l] }
const qrot = (q, v) => { const u = [q[0], q[1], q[2]], t = cross(u, v), w = [t[0] + q[3] * v[0], t[1] + q[3] * v[1], t[2] + q[3] * v[2]], c = cross(u, w); return [v[0] + 2 * c[0], v[1] + 2 * c[1], v[2] + 2 * c[2]] }
const edge = (a, b) => { const d = Math.min(0.9999, Math.max(-0.9999, dot(a, b))), c = cross(a, b), s2 = dot(c, c); if (s2 <= 1e-12) return [0, 0, 0]; const k = Math.acos(d) / Math.sqrt(s2); return [c[0] * k, c[1] * k, c[2] * k] }
//  사각형(수신점 기준 꼭짓점 a..d · 바깥에서 봤을 때 반시계)을 지평선(n·v ≥ 0)에 자른 뒤 변마다 적산 → Σ 각·(a×b)/|a×b|·n (2π로 나누기 전)
const quadClip = (q, n, a, b, c, d) => {
  const v = [sub(a, q), sub(b, q), sub(c, q), sub(d, q)], dn = v.map((x) => dot(x, n)); let sum = 0, prev = null, first = null
  const emit = (u) => { u = nrm(u); if (prev) sum += dot(edge(prev, u), n); else first = u; prev = u }
  for (let i = 0; i < 4; i++) { const j = (i + 1) & 3
    if (dn[i] >= 0) emit(v[i])
    if ((dn[i] >= 0) !== (dn[j] >= 0)) { const t = dn[i] / (dn[i] - dn[j]); emit([v[i][0] + (v[j][0] - v[i][0]) * t, v[i][1] + (v[j][1] - v[i][1]) * t, v[i][2] + (v[j][2] - v[i][2]) * t]) } }
  if (prev && first !== prev) sum += dot(edge(prev, first), n)
  return sum
}
/** 상자 로컬 수신점 q · 로컬 법선 n · 반치수 h · 면 가림표 mask → 가리는 몫 E(0~1 · 정확값). 보이는 면만 · 면의 감김 = 바깥에서 봤을 때 반시계 */
export function pblBoxOcc(q, n, h, mask = 63) {
  const [x, y, z] = h, px = x - Math.abs(q[0]), py = y - Math.abs(q[1]), pz = z - Math.abs(q[2])
  if (px > 0 && py > 0 && pz > 0) {                                      // 상자 속 — 가장 가까운 면 바로 바깥의 극한값(그 면이 이음면이면 0)
    let nf, bit
    if (px < py && px < pz) { nf = n[0] * Math.sign(q[0]); bit = q[0] > 0 ? 1 : 2 } else if (py < pz) { nf = n[1] * Math.sign(q[1]); bit = q[1] > 0 ? 4 : 8 } else { nf = n[2] * Math.sign(q[2]); bit = q[2] > 0 ? 16 : 32 }
    return (mask & bit) ? 0.5 * (1 - nf) : 0
  }
  let F = 0
  if ((mask & 1) && q[0] > x) F += quadClip(q, n, [x, -y, -z], [x, -y, z], [x, y, z], [x, y, -z])
  if ((mask & 2) && q[0] < -x) F += quadClip(q, n, [-x, -y, -z], [-x, y, -z], [-x, y, z], [-x, -y, z])
  if ((mask & 4) && q[1] > y) F += quadClip(q, n, [-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z])
  if ((mask & 8) && q[1] < -y) F += quadClip(q, n, [-x, -y, -z], [-x, -y, z], [x, -y, z], [x, -y, -z])
  if ((mask & 16) && q[2] > z) F += quadClip(q, n, [-x, -y, z], [-x, y, z], [x, y, z], [x, -y, z])
  if ((mask & 32) && q[2] < -z) F += quadClip(q, n, [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z])
  return Math.min(1, Math.max(0, F / (2 * Math.PI)))
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 월드 점 p · 월드 법선 n → 보이는 몫(0~1). boxes = petalOccluders() 순서(같은 몸이 이웃). fade=false면 거리 감쇠 없이(기준 계산과 견줄 때) */
export function pblVisibility(p, n, boxes, { r0 = PBL_R0, r1 = PBL_R1, fade = true } = {}) {
  let vis = 1, acc = 0, cur = -1
  for (const b of boxes) {
    const bi = b.bodyIndex ?? 0
    if (bi !== cur) { vis *= 1 - Math.min(1, acc); acc = 0; cur = bi }
    const g = b.gate                                                                                // 가림막 너머
    if (g && g[3] < 0) { const ex = p[0] - g[0], ez = p[2] - g[1]; if (p[1] < -g[3] && ex * ex + ez * ez < g[2]) continue } else if (g && g[3] > 0 && p[1] < g[3] && g[0] * p[0] + g[1] * p[2] + g[2] > 0) continue
    const d = sub(p, b.center); if (fade && dot(d, d) > (b.radius + r1) * (b.radius + r1)) continue
    const qc = [-b.quat[0], -b.quat[1], -b.quat[2], b.quat[3]], q = qrot(qc, d), nl = qrot(qc, n)
    const o = [Math.max(Math.abs(q[0]) - b.half[0], 0), Math.max(Math.abs(q[1]) - b.half[1], 0), Math.max(Math.abs(q[2]) - b.half[2], 0)], dist = Math.hypot(o[0], o[1], o[2])
    const f = fade ? 1 - smooth(r0, r1, dist) : 1; if (f <= 0) continue
    acc += pblBoxOcc(q, nl, b.half, b.mask ?? 63) * f
  }
  return vis * (1 - Math.min(1, acc))
}

// ── 조각 셰이더(같은 식) ──
export function pblGLSL() {
  const f = (v) => v.toFixed(6)
  return {
    //  uPblCtr = 중심·둘레 반경 · uPblQ = 월드 → 상자 로컬 사원수 · uPblHalf = 반치수 · w = 면 가림표(0~63) + 64 × 몸 번호 · uPblGate = 가림막(.w 0 없음 · 양 = 수직 평면 x·p.x + y·p.z + z > 0 · 음 = 수직 원통 안 |p.xz − xy|² < z · |w| = 그보다 낮은 점에만 → 이 상자는 없다)
    decl: `uniform float uPblK; uniform int uPblN; uniform vec4 uPblCtr[${PBL_MAX}]; uniform vec4 uPblQ[${PBL_MAX}]; uniform vec4 uPblHalf[${PBL_MAX}]; uniform vec4 uPblGate[${PBL_MAX}];\nvarying vec3 vPblW;`,
    fn: /* glsl */`
vec3 pblRot( vec4 q, vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
vec3 pblEdge( vec3 a, vec3 b ) { float d = clamp( dot( a, b ), -0.9999, 0.9999 ); vec3 c = cross( a, b ); float s2 = dot( c, c ); return s2 > 1e-12 ? c * ( acos( d ) * inversesqrt( s2 ) ) : vec3( 0.0 ); }
float pblQuadClip( vec3 q, vec3 n, vec3 a, vec3 b, vec3 c, vec3 d ) {
  vec3 v[ 4 ]; v[ 0 ] = a - q; v[ 1 ] = b - q; v[ 2 ] = c - q; v[ 3 ] = d - q;
  float dn[ 4 ]; for ( int i = 0; i < 4; i ++ ) dn[ i ] = dot( v[ i ], n );
  float sum = 0.0; vec3 prev = vec3( 0.0 ), first = vec3( 0.0 ); int cnt = 0;
  for ( int i = 0; i < 4; i ++ ) {
    int j = ( i + 1 ) & 3;
    if ( dn[ i ] >= 0.0 ) { vec3 u = normalize( v[ i ] ); if ( cnt > 0 ) sum += dot( pblEdge( prev, u ), n ); else first = u; prev = u; cnt ++; }
    if ( ( dn[ i ] >= 0.0 ) != ( dn[ j ] >= 0.0 ) ) { vec3 u = normalize( v[ i ] + ( v[ j ] - v[ i ] ) * ( dn[ i ] / ( dn[ i ] - dn[ j ] ) ) ); if ( cnt > 0 ) sum += dot( pblEdge( prev, u ), n ); else first = u; prev = u; cnt ++; }
  }
  if ( cnt > 1 ) sum += dot( pblEdge( prev, first ), n );
  return sum;
}
float pblBoxOcc( vec3 q, vec3 n, vec3 h, int mask ) {
  float x = h.x, y = h.y, z = h.z, F = 0.0; vec3 pen = h - abs( q );
  if ( pen.x > 0.0 && pen.y > 0.0 && pen.z > 0.0 ) {
    float nf; int bit;
    if ( pen.x < pen.y && pen.x < pen.z ) { nf = n.x * sign( q.x ); bit = q.x > 0.0 ? 1 : 2; } else if ( pen.y < pen.z ) { nf = n.y * sign( q.y ); bit = q.y > 0.0 ? 4 : 8; } else { nf = n.z * sign( q.z ); bit = q.z > 0.0 ? 16 : 32; }
    return ( mask & bit ) != 0 ? 0.5 * ( 1.0 - nf ) : 0.0;
  }
  if ( ( mask & 1 ) != 0 && q.x > x ) F += pblQuadClip( q, n, vec3( x, -y, -z ), vec3( x, -y, z ), vec3( x, y, z ), vec3( x, y, -z ) );
  if ( ( mask & 2 ) != 0 && q.x < -x ) F += pblQuadClip( q, n, vec3( -x, -y, -z ), vec3( -x, y, -z ), vec3( -x, y, z ), vec3( -x, -y, z ) );
  if ( ( mask & 4 ) != 0 && q.y > y ) F += pblQuadClip( q, n, vec3( -x, y, -z ), vec3( x, y, -z ), vec3( x, y, z ), vec3( -x, y, z ) );
  if ( ( mask & 8 ) != 0 && q.y < -y ) F += pblQuadClip( q, n, vec3( -x, -y, -z ), vec3( -x, -y, z ), vec3( x, -y, z ), vec3( x, -y, -z ) );
  if ( ( mask & 16 ) != 0 && q.z > z ) F += pblQuadClip( q, n, vec3( -x, -y, z ), vec3( -x, y, z ), vec3( x, y, z ), vec3( x, -y, z ) );
  if ( ( mask & 32 ) != 0 && q.z < -z ) F += pblQuadClip( q, n, vec3( -x, -y, -z ), vec3( x, -y, -z ), vec3( x, y, -z ), vec3( -x, y, -z ) );
  return clamp( F * 0.15915494, 0.0, 1.0 );
}
float pblVis( vec3 p, vec3 n ) {
  float vis = 1.0, acc = 0.0; int cur = -1;
  for ( int i = 0; i < ${PBL_MAX}; i ++ ) {
    if ( i >= uPblN ) break;
    int code = int( uPblHalf[ i ].w + 0.5 ), bi = code / 64;
    if ( bi != cur ) { vis *= 1.0 - min( 1.0, acc ); acc = 0.0; cur = bi; }
    vec4 g = uPblGate[ i ];
    if ( g.w < 0.0 ) { vec2 e = p.xz - g.xy; if ( p.y < - g.w && dot( e, e ) < g.z ) continue; } else if ( g.w > 0.0 && p.y < g.w && g.x * p.x + g.y * p.z + g.z > 0.0 ) continue;
    vec3 d = p - uPblCtr[ i ].xyz; float rr = uPblCtr[ i ].w + ${f(PBL_R1)};
    if ( dot( d, d ) > rr * rr ) continue;
    vec3 q = pblRot( uPblQ[ i ], d ), h = uPblHalf[ i ].xyz;
    float dist = length( max( abs( q ) - h, 0.0 ) ), fd = 1.0 - smoothstep( ${f(PBL_R0)}, ${f(PBL_R1)}, dist );
    if ( fd <= 0.0 ) continue;
    acc += pblBoxOcc( q, pblRot( uPblQ[ i ], n ), h, code - bi * 64 ) * fd;
  }
  return vis * ( 1.0 - min( 1.0, acc ) );
}`,
    vertDecl: 'varying vec3 vPblW;',
    vert: 'vPblW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;',
    //  normal_fragment_maps 뒤(시야 공간 법선 확정) · 조명 계산 앞 — 재질색에 곱한다(조명·톤매핑은 그대로 그 뒤를 탄다)
    apply: 'if ( uPblK > 0.0 ) { diffuseColor.rgb *= 1.0 - uPblK * ( 1.0 - pblVis( vPblW, normalize( inverseTransformDirection( normal, viewMatrix ) ) ) ); }',
  }
}
/** 상자 목록(petalOccluders 순서) → 유니폼 값(고정 길이 PBL_MAX · 남는 칸은 0) — uPblQ = 월드 → 상자 로컬(켤레) · uPblHalf.w = 가림표 + 64 × 몸 번호 · uPblGate = 가림막(없으면 0 넷) */
export function pblUniformArrays(boxes) {
  if (boxes.length > PBL_MAX) throw new Error(`★252: 상자 ${boxes.length} > PBL_MAX ${PBL_MAX}`)
  const ctr = [], q = [], half = [], gate = []
  for (let i = 0; i < PBL_MAX; i++) { const b = boxes[i]
    ctr.push(b ? new THREE.Vector4(b.center[0], b.center[1], b.center[2], b.radius) : new THREE.Vector4(0, 0, 0, 0))
    q.push(b ? new THREE.Vector4(-b.quat[0], -b.quat[1], -b.quat[2], b.quat[3]) : new THREE.Vector4(0, 0, 0, 1))
    half.push(b ? new THREE.Vector4(b.half[0], b.half[1], b.half[2], (b.mask ?? 63) + 64 * (b.bodyIndex ?? 0)) : new THREE.Vector4(0, 0, 0, 0))
    gate.push(new THREE.Vector4(...(b && b.gate ? b.gate : NO_GATE))) }
  return { n: boxes.length, ctr, q, half, gate }
}
