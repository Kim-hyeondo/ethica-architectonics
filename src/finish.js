// ★★★251 마감(finish) — 빛 설계의 완성도 보완 (2026.12.27 · 조명 트랙 · 설계·의도 무접촉)
//  이 모듈은 "같은 그림을 더 깨끗하게" 내는 출력 단 손질만 한다. 구획별 빛 수학(lightingModel.js)과 판정 노브에는 닿지 않는다.
//  ⑴ 디더링 — 8비트 출력의 계단(등고선 띠) 제거. three 내장 재질은 전부 dithering_pars_fragment / dithering_fragment 청크를 끝에 싣고 있고
//     `#ifdef DITHERING`으로 꺼져 있다(material.dithering = false 기본). 재질 180여 개에 플래그를 일일이 다는 대신 **청크 정본을 무조건 켜진 판으로 갈아 끼운다**
//     ⇒ 이후 컴파일되는 **불투명** 내장 재질 전부(Standard·Basic·Lambert…)가 톤매핑·색공간 변환 **뒤** 마지막 줄에서 ±0.5/255(채널별 엇갈림)의 화면 좌표 잡음을 더한다.
//     함수는 three 정본 그대로(https://www.shadertoy.com/view/MslGR8 계열 · rand는 <common>) — 새 수 0. 직접 쓴 ShaderMaterial(빛기둥·안개)은 청크를 안 실으므로 무접촉.
//     ⚠반드시 첫 렌더(셰이더 컴파일) 전에 불러야 한다 — App.jsx 모듈 최상단에서 한 번.
import * as THREE from 'three'
import { FIN_DITHER_ON, FIN_VOL_DITHER_ON } from './constants.js'

export const DITHER_PARS = /* glsl */`
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
`
export const DITHER_APPLY = /* glsl */`
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
`
//  내장 재질에 실제로 끼우는 판 = 정본 적용 줄을 **불투명 재질에서만**(three가 불투명 재질 프로그램에 붙이는 `#define OPAQUE`) —
//   투명 내장 재질(렌즈 유리 · 빛 자국 원판 등)은 여러 겹이 겹쳐 합성되므로 겹마다 넣은 잡음이 쌓인다(⑵의 ⛔와 같은 병) ⇒ 손대지 않는다.
const FIN_MARK = '#ifdef OPAQUE'          // 우리 청크의 표식(three 정본 dithering_fragment에는 없다) — 핫 리로드에서 '이미 끼웠다'를 알아본다
export const DITHER_APPLY_CHUNK = FIN_MARK + '\n' + DITHER_APPLY + '#endif\n'
//  ⑵ 직접 쓴 셰이더 재질 중 불투명한 것(하늘 막 등)의 디더링 — 이들은 three 청크를 안 싣고 gl_FragColor를 직접 쓴다.
//     ⚠투명 재질(겹쳐 쌓는 가산 볼륨 · 렌즈 원석 면)은 기본 제외 — 아래 ⛔ 실측. userData.finDither = true로 명시한 것만 받는다.
//     ShaderMaterial.prototype.onBeforeCompile(인스턴스가 따로 안 덮으면 전부 이 원형 것을 쓴다)에서 main의 **마지막 닫는 중괄호 앞**에 한 줄을 넣는다
//     ⇒ 재질 정의 20여 곳과 그 문자열을 무는 검사·파생 치환(★219-x axGate 등)은 무접촉. 재질이 스스로 onBeforeCompile을 가진 경우는 건드리지 않는다.
//     합성 방식별: 불투명·사전곱(One, …) = rgb에 ±0.5/255 · 알파 합성(SrcAlpha, …) = 알파에 ±0.5/(255·최대 채널) — 화면에 나가는 양이 같은 ±0.5/255가 되게.
//     α = 0(볼륨 밖)인 조각은 그대로 둔다(빈 곳에 잡음을 깔지 않는다).
export const VOL_DITHER_FN = /* glsl */`
float ethFinN( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
`
export const volDitherLine = (alphaMode) => alphaMode
  ? '{ if ( gl_FragColor.a > 0.0 ) { float ethFm = max( max( gl_FragColor.r, gl_FragColor.g ), max( gl_FragColor.b, 0.02 ) ); gl_FragColor.a = max( 0.0, gl_FragColor.a + ( ethFinN( gl_FragCoord.xy ) - 0.5 ) / ( 255.0 * ethFm ) ); } }'
  : '{ gl_FragColor.rgb += ( ethFinN( gl_FragCoord.xy ) - 0.5 ) / 255.0; }'
//  순수 함수(검사가 문다): 조각 셰이더 원문 → 디더링이 든 원문. 이미 들었거나 gl_FragColor가 없으면 원문 그대로.
export function ditherShaderSource(fs, alphaMode) {
  if (!fs || fs.includes('ethFinN') || !fs.includes('gl_FragColor')) return fs
  const k = fs.lastIndexOf('}')
  if (k < 0) return fs
  const head = fs.slice(0, k), tail = fs.slice(k)
  //  함수 선언은 첫 `void main` 앞에(precision·uniform 선언 뒤) — 없으면 손대지 않는다
  const m = head.indexOf('void main')
  if (m < 0) return fs
  return head.slice(0, m) + VOL_DITHER_FN + head.slice(m) + '\n' + volDitherLine(alphaMode) + '\n' + tail
}
//  이 재질의 합성이 '알파를 거쳐 나가는가'(SrcAlpha 계열) — three 정본 블렌딩 표를 따른다
export function blendsThroughAlpha(mat) {
  if (!mat.transparent) return false
  if (mat.blending === THREE.CustomBlending) return mat.blendSrc === THREE.SrcAlphaFactor
  if (mat.premultipliedAlpha) return false
  return mat.blending === THREE.NormalBlending || mat.blending === THREE.AdditiveBlending
}
let installed = false
export function installFinish() {
  if (installed) return { dither: FIN_DITHER_ON, vol: FIN_VOL_DITHER_ON }
  installed = true
  if (FIN_DITHER_ON) {
    //  정본 청크가 기대한 모양인지 확인하고 갈아 끼운다(three 판올림으로 청크가 바뀌면 조용히 틀어지지 않고 여기서 멈춘다)
    //  ⛔(★252에서 발견) 개발 서버의 핫 리로드는 이 모듈을 **새로 평가**한다(constants.js를 고치면 따라온다) — 그때 청크는 이미 갈아 끼운 것이라 '기대한 모양'이 아니어서 던졌고,
    //   화면이 옛 모듈에 멈췄다(새로 고침해야 풀렸다). ⇒ 이미 우리 것이 끼워져 있으면(지난 평가의 것이라도) 정본 검사를 건너뛰고 새 것으로 바꿔 끼운다. 첫 설치의 정본 검사는 그대로.
    const pars = THREE.ShaderChunk.dithering_pars_fragment, app = THREE.ShaderChunk.dithering_fragment, ours = typeof app === 'string' && app.includes(FIN_MARK)
    if (!ours && (!pars || !pars.includes('#ifdef DITHERING') || !pars.includes('vec3 dithering( vec3 color )') || !app || !app.includes('gl_FragColor.rgb = dithering( gl_FragColor.rgb );')))
      throw new Error('★251: three dithering 청크가 기대한 모양이 아니다 — finish.js를 three 판에 맞춰라')
    THREE.ShaderChunk.dithering_pars_fragment = DITHER_PARS
    THREE.ShaderChunk.dithering_fragment = DITHER_APPLY_CHUNK
  }
  if (FIN_VOL_DITHER_ON) {
    const proto = THREE.ShaderMaterial.prototype, base = THREE.Material.prototype.onBeforeCompile
    if (Object.prototype.hasOwnProperty.call(proto, 'onBeforeCompile') && proto.onBeforeCompile !== base && proto.onBeforeCompile.name !== 'ethFinishVolDither') throw new Error('★251: ShaderMaterial.prototype.onBeforeCompile이 이미 덮여 있다')   // 우리 것(핫 리로드 전의 것)이면 새 것으로 갈아 끼운다
    //  ⛔알파를 거쳐 합성되는 재질(가산 볼륨)은 **명시한 것만**(userData.finDither) — 실측(2026.12.27): 구역 I 관 속 빛은 단면 원판 186장을 겹쳐 가산하는데,
    //   8비트 프레임버퍼는 장마다 반올림하므로 장마다 넣은 ±0.5 계조 잡음이 그대로 쌓인다(전망 올려다보기: 8×8 블록 표준편차 0.33 → 7.2계조 · 범위 20~51 = 모래알)
    //   + 현도가 패널로 잡은 밝기(★219-v)가 '장마다 반올림된 합'이라 평균 계조까지 움직였다(198 → 195). ⇒ 겹쳐 쌓는 볼륨은 손대지 않는다(구판과 픽셀까지 같게).
    //   불투명 재질(하늘 막)은 한 겹이라 안전 → 기본 대상.
    proto.onBeforeCompile = function ethFinishVolDither(shader) {
      //  투명 재질은 합성 방식과 무관하게 겹칠 수 있다(렌즈 원석의 면들 = One 합성 여러 겹 — 실측: 테라스 화면의 1.26%가 2계조 넘게, 최대 5계조 흔들렸다) ⇒ 기본 대상 = **불투명 한 겹**뿐.
      if (this.transparent && !(this.userData && this.userData.finDither)) return
      shader.fragmentShader = ditherShaderSource(shader.fragmentShader, blendsThroughAlpha(this))
    }
  }
  return { dither: FIN_DITHER_ON, vol: FIN_VOL_DITHER_ON }
}
