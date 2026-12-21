// Public YouTube titles and publication dates, ordered newest first.
const videos = [
  {
    "id": "z_a21nWEmnE",
    "artist": "[ UPICK November Monthly Best Pick ] EVAN",
    "country": "한국",
    "location": "강남 신세계 센트럴시티 파미에 DS",
    "title": "[ UPICK November Monthly Best Pick ] EVAN│ Gangnam Shinsegae Central City Famille DS",
    "publishedAt": "2026-12-17T23:58:20-08:00"
  },
  {
    "id": "gHvTbJZ0yCc",
    "artist": "[ UPICK November Monthly Best Pick ] EVAN",
    "country": "한국",
    "location": "합정역 CM보드",
    "title": "[ UPICK November Monthly Best Pick ] EVAN│ Hapjeong Station CM Board",
    "publishedAt": "2026-12-17T23:58:15-08:00"
  },
  {
    "id": "PDZ-l2UIwCk",
    "artist": "82MAJOR NAM SEONGMO",
    "country": "한국",
    "location": "서울 영등포 타임스퀘어",
    "title": "UPICK Best Position Match Rapper Final Winner│82MAJOR NAM SEONGMO│Times Square Yeongdeungpo",
    "publishedAt": "2026-12-15T23:48:32-08:00"
  },
  {
    "id": "aepZnQ2mv04",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "신촌 유플렉스 미디어·LCD",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Sinchon U-plex Media + LCD",
    "publishedAt": "2026-12-13T22:44:58-08:00"
  },
  {
    "id": "Qv_P6HW2oms",
    "artist": "김용빈",
    "country": "한국",
    "location": "광화문 청계빌딩",
    "title": "UPICK 11월 K-브랜드 파워 No.1 Winner | 김용빈│광화문 청계빌딩",
    "publishedAt": "2026-12-11T00:07:35-08:00"
  },
  {
    "id": "UgIpGHLq8eU",
    "artist": "[ UPICK November Monthly Pick ROOKIE ARTIST (G) ] A2O LITE AIJING",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK November Monthly Pick ROOKIE ARTIST (G) ] A2O LITE AIJING │ COEX Media Tower",
    "publishedAt": "2026-12-10T23:38:56-08:00"
  },
  {
    "id": "QFEKT0CaLco",
    "artist": "[ UPICK November Monthly Pick ROOKIE ARTIST (B) ] A2O SOUL ZET",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK November Monthly Pick ROOKIE ARTIST (B) ] A2O SOUL ZET │ COEX Media Tower",
    "publishedAt": "2026-12-10T23:38:05-08:00"
  },
  {
    "id": "nWifOOc8084",
    "artist": "[ UPICK November Monthly Pick K-POP ARTIST (G) ] TWICE JEONGYEON",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK November Monthly Pick K-POP ARTIST (G) ] TWICE JEONGYEON │ COEX Media Tower",
    "publishedAt": "2026-12-10T23:37:18-08:00"
  },
  {
    "id": "liv7cWyMBVk",
    "artist": "[ UPICK November Monthly Pick K-POP ARTIST (B) ] EVAN",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK November Monthly Pick K-POP ARTIST (B) ] EVAN │ COEX Media Tower",
    "publishedAt": "2026-12-10T23:35:52-08:00"
  },
  {
    "id": "oO7LReguCnI",
    "artist": "AHOF WOONGKI",
    "country": "한국",
    "location": "신사 SYH타워",
    "title": "UPICK \"Brand PICK ! Best Coffee Model\" Winner│AHOF WOONGKI│Sinsa SYH Tower",
    "publishedAt": "2026-12-03T22:07:34-08:00"
  },
  {
    "id": "QGKDYABxLgo",
    "artist": "CORTIS JAMES",
    "country": "한국",
    "location": "서울 영등포 타임스퀘어",
    "title": "UPICK Best Position Match Dancer Final Winner│CORTIS JAMES│Times Square Yeongdeungpo",
    "publishedAt": "2026-11-26T21:25:07-08:00"
  },
  {
    "id": "Dmqnx9foqqY",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "공항철도 디지털 사이니지",
    "title": "UPICK November Birthday Idol Winner│ RIIZE SHOTARO │Airport Railroad digital signage",
    "publishedAt": "2026-11-23T00:01:46-08:00"
  },
  {
    "id": "YILp1U3s8Rw",
    "artist": "ALD1 SANGHYEON",
    "country": "한국",
    "location": "서울 영등포 타임스퀘어",
    "title": "UPICK Best Position Match Maknae Final Winner│ALD1 SANGHYEON│Times Square Yeongdeungpo",
    "publishedAt": "2026-11-19T23:15:55-08:00"
  },
  {
    "id": "2GVBkb1JUYg",
    "artist": "[ UPICK October Monthly Best Pick ] ALD1 SANGWON",
    "country": "한국",
    "location": "합정역 CM보드",
    "title": "[ UPICK October Monthly Best Pick ] ALD1 SANGWON│ Hapjeong Station CM Board",
    "publishedAt": "2026-11-17T23:56:46-08:00"
  },
  {
    "id": "Jeb1iEp_lB4",
    "artist": "[ UPICK October Monthly Best Pick ] ALD1 SANGWON",
    "country": "한국",
    "location": "강남 신세계 센트럴시티 파미에 DS",
    "title": "[ UPICK October Monthly Best Pick ] ALD1 SANGWON │ Gangnam Shinsegae Central City Famille DS",
    "publishedAt": "2026-11-17T23:56:26-08:00"
  },
  {
    "id": "MA28d1ByLZ4",
    "artist": "KO1KEYZ ISSA",
    "country": "한국",
    "location": "홍대 오트 파사드 베가",
    "title": "UPICK \"Who is Your Pick for Global K-pop Idol?🌟\" Winner│KO1KEYZ ISSA│HONGDAE HAUTE FAÇADE VEGA",
    "publishedAt": "2026-11-12T23:11:50-08:00"
  },
  {
    "id": "7dSqefandvc",
    "artist": "FLARE U CHUEI LI YU",
    "country": "한국",
    "location": "신사 SYH타워",
    "title": "UPICK \"Brand PICK ! Best Perfume Model\" Winner│FLARE U CHUEI LI YU│Sinsa SYH Tower",
    "publishedAt": "2026-11-12T22:26:17-08:00"
  },
  {
    "id": "yrXs5_Din3Q",
    "artist": "[ UPICK October Monthly Pick ROOKIE ARTIST (G) ] KIIRAS ROAH",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK October Monthly Pick ROOKIE ARTIST (G) ] KIIRAS ROAH │ COEX Media Tower",
    "publishedAt": "2026-11-11T23:40:13-08:00"
  },
  {
    "id": "yKjFcxz7n1U",
    "artist": "[ UPICK October Monthly Pick ROOKIE ARTIST (B) ] ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK October Monthly Pick ROOKIE ARTIST (B) ] ALPHA DRIVE ONE SANGWON │ COEX Media Tower",
    "publishedAt": "2026-11-11T23:40:08-08:00"
  },
  {
    "id": "jmLdLIK62Ts",
    "artist": "[ UPICK October Monthly Pick K-POP ARTIST (G) ] BLACKPINK JISOO",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK October Monthly Pick K-POP ARTIST (G) ] BLACKPINK JISOO │ COEX Media Tower",
    "publishedAt": "2026-11-11T23:40:03-08:00"
  },
  {
    "id": "ZHOULNTxm28",
    "artist": "[ UPICK October Monthly Pick K-POP ARTIST (B) ] EVAN",
    "country": "한국",
    "location": "코엑스 미디어타워",
    "title": "[ UPICK October Monthly Pick K-POP ARTIST (B) ] EVAN │ COEX Media Tower",
    "publishedAt": "2026-11-11T23:40:00-08:00"
  },
  {
    "id": "JfaI5Sl676E",
    "artist": "김용빈",
    "country": "한국",
    "location": "광화문 청계빌딩",
    "title": "UPICK 10월 K-브랜드 파워 No.1 Winner | 김용빈│광화문 청계빌딩",
    "publishedAt": "2026-11-05T23:31:37-08:00"
  },
  {
    "id": "9WLNWEaahNI",
    "artist": "KO1KEYZ YOSHIKI",
    "country": "한국",
    "location": "서울 영등포 타임스퀘어",
    "title": "UPICK Best Position Match Vocal Final Winner│KO1KEYZ YOSHIKI│Times Square Yeongdeungpo",
    "publishedAt": "2026-10-29T20:24:57-07:00"
  },
  {
    "id": "TSF4EGtTUYU",
    "artist": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "서울역 부양빌딩",
    "title": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON│Seoul Station Buyang Building",
    "publishedAt": "2026-10-22T23:59:27-07:00"
  },
  {
    "id": "908uinjTNCI",
    "artist": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "여의도 유진빌딩",
    "title": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON│Yeouido Eugene Building",
    "publishedAt": "2026-10-22T23:59:05-07:00"
  },
  {
    "id": "G5HmtFuFTnw",
    "artist": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "홍대 미래프라자",
    "title": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON│Hongik University Mirae Plaza",
    "publishedAt": "2026-10-22T23:58:29-07:00"
  },
  {
    "id": "ShN6RvjM4XM",
    "artist": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "강남 시티빌딩",
    "title": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON│Gangnam City building",
    "publishedAt": "2026-10-22T23:57:54-07:00"
  },
  {
    "id": "pqYlvLvnaTk",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "미국",
    "location": "뉴욕 타임스퀘어 펠레",
    "title": "UPICK 2025 1PICK AWARDS winner│ALPHA DRIVE ONE SANGWON│New York Times Square Pele",
    "publishedAt": "2026-01-30T00:14:46-08:00"
  },
  {
    "id": "Kb7zkjsm9rk",
    "artist": "ENHYPEN JUNGWON",
    "country": "미국",
    "location": "뉴욕 타임스퀘어",
    "title": "UPICK 2025 BEST POSITION AWARDS winner│ENHYPEN JUNGWON│New York Times Square",
    "publishedAt": "2026-01-22T23:41:48-08:00"
  },
  {
    "id": "qbTiEi_mc6k",
    "artist": "BTS JIMIN",
    "country": "필리핀",
    "location": "GCC 전광판",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ GCC electronic display",
    "publishedAt": "2025-01-23T23:27:36-08:00"
  }
];

export const youtubeAds = videos.map(video => ({
  ...video,
  poster: "https://i.ytimg.com/vi/" + video.id + "/maxresdefault.jpg",
  watch: "https://www.youtube.com/watch?v=" + video.id
}));
