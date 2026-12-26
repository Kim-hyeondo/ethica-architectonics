// RibMood.jsx — ★245 리브 분위기 후보의 장면 쪽 집행 + 개발 패널(`N` 키 · 개발 서버 전용)
//  ribMood.js(유니폼·프리셋·GLSL)의 짝. 프리셋이 켜져 있는 동안만 배경·안개·렌즈·노출·바깥 리브 배치를 그 값으로 잡고,
//  '끔'으로 돌아오면 상수 값으로 되돌린다.
//  ★246(2026.12.26 현도 "A로 가자"): **개발 서버는 A로 켜진 채 뜬다**(MOOD_BOOT · 주소 끝에 `?mood=off`를 붙이면 끈 채로 뜬다 · 패널 `끔`은 그대로).
//   배포 빌드(공개 사이트)는 여전히 이 모듈이 아무 일도 하지 않는다 — 정식화(상수·빛 구획·검사)는 개선 셋이 정해진 뒤.
import { useEffect } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { MOOD_DEV, MOOD_STATE, MOOD_PRESETS, MOOD_OPTS, MOOD_U, MOOD_KEY, MOOD_SKY_FN, MOOD_VEIL_FN, moodSet } from './ribMood.js'
import { makeGemLens, GEM_U } from './moodLens.js'
import { OUTER_TUNE } from './outerRibs'
import { SCALE, LGT_BG, LGT_FOG_COL, LGT_FOG_NEAR, LGT_FOG_FAR, RND_EXPOSURE, LENS_EMIS, LENS_OPACITY, LENS_EMIS_C,
  OUTER_D0, OUTER_STEP, OUTER_RINGS, OUTER_PER, OUTER_MODE, LENS_Y, H, R_BASE, R_TOP, KNEE, WIDTH, SHELL_RIB_R, MERIDIANS, rOf } from './constants'

const OUTER_DEF = { D0: OUTER_D0, STEP: OUTER_STEP, RINGS: OUTER_RINGS, PER: OUTER_PER, MODE: OUTER_MODE }
const BASE = { bg: LGT_BG, fogCol: LGT_FOG_COL, fog: [LGT_FOG_NEAR * SCALE, LGT_FOG_FAR * SCALE], lens: [LENS_EMIS, LENS_OPACITY], lensCol: LENS_EMIS_C, exposure: RND_EXPOSURE }
const MOOD_BOOT = 'backlit'   // ★246 개발 서버가 뜰 때 켜는 프리셋(현도 12.26 "A로 가자")
let lensMesh = null, touched = false, keyOn = false, tick = 0, skyMesh = null, outerSnap = null, gem = null, gemKey = ''
//  배경 구 — 너머의 밝기 띠(ribMood MOOD_SKY_FN)를 배경에 그린다. 카메라를 따라다니고 깊이를 안 쓴다(맨 먼저 그려지고 나머지가 덮는다). 끄면 숨는다.
function skyFor(scene) {
  if (skyMesh) return skyMesh
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uBright: { value: new THREE.Vector3(1, 1, 1) }, uMoodDimOut: MOOD_U.uMoodDimOut, uMoodSky: MOOD_U.uMoodSky, uMoodSky2: MOOD_U.uMoodSky2, uMood: MOOD_U.uMood, uMoodVeilT: MOOD_U.uMoodVeilT, uMoodVeilB: MOOD_U.uMoodVeilB },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uBright; uniform vec3 uMoodDimOut; uniform vec4 uMoodSky; uniform vec4 uMoodSky2; uniform vec4 uMoodVeilT; uniform vec4 uMoodVeilB; uniform float uMood; varying vec3 vDir;\n' + MOOD_SKY_FN + MOOD_VEIL_FN +
      //  ★246 통 안의 빛 안개 — 리브 조각과 같은 시선 적분(끝 = 무한대)이라 리브와 틈이 같은 양만큼 빛에 잠긴다
      '\nvoid main() { vec3 d = normalize(vDir); vec3 c = mix(uBright, uMoodDimOut, uMood * uMoodSky.x * ethMoodSkyDim(cameraPosition, d)); gl_FragColor = vec4(mix(c, uBright, uMood * ethMoodVeil(cameraPosition, d, 1e9)), 1.0); }' })
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), mat)
  skyMesh.frustumCulled = false; skyMesh.renderOrder = -1e6; skyMesh.raycast = () => {}; skyMesh.userData.ethSky = true; skyMesh.visible = false
  scene.add(skyMesh); return skyMesh
}
const _c = new THREE.Color()
const keyed = new Set()
let lensHidden = false
const GEM_DEF = Object.fromEntries(['Core', 'Seam', 'Glass', 'T', 'Halo', 'Tint', 'Light'].map((k) => { const v = GEM_U['uGem' + k].value; return [k, v.isColor ? '#' + v.getHexString() : v.toArray()] }))
//  리브·무대 재질 찾기 → 프로그램 키에 꼬리표를 붙일 수 있게 감싼다(꼬리표는 keyOn일 때만 붙는다 · 끄면 원래 키 = 원래 프로그램).
//   리브 재질 판별 = 컴파일된 유니폼에 리브 워시(uEthTintCol)가 있는가(ribTintOBC를 거친 재질만 갖는다 — 프로그램 공유와 무관).
function scan(scene, gl) {
  scene.traverse((o) => {
    if (!o.isMesh) return
    for (const m of [].concat(o.material)) {
      if (!m || keyed.has(m) || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) continue
      const stage = !!(m.userData && m.userData.ethStage), lens = !!(m.userData && m.userData.ethLens), u = gl.properties.get(m).uniforms
      if (!stage && !lens && !(u && u.uEthTintCol)) continue
      const pk = m.customProgramCacheKey, tag = lens ? MOOD_KEY.lens : stage ? MOOD_KEY.stage : (m.userData && m.userData.ethOuter ? MOOD_KEY.outer : MOOD_KEY.rib)
      m.customProgramCacheKey = function () { return (keyOn ? tag : '') + pk.call(this) }
      keyed.add(m); m.needsUpdate = true
    }
  })
}

//  ★무대 노출 — "카메라가 열린 돔 공기에 나와 있는가"를 **렌즈가 보이는가**로 잰다(공개 = 렌즈가 보이기 시작하는 순간).
//   렌즈 쪽으로 광선 다섯 가닥 · 가려지지 않은 비율을 시간으로 누그러뜨린 값 open(0~1). 실내(지붕이 막는다) · 관 속(리브가 막는다)에서는 0.
//   ⚠후보용 근사다(광선 = BVH 없는 전체 레이캐스트 · 0.12 s마다). 채택하면 빛 구획 식으로 다시 짠다.
const _ray = new THREE.Raycaster(), _to = new THREE.Vector3(), _dir = new THREE.Vector3()
const LENS_TAPS = [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]
let open = 0, openTarget = 0, castAt = 0, lastT = 0, blockers = null, blockersAt = 0
const _last = new THREE.Vector3(1e9, 0, 0)
//  관 속인가(해석식 — 리브 메시는 광선 대상에서 뺀다: 인스턴스 57기 × 8,000장을 매번 훑으면 무겁다)
function inBore(p) {
  const rc = rOf(Math.abs(p.y) / H), st = 2 * Math.PI / MERIDIANS, a0 = Math.round(Math.atan2(p.z, p.x) / st) * st
  const ex = Math.cos(a0), ez = Math.sin(a0), dx = p.x - rc * ex, dz = p.z - rc * ez
  const th = Math.tanh((Math.abs(p.y) / H - KNEE) / WIDTH), sl = (R_BASE - R_TOP) * 0.5 / (WIDTH * H) * (1 - th * th)
  return Math.hypot((dx * ex + dz * ez) / Math.sqrt(1 + sl * sl), -dx * ez + dz * ex) < SHELL_RIB_R
}
function lensOpen(scene, camera) {
  const p = camera.position
  if (p.y < 195 || inBore(p)) return 0      // 열린 무대(테라스·갓 리드)는 y ≥ 211 — 아래층 실내에서 빛우물로 렌즈가 비쳐도 무대가 아니다
  const now = performance.now()
  if (!blockers || now - blockersAt > 4000) { blockersAt = now; blockers = []
    scene.traverse((o) => { if (!o.isMesh || !o.visible || o.userData.apexLens || o.userData.outerRibs) return
      const m = [].concat(o.material)[0]; if (!m || m.transparent || (keyed.has(m) && !m.userData.ethStage)) return   // 리브(해석식이 맡는다)·투명체는 뺀다
      blockers.push(o) }) }
  let vis = 0
  for (const [dx, dz] of LENS_TAPS) {
    _to.set(dx, LENS_Y, dz); _dir.copy(_to).sub(p); const dist = _dir.length(); _dir.multiplyScalar(1 / dist)
    _ray.set(p, _dir); _ray.near = 0.4; _ray.far = dist - 1
    if (_ray.intersectObjects(blockers, false).length === 0) vis++
  }
  return vis / LENS_TAPS.length
}
function enforce(scene, gl, camera) {
  const p = MOOD_STATE.cur
  if (!p) return
  const on = (p.mood || 0) > 0
  if (!on && !touched) return
  if (on !== keyOn) { keyOn = on; for (const m of keyed) m.needsUpdate = true }
  if (on && (tick++ % 20 === 0)) scan(scene, gl)
  const bg = on && p.bg ? p.bg : BASE.bg, fogCol = on && p.bg ? p.bg : BASE.fogCol, fog = on && p.fog ? p.fog : BASE.fog
  if (scene.background && scene.background.isColor) scene.background.set(bg)
  if (scene.fog) { scene.fog.color.set(fogCol); scene.fog.near = fog[0]; scene.fog.far = fog[1] }
  if (on || skyMesh) { const sky = skyFor(scene); sky.visible = on && MOOD_U.uMoodSky.value.x > 0
    if (sky.visible) { sky.position.copy(camera.position); const c = _c.set(bg).getRGB({}, THREE.SRGBColorSpace); sky.material.uniforms.uBright.value.set(c.r, c.g, c.b) } }
  const now = performance.now(), dt = Math.min(2, (now - lastT) / 1000); lastT = now
  if (on && p.stageExp && now - castAt > 120 && _last.distanceToSquared(camera.position) > 0.04) { castAt = now; _last.copy(camera.position); openTarget = lensOpen(scene, camera) }
  if (!on || !p.stageExp) { open = 0; openTarget = 0; _last.set(1e9, 0, 0) }
  open += (openTarget - open) * (1 - Math.exp(-dt / 0.35))
  const exp = on && p.stageExp ? BASE.exposure + (p.stageExp - BASE.exposure) * open : BASE.exposure
  gl.toneMappingExposure = exp; MOOD_STATE.open = open
  if (lensMesh && !lensMesh.parent) lensMesh = null   // 다시 마운트되면 새로 찾는다
  if (!lensMesh) scene.traverse((o) => { if (o.isMesh && o.userData && o.userData.apexLens) lensMesh = o })
  if (lensMesh) { const m = lensMesh.material, l = on && p.lens ? p.lens : BASE.lens
    m.emissiveIntensity = l[0]; if (m.transparent) m.opacity = l[1]; m.emissive.set(on && p.lensCol ? p.lensCol : BASE.lensCol) }
  //  ★246 렌즈 후보(빛을 품은 수정) — 켜면 기존 렌즈 메시를 숨기고 같은 자리에 세운다 · 끄면 되돌린다
  const gemOn = on && !!p.gem
  if (gemOn && !gem) { gem = makeGemLens(); scene.add(gem.group) }
  if (gem) {
    gem.group.visible = gemOn
    if (gemOn) { gem.setIrreg(p.gem.irreg)
      const key = JSON.stringify(p.gem)
      if (key !== gemKey) { gemKey = key
        for (const [k, d] of Object.entries(GEM_DEF)) { const v = p.gem[k] != null ? p.gem[k] : d, u = GEM_U['uGem' + k].value; if (u.isColor) u.set(v); else u.fromArray(v) } } }
  }
  if (gemOn) GEM_U.uGemHalo.value.w = p.stageExp ? open : 1          // 빛무리는 렌즈가 보이는 만큼만(가려진 자리에서는 0)
  if (lensMesh && (gemOn || lensHidden)) { lensMesh.visible = !gemOn; lensHidden = gemOn }
  if (MOOD_STATE.dirty) {
    MOOD_STATE.dirty = false
    //  바깥 리브 배치는 프리셋이 바꿀 때만 건드린다 — 바꾸기 직전 값(현도가 `O` 튜너로 잡아 둔 값일 수 있다)을 떠 두었다가 되돌린다
    const over = on && p.outer ? p.outer : null
    if (over || outerSnap) {
      if (!outerSnap) outerSnap = Object.fromEntries(Object.keys(OUTER_DEF).map((k) => [k, OUTER_TUNE[k]]))
      Object.assign(OUTER_TUNE, outerSnap, over || {})
      if (!over) outerSnap = null
      if (MOOD_STATE.hooks.outerApply) MOOD_STATE.hooks.outerApply()
    }
  }
  touched = on
}

export function RibMood() {
  const scene = useThree((s) => s.scene), gl = useThree((s) => s.gl), camera = useThree((s) => s.camera), raycaster = useThree((s) => s.raycaster)
  useFrame(() => { if (MOOD_DEV) enforce(scene, gl, camera) })
  useEffect(() => {
    if (!MOOD_DEV || typeof document === 'undefined') return
    window.__ethMood = (name, over) => { const p = moodSet(name, over); return name + ' mood=' + p.mood }
    window.__ethMoodU = MOOD_U
    window.__ethGL = gl; window.__ethScene = scene; window.__ethCam = camera; window.__ethRay = raycaster   // 촬영 도구(_probe_shot)가 프로그램·재질을 들여다보는 손잡이(개발 서버 전용)
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;left:16px;top:16px;z-index:9;background:rgba(20,20,18,.86);color:#eee;font:12px/1.6 monospace;padding:10px 12px;border-radius:8px;display:none;min-width:300px'
    const draw = () => {
      box.innerHTML = '<b>리브 분위기 (N 닫기)</b><br><small>개발 서버는 A로 켜진 채 뜬다(★246). 공개 사이트는 아직 그대로다.<br>테라스(나팔 입 · 테라스 참 · 갓 리드)에서 보면 차이가 가장 크다.</small><br>'
      const btn = (label, sel, title, fn, inline) => { const b = document.createElement('button'); b.textContent = (sel ? '● ' : '○ ') + label
        b.style.cssText = (inline ? 'display:inline-block;margin:4px 4px 0 0;' : 'display:block;margin-top:5px;width:100%;') + 'text-align:left;font:12px monospace;padding:4px 6px'
        b.title = title || ''; b.onclick = () => { fn(); draw(); if (document.activeElement) document.activeElement.blur() }; return b }   // 단추에 초점이 남으면 걷는 키(스페이스 등)가 단추를 다시 누른다
      for (const [k, p] of Object.entries(MOOD_PRESETS)) box.appendChild(btn(p.label || k, MOOD_STATE.name === k, p.note, () => moodSet(k)))
      //  ★246 개선 스위치 셋 — 켠 프리셋 위에 얹힌다(끔에서는 쉰다)
      for (const [g, def] of Object.entries(MOOD_OPTS)) {
        const row = document.createElement('div'); row.style.cssText = 'margin-top:9px;border-top:1px solid #555;padding-top:6px;' + (MOOD_STATE.name === 'off' ? 'opacity:.45' : '')
        row.appendChild(Object.assign(document.createElement('div'), { textContent: def.label }))
        for (const [k, it] of Object.entries(def.items)) row.appendChild(btn(it[0], MOOD_STATE.opt[g] === k, '', () => moodSet(MOOD_STATE.name, { opt: { [g]: k } }), true))
        box.appendChild(row)
      }
      const cur = MOOD_PRESETS[MOOD_STATE.name]
      if (cur && cur.note) { const n = document.createElement('div'); n.style.cssText = 'margin-top:8px;color:#cfc;max-width:320px;white-space:normal'; n.textContent = cur.note; box.appendChild(n) }
    }
    draw(); document.body.appendChild(box)
    if (!/[?&]mood=off\b/.test(location.search) && MOOD_STATE.name === 'off' && !MOOD_STATE.booted) { moodSet(MOOD_BOOT); draw() }   // ★246 A로 켜진 채 뜬다
    MOOD_STATE.booted = true
    const key = (ev) => { if (ev.code === 'KeyN' && !ev.repeat) { box.style.display = box.style.display === 'none' ? 'block' : 'none'; draw() } }
    addEventListener('keydown', key)
    return () => { removeEventListener('keydown', key); box.remove(); if (skyMesh) { scene.remove(skyMesh); skyMesh.geometry.dispose(); skyMesh.material.dispose(); skyMesh = null }
      if (gem) { scene.remove(gem.group); gem.dispose(); gem = null; gemKey = '' } delete window.__ethMood; delete window.__ethMoodU; delete window.__ethGL; delete window.__ethScene; delete window.__ethCam; delete window.__ethRay }
  }, [gl, scene, camera, raycaster])
  return null
}
