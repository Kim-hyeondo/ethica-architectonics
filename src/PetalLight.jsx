// ★★★252 빛 구획 B 후보 — "빛나는 껍질 + 접촉 음영" 배선 (2026.12.27 · ⚠후보: constants PBL_MODE = 'off'가 기본 · 개발 서버 U 키)
//  ⚠수학 정본 = petalLight.js(사본 금지). 여기는 **대상 찾기 · 셰이더 한 줄 끼우기 · 유니폼 · 개발 키**만.
//  대상 = userData.pbl 표지가 붙은 메시(꽃잎 방 바닥 넷 · 채택된 구조물)의 재질. 가리는 상자 = 지금 장면에 서 있는 구조물 묶음(userData.pblOcc)만 —
//   P 키로 구판 구조물로 돌리면 그 묶음의 상자가 빠진다(없는 몸의 그늘이 남지 않게).
//  배포판: PBL_MODE = 'on'일 때만 재질에 손을 댄다('off'면 이 컴포넌트는 아무것도 하지 않는다 = 기본 화면·프로그램 불변).
//  개발 서버: 키로 견주려면 프로그램에 식이 들어 있어야 하므로 재질은 끼워 두되 세기 유니폼이 0이면 조각 셰이더가 식을 건너뛴다(화면 값 불변).
import { useEffect, useRef } from 'react'
import { useFrame, useThree, invalidate } from '@react-three/fiber'
import { PBL_MODE, PBL_K } from './constants.js'
import { petalOccluders, pblGLSL, pblUniformArrays, PBL_BUILDERS } from './petalLight.js'

const DEV = !!(import.meta.env && import.meta.env.DEV)   // ★254 보호(굽기 하네스·Node에는 import.meta.env가 없다 — 다른 파일과 같은 어법)
const ACTIVE = PBL_MODE === 'on' || DEV
const G = pblGLSL(), A0 = pblUniformArrays([])
const PBL_U = { uPblK: { value: PBL_MODE === 'on' ? PBL_K : 0 }, uPblN: { value: 0 }, uPblCtr: { value: A0.ctr }, uPblQ: { value: A0.q }, uPblHalf: { value: A0.half }, uPblGate: { value: A0.gate } }
const pblPatch = (shader) => {
  if (!shader.fragmentShader.includes('#include <normal_fragment_maps>') || !shader.vertexShader.includes('#include <begin_vertex>')) throw new Error('★252: normal_fragment_maps / begin_vertex 청크 없음 — 접촉 음영을 끼울 자리 없음')
  Object.assign(shader.uniforms, PBL_U)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + G.vertDecl).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + G.vert)
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + G.decl + '\n' + G.fn).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + G.apply)
}
const chain = (m, patch, key) => { const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); patch(sh) }; const pk = m.customProgramCacheKey; m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + key }

export function PetalLight() {
  const { scene } = useThree(), st = useRef({ f: 0, groups: null })
  useFrame(() => {
    if (!ACTIVE) return
    const S = st.current; if (S.f++ % 20) return                      // 20프레임마다 한 번 훑는다(P 키로 구조물이 갈리면 새 재질·새 묶음이 생긴다)
    const live = new Set(); let nNew = 0
    scene.traverse((o) => { const u = o.userData; if (!u) return
      if (u.pblOcc && PBL_BUILDERS[u.pblOcc]) live.add(u.pblOcc)
      if (u.pbl && o.isMesh) for (const m of [].concat(o.material)) if (m && !m.userData.pblPatched) { m.userData.pblPatched = true; chain(m, pblPatch, '|pbl'); m.needsUpdate = true; nNew++ } })
    const key = [...live].sort().join(',')
    if (key !== S.groups) { S.groups = key
      const A = pblUniformArrays(petalOccluders([...live].sort()))
      A.ctr.forEach((v, i) => PBL_U.uPblCtr.value[i].copy(v)); A.q.forEach((v, i) => PBL_U.uPblQ.value[i].copy(v)); A.half.forEach((v, i) => PBL_U.uPblHalf.value[i].copy(v)); A.gate.forEach((v, i) => PBL_U.uPblGate.value[i].copy(v)); PBL_U.uPblN.value = A.n
      if (typeof window !== 'undefined') window.__ethPblState = { groups: key, boxes: A.n }
      nNew++ }
    if (nNew) invalidate()
  })
  //  개발 키 U(개발 서버 전용): 후보 ↔ 현행 — 유니폼 하나만 바꾼다(재컴파일 0). 손잡이 window.__ethPbl(0|1|세기)
  useEffect(() => {
    if (!DEV) return
    const show = () => { let el = document.getElementById('pbl-toast'); if (!el) { el = document.createElement('div'); el.id = 'pbl-toast'; el.style.cssText = 'position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:60;padding:8px 14px;border-radius:8px;background:rgba(24,22,18,.86);color:#f3efe4;font:13px/1.4 system-ui,sans-serif;pointer-events:none;transition:opacity .3s'; document.body.appendChild(el) }
      el.textContent = 'U · 꽃잎 방의 빛 — ' + (PBL_U.uPblK.value > 0 ? '후보: 빛나는 껍질 + 접촉 음영(★252)' : '현행(전역 조명만)'); el.style.opacity = '1'; clearTimeout(show.t); show.t = setTimeout(() => { el.style.opacity = '0' }, 2600) }
    const set = (v) => { PBL_U.uPblK.value = v === true ? PBL_K : Math.max(0, +v || 0); invalidate(); show(); return PBL_U.uPblK.value }
    const key = (ev) => { if (ev.code === 'KeyU' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) set(PBL_U.uPblK.value > 0 ? 0 : PBL_K) }
    window.__ethPbl = set; addEventListener('keydown', key)
    return () => { removeEventListener('keydown', key); delete window.__ethPbl; const el = document.getElementById('pbl-toast'); if (el) el.remove() }
  }, [])
  return null
}
