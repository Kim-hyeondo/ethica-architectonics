// bakeBuild.mjs — ★254-② 굽기 파일을 만드는 도구(Node). 실행: `npm run bake` (= node src/bakeBuild.mjs) · 옵션 --force(최신이어도 다시) · --quiet
//  ① 지금 소스의 열쇠를 잰다(bakeKey) — 굽기 파일이 이미 그 열쇠면 할 일 없음.
//  ② **녹화**: 하네스로 App 전체를 조립해 굽기 패스를 '즉석 계산'으로 돌리면서 점 함수의 (입력 해시 → 값)을 받아 적는다. 이때의 결과 지문이 곧 정답이다.
//  ③ **자기 대조**: 방금 적은 표만으로 다시 한 번 굽는다(재생) → 결과 지문(정점색·인스턴스색·기하·높이맵 전부)이 ②와 **한 비트도 다르지 않아야** 파일을 낸다.
//     하나라도 다르면 파일을 내지 않고 실패한다(= 앱은 즉석 계산으로 뜬다 · 느릴 뿐 틀리지 않는다).
//  ④ gzip으로 눌러 `.bake/ethica-bake.bin` + 장부 `.bake/ethica-bake.json`(열쇠 · 항 수 · 크기 · 패스별 시간)에 쓴다. `.bake/`는 git에 올리지 않는다(.gitignore) —
//     개발 서버는 vite 플러그인(bakePlugin.mjs)이 열쇠가 맞을 때만 내주고, 배포 빌드(Vercel)는 플러그인이 그 자리에서 이 도구를 돌려 dist에 싣는다.
import { gzipSync } from 'zlib'
import { mkdirSync, writeFileSync, readFileSync, rmSync, renameSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { runBakeHarness } from './bakeHarness.mjs'
import { bakeKey, bakeFresh, BAKE_DIR, BAKE_BIN, BAKE_INFO } from './bakeKey.mjs'

const passMs = (R) => { const o = {}; for (const c of R.perCb) if (c.ms > 50) o[c.comp] = (o[c.comp] || 0) + Math.round(c.ms); return o }

/** 굽기 파일을 만든다(최신이면 건너뜀). 반환 = { ok, skipped?, key, info?, why? } — 실패해도 던지지 않는다(호출부가 정한다). log = 한 줄 출력 함수 */
export async function buildBake({ force = false, quiet = true, log = console.log } = {}) {
  const key = bakeKey(), st = bakeFresh()
  if (st.fresh && !force) return { ok: true, skipped: true, key, info: st.info }
  const raw = join(tmpdir(), `ethica-bake-${process.pid}.raw`), t0 = Date.now()
  try {
    log(`[굽기] 녹화 시작 — 열쇠 ${key.slice(0, 8)} (${st.why || '강제'}) · 1~3분 걸린다`)
    const R1 = await runBakeHarness({ memoRecord: raw, memoKey: key, memoMeta: { created: new Date().toISOString() }, quiet })
    if (!R1.memo || !R1.memo.entries) return { ok: false, key, why: '녹화된 표가 비었다(굽기 패스가 돌지 않았나?)' }
    if (R1.memo.log.impure.length) log(`[굽기] ⚠같은 입력에 다른 값을 낸 표가 있다(그 항은 뺐다): ${[...new Set(R1.memo.log.impure)].join(', ')}`)
    log(`[굽기] 녹화 끝 — 표 ${R1.memo.tables.length}개 · ${R1.memo.entries.toLocaleString()}항 · 즉석 굽기 ${(R1.framesMs / 1000).toFixed(1)} s. 자기 대조(재생) 시작`)
    const R2 = await runBakeHarness({ memoReplay: raw, quiet })
    const keys = new Set([...Object.keys(R1.snap), ...Object.keys(R2.snap)]), bad = []
    for (const k of keys) if (R1.snap[k] !== R2.snap[k]) bad.push(k)
    if (bad.length) return { ok: false, key, why: `자기 대조 실패 — 표로 구운 결과가 즉석 계산과 ${bad.length}곳 다르다(예: ${bad.slice(0, 3).join(' | ')})` }
    const stats = (R2.memo && R2.memo.stats) || {}; let hit = 0, miss = 0; for (const s of Object.values(stats)) { hit += s.hit; miss += s.miss }
    const bytes = readFileSync(raw), gz = gzipSync(bytes, { level: 9 })
    mkdirSync(BAKE_DIR, { recursive: true })
    const info = { key, created: new Date().toISOString(), tables: R1.memo.tables, entries: R1.memo.entries, dropped: R1.memo.dropped, rawBytes: bytes.length, gzBytes: gz.length,
      fingerprints: keys.size, liveMs: Math.round(R1.framesMs), replayMs: Math.round(R2.framesMs), assembleMs: Math.round(R2.buildMs), hit, miss, livePass: passMs(R1), replayPass: passMs(R2), node: process.version }
    //  파일 → 장부 순서로, 각자 임시 이름에 쓴 뒤 바꿔 끼운다(쓰다 만 파일을 서버가 내주지 않게 · 장부의 gzBytes가 파일 크기와 다르면 '낡음'으로 본다)
    writeFileSync(BAKE_BIN + '.tmp', gz); renameSync(BAKE_BIN + '.tmp', BAKE_BIN)
    writeFileSync(BAKE_INFO + '.tmp', JSON.stringify(info, null, 1)); renameSync(BAKE_INFO + '.tmp', BAKE_INFO)
    log(`[굽기] ✓ 자기 대조 통과(지문 ${keys.size}개 전부 일치 · 적중 ${hit.toLocaleString()} / 빗나감 ${miss}) — 굽기 ${(R1.framesMs / 1000).toFixed(1)} s → ${(R2.framesMs / 1000).toFixed(1)} s · 파일 ${(gz.length / 1048576).toFixed(2)} MB(풀면 ${(bytes.length / 1048576).toFixed(1)} MB) · ${((Date.now() - t0) / 1000).toFixed(0)} s 걸림`)
    return { ok: true, key, info }
  } catch (e) { return { ok: false, key, why: '도구 오류: ' + (e && e.message ? e.message.split('\n')[0] : String(e)) }
  } finally { try { rmSync(raw, { force: true }) } catch { /* 임시 파일 */ } }
}

//  명령줄로 직접 부른 경우
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const A = process.argv.slice(2), r = await buildBake({ force: A.includes('--force'), quiet: A.includes('--quiet') || !A.includes('--verbose') })
  if (r.skipped) console.log(`[굽기] 이미 최신이다 — 열쇠 ${r.key.slice(0, 8)} · ${(r.info.gzBytes / 1048576).toFixed(2)} MB · ${r.info.entries.toLocaleString()}항 (다시 구우려면 --force)`)
  else if (!r.ok) { console.error(`[굽기] ✗ 실패 — ${r.why}\n        굽기 파일 없이도 앱은 뜬다(즉석 계산 · 느릴 뿐).`); process.exit(1) }
}
