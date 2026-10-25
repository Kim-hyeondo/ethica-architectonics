// _probe_outer_body.mjs — _probe_outer.mjs 본문(조립된 장면을 받는다)
import { WAYPOINTS } from './waypoints.js'
import { OUTER_PROTRUDE_D } from './constants.js'
import { outerRibLayout, OUTER_TUNE, ringShape, ringR, protrudeMinD } from './outerRibs.js'
export async function run({ THREE, scene, K, args }) {
  const { rOf, H, SHELL_RIB_R } = K
  //  자오면 부호 거리: 점 (ρ,|y|)에서 수평으로 d 옮긴 리브 중심 곡선까지(바깥 +). 최근접 표본 + 곡선 법선 부호.
  const NS = 20000, CY = new Float64Array(NS), CR = new Float64Array(NS)
  for (let i = 0; i < NS; i++) { CY[i] = H * i / (NS - 1); CR[i] = rOf(CY[i] / H) }
  const sd = (rho, y, d) => { y = Math.abs(y); let best = 1e18, bi = 0
    const i0 = Math.max(0, Math.floor((y - 80) / H * (NS - 1))), i1 = Math.min(NS - 1, Math.ceil((y + 80) / H * (NS - 1)))
    for (let i = i0; i <= i1; i++) { const q = (rho - CR[i] - d) ** 2 + (y - CY[i]) ** 2; if (q < best) { best = q; bi = i } }
    const j = Math.min(NS - 2, bi), dr = (CR[j + 1] - CR[j]) / (CY[j + 1] - CY[j]), s = (rho - CR[bi] - d) - (y - CY[bi]) * dr
    return Math.sign(s) * Math.sqrt(best) }
  //  도구 자기검증 — 곡선 위 = 0 · 수평 30 이동한 점의 법선 거리(원통부 30 · 무릎 y240 ≈ 9.76)
  for (const y of [100, 240, 600]) console.error(`  검증 y${y}: 곡선 위 ${sd(rOf(y / H), y, 0).toFixed(3)} · 수평 +30 점 ${sd(rOf(y / H) + 30, y, 0).toFixed(2)}`)
  const isRib = (o) => /Ribs$|ExplorationRib/.test(o.userData.__comp || '') || o.userData.outerRibs
  const v = new THREE.Vector3(), m = new THREE.Matrix4(), mi = new THREE.Matrix4()
  //  ① 돌출 부재(리브 제외 · 투명 재질 포함 — 몸이 있는 부재면 관이 뚫고 지나면 안 된다 · 빛 볼륨도 보수적으로 셈) → 높이 0.25칸·부재별 최대 반경 점
  const bin = new Map()
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || isRib(o)) return
    const pos = o.geometry.attributes.position, n = o.isInstancedMesh ? o.count : 1, nm = o.userData.__comp || '?'
    for (let k = 0; k < n; k++) { m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, mi); m.multiply(mi) }
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); if (Math.abs(v.y) >= H) continue
        const rho = Math.hypot(v.x, v.z); if (sd(rho, v.y, 0) <= SHELL_RIB_R + 0.05) continue
        const key = nm + '|' + Math.round(v.y * 4), b = bin.get(key); if (!b || rho > b[0]) bin.set(key, [rho, v.y, nm, Math.atan2(v.z, v.x) * 180 / Math.PI]) } } })
  const pts = [...bin.values()]
  const need = (ps) => { let a = 0, b = 300; const bad = (d) => ps.some((p) => sd(p[0], p[1], d) + SHELL_RIB_R > 0)
    for (let it = 0; it < 40; it++) { const c = (a + b) / 2; if (bad(c)) a = c; else b = c } return b }
  const per = {}; for (const p of pts) (per[p[2]] ||= []).push(p)
  console.error(`\n① 돌출 부재(대표점 ${pts.length}) → 첫 고리 하한 = ${need(pts).toFixed(2)}  (constants OUTER_PROTRUDE_D = ${OUTER_PROTRUDE_D})`)
  for (const [nm, ps] of Object.entries(per)) console.error(`   ${nm.padEnd(16)} 필요 d ≥ ${need(ps).toFixed(1)}`)
  //  봉투 표(outerRibs OUTER_PROTRUDE_ENV 형식 — |y| 1 단위 · 그 높이의 최대 수평 반경). --env면 붙여 넣을 줄을 낸다.
  { const env = new Map(); for (const p of pts) { const k = Math.round(Math.abs(p[1])); if (!env.has(k) || p[0] > env.get(k)) env.set(k, p[0]) }
    const E = [...env.entries()].sort((a, b) => a[0] - b[0]).map(([y, r]) => `[${y},${r.toFixed(2)}]`)
    console.error(`   봉투 표 ${E.length}칸 · 코드 표로 잰 기존 모양 하한 ${protrudeMinD(ringShape(0)).toFixed(2)}(장면 실측과 0.2 안이어야 한다)`)
    if (args.includes('--env')) console.error(`\nexport const OUTER_PROTRUDE_ENV = [${E.join(',')}]`) }
  //  ② OuterRibs 인스턴스 합동(★242-b 고리별 모양) — 고리 k 메시의 각 인스턴스 정점이 '고리 k 모양을 d만큼 옮긴 곡선'에서
  //   관 반경(다각형 근사 R·cos(π/N) ~ R) 안에 있는가 · 방위 일치. 거리 = 인스턴스 자기 평면 좌표의 3D 거리
  //   (⛔★242 첫 판은 자오면 2D 거리만 써서 관 옆면 정점을 중심선 위로 오판했다). 방위 편차 ≈0.1°는 관 이음새 중복 정점 몫.
  const obs = []; scene.traverse((o) => { if (o.isInstancedMesh && o.userData.outerRibs && o.visible) obs.push(o) })
  if (!obs.length) console.error('\n② OuterRibs 없음(OUTER_ON=false?)')
  else { const L = outerRibLayout(OUTER_TUNE), lo = SHELL_RIB_R * Math.cos(Math.PI / K.RIB_RADIAL_SEG)
    const sdS = (s, d, rho, y) => { y = Math.abs(y); let best = Infinity, by = y, br = 0
      for (let yy = Math.max(0, y - 60); yy <= Math.min(H, y + 60); yy += 0.1) { const r = ringR(s, yy / H) + d, q = (rho - r) ** 2 + (y - yy) ** 2; if (q < best) { best = q; by = yy; br = r } }
      const dr = (ringR(s, Math.min(H, by + 0.05) / H) - ringR(s, Math.max(0, by - 0.05) / H)) / 0.1; return Math.sign((rho - br) - (y - by) * dr) * Math.sqrt(best) }
    let eR = 0, eP = 0, tot = 0, worst = null
    for (const ob of obs) { const k = ob.userData.ring, s = ringShape(k, OUTER_TUNE), Lk = L.filter((r) => r.ring === k), pos = ob.geometry.attributes.position
      if (ob.count !== Lk.length) console.error(`   ⚠고리 ${k}: 인스턴스 ${ob.count} ≠ 배치 ${Lk.length}`)
      tot += ob.count; const stride = Math.max(1, Math.floor(pos.count / 1500))
      for (let q = 0; q < ob.count; q += Math.max(1, Math.floor(ob.count / 6))) { m.copy(ob.matrixWorld); ob.getMatrixAt(q, mi); m.multiply(mi); let sx = 0, sz = 0, c = 0
        const cph = Math.cos(Lk[q].phi), sph = Math.sin(Lk[q].phi)
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); sx += v.x; sz += v.z; c++
          if (i % stride) continue
          const u = v.x * cph + v.z * sph, w = -v.x * sph + v.z * cph, dd = Math.hypot(sdS(s, Lk[q].d, u, v.y), w)
          const e = dd < lo ? lo - dd : dd > SHELL_RIB_R ? dd - SHELL_RIB_R : 0; if (e > eR) { eR = e; worst = { ring: k, q, y: +v.y.toFixed(2), dd: +dd.toFixed(3) } } }
        const ph = Math.atan2(sz / c, sx / c); eP = Math.max(eP, Math.abs(Math.atan2(Math.sin(ph - Lk[q].phi), Math.cos(ph - Lk[q].phi)))) } }
    console.error(`\n② OuterRibs 고리 ${obs.length} · 인스턴스 ${tot}(배치 ${L.length}) · 관 반경 밖 편차 최대 ${eR.toFixed(4)} · 방위 편차 최대 ${(eP * 180 / Math.PI).toFixed(4)}° · raycast ${obs.every((o) => o.raycast.toString().length < 20) ? '비움' : '살아 있음'} · 컬링 ${obs.some((o) => o.frustumCulled) ? '켜짐' : '끔'}`)
    console.error('   최악 표본', JSON.stringify(worst)) }
  if (!args.includes('--vis')) { process.exit(0) }
  //  ③ 1p11 이전 웨이포인트 가시성(기존 고리만의 상태 — 바깥 리브는 가림에서 뺀다)
  const { MeshBVH } = await import('three-mesh-bvh')
  const tri = []
  scene.traverse((o) => { if (!o.isMesh || !o.geometry || o.userData.outerRibs) return
    for (let p = o; p; p = p.parent) if (p.visible === false) return
    const mats = [].concat(o.material); if (!mats.some((mt) => mt && !mt.transparent && mt.opacity >= 1 && mt.depthWrite !== false)) return
    const g = o.geometry, pos = g.attributes.position, idx = g.index, nT = (idx ? idx.count : pos.count), n = o.isInstancedMesh ? o.count : 1
    for (let k = 0; k < n; k++) { m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, mi); m.multiply(mi) }
      for (let t = 0; t < nT; t++) { v.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(m); tri.push(v.x, v.y, v.z) } } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri), 3)); tri.length = 0
  const bvh = new MeshBVH(g, { maxDepth: 60 }), ray = new THREE.Ray()
  const outside = (x, y, z) => Math.abs(y) < H && sd(Math.hypot(x, z), y, 0) - SHELL_RIB_R > 0.05
  const esc = (o, d) => { ray.origin.copy(o); ray.direction.copy(d); const h = bvh.raycastFirst(ray, THREE.DoubleSide), tmax = h ? h.distance : 4000
    for (let t = 0.5; t < tmax; t += 1) { const y = o.y + d.y * t; if (Math.abs(y) >= H) return null; if (outside(o.x + d.x * t, y, o.z + d.z * t)) return h ? 'beyond' : 'sky' } return null }
  { let open = 0; const o = new THREE.Vector3(0, 600, 0); for (let k = 0; k < 3600; k++) { const a = 2 * Math.PI * k / 3600; if (esc(o, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))) open++ }
    console.error(`\n③ 광선 자기검증 — 중심 y600 수평 너머 보임 ${(open / 36).toFixed(1)}% (해석 18.1%)`) }
  const N = 6000, dirs = []; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5)); dirs.push(new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a))) }
  const iRev = WAYPOINTS.findIndex((w) => w.id === 'reveal')
  WAYPOINTS.forEach((w, i) => { if (i >= iRev) return; const o = new THREE.Vector3(w.x, w.y + 1.6, w.z); let sky = 0, bey = 0
    for (const d of dirs) { const e = esc(o, d); if (e === 'sky') sky++; else if (e === 'beyond') bey++ }
    console.error(`   ${String(i).padStart(2)} ${w.id.padEnd(12)} 트인 너머 ${(sky / N * 100).toFixed(1).padStart(5)}% · 돌출 부재 너머 ${(bey / N * 100).toFixed(1).padStart(5)}%`) })
  process.exit(0)
}
