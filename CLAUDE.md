# Ethica Architectonics — CLAUDE.md

이 repo = 스피노자 『에티카』 1부(정리 1~15)를 걸어 다니는 웹 3D 건축 공간으로 구현하는 개인 포트폴리오. 완결 = 1부 완성. 공모전·전시·공개 수준의 작품(출품처·날짜 미정 — 상태 기반). 데스크톱 전용.

**지침의 정본은 `PROJECT_INSTRUCTIONS.md`다(claude.ai 프로젝트 지침과 같은 글).** 이 파일은 로컬에서 Claude Code로 열었을 때를 위한 요약이며, 둘이 어긋나면 `PROJECT_INSTRUCTIONS.md`와 `Ethica_Architectonics_운용계획_v6.md`를 따른다.

@PROJECT_INSTRUCTIONS.md

## 요약 (2026.12.25판)

- **역할:** 현도 = 철학적 해석의 최종 판단 · 미적 결정의 최종 선택 · 권역 '잠정 확정' 선언 · Commit→Push. Claude = 구현 · 측정·규명·검증 · 문서화 · **제안**(조형·색·빛에 대한 아이디어는 묻지 않아도 낸다 — 단 장면의 기본 모습을 바꾸는 것은 현도가 고른 뒤).
- **자동화:** 현도 손에 남는 일은 화면 판정과 Commit→Push 둘뿐. 파일은 작업트리에 직접 고친다. 화면 건은 `src/_probe_shot.mjs`로 직접 찍어 확인한다(가능한 환경에서).
- **정본:** 수치 = `src/constants.js` 주석 · 설계 상태 = repo 루트 `DESIGN.md`(고쳐 쓰기 · `src/` 안에 두지 않는다) · 연대기 = 노션 일지 · 운용 규칙 = `Ethica_Architectonics_운용계획_v6.md`.
- **스택:** React Three Fiber(Three.js) + Vite · three-bvh-csg(`HOLLOW_SUBTRACTION`) · Vercel. 바꾸려면 먼저 제안하고 합의. drei 기각.
- **LOCKED**(상세 = `DESIGN.md` §1·§2-C): 리브만 실체·유일 · 72기 동일 형태·재질 · 1p11 무한 공개 스포 금지. Claude가 바꾸지 않는다 — 다르게 보이면 근거를 들어 말한다.
- **검증(완료 전):** 파일별 문법 `npx -y esbuild "<파일>" --loader:.jsx=jsx --loader:.js=jsx --format=esm --bundle=false` → 검사 스위트(`node src/check_*.mjs`) → `npm run build`(최종 권위) → 화면 건이면 실화면 촬영.
  - ⚠상수 튜닝 후 HMR이 instancedMesh + `useLayoutEffect`(빈 deps)를 못 잡는다 → 하드 리로드(Ctrl+Shift+R).
- **Git:** Claude는 commit/push 하지 않는다. Commit→Push = 현도(GitHub Desktop · 공개 사이트가 바뀌는 관문). 편집 뒤 무엇이 왜 바뀌었는지와 push 대상 파일을 알린다. 작업 중 `git checkout <파일>`·`git stash` 금지(DESIGN.md §1 규율 16).
- **종료(산출물마다):** `DESIGN.md` 갱신 → 노션 일지(연결돼 있을 때 — 아니면 현도에게 알린다) → push 대상 목록.
- **로컬:** `C:\Users\김현도\ethica-architectonics` · `start-ethica.bat` 더블클릭 또는 `npm run dev` → localhost:5173.
- **말투:** 솔직하고 구체적으로. 막연한 칭찬 말고 실질적 피드백과 반박. 현도는 3D/웹·터미널 초보 — 무엇을 왜 하는지 초보가 이해하게.
