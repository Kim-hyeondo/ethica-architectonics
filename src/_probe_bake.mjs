// ★217 _probe_bake.mjs — 베이크 패스(useFrame) 프로파일러 + 값 봉인 (개발 도구 — 배포·번들 무관)
//  왜 따로인가: _probe_boot.mjs는 useFrame을 no-op으로 두어 **베이크 6패스를 못 잰다**(그 도구 5행이 스스로 적은 한계).
//   현도 실측(09.07 밤) 첫 화면 87.4 s 중 ⓓ 프레임 78.4 s = BAKE_A 35.8 · DSK 33.0 · BAKE_C 9.6 — 전부 useFrame 안.
//  무엇을 하나: App 트리를 **실제 THREE 장면으로 조립**(mesh·group·instancedMesh·재질·기하·ref 전부 실물)하고
//   useFrame 콜백을 등록순으로 N프레임 돌린다 — 브라우저의 R3F 루프와 같은 순서(형제 등록순 · 대기 프레임 포함).
//   패스별 ms(콜백 단위)·V8 self-time(패스 **안**의 범인)·값 지문(정점색·인스턴스색·리본 기하·지붕 높이맵)을 낸다.
//  못 재는 것(정직하게): GPU 업로드·셰이더 컴파일(ⓔ) · 브라우저 DOM. 기하·베이크는 순수 JS라 Node = 브라우저 계산 몫.
//  사용: node src/_probe_bake.mjs                 (패스별 ms + 프레임 요약)
//        node src/_probe_bake.mjs --cpu           (+ V8 self-time 상위 40 — 프레임 구간만 프로파일)
//        node src/_probe_bake.mjs --snap F        (봉인: 베이크 결과 지문 전부 → F)
//        node src/_probe_bake.mjs --diff F        (차분: F와 대조 — 한 비트라도 다르면 붉음·exit 1)
//        node src/_probe_bake.mjs --report        (직전 실행의 결과 파일만 다시 표로 — 실행 없음)
//        node src/_probe_bake.mjs --frames 130    (프레임 수 · 기본 130 — DSK는 DrumCup을 최대 60프레임 기다린다)
//        node src/_probe_bake.mjs --memo-record F (★254-② 굽기 표를 F에 녹화 — 풀린 꼴) · --memo-replay F (F의 표를 재생 — --diff와 같이 쓰면 '표로 구운 값 = 즉석 계산 값'을 문다)
import { writeFileSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { runBakeHarness } from './bakeHarness.mjs'   // ★254-② 몸통(대역품 · 번들 · 러너)은 공용 모듈로 옮겼다 — 굽기 파일 빌드 도구(bakeBuild.mjs)와 한 벌

const ARGS = process.argv.slice(2)
const argOf = (k) => { const i = ARGS.indexOf(k); return i >= 0 ? ARGS[i + 1] : null }
const SNAP = argOf('--snap'), DIFF = argOf('--diff'), CPU = ARGS.includes('--cpu'), FRAMES = +(argOf('--frames') || 130)
const MEMO_REC = argOf('--memo-record'), MEMO_REP = argOf('--memo-replay')   // ★254-② 굽기 표 녹화(파일로 · 풀린 꼴) · 재생(파일에서) — bakeMemo.js
const REPORT = ARGS.includes('--report')   // 직전 실행 결과(RESULT 파일)만 다시 표로 — 긴 실행과 판독을 분리
const RESULT = join(tmpdir(), 'ethica_bake_last.json')
if (!REPORT) writeFileSync(RESULT, JSON.stringify(await runBakeHarness({ frames: FRAMES, cpu: CPU, memoRecord: MEMO_REC, memoReplay: MEMO_REP, memoKey: 'probe' })))
const R = JSON.parse(readFileSync(RESULT, 'utf-8'))
const f = (x) => x.toFixed(1).padStart(9)

if (SNAP) { writeFileSync(SNAP, JSON.stringify(R.snap)); console.log(`봉인 저장: 지문 ${Object.keys(R.snap).length}개(정점색 기하 ${R.nColor} · 인스턴스색 ${R.nInstColor} · 텍스처 ${R.nTex}) → ${SNAP}`) }
if (DIFF) {
  const base = JSON.parse(readFileSync(DIFF, 'utf-8')), cur = R.snap
  const keys = new Set([...Object.keys(base), ...Object.keys(cur)])
  const bad = [], added = [], removed = []
  for (const k of keys) {
    if (!(k in base)) added.push(k)
    else if (!(k in cur)) removed.push(k)
    else if (base[k] !== cur[k]) bad.push(`${k}: ${base[k]} → ${cur[k]}`)
  }
  if (added.length) console.log(`ⓘ 기준에 없던 항목(신규): ${added.length}개 — ${added.slice(0, 5).join(', ')}`)
  if (removed.length) console.log(`ⓘ 기준에 있었으나 사라진 항목: ${removed.length}개 — ${removed.slice(0, 5).join(', ')}`)
  if (bad.length) { console.log(`✗ 봉인 차분 — ${bad.length}개 항목이 **다르다**:`); for (const b of bad.slice(0, 40)) console.log('   ' + b); process.exit(1) }
  console.log(`✓ 봉인 차분 무결 — 기준 ${Object.keys(base).length}개 지문 전부 일치 (${DIFF})`)
}

console.log('— ★217 베이크 패스 프로파일 (Node · 순수 JS 몫 · 실제 THREE 장면 · 등록순 프레임 루프) —')
console.log(`조립(렌더+useMemo)  ${f(R.buildMs)} ms   메시 ${R.meshN} · 인스턴스 메시 ${R.instN}`)
console.log(`layoutEffect        ${f(R.layoutMs)} ms   effect ${f(R.effectMs)} ms`)
console.log(`프레임 ${FRAMES}개 합      ${f(R.framesMs)} ms   (첫 프레임 ${R.frameMs[0].toFixed(0)} ms · 최대 ${Math.max(...R.frameMs).toFixed(0)} ms)`)
console.log('\n— useFrame 콜백별 (등록순 = R3F 실행순) —')
for (const c of R.perCb) console.log(`  ${f(c.ms)} ms  ${c.comp.padEnd(20)} 첫 일 프레임 ${c.firstWork < 0 ? '-' : c.firstWork}  최대 1프레임 ${c.maxMs.toFixed(0)} ms${c.err ? '  ⚠예외: ' + c.err : ''}`)
console.log('\n— 패스 콘솔 줄 —')
for (const l of R.logs) if (/\[(BAKE|DSK|ROOM|ACH|ethica)/.test(l)) console.log('  ' + l)
if (R.memo) console.log('\n— 굽기 표 —\n  ' + JSON.stringify(R.memo).slice(0, 1500))
console.log(`\n지문 대상: 메시 기하 ${R.meshN + R.instN} · 정점색 ${R.nColor} · 인스턴스색 ${R.nInstColor} · 텍스처 ${R.nTex}`)
if (R.prof) {
  const prof = R.prof, self = {}, byId = new Map(prof.nodes.map((n) => [n.id, n])), dts = prof.timeDeltas || []
  for (let i = 0; i < prof.samples.length; i++) {
    const n = byId.get(prof.samples[i]); if (!n) continue
    const cf = n.callFrame, file = (cf.url || '').split('/').slice(-1)[0] || '(native)'
    const k = `${cf.functionName || '(anon)'}  @${file}:${cf.lineNumber + 1}`
    self[k] = (self[k] || 0) + (dts[i] || 0) / 1000
  }
  const rows = Object.entries(self).sort((a, b) => b[1] - a[1]), tot = rows.reduce((s, r) => s + r[1], 0)
  console.log(`\n— V8 self-time 상위 40 · 프레임 구간만 (표본 합 ${tot.toFixed(0)} ms) —`)
  for (const [k, ms] of rows.slice(0, 40)) console.log(`  ${f(ms)} ms  ${(100 * ms / tot).toFixed(1).padStart(5)}%  ${k}`)
}
if (R.errs.length) { console.log('\n— 예외(대역품 한계일 수 있음) —'); for (const e of R.errs) console.log('  ' + e) }
