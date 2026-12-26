// ════════════════════════════════════════════════════════════════════
//  RadialEvents.jsx — 1p1~4 방별 사건 + 방사 비석 4기 (2026.07.12)
//  마운트 전용 박층: 실기하는 radialEventsGeometry.js(순수 모듈 — check_rooms 공유).
//  대응(㉕ 확정): NE=1p1 바닥(미분리 융기 · ★249 후보 일어서는 바닥) · NW=1p2 등 돌린 두 처마(★247 채택 · 구판 전단 천장 = 보존계) · SW=1p3 천장 인발 · SE=1p4 뚫린 틀 셋 · 막힌 판 넷(★248 채택).
//  방 단위 독립: Pn_ON(constants) = 폐기 스위치. 비석 4기도 P_STELE_ON 한 줄(⛔현행 false = 소등).
//  재질 = 각 사건이 속한 매체의 색 그대로(§10: 색으로 사건을 구분하지 않음 —
//  Radial.jsx MAT_FLOOR/MAT_SHELL/MAT_WALL과 동일 헥사).
// ════════════════════════════════════════════════════════════════════
import { useMemo, useState, useEffect } from 'react'
import * as THREE from 'three'
import {
  RAD_R, RAD_ANG0, P_ROOM, P_FLOOR_TOP,
  P1_ON, P2_ON, P3_ON, P4_ON, P2_SHEAR_AZ, P3_AZ, P1_MODE, P2_MODE, P4_MODE,
  P_ST_X, P_ST_NEAR, P_ST_FAR, P_STELE_ON,
  PAL_WALL, PAL_SHELL, PAL_FLOOR,   // ★172 팔레트 정본
} from './constants.js'
import { buildP1Swells, buildP1Folds, buildP2Shear, buildP2Backs, buildP3Pulls, buildP4A, buildP4Frames, p1HeightAt } from './radialEventsGeometry.js'
import { PropStele } from './Steles.jsx'

const MAT_FLOOR = { color: PAL_FLOOR, roughness: 0.9 }   // = Radial.jsx MAT_FLOOR
const MAT_SHELL = { color: PAL_SHELL, roughness: 0.9 }   // = Radial.jsx MAT_SHELL
const MAT_WALL  = { color: PAL_WALL, roughness: 0.9 }   // = Radial.jsx MAT_WALL

function PetalFrame({ k, children }) {                   // Radial.jsx 꽃잎 배치와 동일 변환
  const ang = RAD_ANG0 + k * Math.PI / 2
  return (
    <group position={[RAD_R * Math.cos(ang), 0, RAD_R * Math.sin(ang)]} rotation-y={-ang}>
      {children}
    </group>
  )
}

// ── 1p1(NE) 아직 떨어지지 않은 것들(★㉞ A 확정): 미분리 융기 4. 재질 = 바닥(연속·미분리가 직독) — 유일하게 '요소를 더하지 않은' 방 ──
function P1Swells() {
  const items = useMemo(() => buildP1Swells().geos, [])
  return (
    <group>
      {items.map((g, i) => (
        <mesh key={i} geometry={g} userData={{ walkable: true }}>
          <meshStandardMaterial {...MAT_FLOOR} />
        </mesh>
      ))}
    </group>
  )
}

// ── ★249 1p1 후보 '일어서는 바닥 — 접혀 솟은 판 넷'(2026.12.26): 바닥이 네 군데에서 접혀 일어선다. 일어선 면 = 1p4의 판과 같은 면 — 저기서는 떨어져 서고, 여기서는 아직 바닥이다 ──
//  독해(★㉞)는 그대로 — 아직 떨어지지 않은 것들 · 바닥 재질 · 넷. 설계·근거 = constants ★249 블록 · 기하 = radialEventsGeometry `buildP1Folds`(접혔을 뿐 잘리지 않았다 = 연속 높이장).
function P1Folds() {
  const { geos } = useMemo(() => buildP1Folds(), [])
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} userData={{ walkable: true }}>
          <meshStandardMaterial {...MAT_FLOOR} />
        </mesh>
      ))}
    </group>
  )
}

// ── 1p2(NW) 구판 — 어긋난 두 천장(전단): 다른 높이의 두 천장 + 수직 절벽면 ── ⏸보존계(★247 채택 2026.12.26 — P 키로 견줘 본다)
//  ★재작업 ㉘(구 능선 공유 기각 — 균질광에서 안 읽힘). 메시 3장 분리 = 법선 독립
//  (절벽면은 옆을 향해 균질광에서 중간톤 — 이 방의 유일한 '보이는' 면).
function P2ShearCeilings() {
  const { geoA, geoB, geoFace } = useMemo(() => buildP2Shear(), [])
  return (
    <group rotation-y={P2_SHEAR_AZ}>
      <mesh geometry={geoA}><meshStandardMaterial {...MAT_SHELL} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geoB}><meshStandardMaterial {...MAT_SHELL} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={geoFace}><meshStandardMaterial {...MAT_SHELL} side={THREE.DoubleSide} /></mesh>
    </group>
  )
}

// ── ★247 1p2 '등 돌린 두 처마'(2026.12.26 · 채택 = 기본): 평벽 + 평판(낮다) / 원호 벽 + 굽은 처마(높다) — 등을 맞대고 서로 반대쪽을 본다 ──
//  설계·근거 = constants ★247 블록 · 기하 = radialEventsGeometry `buildP2Backs`. 재질 = 셸(구판 천장과 같은 매체) · 닫힌 솔리드라 앞면만 그린다.
function P2Backs() {
  const { geoA, geoB } = useMemo(() => buildP2Backs(), [])
  return (
    <group rotation-y={P2_SHEAR_AZ}>
      <mesh geometry={geoA} userData={{ walkable: false }}><meshStandardMaterial {...MAT_SHELL} /></mesh>
      <mesh geometry={geoB} userData={{ walkable: false }}><meshStandardMaterial {...MAT_SHELL} /></mesh>
    </group>
  )
}
//  ★247~★249 사건 고르기 — 기본 = constants `P1_MODE` · `P2_MODE` · `P4_MODE`(현도가 고른 뒤 바꾼다 — 12.26 현재 1p2·1p4 = 채택안, 1p1 = 현행).
//   개발 서버에서는 **P 키**가 **지금 가까운 쪽 방**(1p1 / 1p2 / 1p4 가운데)의 사건을 두 판 사이에서 바꾼다(화면 아래 한 줄 표시).
const CAND_ROOMS = ['p1', 'p2', 'p4']
const petalDist = (room) => {                             // 카메라에서 그 방 중심까지의 수평 거리(PoseProbe가 매 프레임 적는 값)
  const p = typeof window !== 'undefined' ? window.__ethicaPose : null
  if (!p) return Infinity
  const a = RAD_ANG0 + P_ROOM[room] * Math.PI / 2
  return Math.hypot(p.x - RAD_R * Math.cos(a), p.z - RAD_R * Math.sin(a))
}
function useEventMode(room, title, names, init, handle) {
  const [mode, setMode] = useState(init)
  useEffect(() => {
    if (!(import.meta.env && import.meta.env.DEV) || typeof document === 'undefined') return
    const order = Object.keys(names)
    const tip = document.createElement('div')
    tip.style.cssText = 'position:fixed;left:50%;bottom:54px;transform:translateX(-50%);z-index:9;background:rgba(20,20,18,.86);color:#eee;font:12px monospace;padding:6px 12px;border-radius:6px;display:none'
    document.body.appendChild(tip)
    let timer = 0
    const show = (m) => { tip.textContent = title + ': ' + names[m] + '  (P 키로 바꿈)'; tip.style.display = 'block'; clearTimeout(timer); timer = setTimeout(() => { tip.style.display = 'none' }, 2600) }
    const set = (m) => { if (!names[m]) return 'unknown'; setMode(m); show(m); return m }
    const mine = () => { const d = petalDist(room); return CAND_ROOMS.every((r) => r === room || petalDist(r) >= d) }
    const key = (ev) => { if (ev.code === 'KeyP' && !ev.repeat && mine()) setMode((m) => { const nx = order[(order.indexOf(m) + 1) % order.length]; show(nx); return nx }) }
    addEventListener('keydown', key); window[handle] = set  // 촬영 도구용 손잡이(개발 서버 전용)
    return () => { removeEventListener('keydown', key); clearTimeout(timer); tip.remove(); delete window[handle] }
  }, [room, title, names, handle])                          // 넷 다 모듈 상수 — 한 번만 건다
  return mode
}
const P1_NAMES = { swells: '미분리 융기 4(현행)', folds: '일어서는 바닥 — 접혀 솟은 판 넷(★249 후보)' }
function P1Event() {
  const mode = useEventMode('p1', '1p1 방', P1_NAMES, P1_MODE, '__ethP1')
  return mode === 'folds' ? <P1Folds /> : <P1Swells />
}
const P2_NAMES = { backs: '등 돌린 두 처마(★247 채택)', shear: '전단 천장(구판 · 보존)' }
function P2Event() {
  const mode = useEventMode('p2', '1p2 방', P2_NAMES, P2_MODE, '__ethP2')
  return mode === 'backs' ? <P2Backs /> : <P2ShearCeilings />
}

// ── 1p3(SW) 천장 인발 4기: 근접 출발 → 발산, 한 쌍만 스침(★재작업 ㉙) ──
//  재질 = 셸 동일("같은 점토에서 뽑힘"이 직독 — 이질성은 재질이 아니라 형태 어휘가 담당).
function P3CeilingPulls() {
  const { geos } = useMemo(() => buildP3Pulls(), [])
  return (
    <group rotation-y={P3_AZ}>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g}><meshStandardMaterial {...MAT_SHELL} side={THREE.DoubleSide} /></mesh>
      ))}
    </group>
  )
}

// ── 1p4(SE) 구판 — 무어 군집(★㉜): 관통 = 속성 · 기욺 = 변용 ── ⏸보존계(★248 채택 뒤 · `P4_MODE='moore'` 또는 개발 서버 P 키)
//  재질 = 셸(바닥 융기로 오독 방지 — 바닥 어휘는 1p1 소유). 크기 = P4_SCALE.
function P4Moore() {
  const { geos } = useMemo(() => buildP4A(), [])
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g}><meshStandardMaterial {...MAT_SHELL} /></mesh>
      ))}
    </group>
  )
}

// ── ★248 1p4 '뚫린 틀 셋 · 막힌 판 넷'(2026.12.26 · 현도 채택): 같은 윤곽(1 : 4 : 9) 일곱이 서 있다 — 셋은 속이 빈 틀, 넷은 속이 찬 판. 문에서 멀수록 제 면 안에서 더 기운다 ──
//  독해(★㉜)는 그대로 — 관통 = 속성 · 기욺 = 변용. 설계·근거 = constants ★248 블록 · 기하 = radialEventsGeometry `buildP4Frames`. 재질 = 셸(현행과 같은 매체) · 직각 몸이라 면마다 법선이 선다.
function P4Frames() {
  const { geos } = useMemo(() => buildP4Frames(), [])
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} userData={{ walkable: false }}><meshStandardMaterial {...MAT_SHELL} /></mesh>
      ))}
    </group>
  )
}
const P4_NAMES = { frames: '뚫린 틀 셋 · 막힌 판 넷(★248 채택)', moore: '무어 군집(구판 · 보존)' }
function P4Event() {
  const mode = useEventMode('p4', '1p4 방', P4_NAMES, P4_MODE, '__ethP4')
  return mode === 'frames' ? <P4Frames /> : <P4Moore />
}

// ── 조립: 사건 4종 + 비석 4기(⛔P_STELE_ON=false로 소등 — 2026.08.05 현도) ──
//  비석: 전 방 로컬 +x 벽 앞·허브 문(−x) 정면·어휘 4방 동일(PropStele 무수정 재사용 —
//  글자 페이드는 월드좌표라 회전 그룹 안에서도 정상). NE만 볼록 바닥 위 base 보정(살짝 매몰).
//  ⚠소등해도 p1Lift 계산은 남긴다 — 복귀 시 P1 노브 변경분을 자동 추종해야 하고, 값 자체는 사건 기하다.
export function RadialEvents() {
  const p1Lift = P1_ON ? p1HeightAt(P_ST_X, 0) - 0.08 : 0
  return (
    <group>
      {P1_ON && <PetalFrame k={P_ROOM.p1}><P1Event /></PetalFrame>}
      {P2_ON && <PetalFrame k={P_ROOM.p2}><P2Event /></PetalFrame>}
      {P3_ON && <PetalFrame k={P_ROOM.p3}><P3CeilingPulls /></PetalFrame>}
      {P4_ON && <PetalFrame k={P_ROOM.p4}><P4Event /></PetalFrame>}
      {P_STELE_ON && [['1p1', P_ROOM.p1, p1Lift], ['1p2', P_ROOM.p2, 0], ['1p3', P_ROOM.p3, 0], ['1p4', P_ROOM.p4, 0]].map(([id, k, lift]) => (
        <PetalFrame key={id} k={k}>
          <PropStele id={id} x={P_ST_X} z={0} faceY={P_FLOOR_TOP + lift} near={P_ST_NEAR} far={P_ST_FAR} />
        </PetalFrame>
      ))}
    </group>
  )
}
