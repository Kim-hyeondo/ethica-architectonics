# Ethica Architectonics

스피노자 『에티카』 1부(정리 1~15)를 걸어 다니는 웹 3D 건축 공간으로 옮기는 개인 작업.
공개본: https://ethica-architectonics.vercel.app

## 실행

- **가장 쉬운 방법:** 이 폴더의 `start-ethica.bat`을 더블클릭한다. 서버가 켜지고 브라우저가 열린다. 끌 때는 검은 창에서 `Ctrl+C`.
- 직접 할 때: VS Code로 이 폴더를 열고 터미널(`` Ctrl+` ``)에서 `npm run dev` → `http://localhost:5173`
- `vite`를 못 찾는다는 오류가 나면 `npm install`을 한 번 실행한다.
- 화면이 뜬 뒤 1분쯤은 조명을 굽는 중이다. 그 전의 얼룩·밝기는 결함이 아니다.
- 화면이 옛 상태 같으면 `Ctrl+Shift+R`.

## 조작

| 키 | 동작 |
|---|---|
| W A S D / 방향키 | 걷기 (Shift = 달리기) |
| 마우스 드래그 | 시선 |
| Q / E | 아래 / 위로 비행 |
| Tab, `[` `]` | 지점 목록 · 이전/다음 지점으로 순간이동 |
| V | 좌표 HUD 켜고 끄기 |
| C | 지금 시점의 `free:` 좌표 줄 복사 (Shift+C = 웨이포인트 줄) |
| M | 조형 검토 모드 |
| G / T | 그래프 뷰 / 계단 형태 |

### 개발 튜너 (개발 서버에서만)

| 키 | 무엇 |
|---|---|
| F | 배경색·안개 |
| O | 바깥 리브(배치·모양) |
| K | 회랑 명암 |
| J | 등불 방·출구 통로 명암 |
| L | 구역 I 빛 |
| B | 구역 I 볼륨 진단 |

튜너에서 맘에 드는 값이 나오면 [복사]를 눌러 Claude에게 한 줄을 붙여 준다.

## 문서

| 파일 | 내용 |
|---|---|
| `DESIGN.md` | 설계 상태의 단일 정본(권역 장부 · 규율 · 다음 작업) |
| `Ethica_Architectonics_운용계획_v6.md` | 운용 규칙 |
| `PROJECT_INSTRUCTIONS.md` | claude.ai 프로젝트 지침 칸에 붙이는 글의 정본 |
| `src/constants.js` | 수치의 정본(주석 포함) |

연대기는 노션 'Ethica Architectonics 프로젝트 일지'에 있다.

## 스택

React Three Fiber(Three.js) + Vite · three-bvh-csg · Vercel 배포(push 시 자동). 절차 생성, 손모델 없음.
