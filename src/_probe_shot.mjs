// _probe_shot.mjs — ★243 실화면 촬영(2026.12.25 신설) · **실제 앱을 헤드리스 크롬으로 띄워** 지정 시점을 찍는다(자가 렌더 아님 — WebGL·셰이더·안개·톤매핑·튜너 DOM까지 그대로).
//  규율 1("시각 결함 보고를 받으면 고치기 전에 그 시점을 렌더한다")의 새 도구. `render_views.mjs`(순수 JS z-버퍼)는 기하 판정용으로 그대로 두고,
//  **색·안개·재질·튜너처럼 화면에서만 성립하는 것**은 이걸로 본다. Claude 세션 환경 전용(크롬·playwright 경로가 그쪽 것) — 현도 로컬에서는 돌릴 필요 없다.
//  쓰는 법(둘 다 저장소 루트에서):
//   ① `npx vite --port 5173 --strictPort --host 127.0.0.1` (백그라운드)
//   ② `node src/_probe_shot.mjs <출력폴더> <단계.json>`
//  단계.json = [{ "tag": "이름", "key": "KeyF"(선택 — 먼저 누를 키), "eval": "페이지에서 돌릴 JS"(선택), "views": [[웨이포인트 id | null, yaw° | null, pitch°], ...] }, ...]
//   · 웨이포인트 null = 지금 선 자리 그대로 · yaw null = 웨이포인트 기본 시선 · yaw·pitch는 **도(°)**(HUD `free:` 줄과 같은 단위).
//  ⚠실측(★243): 소프트웨어 GL이라 부팅 ≈ 60~70 s · 프레임 ≈ 8 s(바깥 리브 648기 포함). 시선 맞추기(드래그 흉내)는 시점당 2~3분 — 같은 자리 연속 촬영은 null로.
//  ⚠⚠**촬영 중에 소스를 고치지 마라** — vite HMR이 페이지를 갈아엎어 촬영이 멈춘다(★243에서 한 번 당함). 고치고 → 찍는다.
//  ⚠탭이 숨어 있으면 rAF가 멎는다(현도 PC의 데스크톱 앱 브라우저 창으로는 못 찍었다 — 창이 가려진 동안 스크린샷이 시간 초과).
import { mkdirSync, readFileSync } from 'fs'
const PW = process.env.PLAYWRIGHT_MJS || '/opt/npm-tools/node_modules/playwright/index.mjs'
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome'
const URL0 = process.env.SHOT_URL || 'http://127.0.0.1:5173/'
const { chromium } = await import(PW)
const OUT = process.argv[2], STEPS = JSON.parse(readFileSync(process.argv[3], 'utf8'))
if (!OUT || !Array.isArray(STEPS)) { console.error('사용: node src/_probe_shot.mjs <출력폴더> <단계.json>'); process.exit(2) }
mkdirSync(OUT, { recursive: true })
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a)
const browser = await chromium.launch({ executablePath: CHROME, headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage({ viewport: { width: +(process.env.SHOT_W || 1280), height: +(process.env.SHOT_H || 720) }, deviceScaleFactor: 1 })
page.on('console', (m) => { const t = m.text(); if (/ethica boot|tune\]|rror/.test(t)) log('[console]', t.slice(0, 300)) })
page.setDefaultTimeout(+(process.env.SHOT_TIMEOUT || 600000))
page.on('pageerror', (e) => log('[pageerror]', String(e).slice(0, 400)))
await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 120000 }); log('loaded')
await page.waitForFunction(() => !!window.__ethicaPose && !!window.__ethicaBoot, null, { timeout: 600000, polling: 1000 }); log('boot ok')
const frames = (n) => page.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res(i) : requestAnimationFrame(f)); requestAnimationFrame(f) }), n)
{ const s = Date.now(); while (Date.now() - s < +(process.env.SETTLE || 12000)) { await frames(2); await page.waitForTimeout(500) } } log('settled')   // 베이크 패스가 프레임에 걸쳐 돈다
const pose = () => page.evaluate(() => window.__ethicaPose)
const cx = +(process.env.SHOT_W || 1280) / 2, cy = +(process.env.SHOT_H || 720) / 2
const FR_TELE = +(process.env.FR_TELE || 3), FR_SHOT = +(process.env.FR_SHOT || 2), FR_EVAL = +(process.env.FR_EVAL || 3), DRAG = +(process.env.DRAG_STEPS || 10)   // ★244: 시점이 많으면 2·1·2·2로 줄인다(한 프레임 ≈ 8 s)
async function lookTo(yawDeg, pitchDeg) {     // FirstPersonControls의 드래그 식(yaw −= dx·0.0026)을 그대로 흉내 — 코드에 촬영용 뒷문을 내지 않는다
  for (let it = 0; it < 5; it++) { const p = await pose(); let dy = p.yaw - yawDeg * Math.PI / 180; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = p.pitch - pitchDeg * Math.PI / 180
    if (Math.abs(dy) < 0.003 && Math.abs(dp) < 0.003) break
    const dx = dy / 0.0026, dv = dp / 0.0026, N = DRAG; await page.mouse.move(cx, cy); await page.mouse.down()
    for (let i = 1; i <= N; i++) await page.mouse.move(cx + dx * i / N, cy + dv * i / N); await page.mouse.up(); await frames(FR_SHOT) }
}
await page.keyboard.press('KeyV')             // 좌표 HUD 접기(화면 판정용)
for (const st of STEPS) { try {
  if (st.key) { await page.keyboard.press(st.key); await frames(2) }
  if (st.eval) { log('eval', st.tag, '→', JSON.stringify(await page.evaluate(st.eval)).slice(0, 400)); await frames(FR_EVAL) }
  for (const [wp, yaw, pitch] of st.views || []) {
    if (wp) { await page.evaluate((id) => window.dispatchEvent(new CustomEvent('ethica:teleport', { detail: id })), wp); await frames(FR_TELE) }
    if (yaw != null) await lookTo(yaw, pitch)
    await frames(FR_SHOT); const p = await pose()
    const name = `${OUT}/${st.tag}_${wp || 'here'}${yaw == null ? '' : '_' + yaw + '_' + pitch}.png`
    await page.screenshot({ path: name, timeout: +(process.env.SHOT_TIMEOUT || 600000) })   // ⚠기본 30 s로는 리브 1,600기(12.8M 삼각형) 프레임을 못 기다린다(★244 실측)
    log('shot', name, `free:${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)},${(p.yaw * 180 / Math.PI).toFixed(1)},${(p.pitch * 180 / Math.PI).toFixed(1)}`)
  }
} catch (e) { log('[step failed]', st.tag, String(e).slice(0, 200)) } }   // 한 단계가 실패해도 나머지는 찍는다
await browser.close(); log('done')
