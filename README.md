# 🧚‍♀️ 집중요정 (Focus Fairy)

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-FFDD00?style=flat&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/shimsuyeon)

슬랙 기반 집중 시간 트래커 봇 — 멀티 워크스페이스 지원

> 📖 [집중요정 개발기 — 쓰던 봇이 유료 전환? 그럼 직접 만들지](https://developer-dreamer.tistory.com/217)

## ✨ 기능

| 명령어      | 설명                                                                     |
| ----------- | ------------------------------------------------------------------------ |
| `/start`    | 집중 시작 + 계획 추가 버튼 (텍스트 입력, `/start plan` 모달)             |
| `/end`      | 집중 종료 (임계값 초과 시 확인 버튼 + 수동 입력: `/end 2시간 30분`)      |
| `/pause`    | 집중 일시정지 (휴식 시간 자동 차감)                                      |
| `/resume`   | 집중 재개                                                                |
| `/today`    | 오늘 팀원들의 집중 현황                                                  |
| `/mystats`  | 나의 현재·이번 주·누적 집중 통계                                         |
| `/weekly`   | 이번 주 팀원 집중 랭킹                                                   |
| `/report`   | 기간별 리포트 (`thisweek`, `lastweek`, `thismonth`, `26-01-01 26-01-07`) |
| `/export`   | 집중 기록 내보내기 (`text`, `graph`, `csv`) — 카테고리별 색상 그래프     |
| `/pattern`  | 집중 패턴 분석 (`time`, `day`, 월별 조회: `26-02`)                       |
| `/cheer`    | 팀원에게 :fairy-coffee: 응원 보내기 (`leaderboard`, `leaderboard received`) |
| `/settings` | 워크스페이스 설정 (자동 기록 임계값, 기본 시간대, 라벨 표시 모드)        |
| `/settings sync` | Slack status 자동 동기화 연결/해제                                  |
| `/settings extension` | 크롬 익스텐션 연결 토큰 발급                                   |
| `/settings app` | 폰 웹앱(홈 화면 앱) 연결 링크·코드                                  |

> 💡 다른 Slack 앱(예: Hermes Agent)과 명령어가 충돌할 때는 `/fstart`, `/fend`, `/fpause`, `/fresume` alias를 사용하세요. 자세한 내용은 [docs](https://focus-fairy-docs.pages.dev/commands/aliases/) 참고.
>
> `/start` 실행 시 본인에게만 보이는 ephemeral 컨트롤 패널(일시정지/종료/통계 버튼)이 함께 표시돼서, 슬래시 명령어를 다시 치지 않고도 세션을 조작할 수 있어요.
>
> 🏠 Slack 사이드바에서 봇 이름을 클릭하면 **App Home 탭**에서 본인 통계(오늘/이번 주/전체 누적 + 팀 내 랭킹)와 빠른 진입 버튼을 한눈에 볼 수 있어요. 자세한 내용은 [App Home 가이드](https://focus-fairy-docs.pages.dev/home/) 참고.
>
> 🧩 **크롬 익스텐션**으로 Slack에 들어가지 않고 툴바 팝업에서 세션을 시작·쉬어가기·종료하고, 오늘 함께 집중한 팀원과 집중한 날마다 열매가 열리는 **이번 달의 나무**와 통계를 볼 수 있어요. 여러 워크스페이스 전환도 지원해요. [크롬 웹스토어](https://chromewebstore.google.com/detail/hoaigcnbolebecjdidhnhkjdmohhiclp)에서 설치하고, 연결 방법은 [익스텐션 가이드](https://focus-fairy-docs.pages.dev/extension/) 참고.
>
> 📱 **모바일 웹앱**: `/app` 을 폰 홈 화면에 추가하면 앱스토어 없이 같은 화면을 앱처럼 쓸 수 있어요. 익스텐션 팝업 코드를 그대로 쓰고(`scripts/build-web.mjs` 가 `dist/web` 으로 모음, deploy·dev 때 자동), 연결은 `/settings app` 의 링크나 8자리 코드로 해요. [웹앱 가이드](https://focus-fairy-docs.pages.dev/app/) 참고.

## 🛠 기술 스택

- **Cloudflare Workers** - 서버리스 배포
- **Cloudflare KV** - 데이터 저장
- **Slack Slash Commands & Interactivity** - 인터페이스 (모달, 버튼, 체크리스트)
- **TypeScript**

## 🚀 배포

```bash
# 개발 서버
npm run dev

# 배포
npx wrangler deploy

# 시크릿 설정 (멀티 워크스페이스)
echo '{"TEAM_ID_1":"xoxb-...", "TEAM_ID_2":"xoxb-..."}' | npx wrangler secret put SLACK_BOT_TOKENS
```

> 📊 **운영자 사용 현황**: `npm run usage` (로컬 전용, wrangler 로그인 필요). 운영 KV를 읽기만 해서 워크스페이스별 7일·30일 사용자, 주별 신규·유지율, 일별 사용자, 익스텐션·웹앱·기능 사용 비율 같은 **합계만** 터미널에 출력해요. `-- --json` 으로 JSON. Claude Code에서는 `/usage` 스킬로 요약할 수 있어요.

## 🌳 집중의 나무 (Focus Tree)

도메인 접속 시 팀의 집중 현황을 시각화한 랜딩 페이지

- 팀원별 주간 집중시간을 **열매**로 표현
- 현재 집중 중인 멤버는 **반짝반짝** 애니메이션
- 주가 지날수록 나무가 성장하는 모습 🌱→🌳

## 🧚‍♀️ 특징

- 요정 컨셉의 커스텀 이모지 (:fairy-wand:, :fairy-fire: 등)
- 세션 종료 시 랜덤 격려 메시지 15종
- **유저 타임존 지원** — Slack 프로필 타임존 기반 시간 표시 + 혼합 타임존 자동 감지
- **멀티 워크스페이스 지원** — Slack OAuth로 원클릭 설치
- **온보딩 가이드** — 커스텀 이모지 등록부터 봇 초대까지 단계별 안내
- **계획 & 체크리스트** — 집중 시작 시 계획 입력 + 실시간 체크리스트 토글
- **카테고리 태그** — 세션별 카테고리 분류 (운동/독서/사이드/공부/취미/기타)
- **팀원 응원** — `/cheer @팀원`으로 :fairy-coffee: 커피 보내기 (하루 5잔 제한, 주간 랭킹)
- **일시정지/재개** — `/pause`로 휴식, `/resume`으로 재개 (휴식 시간 자동 차감)
- **워크스페이스 설정** — `/settings`로 자동 기록 임계값, 기본 시간대, 라벨 모드 관리
- **Slack status 동기화** — `/start`, `/pause`, `/end` 시 Slack status 자동 변경 (opt-in)
- **세션 소유자 가드** — 타인의 체크리스트/버튼 조작 방지

---

# 📋 릴리즈 노트

## [1.14.0] - 2026-05-01

### ✨ 새로운 기능

- **Slack status 자동 동기화** — 집중 세션 상태를 Slack status에 자동 반영
  - `/start` → 💻 집중 중
  - `/pause` → ☕ 잠깐 자리비움
  - `/resume` → 💻 집중 중 복귀
  - `/end` → status 초기화
  - 사용자 개별 OAuth 동의 방식 (opt-in) — 기존 사용자 영향 없음
- **`/settings sync`** — Slack status 동기화 연결/해제 관리
  - 연결 상태 확인, OAuth 권한 연결, 연결 해제
- **`/help` 업데이트** — `/settings sync` 명령어 안내 추가

### 🔧 기술 개선

- User OAuth 플로우 추가 (`/slack/oauth/user-install`, `/slack/oauth/user-callback`)
- `users.profile:write` User Token Scope로 Slack status 변경
- `setUserStatus`, `clearUserStatus` 유틸 함수 추가
- 토큰 무효화 시 자동 정리 (`token_revoked`, `invalid_auth` 감지)

---

## [1.12.0] - 2026-03-24

### ✨ 새로운 기능

- **유저 타임존 지원** — Slack 프로필의 타임존 기반으로 시간 표시
  - 각 유저의 로컬 시간으로 `/start`, `/end`, `/pause`, `/resume` 메시지 표시
  - 혼합 타임존 자동 감지: 다른 시간대 유저가 감지되면 `(KST)`, `(ET)` 등 라벨 자동 표시
  - `/settings`에서 라벨 표시 모드 설정 (자동/항상/표시안함)
- **`/settings` 워크스페이스 설정 모달** — 워크스페이스별 설정 관리
  - 자동 기록 임계값 (시간) — `/end` 시 확인 버튼이 표시되는 기준
  - 기본 시간대 — 팀 집계에 사용되는 기준 시간대 (10개 주요 시간대)
  - 시간대 라벨 표시 모드 — 자동(혼합 시), 항상, 표시안함
- **`/end` "그대로 기록하기" 버튼** — 자동 기록 임계값 초과 시 확인 버튼 표시
  - 계산된 시간 그대로 기록하거나, `/end 2시간 30분`으로 수동 입력 가능

### 🔧 기술 개선

- `getUserName` → `fetchUserInfo` 리팩토링: 이름 + 타임존을 한 번의 API 호출로 캐싱
- `formatTime`에 `timezone`, `showLabel` 파라미터 추가
- `WorkspaceSettings` 타입 확장 (`defaultTimezone`, `timezoneLabelMode`, `mixedTimezones`)
- `TZ_LABELS` 매핑으로 Cloudflare Workers 환경에서 안정적인 타임존 약어 표시

---

## [1.11.0] - 2026-03-24

### ✨ 새로운 기능

- **`/pause` 일시정지** — 집중 세션을 일시정지하고 휴식
- **`/resume` 재개** — 일시정지된 세션을 다시 시작
- 휴식 시간은 `/end` 시 자동 차감되어 순수 집중 시간만 기록
- `/end` 메시지에 휴식 시간 표시 (예: `3시간 (휴식 30분 제외)`)

### 🔧 기술 개선

- Session 타입에 `pauseDuration` 필드 추가
- KV 체크인 데이터에 `pausedAt`, `totalPauseDuration` 저장

---

## [1.10.0] - 2026-03-17

### ✨ 새로운 기능

- **`/cheer` 팀원 응원** — HeyTaco 스타일 :fairy-coffee: 커피 응원 기능
  - `/cheer @팀원 [메시지]` — 커피 보내기 (하루 5잔 제한)
  - `:fairy-coffee:` 이모지 개수만큼 여러 잔 전송 가능
  - `/cheer leaderboard` — 이번 주 커피 히어로 (보낸 커피 기준)
  - `/cheer leaderboard received` — 이번 주 인기스타 (받은 커피 기준)
- **`/start` 기본 버튼** — `/start`만 입력해도 "계획 추가" 버튼 표시 (`/start add` 제거)
- **`/export graph` 카테고리 색상** — 세션 카테고리별 파스텔 색상 스택 막대 그래프
  - 운동(초록) / 독서(파랑) / 사이드(보라) / 공부(노랑) / 취미(청록) / 기타(코랄)
  - 카테고리별 합계 시간 하단 표시
- **세션 소유자 가드** — 타인의 체크리스트/버튼 클릭 시 ephemeral 경고

### 🔧 기술 개선

- `postEphemeral` 유틸 함수 추가 (chat.postEphemeral API)
- `lookupUserByName` 함수 추가 (@username 평문 멘션 대응)
- Chart.js v2 스택 차트 설정 적용 (QuickChart.io 호환)

---

## [1.9.0] - 2026-03-17

### ✨ 새로운 기능

- **`/start` 계획 입력** — 집중 시작 시 오늘의 계획을 함께 기록
  - `/start 텍스트` — 간단한 한 줄 계획 입력
  - `/start plan` — 모달로 여러 줄 계획 입력 + 카테고리 선택
  - 계획 추가 버튼 → 체크리스트 토글 + 계획 수정 기능
- **체크리스트 토글** — 등록한 계획을 실시간으로 완료 체크
  - 완료/취소 버튼으로 진행 상황 추적
  - `/end` 시 체크리스트 메시지 자동 비활성화 (버튼 제거)
  - 종료 메시지에 계획 달성 현황 표시 (예: 2/3 완료)
- **세션 카테고리 태그** — 모달에서 카테고리 선택 (운동/독서/사이드/공부/취미/기타)
  - 기본값 "기타", 계획 미입력 시 카테고리명이 계획으로 사용
- **`/pattern` 월별 조회** — `/pattern 26-02`로 특정 월의 집중 패턴 분석

### 🔧 기술 개선

- Slack Interactivity 핸들러 추가 (`/slack/interactions`)
  - 모달 제출 (`view_submission`) 및 버튼 클릭 (`block_actions`) 처리
- Session 타입에 `label`, `checked`, `tag` 필드 추가
- KV 체크인 데이터 JSON 구조 확장 (하위호환 유지)
- Vitest 기반 단위 테스트 추가 (8개 테스트)

---

## [1.8.1] - 2026-03-09

### ✨ 개선

- 설치 완료 페이지에 사용 가능한 커맨드 목록 표시
  - 팀원에게 스크린샷으로 공유할 수 있도록 별도 카드로 분리

### 🐛 버그 수정

- `/report` 잘못된 키워드 입력 시 에러 메시지가 틀린 포맷을 안내하던 문제 수정

---

## [1.8.0] - 2026-02-05

### ✨ 새로운 기능

- **멀티 워크스페이스 배포** — Slack OAuth 2.0 기반 공개 설치 지원
  - 설치 URL 하나로 어떤 워크스페이스든 집중요정을 추가 가능
  - 워크스페이스별 봇 토큰을 KV에 자동 저장·관리
- **온보딩 가이드 페이지** 신규 추가
  - 커스텀 이모지 등록 → 봇 설치의 2단계 안내
  - 프로그레시브 디스클로저 UI로 단계별 진행
  - 이모지 등록/미등록 비교 이미지 제공
  - 워크스페이스 URL 유연 입력 (서브도메인, 전체 URL 모두 지원)
- **설치 완료 페이지** — 봇 초대 안내 및 커맨드 사용법 제공

### 🎨 UI/UX

- 이모지 등록을 선택 사항으로 분리 (등록할래요 / 건너뛰기)
- 벌크 이모지 등록 도구 안내 및 ZIP 다운로드 제공
- `/invite @집중요정` 복사 가능한 코드 블록 형태로 제공

### 🔧 기술 개선

- `src/oauth.ts` → `src/pages/install/` 모듈 분리 (styles, render, images, index)
- 이미지 에셋을 GitHub raw URL로 관리하여 번들 사이즈 최적화

---

## [1.7.1] - 2026-02-26

### 🐛 버그 수정

- 이번 주 첫 집중 중인 사용자가 Focus Tree에 표시되지 않는 버그 수정
  - `KV.list()`로 체크인 중인 전체 유저 탐색하도록 변경
  - 진행 중인 세션의 경과 시간도 실시간 반영

---

## [1.7.0] - 2026-02-12

### ✨ 새로운 기능

- **집중의 나무 (Focus Tree)** 랜딩 페이지 추가
  - 도메인 접속 시 팀원들의 집중 데이터를 시각화
  - 팀원별 주간 집중시간을 열매로 표현 (크기 = 집중시간)
  - 현재 집중 중인 멤버 열매에 펄스 애니메이션 🔥
  - 반딧불이 배경 애니메이션으로 신비로운 분위기

### 🎨 UI/UX

- 이번 주 (월~일) 기준 데이터 표시
- 열매 hover 시 집중시간 툴팁
- Tangerine 필기체 폰트로 우아한 제목
- 하단 통계: 팀원 수, 총 집중시간, 집중 중인 인원

### 🔧 기술 개선

- 랜딩 페이지 모듈화 (`src/pages/landing/`)
- CSS 변수 기반 스타일 관리
- `DEFAULT_TEAM_ID` 환경변수로 이동 (보안)

---

## [1.6.1] - 2026-02-05

### 🐛 버그 수정

- `/pattern` 명령어 응답 속도 개선
  - KV 읽기를 순차 → 병렬 처리로 변경
  - 30일치 데이터를 동시에 읽어 Slack 3초 타임아웃 해결

---

## [1.6.0] - 2026-01-19

### ✨ 새로운 기능

- `/pattern` 명령어 추가: 집중 패턴 분석
  - `/pattern` - 전체 패턴 요약 (시간대, 요일, 평균 세션 등)
  - `/pattern time` - 시간대별 가로 막대 그래프
  - `/pattern day` - 요일별 가로 막대 그래프 (주말 강조)

### 📊 분석 항목

- 가장 집중 잘 되는 시간대
- 가장 많이 집중한 요일
- 평균 세션 길이
- 최장 세션 기록
- 주간 평균

---

## [1.5.0] - 2026-01-19

### ✨ 새로운 기능

- `/export` 명령어 추가: 개인 집중 기록 내보내기
  - `/export` 또는 `/export text` - 텍스트 목록 (본인에게만 표시)
  - `/export graph` - 일별 막대 그래프 이미지 (본인에게만 표시)
  - `/export csv` - CSV 파일 (DM으로 전송)
  - 기간 지정 가능: `thisweek`, `lastweek`, `thismonth`, `26-01-01 26-01-15`

### 📋 사용 예시

```
/export                     → 이번 주 텍스트
/export graph lastweek      → 지난 주 그래프
/export csv thismonth       → 이번 달 CSV 파일
/export text 26-01-01 26-01-15  → 특정 기간 텍스트
```

---

## [1.4.0] - 2026-01-13

### ✨ 새로운 기능

- 모든 명령어 입력 시 명령어가 채널에 표시되지 않도록 개선
  - `/start`, `/end`: 본인에게 짧은 확인 메시지, 채널에 공지 (멘션)
  - `/today`, `/mystats`: 결과가 본인에게만 표시
  - `/weekly`, `/report`: 채널에 "OOO님이 조회했어요" + 결과 표시

### 🐛 버그 수정

- 일요일 밤~월요일 새벽 세션의 주간 누적 시간 표시 오류 수정
  - 세션을 시작 시간 기준으로 저장
  - "이번 주" / "지난 주" 라벨 동적 표시

### 🔧 개선

- `/today`, `/weekly`, `/report` 리포트에서 멘션(@) 대신 이름 표시
- GitHub 레포지토리 기반 개발 환경으로 전환
- 코드 모듈화로 유지보수성 향상

---

## [1.3.0] - 2026-01-08

### ✨ 새로운 기능

- `/end` 시간 수동 입력 기능 추가
  - 6시간 초과 시 실제 집중 시간 직접 입력 가능
  - 예: `/end 2시간 30분`
- 요정 컨셉의 커스텀 이모지 추가 (:fairy-wand:, :fairy-fire: 등)
- 세션 종료 시 랜덤 격려 메시지 15종

### 💡 사용 예시

> 밤 11시에 `/start` → 깜빡 잠들어서 → 다음날 아침 `/end 3시간` 입력

---

## [1.2.0] - 2026-01-07

### ✨ 새로운 기능

- `/report` 명령어 추가: 기간별 집중 시간 조회
  - `/report thisweek` - 이번 주
  - `/report lastweek` - 지난 주
  - `/report thismonth` - 이번 달
  - `/report 26-01-01 26-01-07` - 특정 기간

---

## [1.0.0] - 2026-01-07

### 🎉 첫 출시

슬랙 기반 집중 시간 트래커 봇

### 📌 주요 기능

- `/start` - 집중 시작
- `/end` - 집중 종료
- `/weekly` - 이번 주 랭킹 리포트
- `/mystats` - 내 집중 통계 (이번 주 / 전체 누적)
- `/today` - 오늘 집중한 사람들 현황
