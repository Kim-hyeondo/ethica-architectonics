// moodLens.js — ★246 렌즈 후보 "빛을 품은 수정"(2026.12.26 · 현도 "가운데 렌즈가 너무 조악해 보인다 — 공간에 걸맞게 신비롭게") · 개발 서버 전용
//  ⚠후보다 — 켜기 전에는 기존 렌즈 메시·재질을 건드리지 않는다. 켜면 기존 메시를 숨기고 같은 자리에 이 메시를 세운다(끄면 되돌린다).
//  바뀌지 않는 것(현도 확정 · constants LENS 블록): 자리·크기 · 양볼록 · **패싯 72 = 리브 1:1**(패싯 k 중심각 = 리브 k 방위각) · 세공의 불규칙(LENS_IRREG) — 기하는 `buildLensGeometry` 그대로다.
//  바뀌는 것 = 그리는 법 하나. 지금까지는 반투명 흰 판(불투명도 0.3~0.45 + 면 단위 음영)이라 "젖빛 종이"로 읽혔다(★246 실화면) →
//   ① 몸 = 맑은 유리: 뒤의 실제 장면(리브)이 그대로 비친다. 몸은 두께만큼만 옅게 돈다(가장자리는 거의 없다).
//   ② 속 = 빛: 렌즈 중심의 광원(Apex)이 유리 속에서 번진다(점광의 산란 적분 — 시선이 중심 가까이 지날수록 밝다 · 면에서 꺾인 시선으로 재므로 면마다 조각난다).
//   ③ 위에서 지나오는 빛: 꺾인 시선이 수직에 가까운 면일수록 밝다 — 면마다 기울기가 달라 세공면이 따로 반짝인다(올려다볼수록 밝아진다).
//   ④ 세공선: 패싯의 실제 모서리가 가는 빛줄로 드러난다(가까운 면 + 먼 면). 72줄이 중심으로 모인다 = "하나의 빛 → 72".
//   ⑤ 둘레의 빛무리(카메라를 보는 판 · 스크린 합성).
//  색은 **화면(출력) 색공간**에서 바로 만든다 — 무대 노출(RibMood)이 내려가도 렌즈 밝기는 그대로다(톤매핑을 타지 않는다).
//  ⚠먼저 해 본 것(기각 · ★246 실화면): 유리 너머의 세계(목의 리브 줄무늬)를 해석식으로 꺾어 그리는 불투명 방식 — 면마다 어두운 조각·줄무늬가 갈려 "구겨진 종이컵"으로 읽혔다.
import * as THREE from 'three'
import { buildLensGeometry } from './lensGeometry.js'
import { LENS_Y, LENS_R, LENS_T, LENS_MID_T, LENS_MID_F, LENS_FACETS } from './constants.js'

const f = (x) => Number(x).toFixed(6)

/** 기존 렌즈 기하 + 셰이더용 속성 셋: aFacetN(패싯의 바깥 법선 — 사각 패싯은 두 삼각형 평균 = 대각선이 접힌 자국으로 안 보인다) ·
 *  aEdge(모서리까지의 무게중심 좌표 — 사각 패싯의 대각선 성분은 1로 묻는다) · aFacetId(패싯 번호 — 면마다 다른 결) */
export function buildGemGeometry(irreg) {
  const g = buildLensGeometry(irreg == null ? {} : { irreg })
  const pos = g.attributes.position.array, nT = pos.length / 9, F = nT / 6
  if (F !== LENS_FACETS) throw new Error('★246: 렌즈 기하의 삼각형 차례가 바뀌었다(패싯당 6 가정)')
  const fn = new Float32Array(pos.length), ed = new Float32Array(pos.length), fid = new Float32Array(pos.length / 3)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3()
  const triN = (t, out) => { a.fromArray(pos, t * 9); b.fromArray(pos, t * 9 + 3); c.fromArray(pos, t * 9 + 6); return out.copy(b).sub(a).cross(c.sub(a)) }   // 넓이 가중(정규화 전)
  const put = (t, N, sup, id) => { for (let v = 0; v < 3; v++) { const i = t * 9 + v * 3
    fn[i] = N.x; fn[i + 1] = N.y; fn[i + 2] = N.z
    ed[i] = v === 0 ? 1 : 0; ed[i + 1] = v === 1 ? 1 : 0; ed[i + 2] = v === 2 ? 1 : 0
    if (sup >= 0) ed[i + sup] = 1
    fid[t * 3 + v] = id } }
  for (let k = 0; k < F; k++) { const t = k * 6
    //  buildLensGeometry의 감김은 안쪽을 향한다(실측: 윗면 부채꼴 법선 y = −0.91) → 뒤집어 바깥 법선으로 쓴다
    triN(t, n).normalize().negate(); put(t, n, -1, k)                                              // 윗면 부채꼴(정점 · 중간 k · 중간 k+1)
    triN(t + 1, n).add(triN(t + 2, m)).normalize().negate(); put(t + 1, n, 1, k + 100); put(t + 2, n, 2, k + 100)   // 윗면 사각(대각선 = 중간 k ↔ 림 k+1)
    triN(t + 3, n).normalize().negate(); put(t + 3, n, -1, k + 1000)                               // 아랫면 부채꼴
    triN(t + 4, n).add(triN(t + 5, m)).normalize().negate(); put(t + 4, n, 2, k + 1100); put(t + 5, n, 1, k + 1100) // 아랫면 사각
  }
  //  감김을 뒤집어 바깥이 앞면이 되게 한다(정점 1 ↔ 2) — 양면 투명 재질은 뒷면 → 앞면 차례로 그리므로 먼 면이 먼저 깔린다
  for (let t = 0; t < nT; t++) for (const [arr, w] of [[pos, 3], [fn, 3], [ed, 3], [fid, 1]]) for (let c = 0; c < w; c++) {
    const i1 = t * 3 * w + w + c, i2 = t * 3 * w + 2 * w + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp }
  g.attributes.position.needsUpdate = true; g.deleteAttribute('normal')
  g.setAttribute('aFacetN', new THREE.Float32BufferAttribute(fn, 3))
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(ed, 3))
  g.setAttribute('aFacetId', new THREE.Float32BufferAttribute(fid, 1))
  return g
}

//  렌즈 전용 손잡이(프리셋 `gem`이 덮어쓴다)
export const GEM_U = {
  uGemC:     { value: new THREE.Vector3(0, LENS_Y, 0) },
  uGemCore:  { value: new THREE.Vector4(5.0, 6.0, 3.2, 45.0) },   // 속 빛: x 세기 · y 심 반경 / z 넓은 번짐 세기 · w 번짐 반경
  uGemSeam:  { value: new THREE.Vector4(0.4, 0.7, 0.08, 0.0) },  // 세공선: x 가까운 면 세기 · y 굵기(px) · z 먼 면 세기 · w 예비
  uGemGlass: { value: new THREE.Vector4(1.5, 0.004, 0.0, 0.25) }, // 유리: x 굴절률 · y 두께당 몸의 짙기 · z 예비 · w 스치는 각의 막(프레넬) 배율
  uGemT:     { value: new THREE.Vector4(0.55, 7.0, 14.0, 0.0) },  // 위에서 지나오는 빛: x 세기 · y 시선이 수직에 가까울수록(지수 — 면마다 기울기가 달라 반짝임이 갈린다) · z 두께 길이 · w 예비
  uGemHalo:  { value: new THREE.Vector4(0.30, 250, 2.4, 1.0) },   // 빛무리: x 세기 · y 반경 · z 지수 · w 렌즈가 보이는 정도(RibMood가 프레임마다 넣는다 — 가려진 자리에서는 0)
  uGemTint:  { value: new THREE.Color('#9fb0c0') },               // 유리 몸의 색(화면 색공간)
  uGemLight: { value: new THREE.Color('#fffaf0') },               // 속 빛의 색(화면 색공간)
}
const HALO_FN = `
float ethGemHalo(vec3 ro, vec3 rd) { vec3 q = uGemC - ro; float d = length(cross(q, rd)); return uGemHalo.x * uGemHalo.w * pow(max(1.0 - d / uGemHalo.y, 0.0), uGemHalo.z) * step(0.0, dot(q, rd)); }
`
const M1 = (LENS_T - LENS_MID_T) / (LENS_MID_F * LENS_R), M2 = LENS_MID_T / ((1 - LENS_MID_F) * LENS_R)   // 안쪽·바깥쪽 고리의 기울기
const GEM_VERT = `
attribute vec3 aFacetN; attribute vec3 aEdge; attribute float aFacetId;
varying vec3 vW; varying vec3 vFN; varying vec3 vEdge; varying float vFid;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vFN = normalize(mat3(modelMatrix) * aFacetN); vEdge = aEdge; vFid = aFacetId;
  gl_Position = projectionMatrix * viewMatrix * w; }
`
//  출력 = 미리 곱한 알파(빛 + 유리 몸) — 뒤의 실제 장면(리브·빛무리)이 그대로 비친다. 섞기 = src + dst·(1 − α).
const GEM_FRAG = `
varying vec3 vW; varying vec3 vFN; varying vec3 vEdge; varying float vFid;
uniform vec3 uGemC; uniform vec4 uGemCore; uniform vec4 uGemSeam; uniform vec4 uGemGlass; uniform vec4 uGemT; uniform vec3 uGemTint; uniform vec3 uGemLight;
float ethGemHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
//  정규 양볼록의 반두께(회전체 — 패싯의 불규칙은 뺀 봉투) · 유리 속을 지나는 길이를 재는 데 쓴다
float ethGemH(float r) { return r < ${f(LENS_MID_F * LENS_R)} ? ${f(LENS_T)} - r * ${f(M1)} : max((${f(LENS_R)} - r) * ${f(M2)}, 0.0); }
void main() {
  vec3 V = normalize(vW - cameraPosition), N = normalize(vFN), p0 = vW - uGemC;
  float facing = -dot(N, V), r0 = length(p0.xz);
  //  세공선 — 패싯의 실제 모서리(화소 굵기 · 사각 패싯의 대각선은 뺐다). 중심에 가까울수록 밝다(72줄이 한 점으로 모인다)
  vec3 ew = vEdge / max(fwidth(vEdge), vec3(1e-5)); float e = min(ew.x, min(ew.y, ew.z));
  float seam = (0.45 + 0.55 * ethGemHash(vFid + 3.1)) * (exp(-e * e / max(uGemSeam.y * uGemSeam.y, 0.05)) + 0.2 * exp(-e / 4.0)) * (0.3 + 0.7 * exp(-r0 / 70.0));
  float light = 0.0, body = 0.0;
  if (facing > 0.0) {                                               // 가까운 면 — 여기서 유리 속을 본다
    float fres = 0.04 + 0.96 * pow(1.0 - clamp(facing, 0.0, 1.0), 5.0);
    vec3 d1 = refract(V, N, 1.0 / uGemGlass.x);
    float t = 0.8;
    for (int i = 0; i < 10; i++) { vec3 q = p0 + d1 * t; t += max(ethGemH(length(q.xz)) - abs(q.y), 0.0) / 1.36 + 0.03; }
    //  속 빛 — 중심 광원(Apex)이 유리 속에서 번진다: ∫ dt / (a² + 거리²) (닫힌 식) · 심 + 넓은 번짐
    float tc = -dot(p0, d1), dC2 = max(dot(p0, p0) - tc * tc, 0.0);
    float q1 = sqrt(uGemCore.y * uGemCore.y + dC2), q2 = sqrt(uGemCore.w * uGemCore.w + dC2);
    light = uGemCore.x * (atan((t - tc) / q1) - atan(-tc / q1)) / q1 + uGemCore.z * (atan((t - tc) / q2) - atan(-tc / q2)) / q2;
    //  위에서 지나오는 빛 — 꺾인 시선이 수직에 가까운 면일수록 밝다(면마다 기울기가 달라 조각조각 갈린다) · 두꺼운 데서 더
    light += uGemT.x * pow(max(d1.y, 0.0), uGemT.y) * (1.0 - exp(-t / uGemT.z));
    light += uGemSeam.x * seam;
    body = 1.0 - exp(-uGemGlass.y * t) + uGemGlass.w * fres;
  } else light = uGemSeam.z * seam;                                 // 먼 면 — 세공선만 비친다
  vec3 L = 1.0 - exp(-light * uGemLight);
  float a = clamp(body, 0.0, 1.0);
  gl_FragColor = vec4(L + (1.0 - L) * a * uGemTint, 1.0 - (1.0 - a) * (1.0 - max(L.r, max(L.g, L.b))));
}
`
const HALO_VERT = `
uniform vec3 uGemC; uniform vec4 uGemHalo; varying vec3 vW;
void main() { vec4 mv = viewMatrix * vec4(uGemC, 1.0); mv.xy += position.xy * uGemHalo.y * 2.0; vW = (inverse(viewMatrix) * mv).xyz; gl_Position = projectionMatrix * mv; }
`
const HALO_FRAG = `
uniform vec3 uGemC; uniform vec4 uGemHalo; uniform vec3 uGemLight; varying vec3 vW;
${HALO_FN}
void main() { float h = ethGemHalo(cameraPosition, normalize(vW - cameraPosition)); if (h < 0.002) discard; gl_FragColor = vec4(h * uGemLight, 1.0); }
`
/** 렌즈 후보 한 벌 — { group(렌즈 자리 원점 = 월드 원점에 둔다 · 메시는 LENS_Y로 올려 놓는다), setIrreg(v) } */
export function makeGemLens() {
  const mat = new THREE.ShaderMaterial({ uniforms: GEM_U, vertexShader: GEM_VERT, fragmentShader: GEM_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  let irr, geo = null
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat)
  mesh.position.set(0, LENS_Y, 0); mesh.renderOrder = 20; mesh.userData.apexLens = true; mesh.userData.ethGem = true; mesh.raycast = () => {}
  const setIrreg = (v) => { if (geo && irr === v) return; irr = v; if (geo) geo.dispose(); geo = buildGemGeometry(v); mesh.geometry = geo }
  //  빛무리 판 — 카메라를 본다 · 스크린 합성(src + dst·(1 − src)) · 렌즈보다 먼저 그려 렌즈가 그 위에 얹힌다
  //   ⚠깊이 검사를 끈다: 켜 두면 판이 리브 관을 가로지르는 자리마다 둥근 계단이 진다(★246 실화면 — 판 뒤쪽만 밝아진다). 빛번짐은 원래 화면 위에 얹히는 것이다.
  //    대신 렌즈가 가려진 자리(실내·관 속)에서는 세기를 0으로 내린다(uGemHalo.w = RibMood의 '렌즈가 보이는 정도').
  const hmat = new THREE.ShaderMaterial({ uniforms: { uGemC: GEM_U.uGemC, uGemHalo: GEM_U.uGemHalo, uGemLight: GEM_U.uGemLight }, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG,
    transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hmat)
  halo.frustumCulled = false; halo.renderOrder = 19; halo.raycast = () => {}; halo.userData.ethGemHalo = true
  const group = new THREE.Group(); group.add(halo, mesh); group.userData.ethGem = true; group.visible = false
  const dispose = () => { if (geo) geo.dispose(); mat.dispose(); hmat.dispose(); halo.geometry.dispose() }
  return { group, mesh, halo, setIrreg, dispose }
}
