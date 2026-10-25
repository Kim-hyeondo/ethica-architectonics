// _probe_outer.mjs — ★242 바깥 리브 실측 도구(개발 전용 · 배포·번들 무관)
//  장면 조립은 _probe_clf.mjs의 대역 러너를 그대로 쓰고(본문 모듈만 바꿔 끼움), 본문 = _probe_outer_body.mjs.
//  ① 돌출 부재 → 기존 모양 첫 고리 하한(OUTER_PROTRUDE_D 재측정) + 봉투 표 ② 조립된 OuterRibs 고리별 인스턴스 합동·방위 검증
//  ③ --vis: 1p11 이전 웨이포인트에서 기존 고리 너머가 보이는 방향 비율(전 구면 광선 · BVH)
//  사용: node src/_probe_outer.mjs [--vis] [--env]  (--env = 봉투 표 OUTER_PROTRUDE_ENV 줄 출력 — 정면 부채꼴·등불 방 기하가 바뀌면 다시 뽑는다)
import { readFileSync, writeFileSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
const src = readFileSync(join(process.cwd(), 'src/_probe_clf.mjs'), 'utf8')
const A = "join(process.cwd(), 'src/_probe_clf_body.mjs')", B = "'.tmp_probe_clf'", C = "ethica_clf_last.json"
if (src.split(A).length !== 2 || src.split(B).length !== 2) throw new Error('_probe_clf.mjs 러너 앵커가 바뀌었다 — 이 도구를 고쳐라')
const out = src.replace(A, "join(process.cwd(), 'src/_probe_outer_body.mjs')").replace(B, "'.tmp_probe_outer_run'").split(C).join('ethica_outer_last.json')
//  생성 러너는 OS 임시 폴더에 쓰고 끝나면 지운다(repo에 흔적 0 — 러너 본문은 경로를 전부 process.cwd() 기준 절대 경로로 쓴다)
const gen = join(tmpdir(), `ethica_probe_outer_gen_${process.pid}.mjs`)
writeFileSync(gen, out)
process.on('exit', () => { try { rmSync(gen, { force: true }) } catch { /* 무시 */ } })
await import('file://' + gen)
