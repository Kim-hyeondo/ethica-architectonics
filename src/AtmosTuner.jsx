// AtmosTuner.jsx — ★243 배경·안개 개발 튜너(`F` 키 · 개발 서버 전용 · 2026.12.25)
//  현도(12.25): *"배경색도 문제가 있는 것 같음 — 희뿌연 약간은 하늘빛의 안개 … 시각적으로 방해"* · 바깥 리브가 "가느다란 이쑤시개".
//  ★이건 **판정 도구**다(★99 HUD · ★221-d 뿌리 목 튜너 · `K`/`J`/`L`/`O`와 같은 계열). 값의 정본은 constants `LGT_BG`·`LGT_FOG_*`이고,
//   이 패널은 장면의 배경색·안개를 그 자리에서 고쳐 **보여 줄 뿐**이다 — 맘에 드는 값은 [복사] 한 줄로 받아 constants에 옮긴다.
//  ⚠건드리는 것은 딱 둘 — `scene.background`(색)와 `scene.fog`(색·시작·끝·켬/끔). 조명 리그·재질·베이크는 무접촉.
//   그래서 **따라오지 않는 것**이 있다(어두운 배경을 고르면 떠 보일 수 있다 — 판정 때 구분할 것):
//    · fog를 끈 재질(렌즈 `LENS_FOG=false` · 방 암실 일부) · 빛기둥/빛 안개 볼륨(자체 색) · 구역 I 대기 볼륨("하얗게 사라지는 끝")
//    · 리브 워시(`RIB_TINT_*` — 렌즈 한색 쪽으로 물드는 발광 성분) · 실내 명암 베이크(창 공급지 = 밝은 바깥 가정)
//  ⚠검토 모드(`M`)에서는 SurveyRig가 배경·안개를 쥐므로 이 컴포넌트는 내려간다(App이 survey==='off' 안에만 올린다).
//   돌아오면 App이 constants 값으로 다시 올리고, 이 패널이 손댄 값이 있으면 매 프레임 지킴이가 다시 입힌다(규율 47 — 인스턴스가 갈려도 무해).
import { useEffect } from 'react'
import * as THREE from 'three'
import { useThree, useFrame } from '@react-three/fiber'
import { SCALE, H, rOf, MERIDIANS, LGT_BG, LGT_FOG_COL, LGT_FOG_NEAR, LGT_FOG_FAR, LGT_FOG_ON, OUTER_ON } from './constants'
import { OUTER_TUNE, outerNorm, ringShape, ringR } from './outerRibs'

//  패널 상태(모듈 단일 — 리마운트에도 남는다 · 이 파일 밖으로 내보내지 않는다: 컴포넌트 파일의 비-컴포넌트 export = 린트 신규 오류). 거리는 **월드 m**(= constants 값 × SCALE)로 들고, [복사]에서 constants 단위로 되돌린다.
const hex = (c) => '#' + new THREE.Color(c).getHexString()
const INIT = () => ({ BG: hex(LGT_BG), LINK: hex(LGT_FOG_COL) === hex(LGT_BG), FOG: hex(LGT_FOG_COL), NEAR: LGT_FOG_NEAR * SCALE, FAR: LGT_FOG_FAR * SCALE, ON: !!LGT_FOG_ON })
const ATMOS_TUNE = INIT()
let dirty = false           // 패널이 한 번이라도 값을 건드렸는가 — false면 장면에 일절 손대지 않는다(평소 화면 비트 동일)
let ownFog = null           // constants가 fog를 끈 체제(LGT_FOG_ON=false)에서 패널이 켰을 때만 쓰는 임시 Fog

const atmosFogColor = (t = ATMOS_TUNE) => (t.LINK ? t.BG : t.FOG)
//  선형 안개 농도(three `Fog`와 같은 식) — 0 = 안 낌 · 1 = 배경에 완전히 녹음
const atmosFogAt = (d, t = ATMOS_TUNE) => (!t.ON ? 0 : Math.min(1, Math.max(0, (d - t.NEAR) / Math.max(1e-6, t.FAR - t.NEAR))))
//  [복사] 한 줄 — constants 단위(÷SCALE). 괄호 = 월드 m.
const atmosTuneLine = (t = ATMOS_TUNE) => {
  const r2 = (v) => +(v / SCALE).toFixed(2)
  return `LGT_BG=${t.BG} LGT_FOG_COL=${t.LINK ? 'LGT_BG' : t.FOG} LGT_FOG_NEAR=${r2(t.NEAR)} LGT_FOG_FAR=${r2(t.FAR)} FOG_ON=${t.ON} (거리 m ${Math.round(t.NEAR)}→${Math.round(t.FAR)})`
}
//  장면에 입힌다 — 색 인스턴스는 그 자리에서 고친다(R3F가 올린 `<color>`·`<fog>`를 갈아 끼우지 않는다 → SurveyRig의 참조 보존과 양립).
function atmosEnforce(scene, t = ATMOS_TUNE) {
  if (scene.background && scene.background.isColor) scene.background.set(t.BG)
  if (!t.ON) { if (scene.fog) { if (scene.fog !== ownFog) atmosEnforce.keep = scene.fog; scene.fog = null } return }
  if (!scene.fog) scene.fog = atmosEnforce.keep || ownFog || (ownFog = new THREE.Fog(atmosFogColor(t), t.NEAR, t.FAR))
  const f = scene.fog; if (!f.isFog) return                       // FogExp2 등 다른 체제면 손대지 않는다
  f.color.set(atmosFogColor(t)); f.near = t.NEAR; f.far = Math.max(t.NEAR + 1, t.FAR)
}
atmosEnforce.keep = null

//  지금 선 자리(같은 높이 단면)에서 본 농도 — 왜 겹이 안 갈리는지 눈금으로 읽는 용도. 가까운 쪽 / 맞은편.
function fogReadout(cam) {
  const re = Math.hypot(cam.position.x, cam.position.z), u = Math.min(1, Math.abs(cam.position.y) / H)
  const row = (name, r) => `${name} <b>${(atmosFogAt(Math.abs(r - re)) * 100).toFixed(0)}%</b> / ${(atmosFogAt(r + re) * 100).toFixed(0)}%`
  const out = [row(`기존 ${MERIDIANS}기`, rOf(u))]
  if (OUTER_ON) { const n = outerNorm(OUTER_TUNE)
    if (n.RINGS >= 1) out.push(row('바깥 1번', ringR(ringShape(1, OUTER_TUNE), u) + n.D0))
    if (n.RINGS >= 2) out.push(row(`바깥 끝(${n.RINGS}번)`, ringR(ringShape(n.RINGS, OUTER_TUNE), u) + n.D0 + (n.RINGS - 1) * n.STEP)) }
  return out.join(' · ')
}

export function AtmosTuner() {
  const scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), invalidate = useThree((s) => s.invalidate)
  useFrame(() => { if (dirty) atmosEnforce(scene) })               // 지킴이 — 패널이 손댄 뒤에만 돈다
  useEffect(() => {
    if (!(import.meta.env && import.meta.env.DEV) || typeof document === 'undefined') return
    const T = ATMOS_TUNE
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:16px;top:16px;z-index:9;background:rgba(20,20,18,.86);color:#eee;font:12px/1.5 monospace;padding:10px 12px;border-radius:8px;display:none;min-width:360px'
    box.innerHTML = '<b>배경·안개 튜닝 (F 닫기)</b><br><small>즉시 반영 · 배경색과 안개만 바꾼다(조명·재질·베이크 무접촉) · 값은 [복사] → 붙여 주세요</small><br>'
    const stat = document.createElement('div'); stat.className = 'stat'; stat.style.cssText = 'margin-top:6px;color:#cfc'
    const show = () => { stat.innerHTML = `지금 선 자리 기준 안개 농도(가까운 쪽 / 맞은편)<br>${fogReadout(camera)}` }
    const apply = () => { dirty = true; atmosEnforce(scene); invalidate(); show() }
    const W = 'display:inline-block;width:76px'
    //  색 둘
    const crow = (label, key, tip) => { const row = document.createElement('div'); row.title = tip
      row.innerHTML = `<span style="${W}">${label}</span><input type="color" value="${T[key]}" style="width:60px;height:22px;vertical-align:middle;padding:0;border:0;background:none"> <span class="v">${T[key]}</span>`
      box.appendChild(row); const inp = row.querySelector('input'); inp.oninput = () => { T[key] = inp.value; row.querySelector('.v').textContent = inp.value; apply() }; return row }
    const bgRow = crow('배경색', 'BG', '하늘(배경) 색 — constants LGT_BG')
    const lrow = document.createElement('label'); lrow.style.display = 'block'; lrow.innerHTML = `<input type="checkbox" ${T.LINK ? 'checked' : ''}> 안개색 = 배경색(먼 것이 배경에 녹는다 — 현행)`; box.appendChild(lrow)
    const fogRow = crow('안개색', 'FOG', '안개 색 — 배경과 따로 둘 때만 쓰인다(LGT_FOG_COL)')
    const syncLink = () => { fogRow.style.opacity = T.LINK ? 0.35 : 1; fogRow.querySelector('input').disabled = T.LINK }
    lrow.querySelector('input').onchange = (e) => { T.LINK = e.target.checked; syncLink(); apply() }
    //  거리 둘(월드 m)
    const KN = [['NEAR', 0, 1500, 2, '안개가 끼기 시작하는 거리(m) — 이보다 가까우면 0%'], ['FAR', 20, 3000, 5, '완전히 배경에 녹는 거리(m) — 카메라 한계 3000']]
    const rows = {}
    for (const [k, lo, hi, st, tip] of KN) { const row = document.createElement('div'); row.title = tip; rows[k] = row
      row.innerHTML = `<span style="${W}">${k === 'NEAR' ? '시작 NEAR' : '끝 FAR'}</span><input type="range" min="${lo}" max="${hi}" step="${st}" value="${T[k]}" style="width:170px;vertical-align:middle"> <span class="v">${Math.round(T[k])} m</span>`
      box.appendChild(row); const inp = row.querySelector('input')
      inp.oninput = () => { T[k] = +inp.value
        if (k === 'NEAR' && T.FAR < T.NEAR + 1) { T.FAR = T.NEAR + 1 } else if (k === 'FAR' && T.FAR < T.NEAR + 1) { T.NEAR = Math.max(0, T.FAR - 1) }   // 끝 > 시작 유지
        for (const q of ['NEAR', 'FAR']) { rows[q].querySelector('input').value = T[q]; rows[q].querySelector('.v').textContent = `${Math.round(T[q])} m` }
        apply() } }
    const orow = document.createElement('label'); orow.style.display = 'block'; orow.innerHTML = `<input type="checkbox" ${T.ON ? 'checked' : ''}> 안개 켜기`; box.appendChild(orow)
    orow.querySelector('input').onchange = (e) => { T.ON = e.target.checked; apply() }
    box.appendChild(stat)
    const btn = document.createElement('button'); btn.textContent = '복사(constants 값)'; btn.style.cssText = 'margin-top:6px'; box.appendChild(btn)
    const rst = document.createElement('button'); rst.textContent = '처음 값으로'; rst.style.cssText = 'margin:6px 0 0 6px'; box.appendChild(rst)
    const out = document.createElement('pre'); out.style.cssText = 'margin:6px 0 0;white-space:pre-wrap;color:#9c9'; box.appendChild(out)
    btn.onclick = () => { const l = atmosTuneLine(); out.textContent = l; console.info('[ATMOS tune] ' + l); try { navigator.clipboard.writeText(l) } catch { /* 클립보드 거부 — 화면 값 사용 */ } }
    const refill = () => { bgRow.querySelector('input').value = T.BG; bgRow.querySelector('.v').textContent = T.BG; fogRow.querySelector('input').value = T.FOG; fogRow.querySelector('.v').textContent = T.FOG
      lrow.querySelector('input').checked = T.LINK; orow.querySelector('input').checked = T.ON; syncLink()
      for (const q of ['NEAR', 'FAR']) { rows[q].querySelector('input').value = T[q]; rows[q].querySelector('.v').textContent = `${Math.round(T[q])} m` } }
    rst.onclick = () => { Object.assign(T, INIT()); refill(); out.textContent = ''; apply() }
    document.body.appendChild(box); syncLink()
    const iv = setInterval(() => { if (box.style.display !== 'none') show() }, 500)     // 걸어 다니면 눈금이 따라온다
    const key = (ev) => { if (ev.code === 'KeyF' && !ev.repeat) { const open = box.style.display === 'none'; box.style.display = open ? 'block' : 'none'; if (open) show() } }
    addEventListener('keydown', key)
    if (dirty) { atmosEnforce(scene); invalidate() }             // 검토 모드에서 돌아온 직후 — 손댄 값 복원
    return () => { removeEventListener('keydown', key); clearInterval(iv); box.remove() }
  }, [scene, camera, invalidate])
  return null
}
