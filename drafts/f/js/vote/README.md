# VOTE 앱 데이터 연동

화면은 vote.html과 css/vote.css, 표시와 이동은 js/vote/page.js가 담당합니다.
js/vote/data.js의 세 비동기 함수를 실제 서비스 호출로 교체하고 isDemo를 false로 설정합니다.
현재 sample.js는 가상 득표수와 월별 결과를 제공하는 개발용 예시입니다.

## 화면이 받는 값

| 함수 | 반환값 | 호출 시점 |
| --- | --- | --- |
| getMonthlyResults() | { month, ranking } 배열 | 페이지 진입. 확정 월 최신순. 첫 항목이 기본값 |
| getPolls({ from, to }) | PollSummary 배열 | 페이지 진입. 최근 한 달 범위와 겹치는 투표 전체. 상태 필터는 브라우저에서 처리 |
| getPoll(id) | PollSummary와 description, ranking | 상세 주소 진입 및 재시도 |

- month는 한국 시간 기준 YYYY-MM입니다. 확정된 달만 내리면 다음 달에도 HTML 수정 없이 최신 결과가 표시됩니다. 예시의 최근 12개월 제한은 실제 화면에는 없습니다.
- Artist는 id, name, image, color를 받습니다. image는 공개 이미지 URL 또는 null, color는 대체 배경색입니다.
- ranking은 { rank, artist, votes } 배열입니다. rank와 votes는 숫자입니다. 서버에서 순위·동률을 확정해 순서대로 전달합니다. 월별 시상대는 1·2·3위 각 한 명, 상세 화면은 전 후보를 사용합니다. 득표율 분모는 전달된 모든 후보의 표 합계입니다.
- PollSummary는 id, title, status, start, end, updatedAt, leader, banner, bannerText, color를 받습니다. id는 바뀌지 않는 문자열입니다. status는 open 또는 closed입니다. 시각은 시간대를 포함한 ISO 8601입니다.
- leader는 현재 또는 최종 1위 Artist이며 집계 전에는 null입니다. banner는 가로 세로 비율 1.67의 공개 이미지 URL입니다. 없거나 불러오지 못하면 color와 bannerText를 사용합니다.
- 상세 주소는 vote.html#vote/{id}입니다. 예시로 vote.html#vote/monthly를 열 수 있습니다.
- 조회 실패는 예외로 전달합니다. 빈 결과는 빈 배열로 반환합니다. 실제 투표 제출과 로그인은 앱에서 처리합니다. 이 웹 화면은 읽기 전용이며 자동 실시간 구독은 없습니다.

## 최근 한 달 목록 (2026-12-23 피드백)

- 투표 목록은 오늘 기준 최근 30일(data.js의 POLL_WINDOW_DAYS) 안에 한 번이라도 열려 있던 투표를 **개수 제한 없이 전부** 보여줍니다.
- 화면이 getPolls({ from, to })에 Date 두 개를 넘깁니다. 서버는 `start <= to AND end >= from` 조건으로 내려주면 됩니다(페이지네이션 없음 — 한 달치를 한 번에).
- status는 open, closed 외에 upcoming(시작 전)을 보낼 수 있으며, 화면은 upcoming을 목록에서 제외합니다.

## 앱으로 바로가기 버튼

- 상세 팝업 설명 아래에 버튼이 있습니다. 문구는 진행·종료 상관없이 "앱에서 투표하기".
- 주소는 data.js의 `APP_VOTE_URL` 한 곳에서만 바꿉니다. `{id}`는 투표 id로 치환됩니다. 예) `upick://vote/{id}` 또는 `https://link.upick.app/vote/{id}`
- 지금은 `'#'`(URL 미정)이라 버튼은 보이지만 눌러도 이동하지 않습니다. 실제 주소를 넣으면 새 창으로 열립니다.
