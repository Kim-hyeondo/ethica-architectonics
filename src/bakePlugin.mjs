// bakePlugin.mjs — ★254-② vite 플러그인: 굽기 파일(.bake/ethica-bake.bin)을 **지금 소스와 열쇠가 같을 때만** 앱에 내준다.
//  개발 서버: `/ethica-bake.bin` 요청마다 열쇠를 다시 잰다(파일 크기·수정 시각이 그대로면 1 ms) → 같으면 파일, 다르면 204 = 없음(앱은 즉석 계산으로 뜬다 · 서버 콘솔에 한 줄).
//   ⇒ 소스를 한 글자라도 고치면 그 순간부터 굽기 파일은 '없는 것'이다 — 낡은 값이 화면에 나올 길이 없다. 다시 빠르게 하려면 `npm run bake`.
//  배포 빌드(`vite build`): 열쇠가 맞는 파일이 있으면 dist에 싣는다. 없거나 낡았으면 —
//   · Vercel/CI(환경 변수 VERCEL · CI) 또는 `ETHICA_BAKE=build`: 그 자리에서 굽는다(bakeBuild · 1~3분). 실패해도 빌드는 계속한다(굽기 파일 없는 배포 = 구판처럼 느릴 뿐).
//   · 그 밖(로컬 `npm run build`): 굽지 않고 경고만 낸다(검증용 빌드를 매번 늦추지 않으려고). `ETHICA_BAKE=skip` = 있어도 싣지 않는다.
import { readFileSync } from 'fs'
import { bakeFresh, bakeKeyDetail, BAKE_BIN, BAKE_URL } from './bakeKey.mjs'

export function ethicaBake() {
  let isBuild = false, told = ''
  const mode = process.env.ETHICA_BAKE || ''
  return {
    name: 'ethica-bake',
    config(_, env) { isBuild = env.command === 'build' },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (((req.url || '').split('?')[0]).split('/').pop() !== BAKE_URL) return next()
        if (/[?&]files=1\b/.test(req.url || '')) { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify({ state: bakeFresh(), files: bakeKeyDetail() })); return }   // 진단: 파일별 해시
        const st = mode === 'skip' ? { fresh: false, key: '', why: 'ETHICA_BAKE=skip' } : bakeFresh()
        res.setHeader('Cache-Control', 'no-store')
        if (!st.fresh) {
          if (told !== st.key + st.why) { told = st.key + st.why; server.config.logger.info(`\n  [굽기] 굽기 파일을 쓰지 않는다 — ${st.why}. 이번 부팅은 조명을 즉석에서 굽는다(느림). 다시 빠르게: npm run bake\n`) }
          res.statusCode = 204; res.setHeader('X-Ethica-Bake-Why', encodeURIComponent(st.why)); res.setHeader('X-Ethica-Bake-Key', st.key); res.end(); return }   // 204 = '없음'(404로 주면 브라우저 콘솔에 붉은 줄이 남는다)
        res.statusCode = 200; res.setHeader('Content-Type', 'application/octet-stream'); res.setHeader('X-Ethica-Bake-Key', st.key); res.end(readFileSync(BAKE_BIN))
      })
    },
    async buildStart() {
      if (!isBuild || mode === 'skip') return
      const st = bakeFresh()
      if (st.fresh) return
      if (!(process.env.VERCEL || process.env.CI || mode === 'build')) { this.warn(`[굽기] 굽기 파일이 없거나 낡았다(${st.why}) — 이 빌드에는 싣지 않는다(부팅이 느린 구판 동작). 실으려면 먼저 npm run bake`); return }
      try { const { buildBake } = await import('./bakeBuild.mjs'); const r = await buildBake({ quiet: true, log: (m) => console.log(m) })
        if (!r.ok) this.warn(`[굽기] 굽기 실패 — ${r.why}. 굽기 파일 없이 빌드를 계속한다.`)
      } catch (e) { this.warn(`[굽기] 굽기 도구 오류 — ${e && e.message}. 굽기 파일 없이 빌드를 계속한다.`) }
    },
    generateBundle() {
      if (!isBuild || mode === 'skip') return
      const st = bakeFresh()
      if (st.fresh) this.emitFile({ type: 'asset', fileName: BAKE_URL, source: readFileSync(BAKE_BIN) })
    },
  }
}
