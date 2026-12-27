// ribMood.js — ★245 리브 분위기 **후보**(2026.12.26 · 현도 레퍼런스 3장 "이런 분위기를 내줘") · 개발 서버 전용
//  ⚠후보다 — 기본 화면은 한 픽셀도 안 바뀐다(프리셋을 켜기 전에는 셰이더 원문에 손대지 않는다 — 아래 MOOD_KEY · 실화면 0픽셀 차 확인 · 배포 빌드에서는 실행되지 않는다). 채택·값 = 현도 판정.
//  생각: 레퍼런스 셋의 공통점은 "덩어리는 어둡고 빛은 틈·구멍 너머에서 온다"이다. 지금 화면은 그 반대(리브 전체가 밝고 틈이 회청색).
//   → 리브의 **형태·재질(PAL_RIB)은 그대로** 두고 리브가 받는 **빛**만 바꾼다(LOCKED "재질 동일 · 72기 동일" 무접촉).
//   ① 너머의 빛: 돔 바깥을 향한 면이 받고 옆구리로 감겨 든다 → 안에서 보면 리브 가장자리가 빛나고 가운데가 어둡다(역광 기둥).
//   ② 위에서 내려오는 빛: 축을 향한 면이 받는다 · 위로 갈수록 밝다(목 = 빛 구멍으로 수렴하는 어두운 통).
//   ③ 렌즈 빛: 렌즈 높이 둘레를 은은하게.
//   ④ 바깥 리브는 기존 고리에서 멀어질수록 빛 속으로 물러난다(고리마다 한 단계씩 옅어진다 — 시점과 무관한 명도 계단).
//   ⑤ 대기: 적도 둘레의 빛 안개 띠 · 끝(개구)의 빛 번짐 · 너머의 밝기 띠(틈의 빛이 위로 갈수록 어둠에 묻히고 끝에서 다시 밝다).
//   ⑥ 무대(테라스)는 렌즈가 보이는 자리에서 카메라 노출을 낮춘다(RibMood.jsx) — 리브·렌즈 밝기는 노출과 무관하게 보정한다.
//  적용 범위 = 리브 **바깥면** 중 열린 돔 공기에 닿는 곳만. 관 속(여정) · 안벽 · 리브가 지나는 실내(홀·프리즈 방 · 회랑 · 등불 방)는 기존 빛 그대로.
//  이 모듈 = 상태(유니폼 한 벌 · 프리셋) + GLSL. 장면 쪽 집행(배경·안개·렌즈·바깥 리브 배치)은 RibMood.jsx.
//  ★246(2026.12.26 현도 "A로 가자" + 개선 셋) — 전부 A 위에 얹는 **스위치**다(끄면 12.26 오전의 A 그대로):
//   ⑦ 위 끝: 리브 끝이 "잘린 것처럼" 보였다(실측: 끝 y960이 테라스에서 730 위 — 안개가 약 40 %밖에 못 덮는다 · 틈은 어둡고 구멍은 흰색이라 톱니 윤곽).
//      → 목의 곧은 구간(y > 640 · 72기와 바깥 고리 전부 수직)을 **정점 셰이더에서 위로 늘린다**(삼각형 수 불변) + 통 안의 **빛 안개**(높이에 따라 짙어진다 · 시선 적분)
//        = 리브와 틈이 같은 양만큼 빛에 잠긴다 → 끝이 보이기 전에 전부 빛이다.
//   ⑧ 아래: 거울 절반의 어깨 꺾임이 내려다보면 지저분했다 → 아래 절반만 **곧게**(또는 아주 완만하게) 펴서 빛 안개 속으로 내린다. 정점 셰이더가 관을 **펴서 다시 세운다**
//        (자오면에서 옛 중심선의 가장 가까운 점 → 새 중심선의 같은 깊이 · 법선 틀 회전) — 관 단면(반경 6)·굵기·72기 동일은 그대로. y ≥ 0은 한 정점도 안 움직인다.
//      ⚠이것은 §1 ★87(닫힌 방추 캡슐 · 거울)의 **아래 절반 모양을 바꾸는 후보**다 — 채택은 현도 선언, 그 뒤에 기하 정본(곡선·검사의 대칭 가정)을 고친다.
//   ⑨ 렌즈: moodLens.js.
import * as THREE from 'three'
import { H, R_BASE, R_TOP, KNEE, WIDTH, SHELL_RIB_R, MERIDIANS, LENS_Y, CL_R, RM10_PHI, RM10_RHO, RM10_WALL_T, RM10_ROOF_Y, RM10_FLOOR_Y,
  RIB_DEST_PHI, RIB_XFER_ON, CELLA_X1, CELLA_T, CELLA_ZHW, COR_CX, COR_R, RND_EXPOSURE, ceilY } from './constants.js'

export const MOOD_DEV = !!(import.meta.env && import.meta.env.DEV)

//  유니폼 한 벌(모든 리브 재질이 같은 객체를 문다 — 재질 동일) · uMoodOuter만 재질별(바깥 리브 = 1)
export const MOOD_U = {
  uMood:       { value: 0 },                         // 0 = 끔(기존 빛) ~ 1
  uMoodBeyond: { value: new THREE.Color('#ffffff') }, // 너머 빛 색(선형)
  uMoodK1:     { value: new THREE.Vector4(0.03, 0.55, 1.6, 0.35) },  // x 바닥광 · y 감기는 폭 · z 감쇠 지수 · w 가장자리 빛(시선 의존)
  uMoodK2:     { value: new THREE.Vector4(1.5, 0.5, 0.25, 0.7) },    // x 너머 빛 · y 위 빛 · z 렌즈 빛 · w 아래 어둠
  uMoodK3:     { value: new THREE.Vector4(110, 0.9, 0.05, 0.0) },    // x 고리 물러남 길이 · y 물러남 상한 · z 결 · w 켜
  uMoodK4:     { value: new THREE.Vector4(0, 0, 1.6, 0) },           // x 한쪽 빛 방위(rad) · y 한쪽 빛 세기 · z 틈 열림 지수(목으로 갈수록 너머 빛이 준다) · w 물러남 시작 오프셋
  uMoodK5:     { value: new THREE.Vector4(0.5, 80, 270, 500) },      // 빛 안개 띠(적도): x 양 · y 가득 찬 높이(|y| 이하) · z 사라지는 높이 · w 거리 길이
  uMoodK6:     { value: new THREE.Vector4(0.8, 520, 3.0, 0.0) },     // 끝의 빛: x 양 · y 시작 높이(|y|) · z 위 빛 지수(위로 갈수록 밝아지는 가파르기) · w 진단(1 = 가림 판정을 색으로: R 앞면 · G 바깥 향 · B 실내)
  uMoodK7:     { value: new THREE.Vector4(0.05, 0.5, 0.0, 0.0) },    // x 빛 띠 둘레의 은은한 밝음(아래가 밝고 위가 어둡다) · y 큰 얼룩(콘크리트 타설 자국) 세기(결의 배수) · ★246 z 위 '끝의 빛'(K6) 끄기(0~1) · w 아래 끄기 — 빛 안개가 대신한다
  uMoodWarm:   { value: new THREE.Color('#fff4e6') },                // 안쪽 빛(위·렌즈·바닥광)의 색 — 너머 빛보다 따뜻하게(선형)
  uMoodSky:    { value: new THREE.Vector4(0.0, 290, 560, 600) },     // 너머의 밝기 띠: x 양(0 = 어디나 같은 밝기) · y~z 이 높이부터 어두워진다 · w 재는 반경(시선이 이 원통을 벗어나는 높이로 판단)
  uMoodSky2:   { value: new THREE.Vector4(1300, 2400, 0, 0) },       // x~y 이 높이부터 다시 밝아진다(끝의 빛 구멍) · ★246 z 위쪽 '다시 밝아지는 높이'의 배율 − 1 · w 아래쪽 어둠 덜기(0 = 그대로 ~ 1 = 아래 틈은 끝까지 밝다 — 아래를 곧게 펴면 틈이 끝까지 열려 있다)
  uMoodDimOut: { value: new THREE.Vector3(0.2, 0.19, 0.18) },        // 어두운 쪽 색(출력 색공간 — 안개색 유니폼과 같은 공간)
  uMoodLens:   { value: new THREE.Vector4(1.0, 1.0, 0.5, 2.0) },     // 렌즈: x 면 밝기(받는 빛 — 노출 보정 뒤 배율) · y 발광 배율 · z 스치는 면 불투명 가중 · w 위·아래를 향한 면에 실리는 빛
  uMoodGeo:    { value: new THREE.Vector4(1.0, 640, 0.0, 1.0) },     // ★246 x 위 늘림 배율(1 = 그대로) · y 위 늘림 시작 높이(여기 위는 72기·바깥 고리 전부 수직) · z 아래 모양(0 = 거울 그대로 · 1 = 새 윤곽) · w 아래 늘림 배율
  uMoodLow:    { value: new THREE.Vector4(0.0, 200, 900, 640) },     // ★246 아래 새 윤곽: x 안으로 드는 양(0 = 곧게) · y~z 이 깊이 사이에서 든다(그 밖은 수직) / w 아래 늘림 시작 깊이(여기 아래는 수직이어야 한다)
  uMoodVeilT:  { value: new THREE.Vector4(0.0, 1500, 500, 178) },    // ★246 위 통의 빛 안개: x 짙기(기준 높이에서 길이당 · 0 = 없음) · y 기준 높이 · z 짙어지는 길이(e배) · w 통 반경
  uMoodVeilB:  { value: new THREE.Vector4(0.0, 1500, 500, 300) },    // ★246 아래 통의 빛 안개(깊이로 잰다)
  uMoodStage:  { value: new THREE.Vector4(1.0, 150, 1.0, 0.0) },    // 테라스(무대) 전용 손잡이 — **무변 값으로 둔다**(아래 프리셋 주석): x 밝기 배율 · y 빛 웅덩이 반경(축 기준) · z 웅덩이 밖 바닥값(배율의 몫) · w 스치는 각 반사(너머 빛)
}

const f = (x) => Number(x).toFixed(6)
const XPHI = RIB_XFER_ON ? RIB_DEST_PHI : 0
const LAMP_AZ = RM10_PHI + XPHI                      // 등불 방 축 방위(월드 — 상부 여정 그룹 회전 포함)
const CEIL_K = (ceilY(300) - ceilY(200)) / 100, CEIL_B = ceilY(0)   // 드럼 빗면 천장 = 일차식(상수에서 유도)

/** 너머의 밝기 띠 — 시선이 반경 w 원통을 벗어나는 높이 |y|로 정한다: 틈이 열린 적도 둘레는 밝고, 목 구간은 어둡고, 끝(개구)은 다시 밝다.
 *  레퍼런스 ③(틈의 빛이 위로 갈수록 가늘어져 어둠에 묻힌다)·②(어두운 통 끝의 빛 구멍). 리브 안개와 배경 구가 같은 함수를 쓴다(멀어진 리브는 그 뒤의 하늘에 녹는다). */
export const MOOD_SKY_FN = `
float ethMoodSkyDim(vec3 ro, vec3 rd) {
  float a = dot(rd.xz, rd.xz), yq;
  if (a < 1e-5) yq = rd.y * 1e6;
  else { float b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - uMoodSky.w * uMoodSky.w; yq = ro.y + rd.y * (-b + sqrt(max(b * b - a * c, 0.0))) / a; }
  float ay = abs(yq), k2 = 1.0 + (yq > 0.0 ? uMoodSky2.z : 0.0);
  float dm = smoothstep(uMoodSky.y, uMoodSky.z, ay) * (1.0 - smoothstep(uMoodSky2.x * k2, uMoodSky2.y * k2, ay));
  return yq > 0.0 ? dm : dm * (1.0 - uMoodSky2.w);
}
`
/** ★246 통 안에 고인 빛 안개 — 높이(아래 통은 깊이)에 따라 e배씩 짙어진다. 시선이 통(반경 w 원통) 안을 지나는 구간의 광학 두께를 닫힌 식으로 적분 → 1 − e^(−τ).
 *  **시선만의 함수**라 리브 조각과 그 옆 틈(배경 구)이 같은 값을 받는다 = 위로 갈수록 리브와 틈의 대비가 함께 사라진다(끝·윤곽이 생길 자리가 없다).
 *  기준 높이보다 2.5 길이 아래로는 0(무대·적도 둘레의 기존 화면을 안 건드린다). 리브 셰이더 · 배경 구 · 렌즈 후보가 같은 함수를 쓴다. */
export const MOOD_VEIL_FN = `
float ethMoodTau1(vec3 ro, vec3 rd, float tEnd, vec4 V, float sg) {
  if (V.x <= 0.0) return 0.0;
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - V.w * V.w, t0 = 0.0, t1 = tEnd;
  if (a > 1e-7) { float h = b * b - a * c; if (h <= 0.0) return 0.0; h = sqrt(h); t0 = max(t0, (-b - h) / a); t1 = min(t1, (-b + h) / a); }
  else if (c > 0.0) return 0.0;
  float y0 = sg * ro.y, dy = sg * rd.y, yc = V.y - 2.5 * V.z, yt = V.y + 10.0 * V.z;   // yc 아래 = 안개 없음 · yt 위 = 이미 불투명(지수가 넘치지 않게 구간을 자른다)
  if (abs(dy) > 1e-5) { float tc = (yc - y0) / dy, tt = (yt - y0) / dy;
    if (dy > 0.0) { t0 = max(t0, tc); if (t1 > tt) { if (tt <= t0) return 1e3; t1 = tt; } }
    else { t1 = min(t1, tc); if (t0 < tt) { if (tt >= t1) return 1e3; t0 = tt; } } }
  else if (y0 < yc) return 0.0;
  if (t1 <= t0) return 0.0;
  float e0 = exp((y0 + t0 * dy - V.y) / V.z), e1 = exp((y0 + t1 * dy - V.y) / V.z);
  float I = abs(dy) > 1e-4 ? V.z * (e1 - e0) / dy : e0 * (t1 - t0);
  return V.x * max(I - 0.0820850 * (t1 - t0), 0.0);
}
float ethMoodVeil(vec3 ro, vec3 rd, float tEnd) { return 1.0 - exp(-(ethMoodTau1(ro, rd, tEnd, uMoodVeilT, 1.0) + ethMoodTau1(ro, rd, tEnd, uMoodVeilB, -1.0))); }
`
/** ★246 정점 선언부 — 아래 절반을 펴는 사상(자오면 2D). xs = (축에서의 수평 거리 · 적도에서 아래로 잰 깊이), nq = 법선의 같은 두 성분, rg = 고리 모양(1−a · ΔK · w−1 — 기존 72기 = 0).
 *  옛 중심선(거울 윤곽 r(t))에서 가장 가까운 점 t를 뉴턴 5회로 찾고(곡률 반경 ≥ 28 > 관 반경 6이라 해가 하나다 — check_mood가 문다), 그 점의 법선 틀에서 본 어긋남을 새 중심선 X(t)의 틀로 옮긴다. */
export const MOOD_VERT_PARS = `
uniform float uMood; uniform vec4 uMoodGeo; uniform vec4 uMoodLow;
#ifdef ETH_MOOD_OUTER
attribute vec3 aEthRing;
#endif
void ethMoodLower(inout vec2 xs, inout vec2 nq, vec3 rg) {
  float dA = ${f((R_BASE - R_TOP) * 0.5)} * (1.0 - rg.x), Kk = ${f(KNEE * H)} + rg.y, Ww = ${f(WIDTH * H)} * (1.0 + rg.z);
  float t = xs.y, th, se, r, d1, d2;
  if (abs(t - Kk) < 7.0 * Ww + 8.0) for (int i = 0; i < 5; i++) {   // 어깨 띠 밖은 옛 중심선이 수직(기울기 < 1e-4) → 가장 가까운 점 = 같은 깊이
    th = tanh((t - Kk) / Ww); se = 1.0 - th * th; r = ${f(R_BASE)} - dA * (1.0 + th); d1 = -dA * se / Ww; d2 = 2.0 * dA * se * th / (Ww * Ww);
    t -= ((r - xs.x) * d1 + (t - xs.y)) / max(d1 * d1 + (r - xs.x) * d2 + 1.0, 0.25);
  }
  th = tanh((t - Kk) / Ww); se = 1.0 - th * th; r = ${f(R_BASE)} - dA * (1.0 + th); d1 = -dA * se / Ww;
  float il = inversesqrt(1.0 + d1 * d1); vec2 N0 = vec2(1.0, -d1) * il, T0 = vec2(d1, 1.0) * il, o = xs - vec2(r, t);
  float gx = clamp((t - uMoodLow.y) / (uMoodLow.z - uMoodLow.y), 0.0, 1.0);                      // 새 윤곽: 깊이 y~z 사이에서만 안으로 든다(5차 — 양 끝에서 기울기·곡률 0 → 그 밖은 정확히 수직)
  float X = ${f(R_BASE)} - dA * (1.0 + tanh(-Kk / Ww)) - uMoodLow.x * gx * gx * gx * (gx * (gx * 6.0 - 15.0) + 10.0), X1 = -uMoodLow.x * 30.0 * gx * gx * (gx - 1.0) * (gx - 1.0) / (uMoodLow.z - uMoodLow.y);
  float il2 = inversesqrt(1.0 + X1 * X1); vec2 N1 = vec2(1.0, -X1) * il2, T1 = vec2(X1, 1.0) * il2;
  xs = vec2(X, t) + dot(o, N0) * N1 + dot(o, T0) * T1;
  nq = dot(nq, N0) * N1 + dot(nq, T0) * T1;
}
`
/** ★246 project_vertex 뒤에 붙는다 — 변형 대상 정점(y < 0 또는 y > 늘림 시작)만 다시 투영한다. 그 밖(0 ≤ y ≤ 640 = 여정 전 구간)은 three의 원래 경로 그대로 = 비트 동일. */
export const MOOD_VERT_BODY = `
  if (uMood > 0.0) {
    vec3 ethW = vEthW;
    bool ethLo = ethW.y < 0.0 && (uMoodGeo.z > 0.5 || uMoodGeo.w > 1.0), ethHi = ethW.y > uMoodGeo.y && uMoodGeo.x > 1.0;
    if (ethLo || ethHi) {
      vec3 ethNw = inverseTransformDirection(vNormal, viewMatrix), ethRg = vec3(0.0);
      vec2 ethO = vec2(0.0), ethE;
      #if defined( ETH_MOOD_OUTER ) && defined( USE_INSTANCING )
        mat4 ethM = modelMatrix * instanceMatrix; ethE = normalize(ethM[0].xz); ethO = ethM[3].xz; ethRg = aEthRing;
      #else
        float ethA = floor(atan(ethW.z, ethW.x) / ${f(2 * Math.PI / MERIDIANS)} + 0.5) * ${f(2 * Math.PI / MERIDIANS)}; ethE = vec2(cos(ethA), sin(ethA));
      #endif
      vec2 ethP = vec2(-ethE.y, ethE.x), ethD = ethW.xz - ethO;
      float ethZ = dot(ethD, ethP), ethNz = dot(ethNw.xz, ethP);
      vec2 ethXS = vec2(dot(ethD, ethE), -ethW.y), ethNq = vec2(dot(ethNw.xz, ethE), -ethNw.y);
      if (ethLo) {
        if (uMoodGeo.z > 0.5) ethMoodLower(ethXS, ethNq, ethRg);
        if (ethXS.y > uMoodLow.w && uMoodGeo.w > 1.0) { ethXS.y = uMoodLow.w + (ethXS.y - uMoodLow.w) * uMoodGeo.w; ethNq.y /= uMoodGeo.w; }
      } else { ethXS.y = -(uMoodGeo.y + (ethW.y - uMoodGeo.y) * uMoodGeo.x); ethNq.y /= uMoodGeo.x; }
      ethW = vec3(ethO.x + ethE.x * ethXS.x + ethP.x * ethZ, -ethXS.y, ethO.y + ethE.y * ethXS.x + ethP.y * ethZ);
      ethNw = normalize(vec3(ethE.x * ethNq.x + ethP.x * ethNz, -ethNq.y, ethE.y * ethNq.x + ethP.y * ethNz));
      vEthW = ethW; vEthWY = ethW.y;
      mvPosition = viewMatrix * vec4(ethW, 1.0); gl_Position = projectionMatrix * mvPosition;
      vNormal = normalize((viewMatrix * vec4(ethNw, 0.0)).xyz);
    }
  }
`
/** ★254 시야 컬링용 — **지금 유니폼에서** 위 정점 셰이더(MOOD_VERT_BODY)가 정점을 옮기는 범위. ⚠셰이더의 옮김을 고치면 여기도 고친다(outerCull.displacedBox가 이 값으로 상자를 넓힌다 — 좁으면 화면 가장자리에서 리브가 빠진다).
 *   hi: 높이 y 위는 y + (높이 − y)·s 로(수평 그대로) · lo: 높이 0 아래 — fold면 수평 위치가 새 윤곽으로(중심선 ≤ R_BASE → 겉 ≤ R_BASE + 관 반경) · 깊이 w 아래는 s배로 늘어난다. 옮김이 없으면 null. */
export function moodCullDisp() {
  if (!MOOD_DEV || !(MOOD_U.uMood.value > 0)) return null
  const g = MOOD_U.uMoodGeo.value, l = MOOD_U.uMoodLow.value
  const hi = g.x > 1 ? { y: g.y, s: g.x } : null, lo = (g.z > 0.5 || g.w > 1) ? { fold: g.z > 0.5, w: l.w, s: Math.max(1, g.w), rMax: R_BASE + SHELL_RIB_R } : null
  return hi || lo ? { hi, lo, key: [g.x, g.y, g.z, g.w, l.x, l.y, l.z, l.w].join(',') } : null
}

/** 프래그먼트 선언부 — ribTintOBC가 넣은 `varying vec3 vEthW`·`ethInCloister()` 뒤에 붙는다 */
export const MOOD_PARS = `
uniform float uMood; uniform float uMoodOuter; uniform vec3 uMoodBeyond;
uniform vec4 uMoodK1; uniform vec4 uMoodK2; uniform vec4 uMoodK3; uniform vec4 uMoodK4; uniform vec4 uMoodK5; uniform vec4 uMoodK6; uniform vec4 uMoodK7; uniform vec3 uMoodWarm;
uniform vec4 uMoodSky; uniform vec4 uMoodSky2; uniform vec3 uMoodDimOut;
uniform vec4 uMoodGeo; uniform vec4 uMoodLow; uniform vec4 uMoodVeilT; uniform vec4 uMoodVeilB;
${MOOD_SKY_FN}
${MOOD_VEIL_FN}
//  ★246 늘리기 전의 높이(빛의 높이 기울기는 늘리기 전 높이로 잰다 — 늘려도 밝기 분포가 따라 늘어난다)
float ethMoodYu(float y) {
  if (y > uMoodGeo.y) return uMoodGeo.y + (y - uMoodGeo.y) / max(uMoodGeo.x, 1.0);
  if (-y > uMoodLow.w) return -(uMoodLow.w + (-y - uMoodLow.w) / max(uMoodGeo.w, 1.0));
  return y;
}
//  리브 중심선의 반경(기존 72기 · 월드 높이) — 위 = 정본 식(늘린 구간은 수직이라 값이 같다) · 아래 = 거울 또는 ★246 새 윤곽
float ethMoodRibR(float y) {
  if (y < 0.0 && uMoodGeo.z > 0.5) { float gx = clamp((-ethMoodYu(y) - uMoodLow.y) / (uMoodLow.z - uMoodLow.y), 0.0, 1.0);
    return ${f(R_BASE)} - uMoodLow.x * gx * gx * gx * (gx * (gx * 6.0 - 15.0) + 10.0); }
  return ${f(R_TOP)} + ${f((R_BASE - R_TOP) * 0.5)} * (1.0 - tanh((abs(y) / ${f(H)} - ${f(KNEE)}) / ${f(WIDTH)}));
}
float ethMoodHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ethMoodNoise(vec3 x) { vec3 i = floor(x), w = fract(x); w = w * w * (3.0 - 2.0 * w);
  return mix(mix(mix(ethMoodHash(i), ethMoodHash(i + vec3(1,0,0)), w.x), mix(ethMoodHash(i + vec3(0,1,0)), ethMoodHash(i + vec3(1,1,0)), w.x), w.y),
             mix(mix(ethMoodHash(i + vec3(0,0,1)), ethMoodHash(i + vec3(1,0,1)), w.x), mix(ethMoodHash(i + vec3(0,1,1)), ethMoodHash(i + vec3(1,1,1)), w.x), w.y), w.z); }
//  리브가 지나는 실내(기존 빛 유지): 회랑 부피 · 홀/셀라/프리즈 블록(드럼 빗면 천장 아래) · 등불 방 원통
bool ethMoodIndoor(vec3 P) {
  if (ethInCloister(P) > 0.5) return true;
  if (P.x > ${f(COR_CX - COR_R)} && P.x < ${f(CELLA_X1 + CELLA_T + 0.5)} && abs(P.z) < ${f(CELLA_ZHW + CELLA_T + 0.5)} && P.y > 0.0 && P.y < ${f(CEIL_B)} + ${f(CEIL_K)} * P.x + 0.5) return true;
  vec2 q = P.xz - vec2(${f(CL_R * Math.cos(LAMP_AZ))}, ${f(CL_R * Math.sin(LAMP_AZ))});
  if (dot(q, q) < ${f((RM10_RHO + RM10_WALL_T + 0.6) ** 2)} && P.y > ${f(RM10_FLOOR_Y - 12)} && P.y < ${f(RM10_ROOF_Y + 0.5)}) return true;
  return false;
}
//  이 조각이 "열린 공기에 닿는 리브 바깥면"인가 — Ng = 뒤집지 않은 기하 법선(월드)
float ethMoodMask(vec3 P, vec3 Ng) {
  if (uMoodOuter > 0.5) return 1.0;
  if (!gl_FrontFacing) return 0.0;
  float rc = ethMoodRibR(P.y), a0 = floor(atan(P.z, P.x) / ${f(2 * Math.PI / MERIDIANS)} + 0.5) * ${f(2 * Math.PI / MERIDIANS)};
  vec2 e = vec2(cos(a0), sin(a0)), d = P.xz - rc * e;
  float th = tanh((abs(P.y) / ${f(H)} - ${f(KNEE)}) / ${f(WIDTH)}), sl = ${f((R_BASE - R_TOP) * 0.5 / (WIDTH * H))} * (1.0 - th * th);
  if (P.y < 0.0 && uMoodGeo.z > 0.5) sl = 0.0;   // ★246 아래 새 윤곽은 수직에 가깝다(기울기 ≤ 0.19 → 거리 오차 2 % 안)
  float dist = length(vec2(dot(d, e) * inversesqrt(1.0 + sl * sl), dot(d, vec2(-e.y, e.x))));   // 기운 구간은 cos만큼 준다(규율 50)
  if (dist < ${f(SHELL_RIB_R - 1.2)}) return 0.0;      // 관 속(계단·기둥)
  if (dot(Ng.xz, d) <= 0.02) return 0.0;               // 안벽 · 수평 캡
  if (ethMoodIndoor(P)) return 0.0;
  return 1.0;
}
vec3 ethMoodLight(vec3 P, vec3 N, vec3 V, vec3 alb) {
  float rho = length(P.xz); vec2 er = P.xz / max(rho, 1e-3);
  float nr = dot(N.xz, er);                                                     // +1 바깥 향 · −1 축 향
  float open = clamp(1.0 - ${f(MERIDIANS * 2 * SHELL_RIB_R / (2 * Math.PI))} / ethMoodRibR(P.y), 0.0, 1.0);   // 틈 열림(원통부 0.52 · 목 0.18)
  float ok = pow(open / 0.52, uMoodK4.z);
  //  결·켜(알베도) — 멀리서는 사라지게
  float px = length(fwidth(P));
  alb *= 1.0 + uMoodK3.z * ((ethMoodNoise(P * 0.33) - 0.5) * 2.0 * clamp(1.0 - px * 0.5, 0.0, 1.0) + (ethMoodNoise(P * 1.7) - 0.5) * clamp(1.0 - px * 2.6, 0.0, 1.0)
    + uMoodK7.y * (ethMoodNoise(P * vec3(0.09, 0.035, 0.09)) - 0.5) * 2.0);   // 큰 얼룩은 세로로 길다(타설·물자국)
  float bt = fract(P.y / ${f(2 * SHELL_RIB_R)}), line = smoothstep(0.0, 0.03, bt) * smoothstep(1.0, 0.97, bt);
  alb *= mix(1.0, mix(1.0 - uMoodK3.w, 1.0, line), clamp(1.0 - px * 1.4, 0.0, 1.0));
  //  ① 너머의 빛 — 바깥 향 면 + 옆구리로 감김
  float wb = pow(clamp((nr + uMoodK1.y) / (1.0 + uMoodK1.y), 0.0, 1.0), uMoodK1.z);
  //  한쪽 빛(선택): 방위 uMoodK4.x 쪽 너머가 더 밝다
  vec2 ld = vec2(cos(uMoodK4.x), sin(uMoodK4.x));
  float side = pow(clamp(dot(N.xz, ld) * 0.5 + 0.5, 0.0, 1.0), 2.0) * clamp(dot(er, ld) * 0.5 + 0.75, 0.0, 1.0);
  float eB = uMoodK2.x * wb * ok + uMoodK4.y * side * ok;
  //  ② 위에서 내려오는 빛 — 축 향 면 · 위로 갈수록
  float yu = ethMoodYu(P.y), up = smoothstep(${f(KNEE * H)}, ${f(H)}, yu);
  float eT = uMoodK2.y * (0.3 + 0.7 * clamp(-nr, 0.0, 1.0)) * (0.02 + 0.98 * pow(up, uMoodK6.z));
  //  ③ 렌즈 빛
  vec3 Lv = vec3(0.0, ${f(LENS_Y)}, 0.0) - P; float Ld = length(Lv);
  float eL = uMoodK2.z * max(dot(N, Lv / Ld), 0.0) / (1.0 + Ld * Ld / ${f(220 * 220)});
  //  아래로 갈수록 어둠
  float deep = mix(1.0, smoothstep(${f(-0.75 * H)}, ${f(0.15 * H)}, yu), uMoodK2.w);
  float eBelt = uMoodK7.x * (1.0 - smoothstep(uMoodK5.y, uMoodK5.z + 60.0, abs(P.y)));   // 빛 띠 둘레는 은은히 밝다
  vec3 col = alb * ((uMoodK1.x + eT + eL) * deep * uMoodWarm + (eB + eBelt) * uMoodBeyond);
  //  가장자리 빛(스치는 각에서 너머의 빛이 번진다)
  col += uMoodBeyond * uMoodK1.w * pow(1.0 - abs(dot(N, V)), 3.0) * ok * alb;
  return col;
}
`
/** opaque_fragment 직전에 넣는 본문 — outgoingLight를 분위기 빛으로 바꾼다(노출 보정: 리브 밝기는 카메라 노출과 무관하게) */
export const MOOD_BODY = `
  float ethMoodM = 0.0;
  if (uMood > 0.0) {
    vec3 ethNg = inverseTransformDirection(normalize(vNormal), viewMatrix);
    ethMoodM = uMood * ethMoodMask(vEthW, ethNg);
    if (uMoodK6.w > 0.5) {   // 진단: R 앞면 · G 법선이 관 바깥 향 · B 실내 판정
      float ethRc = ethMoodRibR(vEthW.y), ethA0 = floor(atan(vEthW.z, vEthW.x) / ${f(2 * Math.PI / MERIDIANS)} + 0.5) * ${f(2 * Math.PI / MERIDIANS)};
      vec2 ethD = vEthW.xz - ethRc * vec2(cos(ethA0), sin(ethA0));
      outgoingLight = vec3(gl_FrontFacing ? 1.0 : 0.0, dot(ethNg.xz, ethD) > 0.02 ? 1.0 : 0.0, ethMoodIndoor(vEthW) ? 1.0 : 0.0); ethMoodM = 0.0;
    } else
    if (ethMoodM > 0.0) {
      vec3 ethN = inverseTransformDirection(normal, viewMatrix);
      vec3 ethL = ethMoodLight(vEthW, ethN, normalize(cameraPosition - vEthW), diffuseColor.rgb);
      outgoingLight = mix(outgoingLight, ethL * (${f(RND_EXPOSURE)} / toneMappingExposure), ethMoodM);   // 리브 밝기는 카메라 노출과 무관하게(노출은 무대 쪽만 낮춘다)
    }
  }
`
/** fog_fragment 자리에 통째로 들어간다 — 표준 안개 + (분위기) 안개가 녹아드는 색 = 그 방향의 하늘 · 바깥 리브의 물러남 · 빛 안개 띠 · 끝의 빛.
 *  uMood 0 또는 가림(실내 리브 조각)이면 표준 안개와 같은 식이다. */
export const MOOD_FOG = `
  #ifdef USE_FOG
  {
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    #else
      float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    vec3 ethFogC = fogColor;
    if (uMood > 0.0 && ethMoodM > 0.0) {
      ethFogC = mix(fogColor, uMoodDimOut, ethMoodM * uMoodSky.x * ethMoodSkyDim(cameraPosition, normalize(vEthW - cameraPosition)));
      if (uMoodGeo.x > 1.0 || uMoodGeo.w > 1.0) {   // ★246 늘린 구간의 안개는 늘리기 전 거리로 잰다(늘린다고 안개가 먼저 지우지 않게 — 끝을 지우는 일은 빛 안개가 맡는다)
        vec3 ethDw = vEthW - cameraPosition; float ethDu = ethMoodYu(vEthW.y) - ethMoodYu(cameraPosition.y);
        float ethFd = vFogDepth * sqrt((dot(ethDw.xz, ethDw.xz) + ethDu * ethDu) / max(dot(ethDw, ethDw), 1e-6));
        #ifndef FOG_EXP2
          fogFactor = smoothstep( fogNear, fogFar, ethFd );
        #endif
      }
    }
    gl_FragColor.rgb = mix( gl_FragColor.rgb, ethFogC, fogFactor );
    if (uMood > 0.0 && ethMoodM > 0.0) {
      if (uMoodOuter > 0.5) {   // 바깥 리브 — 기존 고리에서 멀어질수록 그 방향의 하늘 속으로 물러난다
        float ethDr = max(length(vEthW.xz) - ethMoodRibR(vEthW.y) - uMoodK4.w, 0.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, ethFogC, uMood * uMoodK3.y * (1.0 - exp(-ethDr / max(uMoodK3.x, 1.0))));
      }
      //  빛 안개 띠 — 틈이 열린 적도 둘레에 빛이 고여 있다(멀수록 · 낮을수록 짙다) · 끝(개구)으로 갈수록 빛에 녹는다(빛 구멍의 가장자리가 번진다)
      float ethHz = uMoodK5.x * (1.0 - smoothstep(uMoodK5.y, uMoodK5.z, abs(vEthW.y))) * (1.0 - exp(-vFogDepth / max(uMoodK5.w, 1.0)));
      ethHz = max(ethHz, uMoodK6.x * (1.0 - (vEthW.y > 0.0 ? uMoodK7.z : uMoodK7.w)) * smoothstep(uMoodK6.y, ${f(H)}, abs(ethMoodYu(vEthW.y))));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ethMoodM * ethHz);
      //  ★246 통 안의 빛 안개 — 카메라에서 이 조각까지의 시선 적분(배경 구와 같은 식)
      vec3 ethVd = vEthW - cameraPosition; float ethVl = max(length(ethVd), 1e-3);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ethMoodM * ethMoodVeil(cameraPosition, ethVd / ethVl, ethVl));
    }
  }
  #endif
`
//  ★프로그램 키 — 분위기 코드는 **이 꼬리표가 붙은 키로 컴파일될 때만** 셰이더에 들어간다(RibMood.jsx가 프리셋을 켠 동안 리브·무대 재질의 키에 붙인다).
//   이유(★245 실측): 베이크 체인(`chain` — Corridor·CloisterLight·ZoneI·LampRoomLight)의 프로그램 키는 `prev`(앞선 패치)가 무엇인지 담지 않아,
//   리브 재질과 리브 아닌 재질이 한 프로그램을 나눠 쓴다(기본 화면 실측: 프로그램 하나를 리브 재질 4 + 그 밖 61이 공유 · 먼저 컴파일된 쪽의 셰이더가 이긴다 — DESIGN §1 규율 58).
//   분위기 코드를 무조건 넣으면 ① 리브 아닌 재질로 새거나 ② 뒤늦게 체인된 리브(여정 5기 · 등불 10기)에서 빠진다 → 전용 키로 가른다.
//   꼬리표 없는 컴파일 = 셰이더 원문에 손대지 않음 = 기본 화면은 ★245 이전과 같은 프로그램.
export const MOOD_KEY = { rib: 'ethMoodRib|', outer: 'ethMoodRib|outer|', stage: 'ethMoodStage|', lens: 'ethMoodLens|' }
/** ribTintOBC 끝에서 부른다(개발 서버에서만) */
export function moodPatch(shader) {
  const key = String(shader.customProgramCacheKey || '')
  if (!key.includes(MOOD_KEY.rib)) return
  const outer = key.includes(MOOD_KEY.outer)
  Object.assign(shader.uniforms, MOOD_U, { uMoodOuter: { value: outer ? 1 : 0 } })
  const fs = shader.fragmentShader, vs = shader.vertexShader
  if (!fs.includes('#include <opaque_fragment>') || !fs.includes('#include <fog_fragment>') || !fs.includes('ethInCloister')) throw new Error('★245: 리브 셰이더 삽입 자리 없음')
  if (!vs.includes('#include <project_vertex>') || !vs.includes('varying vec3 vEthW;')) throw new Error('★246: 리브 정점 셰이더 삽입 자리 없음')
  //  ★246 위 늘림 · 아래 펴기(정점) — 바깥 리브는 인스턴스 로컬(고리 모양 = aEthRing), 기존 72기는 월드 방위 반올림
  shader.vertexShader = (outer ? '#define ETH_MOOD_OUTER\n' : '') + vs.replace('varying vec3 vEthW;', 'varying vec3 vEthW;\n' + MOOD_VERT_PARS).replace('#include <project_vertex>', '#include <project_vertex>\n' + MOOD_VERT_BODY)
  shader.fragmentShader = fs
    .replace('uniform vec3 uEthTintCol;', MOOD_PARS + '\nuniform vec3 uEthTintCol;')
    .replace('#include <opaque_fragment>', MOOD_BODY + '\n#include <opaque_fragment>')
    .replace('#include <fog_fragment>', MOOD_FOG)
}

/** 테라스(무대) 재질용 손잡이 — 테라스 판만 따로 낮추거나 스치는 각 반사를 얹는다. ⚠프리셋은 전부 무변 값(Stage [1, ·, 1, 0])이다: 무대는 노출 하나로 낮춘다(아래 프리셋 주석). */
export function moodStagePatch(shader) {
  if (!String(shader.customProgramCacheKey || '').includes(MOOD_KEY.stage)) return
  Object.assign(shader.uniforms, { uMood: MOOD_U.uMood, uMoodStage: MOOD_U.uMoodStage, uMoodBeyond: MOOD_U.uMoodBeyond })
  if (!shader.vertexShader.includes('#include <begin_vertex>') || !shader.fragmentShader.includes('#include <opaque_fragment>')) throw new Error('★245: 무대 셰이더 삽입 자리 없음')
  shader.vertexShader = 'varying vec3 vEthSW;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vEthSW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  shader.fragmentShader = 'varying vec3 vEthSW;\nuniform float uMood; uniform vec4 uMoodStage; uniform vec3 uMoodBeyond;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
    `if (uMood > 0.0) { float ethR = length(vEthSW.xz) / max(uMoodStage.y, 1.0);
      outgoingLight *= mix(1.0, uMoodStage.x * (uMoodStage.z + (1.0 - uMoodStage.z) * exp(-ethR * ethR)), uMood);
      outgoingLight += uMood * uMoodStage.w * uMoodBeyond * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); }
    #include <opaque_fragment>`)
}

/** 렌즈 재질용 — 무대 노출을 낮추면 렌즈도 꺼진다 → 면마다 받는 빛은 노출과 무관하게 두고(세공면의 명암이 산다), 위를 향한 면은 개구의 빛을 받고,
 *  스치듯 보이는 면은 더 불투명하게(유리 모서리). 발광은 균일하게 깔리는 성분이라 낮춘다. */
export function moodLensPatch(shader) {
  if (!String(shader.customProgramCacheKey || '').includes(MOOD_KEY.lens)) return
  Object.assign(shader.uniforms, { uMood: MOOD_U.uMood, uMoodLens: MOOD_U.uMoodLens, uMoodBeyond: MOOD_U.uMoodBeyond })
  if (!shader.fragmentShader.includes('#include <opaque_fragment>')) throw new Error('★245: 렌즈 셰이더 삽입 자리 없음')
  shader.fragmentShader = 'uniform float uMood; uniform vec4 uMoodLens; uniform vec3 uMoodBeyond;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
    `if (uMood > 0.0) {
      vec3 ethLN = inverseTransformDirection(normal, viewMatrix);
      float ethK = ${f(RND_EXPOSURE)} / toneMappingExposure;
      vec3 ethLit = (outgoingLight - totalEmissiveRadiance) * uMoodLens.x + diffuseColor.rgb * uMoodBeyond * uMoodLens.w * pow(abs(ethLN.y), 1.5);   // 위·아래를 향한 면 = 개구의 빛이 지나가는 면
      outgoingLight = mix(outgoingLight, (ethLit + totalEmissiveRadiance * uMoodLens.y) * ethK, uMood);
      diffuseColor.a = mix(diffuseColor.a, 1.0, uMood * uMoodLens.z * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));
    }
    #include <opaque_fragment>`)
}

// ── 프리셋 ─────────────────────────────────────────────────────────────────────────────
//  bg = 배경·안개색 · fog = [near, far](월드 m) · beyond/warm = 너머 빛 / 안쪽 빛 색 · K1~K7·Stage·Lens = 위 유니폼 · stageExp = 렌즈가 보이는 자리에서의 노출
//  lens = [발광, 불투명도] · outer = 바깥 리브 배치 덮어쓰기(없으면 constants 값 그대로 = 같은 방위 9고리 × 72기)
//  ⚠값 전부 Claude 시험값(규율 12) — 레퍼런스 3장을 보고 실화면 반복 촬영으로 잡았다. 판정·수정 = 현도.
//  ⚠Stage = [1, ·, 1, 0](무변)로 둔다: 테라스 판만 따로 낮추면 같은 평면에 겹친 나팔 바닥과 밝기가 갈려 겹친 면의 얼룩이 드러난다(★245 실화면 — 공개 직전 8 m). 무대는 노출 하나로만 낮춘다.
const BACKLIT = { mood: 1, bg: '#eceeef', fog: [260, 1500], beyond: '#eef3ff', warm: '#fff4e8',
  K1: [0.012, 0.8, 2.4, 0.08], K2: [2.6, 0.7, 0.12, 0.8], K3: [90, 0.92, 0.09, 0], K4: [0, 0, 1.6, 0], K5: [0.6, 80, 270, 450], K6: [0.85, 520, 3.0, 0], K7: [0.07, 0.6, 0, 0],
  Stage: [1, 150, 1, 0], stageExp: 0.16, lens: [0.3, 0.3], Lens: [1.0, 1.0, 0.2, 1.2], Sky: [0.85, 290, 560, 600], Sky2: [1300, 2400, 0, 0], dim: '#34312d' }
export const MOOD_PRESETS = {
  off: { label: '끔 — 현재 화면', mood: 0 },
  backlit: { ...BACKLIT, label: 'A 역광 — 짙게', note: '리브는 어둡고 빛은 틈·개구 너머에서 온다. 리브 형태·재질·배치는 그대로, 받는 빛만 바꿨다. 테라스에 서면(렌즈가 보이면) 노출이 내려간다.' },
  backlit6: { ...BACKLIT, outer: { RINGS: 6 }, label: 'A′ 역광 — 짙게 · 바깥 리브 6고리', note: 'A와 같은 빛. 바깥 고리가 빛 속으로 물러나므로 7번째 고리부터는 거의 안 보인다 → 6고리로 줄여 삼각형 1/3을 던다(렉 비교용).' },
  soft: { ...BACKLIT, K1: [0.035, 0.8, 2.2, 0.08], K2: [2.2, 1.0, 0.28, 0.6], K7: [0.14, 0.6, 0, 0], stageExp: 0.36, Sky: [0.5, 290, 560, 600], dim: '#5d5a55',
    label: 'B 역광 — 은은하게', note: 'A의 절반쯤. 리브 몸이 중간 회색으로 남고 무대도 덜 어둡다 — 지금의 밝은 세계와 A 사이.' },
}
// ── ★246 개선 스위치(A 위에 얹는다 — 각각 따로 켜고 끌 수 있다) ─────────────────────────────
//  top  = 위 끝: 'cut'(12.26 오전 그대로 — 끝 y960) | 'inf'(목을 위로 늘리고 빛 안개에 녹인다)
//  low  = 아래 절반: 'mirror'(거울 — 지금) | 'straight'(곧게) | 'gentle'(아주 완만하게 안으로)
//  lens = 'old'(반투명 판) | 'gem'(빛을 품은 수정 — moodLens.js · 세공의 불규칙을 LENS_IRREG 0.65 → 0.3으로 낮춘다) | 'gemRaw'(같은 그림 · 불규칙은 constants 값 그대로)
//  ⚠값 전부 Claude 시험값(규율 12 · 실화면 반복 촬영). 판정·수정 = 현도.
export const MOOD_OPT_DEF = { top: 'inf', low: 'straight', lens: 'gem' }
export const MOOD_OPTS = {
  top: { label: '① 위 끝', items: { cut: ['잘림(오전 그대로)', {}],
    inf: ['빛 속으로(무한)', { Geo_top: [8, 640], VeilT: [4.6e-4, 1500, 500, 178], K7z: 1, Sky2z: 0 }] } },
  low: { label: '② 아래 절반', items: { mirror: ['거울(지금 — 어깨 꺾임)', {}],
    straight: ['곧게', { Geo_low: [1, 4], Low: [0, 200, 900, 320], VeilB: [8e-4, 1300, 400, 302], K7w: 1, Sky2w: 0.35, K2w: 0.65 }],
    gentle: ['아주 완만하게', { Geo_low: [1, 32], Low: [70, 200, 900, 900], VeilB: [8e-4, 1300, 400, 232], K7w: 1, Sky2w: 0.35, K2w: 0.65 }] } },
  lens: { label: '③ 렌즈', items: { old: ['지금(반투명 판)', {}], gem: ['빛을 품은 수정', { gem: { irreg: 0.3 } }], gemRaw: ['수정 · 원석 결 그대로', { gem: {} }] } },
}
const MOOD_DEF = Object.fromEntries(['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7', 'Stage', 'Lens', 'Sky', 'Sky2', 'Geo', 'Low', 'VeilT', 'VeilB'].map((k) => [k, MOOD_U['uMood' + k].value.toArray()]))
export const MOOD_STATE = { name: 'off', dirty: false, open: 0, opt: { ...MOOD_OPT_DEF }, hooks: { outerApply: null } }
/** 프리셋 + 개선 스위치 → 유니폼. over = 값 덮어쓰기(촬영·시험용) · over.opt = 스위치 덮어쓰기 */
export function moodSet(name, over) {
  const { opt: optOver, ...rest } = over || {}
  if (optOver) Object.assign(MOOD_STATE.opt, optOver)
  const p = { ...MOOD_DEF, beyond: '#ffffff', warm: '#fff4e6', dim: '#34312d', ...(MOOD_PRESETS[name] || MOOD_PRESETS.off) }
  for (const k of Object.keys(MOOD_DEF)) p[k] = [...p[k]]
  if ((p.mood || 0) > 0) for (const [g, def] of Object.entries(MOOD_OPTS)) {
    const o = (def.items[MOOD_STATE.opt[g]] || [])[1] || {}
    if (o.Geo_top) { p.Geo[0] = o.Geo_top[0]; p.Geo[1] = o.Geo_top[1] }
    if (o.Geo_low) { p.Geo[2] = o.Geo_low[0]; p.Geo[3] = o.Geo_low[1] }
    if (o.K7z != null) p.K7[2] = o.K7z
    if (o.K7w != null) p.K7[3] = o.K7w
    if (o.Sky2z != null) p.Sky2[2] = o.Sky2z
    if (o.Sky2w != null) p.Sky2[3] = o.Sky2w
    if (o.K2w != null) p.K2[3] = o.K2w
    for (const k of ['Low', 'VeilT', 'VeilB']) if (o[k]) p[k] = [...o[k]]
    if (o.gem) p.gem = { ...o.gem }
  }
  Object.assign(p, rest)
  MOOD_STATE.name = name; MOOD_STATE.cur = p; MOOD_STATE.dirty = true
  MOOD_U.uMood.value = p.mood || 0
  MOOD_U.uMoodBeyond.value.set(p.beyond); MOOD_U.uMoodWarm.value.set(p.warm)
  { const c = new THREE.Color(p.dim).getRGB({}, THREE.SRGBColorSpace); MOOD_U.uMoodDimOut.value.set(c.r, c.g, c.b) }
  for (const k of Object.keys(MOOD_DEF)) MOOD_U['uMood' + k].value.fromArray(p[k])
  return p
}

/** ★246 바깥 고리 기하에 그 고리의 모양(1−a · ΔK · w−1)을 정점 속성으로 싣는다 — 아래 절반을 펴는 정점 셰이더가 옛 윤곽을 알아야 한다.
 *  기본 프로그램은 이 속성을 읽지 않는다(화면 무변). Dome `makeOuterRig`가 기하를 만들 때 부른다(개발 서버에서만). */
export function moodRingAttr(geo, s) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = 1 - s.a; a[i * 3 + 1] = s.dK; a[i * 3 + 2] = s.w - 1 }
  geo.setAttribute('aEthRing', new THREE.BufferAttribute(a, 3))
  return geo
}
