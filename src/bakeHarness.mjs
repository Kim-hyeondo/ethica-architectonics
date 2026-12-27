// bakeHarness.mjs — ★254-② 굽기 하네스(공용 · Node) — ★217 `_probe_bake.mjs`의 몸통을 떼어 내 함수로 만들었다.
//  쓰는 곳 둘: ⓐ `_probe_bake.mjs`(개발 프로브 — 패스별 ms · 프로파일 · 지문 봉인/차분) ⓑ `bakeBuild.mjs`(굽기 파일을 만드는 빌드 도구).
//  하는 일: react · jsx-runtime · @react-three/fiber를 대역품으로 바꿔 App.jsx를 한 파일로 묶고(vite 빌드 API — 배포 빌드와 같은 변환 · `import.meta.env.DEV = false`),
//   `bakeRunner.mjs`를 자식 프로세스로 돌려 결과(JSON)를 돌려준다. 굽기 계산은 순수 JS라 Node = 브라우저의 계산 몫이다(GPU·DOM은 여기 없다).
//  ⚠묶는 도구를 `npx esbuild`에서 vite로 바꿨다(★254): esbuild는 이 프로젝트의 의존성이 아니라 매번 내려받던 것 — 현도 PC·Vercel에서는 믿을 수 없다. vite는 의존성이다.
import { execFileSync } from 'child_process'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = dirname(HERE)

// ── 대역품 셋(훅은 실물처럼 값을 돌려주고 effect는 커밋 뒤에 돌리려고 모은다 · useFrame은 등록순으로 모은다 = R3F 실행순) ──
const STUB_REACT = `
export const useMemo = (f) => f()
export const useRef = (v = null) => ({ current: v })
export const useState = (v) => [typeof v === 'function' ? v() : v, () => {}]
export const useEffect = (f) => { globalThis.__effects.push({ comp: globalThis.__comp, f }) }
export const useLayoutEffect = (f) => { globalThis.__layout.push({ comp: globalThis.__comp, f }) }
export const useCallback = (f) => f
export const useContext = () => ({})
export const createContext = () => ({ Provider: () => null })
export const forwardRef = (f) => f
export const memo = (f) => f
export const StrictMode = 'StrictMode'
export const Fragment = 'Fragment'
export const createElement = (t, p, ...c) => ({ __el: t, props: { ...p, children: c } })
export default { useMemo, useRef, useState, useEffect, useLayoutEffect, useCallback, useContext, createContext, forwardRef, memo, Fragment, StrictMode, createElement }
`
const STUB_JSX = `
export const Fragment = 'Fragment'
export const jsx = (t, p, k) => ({ __el: t, props: p, key: k })
export const jsxs = jsx
export const jsxDEV = jsx
`
const STUB_FIBER = `
export const useFrame = (cb) => { globalThis.__frames.push({ comp: globalThis.__comp, cb }) }
export const useThree = (sel) => (typeof sel === 'function' ? sel(globalThis.__three) : globalThis.__three)
export const useLoader = () => ({})
export const extend = () => {}
export const Canvas = (p) => ({ __el: '__canvas', props: { children: p.children } })
export const invalidate = () => {}
`

/** App.jsx → 한 파일(ESM) — 대역품 별칭 · three 계열은 바깥(node_modules에서 그대로). 반환 = 묶은 파일 경로 */
export async function bundleApp(outDir) {
  const stubs = mkdtempSync(join(tmpdir(), 'ethica-bake-'))
  writeFileSync(join(stubs, 'react.mjs'), STUB_REACT); writeFileSync(join(stubs, 'jsx-runtime.mjs'), STUB_JSX); writeFileSync(join(stubs, 'fiber.mjs'), STUB_FIBER)
  const { build } = await import('vite')
  await build({ configFile: false, root: ROOT, logLevel: 'error', publicDir: false,
    resolve: { alias: [{ find: /^react\/jsx-(dev-)?runtime$/, replacement: join(stubs, 'jsx-runtime.mjs') }, { find: /^react$/, replacement: join(stubs, 'react.mjs') }, { find: /^@react-three\/fiber$/, replacement: join(stubs, 'fiber.mjs') }] },
    build: { outDir, emptyOutDir: false, minify: false, sourcemap: false, copyPublicDir: false, reportCompressedSize: false,
      lib: { entry: join(HERE, 'App.jsx'), formats: ['es'], fileName: () => 'App.mjs' },
      rollupOptions: { external: [/^three($|\/)/, /^three-bvh-csg($|\/)/, /^three-mesh-bvh($|\/)/] } } })
  try { rmSync(stubs, { recursive: true, force: true }) } catch { /* 임시 폴더 — 못 지워도 무해 */ }
  return join(outDir, 'App.mjs')
}

/** 하네스 한 번 실행. 옵션: frames(기본 130) · cpu(V8 프로파일) · memoRecord(굽기 표를 이 경로에 녹화) · memoReplay(이 경로의 표를 재생) · memoKey · memoMeta · quiet(진행 줄 숨김)
 *   반환 = 러너 결과 { buildMs, layoutMs, effectMs, framesMs, frameMs[], perCb[], logs[], errs[], snap{지문}, nColor, nInstColor, nTex, prof?, memo? } */
export async function runBakeHarness({ frames = 130, cpu = false, memoRecord = null, memoReplay = null, memoKey = '', memoMeta = null, quiet = false, keep = false } = {}) {
  const work = join(ROOT, '.tmp_probe_bake'); mkdirSync(work, { recursive: true })
  try {
    const app = await bundleApp(work)
    if (!existsSync(app)) throw new Error('★254: App 번들이 만들어지지 않았다')
    const result = join(work, 'result.json'), cfg = join(work, 'cfg.json')
    writeFileSync(cfg, JSON.stringify({ app, frames, cpu, result, memoRecord, memoReplay, memoKey, memoMeta }))
    execFileSync(process.execPath, [join(HERE, 'bakeRunner.mjs'), cfg], { cwd: ROOT, stdio: ['ignore', 'inherit', quiet ? 'ignore' : 'inherit'], maxBuffer: 1 << 28 })
    return JSON.parse(readFileSync(result, 'utf8'))
  } finally { if (!keep) { try { rmSync(work, { recursive: true, force: true }) } catch { /* 무해 */ } } }
}
