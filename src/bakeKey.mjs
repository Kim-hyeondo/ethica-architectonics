// bakeKey.mjs — ★254-② 굽기 파일의 열쇠 = '굽기 결과를 바꿀 수 있는 것 전부'의 해시(Node 전용 — 빌드 도구와 vite 플러그인이 같이 쓴다).
//  보수적으로 잡는다: src/의 실행 코드 전부(상수·기하·조명 수학·컴포넌트·굽기 도구) + package-lock.json(three·CSG 버전).
//  검사(check_*)·프로브(_probe_*)·촬영 도구(render_views)·문서는 결과에 못 닿으므로 뺀다. 한 글자라도 바뀌면 열쇠가 달라진다 → 굽기 파일은 '없는 것'이 된다(즉석 계산).
import { createHash } from 'crypto'
import { readdirSync, readFileSync, statSync, existsSync } from 'fs'
import { join, dirname, relative, sep } from 'path'
import { fileURLToPath } from 'url'

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
export const BAKE_DIR = join(ROOT, '.bake'), BAKE_BIN = join(BAKE_DIR, 'ethica-bake.bin'), BAKE_INFO = join(BAKE_DIR, 'ethica-bake.json')
export const BAKE_URL = 'ethica-bake.bin'

const skip = (name) => /^check_.*\.mjs$/.test(name) || /^_probe_.*\.mjs$/.test(name) || name === 'render_views.mjs' || /\.(md|txt|png|zip)$/i.test(name)
function walk(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out); else if (e.isFile() && !skip(e.name)) out.push(p) }
  return out
}
/** 열쇠에 드는 파일 목록(프로젝트 루트 기준 · '/' 구분 · 정렬) */
export function bakeKeyFiles() {
  const fs = walk(join(ROOT, 'src'), []); const lock = join(ROOT, 'package-lock.json'); if (existsSync(lock)) fs.push(lock)
  return fs.map((p) => relative(ROOT, p).split(sep).join('/')).sort()
}
let memo = null
/** 지금 소스의 열쇠(sha256 앞 32자). 파일들의 크기·수정 시각이 그대로면 다시 읽지 않는다(개발 서버가 요청마다 부른다). 줄바꿈(CRLF/LF)은 같게 본다 — 윈도우 체크아웃과 Vercel이 같은 열쇠를 낸다. */
export function bakeKey() {
  const files = bakeKeyFiles()
  const sig = files.map((f) => { const s = statSync(join(ROOT, f)); return f + ':' + s.size + ':' + s.mtimeMs }).join('|')
  if (memo && memo.sig === sig) return memo.key
  const h = createHash('sha256')
  for (const f of files) { h.update(f + '\n'); h.update(readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')); h.update('\n--\n') }
  memo = { sig, key: h.digest('hex').slice(0, 32) }
  return memo.key
}
/** 진단용 — 파일마다의 해시(앞 12자). 두 컴퓨터의 열쇠가 다를 때 어느 파일이 다른지 찾는다(개발 서버: /ethica-bake.bin?files=1) */
export function bakeKeyDetail() {
  return bakeKeyFiles().map((f) => [f, createHash('sha256').update(readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 12)])
}
/** 굽기 파일이 있고 지금 소스와 열쇠가 같은가 → { fresh, key, info?, why? } */
export function bakeFresh() {
  const key = bakeKey()
  if (!existsSync(BAKE_BIN) || !existsSync(BAKE_INFO)) return { fresh: false, key, why: '굽기 파일 없음' }
  try { const info = JSON.parse(readFileSync(BAKE_INFO, 'utf8'))
    if (info.key !== key) return { fresh: false, key, info, why: '소스가 바뀌었다(굽기 파일의 열쇠 ' + String(info.key).slice(0, 8) + ' ≠ 지금 ' + key.slice(0, 8) + ')' }
    if (statSync(BAKE_BIN).size !== info.gzBytes) return { fresh: false, key, info, why: '굽기 파일 크기가 장부와 다르다' }
    return { fresh: true, key, info }
  } catch (e) { return { fresh: false, key, why: '장부를 읽지 못함: ' + (e && e.message) } }
}
