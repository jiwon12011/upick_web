/* UPICK 시상식 투표 사례 데이터 — projects.html 카드(page.js) + award-detail.html 상세(award-detail.js)가 같이 쓴다.

   ── 카드가 쓰는 필드(바꾸면 projects 카드도 바뀜) ──
   id · name · year · period(카드용 짧은 표기, 원문 그대로) · poster · sortDate(정렬: 시상식 날짜)

   ── 상세 전용 필드 ──
   nameKo       한글 시상식명(상세 히어로 부제)
   edition      회차 표기('제2회' 등, 없으면 생략)
   voteStart/voteEnd  투표 기간 ISO 날짜. 해를 넘기는 기간도 정확히 표기하려고 따로 둔다
                      (예: 제2회 디 어워즈 = 2025-12-26 ~ 2026-01-29, 시상식은 2026년)
   posterAlt    포스터 대체 텍스트
   posterMid    상세 히어로용 800w 중간본 경로(-1130h, 선택). 휴대폰 3x가 1132w 대신 받는다(js/showcase/poster-srcset.js). 없으면 생략
   source       시상식 정보 출처 링크(참고용 기록 — 화면에는 쓰지 않음)
   winners      [{ category, name, group?, photo, wide?, pos? }]
                  name  = 수상자 이름(개인 수상이면 멤버명, 그룹 수상이면 그룹명)
                  group = 개인 수상자의 소속 그룹(화면엔 '투모로우바이투게더 연준'처럼 함께 표기)
                  photo = 아티스트 이미지 경로. 비워 두면 이니셜 플레이스홀더가 나온다.
                  wide  = 그룹 단체 사진(가로 978×600). 행 나누기에서 개인의 두 배 폭으로 센다(배치는 award-detail.js가 계산).
                  pos   = 사진 초점(object-position). 얼굴이 한쪽으로 치우친 개인 사진만, 없으면 가운데. 예) "60% 50%"
   news         [{ title, source, date:'YYYY-MM-DD', url, thumb }]  관련 뉴스·소식. 비어 있으면 '관련 소식 준비 중' 카드.
                  ※ 실제 기사만 넣는다(제목·언론사명은 기사 원문 그대로). thumb는 선택(없으면 그라데이션 면).

   ── 아티스트 이미지 넣는 법 ──
   1) 파일: assets/img/awards/winners/{영문-소문자-하이픈}.webp — 여러 시상식에 나오는 아티스트는 한 파일을 같이 쓴다
            예) .../winners/yeonjun.webp, .../winners/txt.webp
   2) 규격: 개인 = 정사각 600×600 이상(모든 시상식 4:5 틀 — 좌우가 조금 잘림) · 그룹 = 가로 978×600 이상 + wide: true · webp
   3) 해당 winner의 photo 에 경로를 적으면 끝. 사용 권한(소속사 제공·보도용 등)이 확인된 사진만.

   ── 관련 소식 미리보기 ──
   award-detail.html?id=kma-2026&demo=1 → news가 비어 있어도 '예시' 카드 3장을 보여 준다(시안 확인 전용, 실제 기사 아님).
*/
export const externalAwards = [
  {
    id: 'apan-2026',
    name: '2026 APAN STAR AWARDS',
    year: '2026',
    period: '11월 19일 ~ 12월 15일',
    voteStart: '2026-11-19',
    voteEnd: '2026-12-15',
    poster: 'assets/img/awards/apan-star-awards-2026-1000h.webp',
    posterMid: 'assets/img/awards/apan-star-awards-2026-1130h.webp',
    posterAlt: '2026 APAN STAR AWARDS 포스터',
    sortDate: '2026-12-23',
    source: 'https://sports.khan.co.kr/article/202611192203003/',
    winners: [],
    news: []
  },
  {
    id: 'kma-2026',
    name: 'KM CHART AWARDS',
    nameKo: 'KM차트 어워즈',
    year: '2026',
    period: '5월 6일 ~ 7월 6일',
    voteStart: '2026-05-06',
    voteEnd: '2026-07-06',
    poster: 'assets/img/awards/km-chart-awards-2026-1000h.webp',
    posterMid: 'assets/img/awards/km-chart-awards-2026-1130h.webp',
    posterAlt: '2026 KMA 포스터',
    sortDate: '2026-07-25',
    source: 'https://namu.wiki/w/KM차트%20어워즈',
    winners: [
      { category: '베스트 인기 남자 그룹상', name: '투모로우바이투게더', photo: 'assets/img/awards/winners/txt.webp', wide: true },
      { category: '베스트 인기 여자 그룹상', name: '유니스', photo: 'assets/img/awards/winners/unis.webp', wide: true },
      { category: '글로벌 라이징 스타상', name: '롱샷', photo: 'assets/img/awards/winners/longshot.webp', wide: true },
      { category: '베스트 인기 솔로 남자 가수상', group: '투모로우바이투게더', name: '연준', photo: 'assets/img/awards/winners/yeonjun.webp', pos: '60% 50%' },
      { category: '베스트 인기 솔로 여자 가수상', group: '에스파', name: '윈터', photo: 'assets/img/awards/winners/winter.webp', pos: '10% 50%' },
      { category: '베스트 인기 트로트상', name: '영탁', photo: 'assets/img/awards/winners/youngtak.webp' },
      { category: '베스트 인기곡상', name: '투모로우바이투게더', photo: 'assets/img/awards/winners/txt.webp', wide: true }
    ],
    news: []
  },
  {
    id: 'd-awards-2026',
    name: 'D Awards · 제2회',
    nameKo: '디 어워즈',
    edition: '제2회',
    year: '2026',
    period: '12월 26일 ~ 1월 29일',
    voteStart: '2025-12-26',
    voteEnd: '2026-01-29',
    poster: 'assets/img/awards/d-awards-2026-1000h.webp',   // 카드용 축소본(707×1000 q70, 165→63KB). 원본이 1390h라 -1600h 대신 원본을 상세용 큰 후보로
    posterLarge: ['assets/img/awards/d-awards-2026.webp', 983],
    posterMid: 'assets/img/awards/d-awards-2026-1130h.webp',
    posterAlt: '제2회 디 어워즈 포스터',
    sortDate: '2026-02-11',
    source: 'https://namu.wiki/w/디%20어워즈',
    winners: [
      { category: '글로벌 유픽 초이스(남)', name: '희승', photo: 'assets/img/awards/winners/heeseung.webp' },
      { category: '글로벌 유픽 초이스(여)', group: '에스파', name: '카리나', photo: 'assets/img/awards/winners/karina.webp' },
      { category: '베스트 솔로 인기상(남)', name: '최립우', photo: 'assets/img/awards/winners/choi-ripwoo.webp' },
      { category: '베스트 솔로 인기상(여)', group: '블랙핑크', name: '제니', photo: 'assets/img/awards/winners/jennie.webp' },
      { category: '베스트 그룹 인기상(남)', name: '엔하이픈', photo: 'assets/img/awards/winners/enhypen.webp', wide: true },
      { category: '베스트 그룹 인기상(여)', name: '베이비몬스터', photo: 'assets/img/awards/winners/babymonster.webp', wide: true },
      { category: '베스트 라이징 스타(남)', name: '아홉', photo: 'assets/img/awards/winners/ahof.webp', wide: true },
      { category: '베스트 라이징 스타(여)', name: '이즈나', photo: 'assets/img/awards/winners/izna.webp', wide: true }
    ],
    news: []
  },
  {
    id: 'd-awards-2025',
    name: 'D Awards · 제1회',
    nameKo: '디 어워즈',
    edition: '제1회',
    year: '2025',
    period: '1월 13일 ~ 2월 13일',
    voteStart: '2025-01-13',
    voteEnd: '2025-02-13',
    poster: 'assets/img/awards/d-awards-2025.webp',
    posterAlt: '제1회 디 어워즈 포스터',
    sortDate: '2025-02-22',
    source: 'https://namu.wiki/w/디%20어워즈',
    winners: [
      { category: '글로벌 유픽 초이스(남)', group: 'ZEROBASEONE', name: '장하오', photo: 'assets/img/awards/winners/zhang-hao.webp' },
      { category: '글로벌 유픽 초이스(여)', group: 'TWICE', name: '채영', photo: 'assets/img/awards/winners/chaeyoung.webp' },
      { category: '여자 솔로 인기상', group: 'Red Velvet', name: '웬디', photo: 'assets/img/awards/winners/wendy.webp' },
      { category: '남자 솔로 인기상', name: '이승윤', photo: 'assets/img/awards/winners/lee-seungyoon.webp' },
      { category: '여자 그룹 인기상', name: 'tripleS', photo: 'assets/img/awards/winners/triples.webp', wide: true },
      { category: '남자 그룹 인기상', name: '엔하이픈', photo: 'assets/img/awards/winners/enhypen.webp', wide: true }
    ],
    news: []
  },
  {
    id: 'k-world-2024',
    name: 'K-WORLD DREAM AWARDS',
    nameKo: '케이 월드 드림 어워즈',
    year: '2024',
    period: '7월 10일 ~ 8월 12일',
    voteStart: '2024-07-10',
    voteEnd: '2024-08-12',
    poster: 'assets/img/awards/k-world-dream-awards-2024.webp',
    posterAlt: '2024 케이 월드 드림 어워즈 포스터',
    sortDate: '2024-08-22',
    source: 'https://namu.wiki/w/케이%20월드%20드림%20어워즈',
    winners: [
      { category: '글로벌 유픽 초이스', group: 'ZEROBASEONE', name: '장하오', photo: 'assets/img/awards/winners/zhang-hao.webp' },
      { category: '여자 솔로 인기상', name: '전유진', photo: 'assets/img/awards/winners/jeon-yujin.webp', pos: '65% 50%' },
      { category: '남자 솔로 인기상', name: '김재중', photo: 'assets/img/awards/winners/kim-jaejoong.webp', pos: '100% 50%' },
      { category: '여자 그룹 인기상', name: 'UNIS', photo: 'assets/img/awards/winners/unis.webp', wide: true },
      { category: '남자 그룹 인기상', name: '엑소', photo: 'assets/img/awards/winners/exo.webp', wide: true }
    ],
    news: []
  }
];
