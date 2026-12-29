# VOTE 앱 데이터 연동

화면은 vote.html과 css/vote.css, 표시와 이동은 js/vote/page.js가 담당합니다.
상태 아이콘, 육각 왕관 뱃지, 원형 진행 링은 js/vote/marks.js가 만들고 그림은 vote.html의 #vote-marks 스프라이트 한 곳에 있습니다.
js/vote/data.js의 네 비동기 함수를 실제 서비스 호출로 교체하고 isDemo를 false로 설정합니다.
현재 sample.js는 가상 득표수와 월별 결과를 제공하는 개발용 예시입니다. 배너 이미지는 assets/img/sample-vote/에 있으며, 연결이 끝나면 그 폴더의 README.md 순서대로 함께 지웁니다.

## 화면이 받는 값

| 함수 | 반환값 | 호출 시점 |
| --- | --- | --- |
| getMonthlyResults() | { month, category, updatedAt, ranking } 배열 | 페이지 진입. 월 × 부문마다 한 항목. 화면은 가장 최근 월만 쓰고, 첫 부문이 기본값 |
| getGrandPick() | { year, updatedAt, artists } | 페이지 진입 |
| getPolls({ from, to }) | PollSummary 배열 | 페이지 진입. 최근 한 달 범위와 겹치는 투표 전체. 상태 필터는 브라우저에서 처리 |
| getPoll(id) | PollSummary와 ranking (description은 선택) | 상세 주소 진입 및 재시도 |

- month는 한국 시간 기준 YYYY-MM입니다. 확정된 달만 내리면 다음 달에도 HTML 수정 없이 최신 결과가 표시됩니다. 월 선택 UI는 없습니다.
- category는 { id, name }입니다. name이 그대로 탭 글자가 되고, 탭 순서는 배열에서 처음 나온 순서입니다. 부문이 1개이거나 category가 없으면 탭을 숨깁니다. 현재 "부문 A/B"는 자리표시이며 실제 부문명은 확인이 필요합니다.
- 부문 탭은 모든 항목의 부문 합집합입니다. 최신 월에 고른 부문 항목이 없으면 "이번 달에는 해당 부문의 결과가 없습니다.", 항목은 있는데 ranking이 비면 "결과 집계 중입니다."로 표시합니다.
- updatedAt(ISO 8601)은 한국 날짜로 바꿔 "YYYY.MM.DD 기준"으로 표시합니다(히어로, 그랜드픽, 상세 팝업 공통). 값이 없으면 문구를 숨깁니다.
- getGrandPick의 artists는 { artist, badges } 배열입니다. 화면은 badges 많은 순(같으면 받은 순서)으로 "지금 가진 뱃지 개수"만 보여 줍니다 — goal은 화면에 쓰지 않습니다(순위·목표·분모 표시 없음). artist.image(원형 사진 URL)가 없거나 로드에 실패하면 artist.color 원 + 이니셜로 대신합니다.
- Artist는 id, name, group, badge, image, color를 받습니다. group은 그룹명 또는 null(개인), badge는 앱 투표 화면에서 이름 앞에 육각 왕관 뱃지가 붙는지 여부(참/거짓)입니다. image는 공개 이미지 URL 또는 null, color는 대체 배경색입니다.
- ranking은 { rank, artist, votes } 배열입니다. rank와 votes는 숫자입니다. 서버에서 순위·동률을 확정해 순서대로 전달합니다. 월별 시상대는 1·2·3위 각 한 명, 상세 화면은 전 후보를 사용합니다. 득표율(%)은 앱에 없어 표시하지 않습니다. 상세의 원형 링은 1위 득표수 대비 비율이며, 앱 화면(screen-vote.webp)의 링과 득표수를 비교해 추정한 규칙이라 확인이 필요합니다.
- PollSummary는 id, title, status, start, end, updatedAt, leader, banner, bannerText, color를 받습니다. id는 바뀌지 않는 문자열입니다. status는 open, closed, upcoming(시작 전) 중 하나이며 upcoming은 목록에서 제외합니다. 시각은 시간대를 포함한 ISO 8601입니다.
- description은 앱에 투표 설명이 있을 때만 보냅니다. 없으면 설명 줄이 나오지 않습니다. 예시 데이터에는 넣지 않았습니다.
- 상태 표시는 카드에서 아이콘만(진행 = 시계, 종료 = 체크, 스크린리더용 글자 포함), 상세에서는 아이콘과 D-n(마감일은 "오늘 마감", 종료는 "종료")입니다. D-n은 한국 날짜 차이로 셉니다.
- leader는 현재 또는 최종 1위 Artist이며 집계 전에는 null입니다. banner는 가로 세로 비율 1.67의 공개 이미지 URL입니다. 없거나 불러오지 못하면 color와 bannerText를 사용합니다.
- 상세 주소는 vote.html#vote/{id}입니다. 예시로 vote.html#vote/monthly를 열 수 있습니다.
- 조회 실패는 예외로 전달합니다. 빈 결과는 빈 배열로 반환합니다. 실제 투표 제출과 로그인은 앱에서 처리합니다. 이 웹 화면은 읽기 전용이며 자동 실시간 구독은 없습니다.

## 최근 한 달 목록

- 투표 목록은 오늘 기준 최근 30일(data.js의 POLL_WINDOW_DAYS) 안에 한 번이라도 열려 있던 투표를 **개수 제한 없이 전부** 보여줍니다.
- 화면이 getPolls({ from, to })에 Date 두 개를 넘깁니다. 서버는 `start <= to AND end >= from` 조건으로 내려주면 됩니다(페이지네이션 없음 — 한 달치를 한 번에).

## 앱으로 바로가기 버튼

- 상세 팝업 제목 아래(모바일은 하단 고정)에 버튼이 있습니다. 문구는 진행 중이면 "앱에서 투표하기", 종료면 "앱에서 보기".
- 주소는 data.js의 `APP_VOTE_URL` 한 곳에서만 바꿉니다. `{id}`는 투표 id로 치환됩니다. 예) `upick://vote/{id}` 또는 `https://link.upick.app/vote/{id}`
- 지금은 `'#'`(URL 미정)이라 버튼은 보이지만 눌러도 이동하지 않습니다. 실제 주소를 넣으면 새 창으로 열립니다.
