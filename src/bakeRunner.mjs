// bakeRunner.mjs — ★254-② 굽기 하네스의 실행부(★217 _probe_bake.mjs의 러너를 파일로 떼어 냈다 — 본문 무변).
//  bakeHarness.mjs가 App을 번들해 놓고 이 파일을 자식 프로세스로 돌린다: node src/bakeRunner.mjs <설정.json>
//  하는 일: App 트리를 **실제 THREE 장면으로 조립**(R3F 최소 대역)하고 useFrame 콜백을 등록순으로 N프레임 돌린 뒤
//   패스별 ms · (옵션) V8 프로파일 · 값 지문(정점색·인스턴스색·기하·높이맵) · (옵션) 굽기 표 녹화/재생 결과를 설정의 result 파일에 쓴다.
//  ⚠개발·빌드 도구다(브라우저 번들에 들지 않는다).
import { readFileSync } from 'fs'
import { pathToFileURL } from 'url'
const CFG = JSON.parse(readFileSync(process.argv[2], 'utf8'))
import * as THREE from 'three'
import { Session } from 'node:inspector'
// ── DOM 스텁(렌더 본문이 캔버스 텍스처·window를 만진다) ──
const ctx2d = new Proxy({}, { get: (_, k) =>
  k === 'measureText' ? (() => ({ width: 10 }))
  : k === 'createLinearGradient' || k === 'createRadialGradient' ? (() => ({ addColorStop() {} }))
  : k === 'getImageData' ? (() => ({ data: new Uint8ClampedArray(4) }))
  : k === 'canvas' ? { width: 1, height: 1 }
  : (() => {}) })
const noop = () => {}
globalThis.document = { createElement: (t) => t === 'canvas'
  ? { width: 0, height: 0, getContext: () => ctx2d, toDataURL: () => '' }
  : { style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, removeEventListener: noop },
  body: { appendChild: noop, style: {} }, getElementById: () => null, addEventListener: noop, removeEventListener: noop, pointerLockElement: null, exitPointerLock: noop }
globalThis.window = { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop, dispatchEvent: noop, __ethicaT0: performance.now(), location: { search: '' } }
globalThis.CustomEvent = class { constructor(t, d) { this.type = t; this.detail = d && d.detail } }
globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0)
const info = console.info; const logs = []; const keep = (a) => { const l = a.join(' '); if (/\[(BAKE|DSK|ROOM|ACH|ethica)/.test(l)) logs.push(l) }
console.info = (...a) => keep(a); console.log = (...a) => keep(a)   // 패스 콘솔 줄만 모아서 뒤에 낸다
const OUT = (s) => process.stdout.write(s + '\n')

globalThis.__effects = []; globalThis.__layout = []; globalThis.__frames = []; globalThis.__comp = null
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 3000); camera.position.set(0, 1.6, 0)
const gl = { domElement: { addEventListener: noop, removeEventListener: noop, requestPointerLock: noop, style: {}, clientWidth: 1280, clientHeight: 720 }, setPixelRatio: noop, setSize: noop, shadowMap: {}, info: { render: {} }, render: noop, capabilities: { getMaxAnisotropy: () => 1 } }
globalThis.__three = { scene, camera, gl, size: { width: 1280, height: 720 }, invalidate: noop, clock: new THREE.Clock(), get: () => globalThis.__three }

// ── 지붕 높이맵(DataTexture)은 uniform 클로저 안이라 밖에서 못 만진다 → needsUpdate 세터에 낚시 ──
const texReg = []
{ const d = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate')
  Object.defineProperty(THREE.DataTexture.prototype, 'needsUpdate', { set(v) { if (!texReg.includes(this)) texReg.push(this); d.set.call(this, v) }, get: d.get, configurable: true }) }

// ── 값 지문(FNV-1a 32bit — _probe_boot.mjs와 같은 어법) ──
const f64 = new Float64Array(1), u8of64 = new Uint8Array(f64.buffer)
const H = { h: 0x811c9dc5 }
const hb = (b) => { H.h ^= b; H.h = Math.imul(H.h, 0x01000193) >>> 0 }
const hbytes = (u8) => { for (let i = 0; i < u8.length; i++) hb(u8[i]) }
const hstr = (s) => { for (let i = 0; i < s.length; i++) hb(s.charCodeAt(i) & 255) }
const hnum = (n) => { f64[0] = n; hbytes(u8of64) }
const hview = (v) => { hstr(v.constructor.name); hnum(v.length); hbytes(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) }
const hashGeo = (g) => { H.h = 0x811c9dc5
  for (const k of Object.keys(g.attributes).sort()) { hstr(k); const a = g.attributes[k]; hnum(a.itemSize); hview(a.array) }
  hb(g.index ? 1 : 0); if (g.index) hview(g.index.array); return H.h >>> 0 }
const hashView = (v) => { H.h = 0x811c9dc5; hview(v); return H.h >>> 0 }

// ── 조립기: 요소 트리 → 실제 THREE 객체(R3F 최소 대역) ──
const M = await import(pathToFileURL(CFG.app).href)   // 윈도우 절대 경로(C:\\…)는 file:// 주소로 바꿔야 import된다
const BK = globalThis.__ETH_BAKE__
if (process.env.ETH_BAKE_DEBUG) globalThis.__ETH_BAKE_DEBUG__ = true   // 진단: 표마다 열쇠 몇 개를 결과에 싣는다(Node ↔ 브라우저 입력 대조용)
if (CFG.memoRecord) BK.record()
if (CFG.memoReplay) { const r = BK.load(new Uint8Array(readFileSync(CFG.memoReplay))); process.stderr.write('  굽기 표 적재: ' + JSON.stringify(r) + '\n') }
const applyVec = (tgt, v) => { if (Array.isArray(v)) tgt.set(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0); else if (typeof v === 'number') tgt.setScalar(v); else if (v && v.isVector3) tgt.copy(v); else if (v && v.isEuler) tgt.copy(v) }
const SKIP = new Set(['children', 'key', 'ref', 'args', 'attach', 'dispose', 'onClick', 'onPointerOver', 'onPointerOut'])
const setRef = (r, o) => { if (!r) return; if (typeof r === 'function') r(o); else r.current = o }
const applyObjProps = (o, p) => {
  for (const [k, v] of Object.entries(p)) {
    if (SKIP.has(k) || v === undefined) continue
    if (k === 'position') applyVec(o.position, v)
    else if (k === 'rotation') applyVec(o.rotation, v)
    else if (k === 'scale') applyVec(o.scale, v)
    else if (k.startsWith('position-') || k.startsWith('rotation-') || k.startsWith('scale-')) { const [a, ax] = k.split('-'); o[a][ax] = v }
    else if (k === 'userData') Object.assign(o.userData, v)
    else if (k === 'geometry' || k === 'material') o[k] = v
    else if (k in o) { try { o[k] = v } catch {} }
  }
}
const matProps = (p) => { const q = {}; for (const [k, v] of Object.entries(p)) if (!SKIP.has(k) && v !== undefined && !k.includes('-')) q[k] = v; return q }
const isGeoEl = (t) => /Geometry$/.test(t), isMatEl = (t) => /Material$/.test(t)
const cls = (t) => t[0].toUpperCase() + t.slice(1)
const errs = []
const build = (node, parent) => {
  if (node == null || typeof node !== 'object') return
  if (Array.isArray(node)) { for (const c of node) build(c, parent); return }
  const t = node.__el, p = node.props || {}
  if (typeof t === 'function') {
    const name = t.name || '(anon)', prev = globalThis.__comp; globalThis.__comp = name
    let o = null
    try { o = t(p) } catch (e) { errs.push(name + ': ' + (e && e.message)) }
    globalThis.__comp = prev
    build(o, parent); return
  }
  if (t === 'Fragment' || t === 'StrictMode' || t === '__canvas' || t === undefined) { build(p.children, parent); return }
  if (typeof t !== 'string') return
  if (t === 'div' || t === 'span' || t === 'b' || t === 'br' || t === 'button' || t === 'kbd') return   // DOM HUD — 장면 아님
  if (t === 'primitive') { const ob = p.object; if (!ob) return
    if (p.attach === 'geometry') parent.geometry = ob; else if (p.attach === 'material') parent.material = ob
    else { parent.add(ob); applyObjProps(ob, p); setRef(p.ref, ob); build(p.children, ob) } return }
  if (t === 'color') { if (p.attach === 'background') scene.background = new THREE.Color(...(p.args || [])); return }
  if (t === 'fog') { scene.fog = new THREE.Fog(...(p.args || [])); return }
  if (isGeoEl(t)) { const C = THREE[cls(t)]; if (!C) { errs.push('기하 없음 ' + t); return } const g = new C(...(p.args || [])); parent.geometry = g; setRef(p.ref, g); return }
  if (isMatEl(t)) { const C = THREE[cls(t)]; if (!C) { errs.push('재질 없음 ' + t); return } const m = new C(matProps(p)); if (p.onBeforeCompile) m.onBeforeCompile = p.onBeforeCompile; parent.material = m; setRef(p.ref, m); return }
  let o
  if (t === 'mesh') o = new THREE.Mesh()
  else if (t === 'instancedMesh') { const [g, m, n] = p.args || []; o = new THREE.InstancedMesh(g, m, n) }
  else if (t === 'group') o = new THREE.Group()
  else if (t === 'sprite') o = new THREE.Sprite()
  else { const C = THREE[cls(t)]; if (!C) { errs.push('요소 없음 ' + t); return } try { o = new C(...(p.args || [])) } catch (e) { errs.push(t + ': ' + e.message); return } }
  applyObjProps(o, p); parent.add(o); setRef(p.ref, o)
  build(p.children, o)
}
const tB0 = performance.now()
build({ __el: M.default, props: {} }, scene)
const buildMs = performance.now() - tB0
process.stderr.write('  조립 ' + buildMs.toFixed(0) + ' ms\n')
// ── 커밋: layoutEffect → effect (실 React 순서). ref는 조립 중 이미 들어갔다 ──
const runFx = (list, label) => { const t0 = performance.now(); for (const e of list) { try { e.f() } catch (err) { errs.push(label + ' ' + e.comp + ': ' + (err && err.message)) } } return performance.now() - t0 }
const layoutMs = runFx(globalThis.__layout, 'layoutEffect'), effectMs = runFx(globalThis.__effects, 'effect')
let meshN = 0, instN = 0; scene.traverse((o) => { if (o.isInstancedMesh) instN++; else if (o.isMesh) meshN++ })

// ── 프레임 루프: 등록순 콜백 · 프레임마다 콜백별 ms ──
const F = globalThis.__frames, perCb = F.map((f) => ({ comp: f.comp, ms: 0, firstWork: -1, maxMs: 0, err: null }))
let sess = null
if (CFG.cpu) { sess = new Session(); sess.connect(); await new Promise((r) => sess.post('Profiler.enable', () => sess.post('Profiler.setSamplingInterval', { interval: 500 }, () => sess.post('Profiler.start', r)))) }
const tF0 = performance.now()
const frameMs = []
for (let fr = 0; fr < CFG.frames; fr++) {
  const t0 = performance.now()
  for (let i = 0; i < F.length; i++) {
    const c = perCb[i]; if (c.err) continue
    const t1 = performance.now()
    try { F[i].cb(globalThis.__three, 1 / 60) } catch (e) { c.err = (e && e.message) || String(e) }
    const d = performance.now() - t1
    c.ms += d; if (d > c.maxMs) c.maxMs = d; if (d > 5 && c.firstWork < 0) c.firstWork = fr
  }
  frameMs.push(performance.now() - t0)
  if (fr < 3 || fr % 20 === 0 || frameMs[fr] > 1000) process.stderr.write('  프레임 ' + fr + ': ' + frameMs[fr].toFixed(0) + ' ms\n')
}
const framesMs = performance.now() - tF0
let prof = null
if (sess) prof = await new Promise((r) => sess.post('Profiler.stop', (e, { profile }) => r(profile)))

// ── 값 지문: 장면의 모든 메시 기하(정점색 포함) · 인스턴스색 · vertexColors 플래그 · 지붕 높이맵 ──
const tH0 = performance.now()
process.stderr.write('  프레임 루프 끝 ' + framesMs.toFixed(0) + ' ms — 지문 시작\n')
const snap = {}
const pathOf = (o) => { const ps = []; let c = o; while (c && c !== scene) { const idx = c.parent ? c.parent.children.indexOf(c) : -1; ps.unshift((c.name || c.type) + '[' + idx + ']'); c = c.parent } return ps.join('/') }
let nColor = 0, nInstColor = 0
scene.traverse((o) => {
  if (!o.isMesh || !o.geometry) return
  const k = pathOf(o)
  snap[k + ' geo'] = hashGeo(o.geometry)
  if (o.geometry.attributes.color) nColor++
  if (o.isInstancedMesh && o.instanceColor) { snap[k + ' instColor'] = hashView(o.instanceColor.array); nInstColor++ }
  const mats = [].concat(o.material).filter(Boolean)
  snap[k + ' mat'] = mats.map((m) => (m.vertexColors ? 'V' : 'v') + (m.customProgramCacheKey ? m.customProgramCacheKey() : '')).join('|')
})
process.stderr.write('  지문 끝\n')
texReg.forEach((t, i) => { snap['DataTexture#' + i] = hashView(t.image.data) })
process.stderr.write('  지문 ' + (performance.now() - tH0).toFixed(0) + ' ms\n')
import { writeFileSync as WF } from 'fs'
let memo = null
if (CFG.memoRecord) { const d = BK.dump(CFG.memoKey || 'probe', CFG.memoMeta || {}); WF(CFG.memoRecord, d.bytes); memo = { tables: d.tables, entries: d.entries, dropped: d.dropped, log: d.log, bytes: d.bytes.length, dbg: BK.state().dbg } }
if (CFG.memoReplay) memo = BK.state()
WF(CFG.result, JSON.stringify({ buildMs, layoutMs, effectMs, meshN, instN, framesMs, frameMs, perCb, errs, logs, snap, nColor, nInstColor, nTex: texReg.length, prof, memo }))
process.exit(0)   // ★254 앱의 effect가 건 타이머·rAF 고리(튜너의 fps 표시 등)가 남으면 Node가 끝나지 않는다 → 결과를 쓴 뒤 명시적으로 끝낸다
