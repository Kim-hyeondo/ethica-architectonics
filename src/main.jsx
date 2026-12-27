import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BAKE_FILE_ON, DEV_STRICT_MODE } from './constants.js'
import { bakeFetch } from './bakeMemo.js'

//  ★254-② 굽기 파일을 먼저 받는다(있으면 조명 굽기가 표 읽기로 바뀐다 — 값은 같고 부팅만 빨라진다 · 없거나 낡았으면 즉석 계산 = 구판 동작).
//   받는 동안(로컬 = 즉시 · 공개 사이트 = 몇 MB 내려받기)은 화면이 비어 있다 — 어차피 굽기가 끝나기 전에는 그릴 것이 없다.
const start = (bake) => {
  window.__ethicaBake = bake
  if (bake && bake.ok) console.info(`[ethica bake] 굽기 파일 적재 — 표 ${bake.tables}개 · ${bake.entries.toLocaleString()}항 · ${(bake.bytes / 1048576).toFixed(1)} MB · ${Math.round(bake.ms)} ms`)
  else if (BAKE_FILE_ON) console.info(`[ethica bake] 굽기 파일 없이 뜬다(조명을 즉석에서 굽는다 — 느림): ${bake ? bake.why : ''}`)
  window.__ethicaT0 = performance.now()   // ★216 부팅 계측 기준점 = 모든 import 로드·평가(+ ★254 굽기 파일 받기) 완료 시점(BootProbe가 읽는다)
  //  ★254-③ StrictMode는 개발 서버에서 렌더와 useMemo(= 형태 만들기 전부)를 **두 번** 돌린다(공개 빌드에서는 아무 일도 안 한다). 굽기가 빠져나간 뒤로는 이것이 개발 부팅의 큰 몫이라 스위치를 둔다.
  createRoot(document.getElementById('root')).render(DEV_STRICT_MODE ? <StrictMode><App /></StrictMode> : <App />)
}
if (BAKE_FILE_ON) bakeFetch(import.meta.env.BASE_URL + 'ethica-bake.bin').then(start, () => start(null))
else start(null)
