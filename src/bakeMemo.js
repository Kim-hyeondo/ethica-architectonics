// ★★★254-② 굽기 영속 메모 (2026.12.27 · 현도 "부팅하는 것도 엄청 오래 걸리고 … 전부 알아서 해줘" · ★253 처방 ②)
//  실측: 현도 노트북 첫 화면 111 s 가운데 100 s가 첫 프레임의 '빛 굽기'다(광선·다각형 조도 — 순수 계산). 같은 코드·같은 상수면 결과는 매번 같다.
//  처방: 굽기 패스가 부르는 **점 함수**(한 점·한 법선 → 수 하나)의 결과를 빌드 때 한 번 받아 적어 파일로 싣고(굽기 파일), 부팅 때는 그 표에서 읽는다.
//   패스의 나머지 코드(메시 순회 · 세분 · 용접 · 평활 · 색 쓰기 · 재질 손질)는 **그대로 돈다** — 표가 대신하는 것은 무거운 함수의 반환값뿐이라
//   결과(정점색·인스턴스색·높이맵)는 한 비트도 달라지지 않는다(굽기 하네스의 지문 1,943개 대조가 문다 — bakeBuild.mjs가 굽고 나서 스스로 대조한다).
//  열쇠 = 입력 double들의 **비트열** 해시(64비트 = 32비트 둘). 입력이 한 비트라도 다르면 표에 없다 → 그 점만 즉석 계산(느릴 뿐 틀리지 않는다).
//  표가 낡지 않는다는 보장은 셋이 나눠 진다:
//   ① 굽기 파일은 '소스 전체의 해시'를 머리에 적고, 서버(vite 플러그인 ethicaBake)는 지금 소스의 해시와 같을 때만 내준다(다르면 없는 것 = 즉석 계산).
//   ② 패스마다 표는 **페이지를 연 뒤 첫 실행에만** 쓴다(bakeSession이 두 번째부터 null) — 튜너·방 사건 전환이 일으키는 재굽기는 늘 즉석 계산.
//   ③ 개발 서버에서 코드가 핫 리로드되면 그 순간 표를 전부 버린다.
//  스위치: constants BAKE_FILE_ON = false → 파일을 받지도 않는다(전 구간 즉석 계산 = 구판).
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer)
let H1 = 0, H2 = 0
/** 입력 n개(double)의 비트열 → 32비트 해시 둘(H1·H2에 둔다). seed = 표마다 다른 수 */
function hashKey(seed, k, n) {
  let h1 = (0x9e3779b9 ^ seed) | 0, h2 = (0x85ebca6b ^ Math.imul(seed + 1, 0x27d4eb2f)) | 0
  for (let i = 0; i < n; i++) { F64[0] = k[i]; const lo = U32[0], hi = U32[1]
    h1 = Math.imul(h1 ^ lo, 0xcc9e2d51); h1 = (h1 << 15) | (h1 >>> 17); h1 = Math.imul(h1, 0x1b873593) ^ hi; h1 = (Math.imul((h1 << 13) | (h1 >>> 19), 5) + 0xe6546b64) | 0
    h2 = Math.imul(h2 ^ hi, 0x85ebca77); h2 = (h2 << 13) | (h2 >>> 19); h2 = Math.imul(h2, 0xc2b2ae3d) ^ lo; h2 = (Math.imul((h2 << 17) | (h2 >>> 15), 5) + 0x52dce729) | 0 }
  h1 ^= h1 >>> 16; h1 = Math.imul(h1, 0x85ebca6b); h1 ^= h1 >>> 13; h1 = Math.imul(h1, 0xc2b2ae35); h1 ^= h1 >>> 16
  h2 ^= h2 >>> 15; h2 = Math.imul(h2, 0x2c1b3c6d); h2 ^= h2 >>> 12; h2 = Math.imul(h2, 0x297a2d39); h2 ^= h2 >>> 15
  H1 = h1 >>> 0; H2 = h2 >>> 0
}
const seedOf = (name) => { let s = 0x811c9dc5; for (let i = 0; i < name.length; i++) { s ^= name.charCodeAt(i); s = Math.imul(s, 0x01000193) } return s >>> 0 }

const S = { mode: 'live', key: '', tables: new Map(), rec: null, used: new Set(), why: '', stats: {}, dbg: null }
const statOf = (name) => S.stats[name] || (S.stats[name] = { hit: 0, miss: 0 })

/** 표 하나(읽기 전용) — 열린 주소법. h1·h2·val은 굽기 파일의 배열 그대로(사본 없음) */
function makeTable(name, h1, h2, val) {
  const n = h1.length; let cap = 8; while (cap < n * 2) cap <<= 1
  const slot = new Int32Array(cap), mask = cap - 1
  for (let i = 0; i < n; i++) { let s = h1[i] & mask; while (slot[s]) s = (s + 1) & mask; slot[s] = i + 1 }
  return { name, seed: seedOf(name), n, h1, h2, val, slot, mask }
}
const K = new Float64Array(16)

class Session {
  constructor(pass) { this.pass = pass; this.k = K; this.cache = new Map() }
  _table(id) { let t = this.cache.get(id); if (t === undefined) { const name = this.pass + '/' + id; t = S.mode === 'replay' ? (S.tables.get(name) || null) : { name, seed: seedOf(name) }; this.cache.set(id, t) } return t }
  /** 열쇠 = this.k[0..n) (호출부가 채운다) → 표에 있으면 그 값, 없으면 compute()의 값(녹화 중이면 받아 적는다) */
  get(id, n, compute) {
    const t = this._table(id)
    if (S.mode === 'replay') {
      if (!t) return compute()
      hashKey(t.seed, K, n)
      for (let s = H1 & t.mask, e; (e = t.slot[s]) !== 0; s = (s + 1) & t.mask) if (t.h1[e - 1] === H1 && t.h2[e - 1] === H2) { statOf(t.name).hit++; return t.val[e - 1] }
      statOf(t.name).miss++
      if (S.dbg) { const a = S.dbg[t.name] || (S.dbg[t.name] = []); if (a.length < 16) a.push(Array.from(K.subarray(0, n))) }   // 진단: 빗나간 열쇠 몇 개(globalThis.__ETH_BAKE_DEBUG__ = true일 때만)
      return compute()
    }
    if (S.mode !== 'record') return compute()
    //  녹화: 같은 해시에 다른 입력이 오면(충돌) 또는 같은 입력에 다른 값이 오면(순수하지 않은 함수) 그 열쇠를 버린다(= 부팅 때 즉석 계산) + 장부에 적는다
    let exact = ''; for (let i = 0; i < n; i++) { F64[0] = K[i]; exact += U32[0].toString(36) + '.' + U32[1].toString(36) + ' ' }
    hashKey(t.seed, K, n); const hk = H1 + '_' + H2
    const v = compute()
    let M = S.rec.get(t.name); if (!M) { M = new Map(); S.rec.set(t.name, M) }
    const old = M.get(hk)
    if (S.dbg && n) { const a = S.dbg[t.name] || (S.dbg[t.name] = []); if (a.length < 64) a.push(Array.from(K.subarray(0, n))) }
    if (old === undefined) M.set(hk, { h1: H1, h2: H2, v, exact, bad: typeof v !== 'number' || Number.isNaN(v) })
    else if (old.exact !== exact) { old.bad = true; S.recLog.collide++ }
    else if (!Object.is(old.v, v)) { old.bad = true; S.recLog.impure.push(t.name) }
    else S.recLog.repeat++
    return v
  }
  /** 흔한 꼴: (점 3 · 법선 3 · 덧붙임 수 하나) → 수 */
  pn(id, p, n, extra, compute) { K[0] = p[0]; K[1] = p[1]; K[2] = p[2]; K[3] = n[0]; K[4] = n[1]; K[5] = n[2]; K[6] = extra; return this.get(id, 7, compute) }
}

/** 굽기 패스가 시작할 때 부른다. null = 표 없음(호출부는 원래 함수로 즉석 계산). 패스마다 **한 번만** 표를 내준다(머리말 ②). */
export function bakeSession(pass) {
  if (S.mode === 'live') return null
  if (!S.dbg && typeof globalThis !== 'undefined' && globalThis.__ETH_BAKE_DEBUG__) S.dbg = {}
  if (S.used.has(pass)) return null
  S.used.add(pass)
  return new Session(pass)
}
/** 표를 전부 버린다(핫 리로드 · 스위치) — 이후 전부 즉석 계산 */
export function bakeDisable(why) { if (S.mode === 'replay') { S.mode = 'live'; S.tables.clear(); S.why = why || '' } }
export const bakeState = () => ({ mode: S.mode, key: S.key, why: S.why, dbg: S.dbg || undefined, tables: [...S.tables.values()].map((t) => [t.name, t.n]), stats: S.stats, used: [...S.used] })

// ── 굽기 파일(담는 꼴): 'ETHBAKE1' + u32 머리 길이 + 머리(JSON · utf8) + 8바이트 정렬 채움 + 표마다 [h1 u32×n][h2 u32×n](+ 정렬 채움)[값 f64×n] ──
const MAGIC = 'ETHBAKE1'
/** 굽기 파일(풀린 바이트) → 표 적재. 성공하면 재생 모드. 반환 = { ok, key, tables, entries } | { ok:false, why } */
export function bakeLoad(buf) {
  try {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
    for (let i = 0; i < 8; i++) if (u8[i] !== MAGIC.charCodeAt(i)) return { ok: false, why: '굽기 파일이 아니다' }
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), hl = dv.getUint32(8, true)
    const head = JSON.parse(new TextDecoder().decode(u8.subarray(12, 12 + hl)))
    let off = (12 + hl + 7) & ~7; const ab = u8.byteOffset === 0 && (u8.byteLength === u8.buffer.byteLength) ? u8.buffer : u8.slice().buffer
    S.tables.clear(); let entries = 0
    for (const t of head.tables) { const n = t.n
      const h1 = new Uint32Array(ab, off, n); off += n * 4; const h2 = new Uint32Array(ab, off, n); off += n * 4; off = (off + 7) & ~7
      const val = new Float64Array(ab, off, n); off += n * 8
      S.tables.set(t.name, makeTable(t.name, h1, h2, val)); entries += n }
    S.mode = 'replay'; S.key = head.key || ''; S.used.clear(); S.stats = {}; S.why = ''
    return { ok: true, key: S.key, tables: head.tables.length, entries }
  } catch (e) { S.mode = 'live'; S.tables.clear(); return { ok: false, why: String(e && e.message || e) } }
}
/** 브라우저: 주소에서 굽기 파일을 받아(gzip) 적재한다. 없거나(404 · 낡음) 못 풀면 조용히 즉석 계산으로 간다. */
export async function bakeFetch(url) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0
  try {
    if (typeof fetch !== 'function' || typeof DecompressionStream !== 'function') return { ok: false, why: '이 브라우저는 굽기 파일을 풀 수 없다' }
    const r = await fetch(url, { cache: 'no-cache' })
    if (r.status !== 200 || !r.body || !/octet-stream/.test(r.headers.get('content-type') || '')) { let w = ''; try { w = decodeURIComponent(r.headers.get('x-ethica-bake-why') || '') } catch { /* 머리말 없음 */ } return { ok: false, why: '굽기 파일 없음(' + r.status + (w ? ' · ' + w : '') + ')' } }
    const raw = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const out = bakeLoad(raw); out.ms = (typeof performance !== 'undefined' ? performance.now() : 0) - t0; out.bytes = raw.byteLength
    return out
  } catch (e) { return { ok: false, why: String(e && e.message || e) } }
}

// ── 녹화(빌드 도구 전용 — bakeBuild.mjs가 Node에서 쓴다) ──
export function bakeRecord() { S.mode = 'record'; S.rec = new Map(); S.used.clear(); S.recLog = { collide: 0, repeat: 0, impure: [] }; S.tables.clear() }
/** 녹화한 표 → 굽기 파일 바이트(풀린 꼴 · gzip은 도구가 한다). key = 소스 해시 */
export function bakeDump(key, meta = {}) {
  const tabs = []; let dropped = 0
  for (const [name, M] of [...S.rec].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const es = [...M.values()].filter((e) => !e.bad); dropped += M.size - es.length
    es.sort((a, b) => a.h1 - b.h1 || a.h2 - b.h2); tabs.push({ name, es }) }
  const head = new TextEncoder().encode(JSON.stringify({ key, ...meta, tables: tabs.map((t) => ({ name: t.name, n: t.es.length })) }))
  let size = (12 + head.length + 7) & ~7; for (const t of tabs) { size += t.es.length * 8; size = (size + 7) & ~7; size += t.es.length * 8 }
  const u8 = new Uint8Array(size), dv = new DataView(u8.buffer); for (let i = 0; i < 8; i++) u8[i] = MAGIC.charCodeAt(i)
  dv.setUint32(8, head.length, true); u8.set(head, 12); let off = (12 + head.length + 7) & ~7
  for (const t of tabs) { const n = t.es.length
    new Uint32Array(u8.buffer, off, n).set(t.es.map((e) => e.h1)); off += n * 4; new Uint32Array(u8.buffer, off, n).set(t.es.map((e) => e.h2)); off += n * 4; off = (off + 7) & ~7
    new Float64Array(u8.buffer, off, n).set(t.es.map((e) => e.v)); off += n * 8 }
  return { bytes: u8, tables: tabs.map((t) => [t.name, t.es.length]), entries: tabs.reduce((a, t) => a + t.es.length, 0), dropped, log: S.recLog }
}

//  손잡이 — 빌드 도구(Node)와 개발 콘솔이 번들 밖에서 만진다
if (typeof globalThis !== 'undefined') globalThis.__ETH_BAKE__ = { load: bakeLoad, record: bakeRecord, dump: bakeDump, state: bakeState, disable: bakeDisable }
//  ③ 핫 리로드 = 코드가 바뀌었다 → 표를 버린다
if (import.meta.hot) import.meta.hot.on('vite:beforeUpdate', () => bakeDisable('핫 리로드'))
