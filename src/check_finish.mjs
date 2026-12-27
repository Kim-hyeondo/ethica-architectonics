// ── ★251 마감(finish) 검증(실모듈 import) — node src/check_finish.mjs ──
//  ① 디더링 청크 교체가 three 정본 함수 그대로인가(새 수 0) · three 판이 바뀌어 청크 모양이 달라지면 여기서 걸린다
//  ② 직접 쓴 셰이더 재질용 주입기(순수 함수)의 성질 — 멱등 · main 끝 · 선언 위치 · 대상 없는 원문 무접촉 · 합성 방식 표
//  ③ 관 안면 좌우 대칭(방향광) — 셰이더 식과 같은 식을 JS로 돌려: 거울 짝 면 = 같은 값 · 짝의 합 보존(밝기 총량) · 대칭면 위 법선 무변
//  ④ 배선 — App이 첫 렌더 전에 installFinish를 부르는가 · ZoneI가 lights_fragment_end 뒤에 넣는가 · 게이트가 vZi인가 · 스위치가 살아 있는가
import { readFileSync } from 'fs'
import * as THREE from 'three'
import * as K from './constants.js'
import { DITHER_PARS, DITHER_APPLY, DITHER_APPLY_CHUNK, VOL_DITHER_FN, volDitherLine, ditherShaderSource, blendsThroughAlpha, installFinish } from './finish.js'

let n = 0, bad = 0
const ok = (c, msg) => { n++; if (!c) bad++; console.log((c ? '  ✓ ' : '  ✗ ') + `[${n}] ` + msg) }
const squash = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '')
const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')

console.log('── ① 디더링 청크 ──')
{
  const pars0 = THREE.ShaderChunk.dithering_pars_fragment, app0 = THREE.ShaderChunk.dithering_fragment
  const inner = (s) => { const a = s.indexOf('#ifdef DITHERING'), b = s.lastIndexOf('#endif'); return a >= 0 && b > a ? s.slice(a + '#ifdef DITHERING'.length, b) : null }
  ok(inner(pars0) !== null && squash(inner(pars0)) === squash(DITHER_PARS), 'DITHER_PARS = three 정본 dithering 함수 그대로(#ifdef 안쪽 · 주석·공백 제외 동일) — 새 수 0')
  ok(inner(app0) !== null && squash(inner(app0)) === squash(DITHER_APPLY), 'DITHER_APPLY = three 정본 적용 줄 그대로')
  ok(THREE.ShaderChunk.common.includes('highp float rand( const in vec2 uv )'), 'rand()는 <common> 청크에 있다(디더링 함수가 쓰는 유일한 바깥 이름)')
  const r = installFinish()
  ok(r.dither === K.FIN_DITHER_ON && (!K.FIN_DITHER_ON || (THREE.ShaderChunk.dithering_pars_fragment === DITHER_PARS && THREE.ShaderChunk.dithering_fragment === DITHER_APPLY_CHUNK)),
    `installFinish: FIN_DITHER_ON=${K.FIN_DITHER_ON} → 청크가 ${K.FIN_DITHER_ON ? '무조건 켜진 판으로 교체됐다' : '그대로다'}`)
  ok(!K.FIN_DITHER_ON || (!THREE.ShaderChunk.dithering_pars_fragment.includes('#ifdef') && !THREE.ShaderChunk.dithering_fragment.includes('DITHERING')), '교체된 청크는 재질의 dithering 플래그와 무관하게 켜진다(DITHERING 조건 없음)')
  ok(DITHER_APPLY_CHUNK === '#ifdef OPAQUE\n' + DITHER_APPLY + '#endif\n' && readFileSync(new URL('../node_modules/three/src/renderers/webgl/WebGLProgram.js', import.meta.url), 'utf8').includes("parameters.opaque ? '#define OPAQUE' : ''"),
    '적용은 불투명 재질에서만(#ifdef OPAQUE — three가 불투명 프로그램에만 정의) = 겹쳐 합성되는 투명 재질에 잡음이 쌓이지 않는다')
  //  내장 재질 조각 셰이더가 실제로 이 청크를 끝에 싣는가(대표 셋)
  const libs = ['standard', 'basic', 'lambert'].map((k) => THREE.ShaderLib[k].fragmentShader)
  ok(libs.every((f) => f.includes('#include <dithering_pars_fragment>') && f.includes('#include <dithering_fragment>') && f.indexOf('#include <dithering_fragment>') > f.indexOf('#include <colorspace_fragment>')),
    '내장 재질(standard·basic·lambert)이 디더링 청크를 색공간 변환 뒤 마지막에 싣는다 = 화면 계조 기준 ±0.5/255')
  installFinish(); ok(true, 'installFinish 재호출 = 무해(한 번만 설치)')
}

console.log('── ② 직접 쓴 셰이더 주입기 ──')
{
  const fs = 'uniform vec3 uColor; varying float vE;\nfloat f(float x) { return x * x; }\nvoid main() {\n  float e = f(vE); if (e < 0.0) discard;\n  gl_FragColor = vec4(uColor, e);\n}'
  const a = ditherShaderSource(fs, true), b = ditherShaderSource(fs, false)
  ok(a !== fs && a.includes(volDitherLine(true)) && b.includes(volDitherLine(false)) && volDitherLine(true) !== volDitherLine(false), '주입됨 — 알파 합성용/사전곱·불투명용 두 줄이 다르다')
  ok(ditherShaderSource(a, true) === a && ditherShaderSource(b, false) === b, '멱등(두 번 넣지 않는다)')
  ok(a.indexOf(VOL_DITHER_FN.trim()) < a.indexOf('void main') && a.indexOf(VOL_DITHER_FN.trim()) > a.indexOf('float f(float x)'), '함수 선언은 void main 바로 앞(앞선 선언 뒤)')
  ok(a.lastIndexOf(volDitherLine(true)) > a.lastIndexOf('gl_FragColor = vec4(uColor, e);') && a.trimEnd().endsWith('}'), '적용 줄은 main의 마지막 닫는 중괄호 바로 앞')
  ok((a.match(/\{/g) || []).length === (a.match(/\}/g) || []).length, '중괄호 짝 유지')
  ok(ditherShaderSource('void main() { }', true) === 'void main() { }' && ditherShaderSource('', true) === '' && ditherShaderSource(undefined, true) === undefined, 'gl_FragColor 없는 원문·빈 원문 = 무접촉')
  ok(ditherShaderSource('float g() { return 1.0; }\n// gl_FragColor\n', true) === 'float g() { return 1.0; }\n// gl_FragColor\n', 'void main 없는 원문 = 무접촉')
  ok(volDitherLine(true).includes('gl_FragColor.a > 0.0') && volDitherLine(true).includes('255.0 * ethFm'), '알파용: α = 0 조각 무접촉 · 화면에 나가는 양 = ±0.5/255(최대 채널로 나눔)')
  ok(volDitherLine(false).includes('- 0.5 ) / 255.0'), 'rgb용: ±0.5/255')
  const mk = (o) => Object.assign(new THREE.ShaderMaterial(), o)
  ok(blendsThroughAlpha(mk({ transparent: true, blending: THREE.AdditiveBlending })) === true && blendsThroughAlpha(mk({ transparent: true, blending: THREE.NormalBlending })) === true
    && blendsThroughAlpha(mk({ transparent: false })) === false && blendsThroughAlpha(mk({ transparent: true, blending: THREE.NormalBlending, premultipliedAlpha: true })) === false
    && blendsThroughAlpha(mk({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor })) === false && blendsThroughAlpha(mk({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor })) === true,
    '합성 방식 표 — 가산·보통(알파 경유) / 불투명·사전곱·One 계열(rgb 직접)')
  ok(!K.FIN_VOL_DITHER_ON || (Object.prototype.hasOwnProperty.call(THREE.ShaderMaterial.prototype, 'onBeforeCompile') && THREE.ShaderMaterial.prototype.onBeforeCompile.name === 'ethFinishVolDither'),
    `FIN_VOL_DITHER_ON=${K.FIN_VOL_DITHER_ON} → ShaderMaterial 원형에 주입기가 걸렸다(재질 정의 무접촉)`)
  //  실제 재질 하나로 끝까지: 원형 훅이 shader.fragmentShader를 바꾸는가
  if (K.FIN_VOL_DITHER_ON) {
    const m = mk({ transparent: true, blending: THREE.AdditiveBlending, fragmentShader: fs }), sh = { fragmentShader: fs }
    m.onBeforeCompile(sh)
    ok(sh.fragmentShader === fs && m.fragmentShader === fs, '원형 훅: 알파 합성(가산) 볼륨은 기본 무접촉 — 겹쳐 쌓는 원판에 잡음이 쌓이는 병(실측 표준편차 7.2계조)의 차단')
    const m2 = mk({ transparent: true, blending: THREE.AdditiveBlending, fragmentShader: fs }); m2.userData.finDither = true; const sh2 = { fragmentShader: fs }
    m2.onBeforeCompile(sh2)
    ok(sh2.fragmentShader === a && m2.fragmentShader === fs, '원형 훅: userData.finDither로 명시한 알파 합성 재질만 받는다 · 컴파일 직전 사본에만 넣는다(재질 원문 그대로)')
    const m3 = mk({ transparent: false, fragmentShader: fs }), sh3 = { fragmentShader: fs }
    m3.onBeforeCompile(sh3)
    ok(sh3.fragmentShader === b, '원형 훅: 불투명 한 겹 재질(하늘 막 등)은 기본 대상(rgb ±0.5/255)')
    const m4 = mk({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, fragmentShader: fs }), sh4 = { fragmentShader: fs }
    m4.onBeforeCompile(sh4)
    ok(sh4.fragmentShader === fs, '원형 훅: 투명 재질은 합성 방식과 무관하게 기본 무접촉(렌즈 원석 면처럼 One 합성도 겹친다 — 실측 최대 5계조)')
  }
  //  저장소의 직접 쓴 조각 셰이더 원문 전부에 돌려 본다(순수 .js 모듈이 내놓는 것)
  const LB = await import('./lampBeam.js'), LG = await import('./lampGlow.js')
  const frags = [LB.lampBeamMaterial().fragmentShader, LG.lampGlowFrag()]
  ok(frags.every((f) => { const o = ditherShaderSource(f, true); return o !== f && (o.match(/\{/g) || []).length === (o.match(/\}/g) || []).length && o.indexOf('float ethFinN') < o.lastIndexOf('void main') }),
    `등불 빛기둥·빛 안개 조각 셰이더(${frags.length})에 주입 성공 · 중괄호 짝 유지`)
}

console.log('── ③ 관 안면 좌우 대칭(방향광) ──')
{
  const phi = K.RIB_DEST_PHI, m = [-Math.sin(phi), 0, Math.cos(phi)]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l) }
  const refl = (v) => { const d = 2 * dot(v, m); return [v[0] - d * m[0], v[1] - d * m[1], v[2] - d * m[2]] }, sat = (x) => Math.min(1, Math.max(0, x))
  const Ls = [[K.LGT_DIR_POS, K.LGT_DIR_I], [K.LGT_DIR2_POS, K.LGT_DIR2_I], [K.LGT_DIR3_POS, K.LGT_DIR3_I]].map(([p, i]) => [nrm(p), i])
  const D = (nv) => Ls.reduce((s, [l, i]) => s + i * sat(dot(nv, l)), 0)                                   // 구판: 방향광 셋 그대로
  const S = (nv) => Ls.reduce((s, [l, i]) => s + i * 0.5 * (sat(dot(nv, l)) + sat(dot(nv, refl(l)))), 0)   // 셰이더 식(ZI_MIRROR_GLSL)과 같은 식
  let mxPair = 0, mxSum = 0, mxOn = 0, mxAsym0 = 0, N = 0
  for (let i = 0; i < 4000; i++) {
    const u = 2 * ((i * 0.6180339887) % 1) - 1, t = 2 * Math.PI * ((i * 0.7548776662) % 1), r = Math.sqrt(1 - u * u), nv = [r * Math.cos(t), u, r * Math.sin(t)], nm = refl(nv)
    mxPair = Math.max(mxPair, Math.abs(S(nv) - S(nm))); mxSum = Math.max(mxSum, Math.abs(S(nv) + S(nm) - D(nv) - D(nm))); mxAsym0 = Math.max(mxAsym0, Math.abs(D(nv) - D(nm))); N++
  }
  for (let i = 0; i < 360; i++) {                                                                          // 대칭면 위의 법선(자기 자신이 짝) = 값 무변
    const a = i * Math.PI / 180, e = [Math.cos(phi), 0, Math.sin(phi)], nv = nrm([e[0] * Math.cos(a), Math.sin(a), e[2] * Math.cos(a)])
    mxOn = Math.max(mxOn, Math.abs(S(nv) - D(nv)))
  }
  ok(Math.abs(Math.hypot(...m) - 1) < 1e-12 && Math.abs(dot(m, [Math.cos(phi), 0, Math.sin(phi)])) < 1e-12 && m[1] === 0, `대칭면 법선 = 리브 방사 방향에 수직인 수평 단위 벡터(φ = ${(phi * 180 / Math.PI).toFixed(1)}° · 손 숫자 0)`)
  ok(mxAsym0 > 0.2, `구판: 거울 짝 면의 방향광 차 최대 ${mxAsym0.toFixed(3)}(= 병의 크기 · 방향 ${N}개 표본)`)
  ok(mxPair < 1e-12, `신판: 거울 짝 면 = 같은 값(최대 차 ${mxPair.toExponential(1)})`)
  ok(mxSum < 1e-12, `신판: 짝의 합 보존 = 각 면은 제 값과 짝 값의 평균(밝기 총량 무변 · 최대 차 ${mxSum.toExponential(1)})`)
  ok(mxOn < 1e-12, `대칭면 위 법선(바닥·천장 정면 등)은 값 무변(최대 차 ${mxOn.toExponential(1)})`)
  const up = [0, 1, 0]
  ok(Math.abs(S(up) - D(up)) < 1e-12, `위를 보는 면(걷는 판 상면) 무변 — ★219-d "상단면은 전부 흰색" 보존(${D(up).toFixed(3)})`)
}

console.log('── ④ 배선 ──')
{
  const app = src('./App.jsx'), zi = src('./ZoneI.jsx'), fin = src('./finish.js')
  ok(/import \{ installFinish \} from '\.\/finish\.js'[^\n]*\ninstallFinish\(\)/.test(app) && app.indexOf('installFinish()') < app.indexOf('export default'), 'App.jsx: 모듈 평가 시점(첫 렌더·셰이더 컴파일 전)에 installFinish() 한 번')
  ok(zi.includes("if (FIN_ZI_MIRROR_ON) {") && zi.includes(".replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\\n' + ZI_MIRROR_GLSL)") && zi.includes("throw new Error('★251: lights_fragment_end 청크 없음"),
    'ZoneI.jsx: 스위치 뒤 · lights_fragment_end 바로 뒤에 주입 · 대상 청크 없으면 throw')
  const g = zi.slice(zi.indexOf('const ZI_MIRROR_GLSL = `'), zi.indexOf('#endif`', zi.indexOf('const ZI_MIRROR_GLSL = `')))
  ok(g.includes('if ( vZi > 0.5 )') && g.includes('#if ( NUM_DIR_LIGHTS > 0 )') && g.includes('reflectedLight.directDiffuse += uZiMirrorK * ziD * BRDF_Lambert( material.diffuseColor );') && !/pointLights|hemisphereLights|ambientLightColor/.test(g),
    '주입 식: 게이트 = vZi > 0.5(관 안면만 · 바깥면·다른 리브 무접촉) · 방향광 몫만 보정(점광·헤미·앰비언트 무접촉)')
  ok(g.includes('0.5 * ( saturate( dot( geometryNormal, ziLm ) ) - saturate( dot( geometryNormal, ziL ) ) )') && g.includes('ziL - 2.0 * dot( ziL, ziM ) * ziM'), '주입 식 = ③에서 돌린 식(½·[sat(n·L′) − sat(n·L)] · L′ = 대칭면 반사)')
  ok(zi.includes('new THREE.Vector3(-Math.sin(RIB_DEST_PHI), 0, Math.cos(RIB_DEST_PHI))') && g.includes('mat3( viewMatrix ) * uZiMirrorN'), '대칭면 법선 유니폼 = (−sin φ, 0, cos φ) 월드 → 조각에서 시야 공간으로')
  ok(THREE.ShaderLib.standard.fragmentShader.includes('#include <lights_fragment_end>') && THREE.ShaderChunk.lights_fragment_begin.includes('vec3 geometryNormal = normal;') && THREE.ShaderChunk.lights_pars_begin.includes('uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];'),
    'three 정본: standard 재질에 lights_fragment_end · geometryNormal · directionalLights 이름이 그대로 있다(판올림 감시)')
  ok(zi.includes('const ZI_MIRROR_K = { value: 1 }') && zi.includes("if (!(import.meta.env && import.meta.env.DEV) || !FIN_ZI_MIRROR_ON) return") && zi.includes("ev.code === 'KeyH'"), '비교 키 H = 개발 서버 전용 · 유니폼 기본값 1(배포판은 늘 신판 — 스위치가 꺼지면 주입 자체가 없다)')
  ok(fin.includes("proto.onBeforeCompile !== base && proto.onBeforeCompile.name !== 'ethFinishVolDither') throw new Error('★251") && fin.includes("throw new Error('★251: three dithering 청크가 기대한 모양이 아니다"), 'finish.js: 전제가 깨지면 조용히 넘어가지 않고 throw')
  ok([K.FIN_DITHER_ON, K.FIN_VOL_DITHER_ON, K.FIN_ZI_MIRROR_ON].every((v) => typeof v === 'boolean'), `스위치 셋 전부 불리언(한 줄 복귀) — DITHER ${K.FIN_DITHER_ON} · VOL ${K.FIN_VOL_DITHER_ON} · ZI_MIRROR ${K.FIN_ZI_MIRROR_ON}`)
}

//  핫 리로드(★252에서 발견한 ★251의 흠): 모듈이 새로 평가돼 설치를 다시 불러도 던지지 않고 같은 상태가 된다
{
  const T = await import('three'), F2 = await import('./finish.js?again=' + 1)        // 새 모듈 인스턴스(installed = false) — 청크는 이미 우리 것
  const hook0 = T.ShaderMaterial.prototype.onBeforeCompile
  let thrown = null; try { F2.installFinish() } catch (e) { thrown = e }
  ok(!thrown && T.ShaderChunk.dithering_fragment === F2.DITHER_APPLY_CHUNK && T.ShaderChunk.dithering_pars_fragment === F2.DITHER_PARS && T.ShaderMaterial.prototype.onBeforeCompile.name === 'ethFinishVolDither' && T.ShaderMaterial.prototype.onBeforeCompile !== hook0,
    `핫 리로드: 새로 평가된 모듈이 설치를 다시 불러도 던지지 않는다(${thrown ? String(thrown).slice(0, 60) : '청크·훅을 새 것으로 갈아 끼운다'})`)
  const fsrc = readFileSync(new URL('./finish.js', import.meta.url), 'utf8')
  ok(fsrc.includes("ours = typeof app === 'string' && app.includes(FIN_MARK)") && fsrc.includes('if (!ours && (!pars ||') && !T.ShaderLib.standard.fragmentShader.includes('#ifdef OPAQUE\n\tgl_FragColor.rgb = dithering'), '첫 설치의 정본 검사는 그대로(우리 표식이 없을 때만 정본 모양을 요구한다)')
}

console.log(bad ? `\n✗ check_finish: ${bad}/${n} 실패` : `\n✅ check_finish: ${n}/${n} 통과`)
process.exit(bad ? 1 : 0)
