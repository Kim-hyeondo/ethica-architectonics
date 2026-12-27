// ★★★254 바깥 리브 시야 컬링 (2026.12.27 · 현도 "전반적으로 렉이 너무 심해 … 전부 알아서 해줘" · ★253 규명의 처방 ①)
//  실측(★253 · 현도 노트북): 한 프레임 삼각형 590만 장 가운데 518만 장(88%)이 바깥 리브 — 고리마다 인스턴스 메시 하나(72기 × 8,000장)를
//   `frustumCulled = false`로 **어디에 서 있든 전부** 그렸다. 숨기면 1p4 입구 64 → 20 ms · 허브 39 → 12 ms.
//  처방: 리브 관을 길이 방향 K묶음으로 나누고(정점·색인 버퍼는 **공유** — 색인의 그릴 범위만 다르다), 프레임마다 "묶음 × 인스턴스"의 상자가
//   시야 절두체에 걸리는 것만 그린다. 그려지는 삼각형은 **같은 정점·같은 행렬·같은 재질**이라 화면은 한 픽셀도 달라지지 않는다
//   (절두체 밖 삼각형은 GPU가 어차피 잘라 버리던 것 — 검증 = 켬/끔 0픽셀 차).
//  보수적이어야 하는 곳 하나: 분위기 후보(★245·★246)의 정점 셰이더가 리브의 목을 위로 늘리고 아래 절반을 편다 → 상자를 그 범위까지 넓힌다
//   (ribMood.moodCullDisp가 지금 유니폼에서 범위를 읽어 준다 · 좁게 잡으면 화면 가장자리에서 리브 조각이 빠진다 = 실화면 대조로 문다).
//  이 모듈 = 순수 계산(기하 묶음 · 상자 · 절두체 판정)과 집행기(OuterCuller). Dome.jsx makeOuterRig가 쓴다.
import * as THREE from 'three'

/** TubeGeometry(길이 tub 마디 × 단면 rad각)를 길이 방향 K묶음으로 — 묶음마다 색인 범위와 로컬 상자 [x0,x1,y0,y1,z0,z1].
 *   전제(three TubeGeometry): 정점 = (tub+1) 고리 × (rad+1) · 색인 = 마디 j 순서로 rad × 6개씩. 어긋나면 던진다(조용히 틀린 범위를 그리지 않는다). */
export function tubeChunks(geo, tub, rad, K) {
  const pos = geo.attributes.position, ring = rad + 1
  if (!geo.index || geo.index.count !== tub * rad * 6 || pos.count !== (tub + 1) * ring) throw new Error('★254: 관 기하의 정점·색인 배열이 TubeGeometry 전제와 다르다')
  const n = Math.max(1, Math.min(K, tub)), a = pos.array, out = []
  for (let c = 0; c < n; c++) { const j0 = Math.floor(c * tub / n), j1 = Math.floor((c + 1) * tub / n), b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
    for (let k = j0 * ring * 3; k < (j1 + 1) * ring * 3; k += 3) { const x = a[k], y = a[k + 1], z = a[k + 2]
      if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (y < b[2]) b[2] = y; if (y > b[3]) b[3] = y; if (z < b[4]) b[4] = z; if (z > b[5]) b[5] = z }
    out.push({ start: j0 * rad * 6, count: (j1 - j0) * rad * 6, box: b }) }
  return out
}

/** 정점 셰이더가 옮길 수 있는 범위까지 덮는 상자(리브 로컬: x = 축에서의 수평 거리 · y = 높이 · z = 자오면에 수직).
 *   disp = null(옮김 없음) | { hi: { y, s } | null, lo: { fold, w, s, rMax } | null } — ribMood.moodCullDisp.
 *   hi: 높이 y 위의 정점은 y + (높이 − y)·s 로 올라간다(수평은 그대로).
 *   lo: 높이 0 아래의 정점 — fold면 수평 위치가 새 윤곽(0 ~ rMax 사이)으로 옮겨 가고 깊이는 관 지름만큼 어긋날 수 있다 · 깊이 w 아래는 w + (깊이 − w)·s 로 내려간다. */
export function displacedBox(b, disp, pad = 0.1) {
  let [x0, x1, y0, y1, z0, z1] = b
  if (disp && disp.hi && y1 > disp.hi.y) y1 = disp.hi.y + (y1 - disp.hi.y) * disp.hi.s
  if (disp && disp.lo && y0 < 0) { const d = (z1 - z0) + 1
    if (disp.lo.fold) { x0 = Math.min(x0, 0); x1 = Math.max(x1, disp.lo.rMax) }
    const t = -y0 + d; y0 = -(t <= disp.lo.w ? t : disp.lo.w + (t - disp.lo.w) * disp.lo.s); y1 += d }
  return [x0 - pad, x1 + pad, y0 - pad, y1 + pad, z0 - pad, z1 + pad]
}

/** 상자 b의 여덟 모서리를 행렬 e(Matrix4.elements)로 옮겨 out[o .. o+24)에 쓴다 */
export function boxCorners(b, e, out, o) {
  for (let i = 0; i < 8; i++) { const x = b[i & 1], y = b[2 + ((i >> 1) & 1)], z = b[4 + ((i >> 2) & 1)]
    out[o++] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[o++] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[o++] = e[2] * x + e[6] * y + e[10] * z + e[14] }
}

/** 절두체 평면 여섯(pl[24] = 법선 3 + 상수 · 안쪽이 양)에 대해 모서리 여덟이 **한 평면의 바깥에 전부** 있으면 true(= 확실히 안 보인다 · 보수적) */
export function cornersOutside(pl, c, o) {
  for (let p = 0; p < 24; p += 4) { const nx = pl[p], ny = pl[p + 1], nz = pl[p + 2], d = pl[p + 3]; let i = o
    for (; i < o + 24; i += 3) if (nx * c[i] + ny * c[i + 1] + nz * c[i + 2] + d >= 0) break
    if (i === o + 24) return true }
  return false
}

const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _w = new THREE.Matrix4()
/** 카메라의 절두체 평면 → pl[24]. three 렌더러가 제 컬링에 쓰는 것과 같은 식(투영 × 뷰 · 좌표계 · 뒤집힌 깊이). 반환 = 투영×뷰 행렬 원소(변화 감지용) */
export function frustumPlanes(camera, pl) {
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  _f.setFromProjectionMatrix(_m, camera.coordinateSystem ?? THREE.WebGLCoordinateSystem, !!camera.reversedDepth)
  for (let i = 0; i < 6; i++) { const p = _f.planes[i]; pl[i * 4] = p.normal.x; pl[i * 4 + 1] = p.normal.y; pl[i * 4 + 2] = p.normal.z; pl[i * 4 + 3] = p.constant }
  return _m.elements
}

/** 집행기 — 고리마다 묶음 메시 K개(정점·색인 버퍼 공유)를 두고, 렌더마다 보이는 인스턴스만 채운다.
 *   setRings([{ ring, geo, chunks(tubeChunks), mats: Float32Array(n×16), n, order? }]) · update(camera) · stat = { ribs, drawn, tris, calls } */
export class OuterCuller {
  constructor(group, mat, cap, tag) { this.group = group; this.mat = mat; this.cap = cap; this.tag = tag || {}; this.rings = []; this.enabled = true; this.disp = null; this.dispKey = ''
    this.pl = new Float64Array(24); this.last = new Float64Array(16).fill(NaN); this.dirty = true; this.stat = { ribs: 0, drawn: 0, tris: 0, calls: 0 }; this.geoChunks = new Map() }
  //  한 고리 기하의 묶음 기하들(버퍼 공유 · 그릴 범위만 다름). 고리 기하를 버릴 때 dropGeo로 함께 버린다(공유 버퍼라 따로 버리면 남은 쪽의 바인딩이 깨진다).
  chunkGeos(geo, chunks) { let cg = this.geoChunks.get(geo)
    if (!cg) { cg = chunks.map((c) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setDrawRange(c.start, c.count); return g }); this.geoChunks.set(geo, cg) }
    return cg }
  dropGeo(geo) { const cg = this.geoChunks.get(geo); if (cg) { for (const g of cg) g.dispose(); this.geoChunks.delete(geo) } }
  setRings(list) {
    list.forEach((r, i) => { let R = this.rings[i]; if (!R) R = this.rings[i] = { meshes: [], prev: [] }
      const cg = this.chunkGeos(r.geo, r.chunks)
      for (let c = 0; c < cg.length; c++) { let m = R.meshes[c]
        if (!m) { m = new THREE.InstancedMesh(cg[c], this.mat, this.cap); m.frustumCulled = false; m.raycast = () => {}; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
          Object.assign(m.userData, this.tag, { ring: r.ring, cullChunk: c }); m.count = 0; m.visible = false; R.meshes[c] = m; this.group.add(m) }
        else if (m.geometry !== cg[c]) m.geometry = cg[c]
        m.renderOrder = r.order || 0 }                                              // ★254-b 그리는 순서(고리 메시와 같은 값 — Dome이 정한다)
      for (let c = cg.length; c < R.meshes.length; c++) { R.meshes[c].visible = false; R.meshes[c].count = 0 }
      R.K = cg.length; R.n = r.n; R.mats = r.mats; R.chunks = r.chunks; R.on = true; R.triPer = r.chunks.map((c) => c.count / 3)
      R.prev = r.chunks.map(() => '') })
    for (let i = list.length; i < this.rings.length; i++) { const R = this.rings[i]; R.on = false; for (const m of R.meshes) { m.visible = false; m.count = 0 } }
    this.corners(); this.dirty = true
  }
  //  모서리 미리 계산(월드): 리브 전체 상자(묶음 상자의 합) + 묶음 상자 — 프레임마다는 내적만 한다
  corners() {
    this.group.updateWorldMatrix(true, false)
    for (const R of this.rings) { if (!R.on) continue
      const boxes = R.chunks.map((c) => displacedBox(c.box, this.disp)), all = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
      for (const b of boxes) for (let k = 0; k < 6; k += 2) { if (b[k] < all[k]) all[k] = b[k]; if (b[k + 1] > all[k + 1]) all[k + 1] = b[k + 1] }
      R.ribC = new Float32Array(R.n * 24); R.chC = new Float32Array(R.n * R.K * 24)
      for (let i = 0; i < R.n; i++) { _w.fromArray(R.mats, i * 16).premultiply(this.group.matrixWorld); const e = _w.elements
        boxCorners(all, e, R.ribC, i * 24); for (let c = 0; c < R.K; c++) boxCorners(boxes[c], e, R.chC, (i * R.K + c) * 24) } }
  }
  setEnabled(v) { this.enabled = !!v; this.dirty = true; if (!this.enabled) for (const R of this.rings) for (const m of R.meshes) { m.visible = false; m.count = 0 } }
  //  렌더 직전(scene.onBeforeRender — 카메라 행렬 확정 뒤 · three의 투영 앞)에 부른다. getDisp = 지금 정점 옮김(없으면 null · key로 변화 감지)
  update(camera, getDisp) {
    if (!this.enabled || !this.group.visible) return
    const d = getDisp ? getDisp() : null, key = d ? d.key : ''
    if (key !== this.dispKey) { this.disp = d; this.dispKey = key; this.corners(); this.dirty = true }
    const e = frustumPlanes(camera, this.pl); let same = !this.dirty
    if (same) for (let i = 0; i < 16; i++) if (e[i] !== this.last[i]) { same = false; break }
    if (same) return
    this.last.set(e); this.dirty = false
    const pl = this.pl, st = this.stat; st.ribs = 0; st.drawn = 0; st.tris = 0; st.calls = 0
    for (const R of this.rings) { if (!R.on) continue
      const K = R.K, lists = R.lists || (R.lists = []); for (let c = 0; c < K; c++) (lists[c] || (lists[c] = [])).length = 0
      for (let i = 0; i < R.n; i++) { if (cornersOutside(pl, R.ribC, i * 24)) continue
        st.ribs++; for (let c = 0; c < K; c++) if (!cornersOutside(pl, R.chC, (i * K + c) * 24)) lists[c].push(i) }
      for (let c = 0; c < K; c++) { const m = R.meshes[c], L = lists[c], n = L.length
        if (!n) { if (m.visible) { m.visible = false; m.count = 0; R.prev[c] = '' } continue }
        st.drawn += n; st.tris += n * R.triPer[c]; st.calls++
        const sig = L.join(','); if (sig === R.prev[c] && m.visible) continue          // 지난번과 같은 인스턴스 집합 = 버퍼 그대로
        R.prev[c] = sig; const a = m.instanceMatrix.array, s = R.mats
        for (let k = 0; k < n; k++) { const o = L[k] * 16, t = k * 16; for (let q = 0; q < 16; q++) a[t + q] = s[o + q] }
        m.count = n; m.visible = true; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true } }
  }
}
