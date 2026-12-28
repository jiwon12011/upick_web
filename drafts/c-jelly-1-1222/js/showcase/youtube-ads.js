// Public channel order, newest first. Dates are retained when previously verified.
const videos = [
  {
    "id": "b5ARjMz33ks",
    "artist": "Hearts2Hearts JIWOO",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Ending Fairy Idol(Girl) 🧚‍♀️\" Winner│ Hearts2Hearts JIWOO │Lotte World Mall Art Canvas"
  },
  {
    "id": "7Vdn56bk7Ik",
    "artist": "KO1KEYZ SIYOUNG",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Ending Fairy Idol(Boy) 🧚‍♂️\" Winner│ KO1KEYZ SIYOUNG │Lotte World Mall Art Canvas"
  },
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
    "id": "pgYB__la9TY",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "Myeongdong Clue Building",
    "title": "[ UPICK September Monthly Special Pick FINAL ] ALPHA DRIVE ONE SANGWON│Myeongdong Clue Building"
  },
  {
    "id": "sR0lPHSRLGg",
    "artist": "KIIRAS DOYEON",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK September Monthly Special Pick R2 ROOKIE ARTIST ] KIIRAS DOYEON│Myeongdong Media Pole"
  },
  {
    "id": "s7liCIHQgHw",
    "artist": "AHOF DAISUKE",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK September Monthly Special Pick R2 ROOKIE ARTIST ] AHOF DAISUKE│Myeongdong Media Pole"
  },
  {
    "id": "98XOx0WI2jw",
    "artist": "ISEGYE IDOL GOSEGU",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK September Monthly Special Pick R2 K-POP ARTIST ] ISEGYE IDOL GOSEGU│Myeongdong Media Pole"
  },
  {
    "id": "9-Bll_CPLAk",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK September Monthly Special Pick R2 K-POP ARTIST ] ENHYPEN NI-KI│Myeongdong Media Pole"
  },
  {
    "id": "nLVDDXbR6j8",
    "artist": "KO1KEYZ TOWA",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match RAPPER Final Winner│KO1KEYZ TOWA│Times Square Yeongdeungpo"
  },
  {
    "id": "INshyPaWX1I",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "[UPICK September Special Pick R3 ROOKIE ARTIST] ALPHA DRIVE ONE SANGWON│Lotte World Mall Art Canvas"
  },
  {
    "id": "bRSTaspHZtc",
    "artist": "EVAN",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "[ UPICK September Monthly Special Pick R3 K-POP ARTIST ] EVAN│Lotte World Mall Art Canvas"
  },
  {
    "id": "X3q5Bg5QRfA",
    "artist": "TXT BEOMGYU",
    "country": "한국",
    "location": "Sinsa SYH Tower",
    "title": "UPICK \"Brand PICK ! Best Skin Care Model\" Winner│TXT BEOMGYU│Sinsa SYH Tower"
  },
  {
    "id": "wPMqnd_3fe8",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK October Birthday Idol Winner│ BTS JIMIN │Airport Railroad digital signage"
  },
  {
    "id": "fpq9CHe-tcA",
    "artist": "김용빈",
    "country": "한국",
    "location": "광화문 청계빌딩",
    "title": "UPICK 9월 K-브랜드 파워 No.1 Winner | 김용빈│광화문 청계빌딩"
  },
  {
    "id": "Xt0CRx07JsA",
    "artist": "Official髭男dism",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"🎸 Favorite J-POP Bands at the Festival🎸\" Winner│Official髭男dism│Hapjeong Station CM Board"
  },
  {
    "id": "MbN0y-LsvUM",
    "artist": "RIIZE SHORARO",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match DANCER Final Winner│RIIZE SHORARO│Times Square Yeongdeungpo"
  },
  {
    "id": "FbZA6Yxl4xo",
    "artist": "KO1KEYZ ISSA",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK U Play Complete│KO1KEYZ ISSA | Hapjeong Station CM Board"
  },
  {
    "id": "T-bGpUJtEUs",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Hongik Univ Max Vision",
    "title": "[ UPICK September Monthly Special Pick R1 K-POP ARTIST (B) ] ENHYPEN NI-KI│Hongik Univ Max Vision"
  },
  {
    "id": "AaAqnpSlouE",
    "artist": "이세계아이돌 고세구",
    "country": "한국",
    "location": "Hongik Univ Max Vision",
    "title": "[ UPICK September Monthly Special Pick R1 K-POP ARTIST (G) ] 이세계아이돌 고세구│Hongik Univ Max Vision"
  },
  {
    "id": "XTnKPReBpHs",
    "artist": "ZB1 KIM JIWOONG",
    "country": "한국",
    "location": "Hongik Univ Max Vision",
    "title": "[ UPICK September Monthly Special Pick R1 ROOKIE ARTIST (B) ] ZB1 KIM JIWOONG│Hongik Univ Max Vision"
  },
  {
    "id": "AkkxRbQcZCU",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "Hongik Univ Max Vision",
    "title": "[UPICK September Monthly Special Pick R1 ROOKIE ARTIST(G)] BABYMONSTER AHYEON│Hongik Univ Max Vision"
  },
  {
    "id": "YlNedf8roWg",
    "artist": "ALD1 SANGWON",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "[ UPICK August Monthly Best Pick ] ALD1 SANGWON│ Hapjeong Station CM Board"
  },
  {
    "id": "8KGnmq6oC38",
    "artist": "ALD1 SANGWON",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "[ UPICK August Monthly Best Pick ] ALD1 SANGWON │ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "79FNW45bRAw",
    "artist": "EVAN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick K-POP ARTIST (B) ] EVAN │ COEX Media Tower"
  },
  {
    "id": "Xnv4WGO1xRY",
    "artist": "BLACKPINK JISOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick K-POP ARTIST (G) ] BLACKPINK JISOO │ COEX Media Tower"
  },
  {
    "id": "ksJVjyUM6BM",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ROOKIE ARTIST (B) ] ALPHA DRIVE ONE SANGWON │ COEX Media Tower"
  },
  {
    "id": "ixzhkOcdXL4",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ROOKIE ARTIST (G) ] BABYMONSTER AHYEON │ COEX Media Tower"
  },
  {
    "id": "o13cf_vKhsU",
    "artist": "LNGSHOT RYUL",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK September Birthday Idol Winner│ㅣLNGSHOT RYUL │Airport Railroad digital signage"
  },
  {
    "id": "avH8aFB8V50",
    "artist": "CORTIS JAMES",
    "country": "한국",
    "location": "Sinsa SYH Tower",
    "title": "UPICK \"Brand PICK ! Best Sports Drink Model\" Winner│CORTIS JAMES│Sinsa SYH Tower"
  },
  {
    "id": "BzvMPNp4ryA",
    "artist": "RIIZE EUNSEOK",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Visual Final Winner│RIIZE EUNSEOK│Times Square Yeongdeungpo"
  },
  {
    "id": "7BHja4L20wI",
    "artist": "Stray Kids FELIX",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK U Play Complete│Stray Kids FELIX | Airport Railroad digital signage"
  },
  {
    "id": "Tc1sHV5-52c",
    "artist": "KO1KEYZ RYUJI",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Vocal Final Winner│KO1KEYZ RYUJI│Times Square Yeongdeungpo"
  },
  {
    "id": "fWDQgLeqRwI",
    "artist": "김용빈",
    "country": "한국",
    "location": "건대입구 맥스비전",
    "title": "UPICK K BEST SINGER🎤 트롯 No.1 Winner | 김용빈 │건대입구 맥스비전"
  },
  {
    "id": "6eCDJsU7Tak",
    "artist": "BYEON WOOSEOK 변우석",
    "country": "한국",
    "location": "Hongdae Scarlet Building",
    "title": "UPICK \"Teen Drama Actor📺\" Winner│BYEON WOOSEOK 변우석│Hongdae Scarlet Building"
  },
  {
    "id": "t3zi6GOmHLs",
    "artist": "BABYMONSTER CHIQUITA",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"𝗦͠𝘂͠𝗺͠𝗺͠𝗲͠𝗿͠ ͠𝗤͠𝘂͠𝗲͠𝗲͠𝗻͠ ͠🍋🏖️\" Winner│ BABYMONSTER CHIQUITA │Lotte World Mall Art Canvas"
  },
  {
    "id": "ILRWeP-bhV4",
    "artist": "KO1KEYZ ISSA",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"𝐒͠𝐮͠𝐦͠𝐦͠𝐞͠𝐫͠ ͠𝐊͠𝐢͠𝐧͠𝐠͠🥝🌊 Winner│ KO1KEYZ ISSA │Lotte World Mall Art Canvas"
  },
  {
    "id": "W8ZoS0mr_n8",
    "artist": "CORTIS KEONHO",
    "country": "한국",
    "location": "Cheonggye Hangook Building LED Billboard",
    "title": "[ UPICK July Monthly Best Pick ] CORTIS KEONHO │ Cheonggye Hangook Building LED Billboard"
  },
  {
    "id": "QNEV8v9srAg",
    "artist": "CORTIS KEONHO",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "[ UPICK July Monthly Best Pick ] CORTIS KEONHO │ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "iA1LbbzeU1s",
    "artist": "CORTIS MARTIN",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Rapper Final Winner│CORTIS MARTIN│Times Square Yeongdeungpo"
  },
  {
    "id": "X4E1l-eQuzA",
    "artist": "김용빈",
    "country": "한국",
    "location": "건대입구 맥스비전",
    "title": "UPICK K BEST SINGER🎤 트롯 No.1 Winner | 김용빈 │건대입구 맥스비전"
  },
  {
    "id": "P7dTc1GRVaY",
    "artist": "CORTIS JUHOON",
    "country": "한국",
    "location": "Sinsa SYH Tower",
    "title": "UPICK \"Brand PICK ! Best Lens Model\" Winner│CORTIS JUHOON│Sinsa SYH Tower"
  },
  {
    "id": "bDy_yglaPmk",
    "artist": "TXT HUENINGKAI",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK August Birthday Idol Winner│TXT HUENINGKAI │Airport Railroad digital signage"
  },
  {
    "id": "JcLAzEhzBwY",
    "artist": "KIIRAS LINGLING",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick ROOKIE ARTIST (G) ] KIIRAS LINGLING│ COEX Media Tower"
  },
  {
    "id": "IqDwxde-Ebc",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick ROOKIE ARTIST (B) ] ALPHA DRIVE ONE SANGWON│ COEX Media Tower"
  },
  {
    "id": "jkXUhnAJMjY",
    "artist": "aespa WINTER",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick K-POP ARTIST (G) ] aespa WINTER│ COEX Media Tower"
  },
  {
    "id": "xp_sWVux5ao",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick K-POP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "8wNP9d5I--U",
    "artist": "HEO NAMJUN",
    "country": "한국",
    "location": "Hongdae Scarlet Building",
    "title": "UPICK \"Sageuk Master Actor📺\" Winner│HEO NAMJUN│Hongdae Scarlet Building"
  },
  {
    "id": "8rNhsFKNnQ8",
    "artist": "CORTIS JAMES",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Dancer Final Winner│CORTIS JAMES│Times Square Yeongdeungpo"
  },
  {
    "id": "JAwelWD7Z-w",
    "artist": "EVAN HEESEUNG",
    "country": "미국",
    "location": "NewYork Times Square Pele",
    "title": "[ UPICK June Monthly Special Pick FINAL ] EVAN HEESEUNGㅣNewYork Times Square Pele"
  },
  {
    "id": "qGY33G0UOv8",
    "artist": "EVAN HEESEUNG",
    "country": "한국",
    "location": "Hongdae Digital Signage",
    "title": "[ UPICK Special Badge Reward ] EVAN HEESEUNGㅣHongdae Digital Signage"
  },
  {
    "id": "20bwalGhKlE",
    "artist": "EVAN HEESEUNG",
    "country": "태국",
    "location": "Siam Square One LED",
    "title": "[ UPICK Special Badge Reward ] EVAN HEESEUNGㅣSiam Square One LED"
  },
  {
    "id": "m25asIXt9C8",
    "artist": "EVAN HEESEUNG",
    "country": "일본",
    "location": "Yunica Vision",
    "title": "[ UPICK Special Badge Reward ] EVAN HEESEUNGㅣYunica Vision"
  },
  {
    "id": "Ihcfq_xuPkQ",
    "artist": "EVAN HEESEUNG",
    "country": "한국",
    "location": "Yeongdeungpo Times Square Atrium",
    "title": "[ UPICK Special Badge Reward ] EVAN HEESEUNGㅣYeongdeungpo Times Square Atrium"
  },
  {
    "id": "HbydR5M-NeE",
    "artist": "ZB1 KIM JIWOONG",
    "country": "한국",
    "location": "Gangnam Station Media Wall",
    "title": "[ UPICK June Monthly Special Pick R3 ROOKIE ARTIST ] ZB1 KIM JIWOONGㅣGangnam Station Media Wall"
  },
  {
    "id": "eXXcya3VEec",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Gangnam Station Media Wall",
    "title": "[ UPICK June Monthly Special Pick R3 K-POP ARTIST ] ENHYPEN NI-KIㅣGangnam Station Media Wall"
  },
  {
    "id": "HxJ35rmdSQk",
    "artist": "BYEON WOO SEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"The hottest trending actor🔥\" Winner│BYEON WOO SEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "FI_Q9lcLWSo",
    "artist": "ALPHA DRIVE ONE ARNO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK July Birthday Idol Winner│ ALPHA DRIVE ONE ARNO │Airport Railroad digital signage"
  },
  {
    "id": "CFJLKGaKL0U",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Visual Final Winner│ALPHA DRIVE ONE SANGWON│Times Square Yeongdeungpo"
  },
  {
    "id": "Q3Sv6Zj8b-E",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "[ UPICK Monthly Special Pick R2 ROOKIE ARTIST(G)] BABYMONSTER AHYEON│Lotte World Mall Art Canvas"
  },
  {
    "id": "94g6J0zPZiY",
    "artist": "ALD1 SANGWON",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "[ UPICK June Monthly Special Pick R2 ROOKIE ARTIST (B) ] ALD1 SANGWON│ Lotte World Mall Art Canvas"
  },
  {
    "id": "shJ2CbK99-I",
    "artist": "aespa NINGNING",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "[ UPICK June Monthly Special Pick R2 K-POP ARTIST (G) ] aespa NINGNING│ Lotte World Mall Art Canvas"
  },
  {
    "id": "wkobrIo7NRk",
    "artist": "[ UPICK June Monthly Special Pick R2 K-POP ARTIST (B) ] ENHYPEN NI-KI│ ㅣLotte World Mall Art Canvas",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "[ UPICK June Monthly Special Pick R2 K-POP ARTIST (B) ] ENHYPEN NI-KI│ ㅣLotte World Mall Art Canvas"
  },
  {
    "id": "Qsif2vt8me8",
    "artist": "ENHYPEN SUNOO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK June Birthday Idol Winner│ ENHYPEN SUNOO │Airport Railroad digital signage"
  },
  {
    "id": "sy7h9aou3hA",
    "artist": "Hearts2Hearts CARMEN",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK June Monthly Special Pick R1 ROOKIE ARTIST (G) ] Hearts2Hearts CARMEN│Myeongdong Media Pole"
  },
  {
    "id": "LWsG81faCis",
    "artist": "ALD1 SANGWON",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK June Monthly Special Pick R1 ROOKIE ARTIST (B) ] ALD1 SANGWON│Myeongdong Media Pole"
  },
  {
    "id": "QYoMCP6stPI",
    "artist": "TWICE JEONGYEON",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK June Monthly Special Pick R1 K-POP ARTIST (G) ] TWICE JEONGYEON│ Myeongdong Media Pole"
  },
  {
    "id": "qXTH-HyBeLg",
    "artist": "EVAN",
    "country": "한국",
    "location": "Myeongdong Media Pole",
    "title": "[ UPICK June Monthly Special Pick R1 K-POP ARTIST (B) ] EVAN│ Myeongdong Media Pole"
  },
  {
    "id": "FGvuMyPeVTs",
    "artist": "EVAN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "[ UPICK May Monthly Best Pick ] EVAN│ Hapjeong Station CM Board"
  },
  {
    "id": "wc3DKe_mp9I",
    "artist": "EVAN",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "[ UPICK May Monthly Best Pick ] EVAN│ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "37XJ_5udr9o",
    "artist": "izna CHOI JUNGEUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ROOKIE ARTIST (G) ] izna CHOI JUNGEUN│ COEX Media Tower"
  },
  {
    "id": "FZccSQQcyLs",
    "artist": "CORTIS JAMES",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ROOKIE ARTIST (B) ] CORTIS JAMES│ COEX Media Tower"
  },
  {
    "id": "qOOikDhVkho",
    "artist": "이세계 아이돌 주르르",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick K-POP ARTIST (G) ] 이세계 아이돌 주르르│ COEX Media Tower"
  },
  {
    "id": "xF_8g1VLGTM",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick K-POP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "Ou8nJoNV03I",
    "artist": "BYEON WOO SEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"The Most Multi-Talented Actor🎬🎵\" Winner│BYEON WOO SEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "ZDC73T82k4g",
    "artist": "PARK JIHOON",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"🌟 God-Tier Visual Actor 🪞\" Winner│PARK JIHOON │Lotte World Mall Art Canvas"
  },
  {
    "id": "e8mPy1cOYEQ",
    "artist": "BABTMONSTER PHARITA",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Pretty Child Contest🐻\" Winner│BABTMONSTER PHARITA│Hapjeong Station CM Board"
  },
  {
    "id": "7IYPE_ZAMq8",
    "artist": "PLAVE NOAH",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Vocal Final Winner│ PLAVE NOAH │Times Square Yeongdeungpo"
  },
  {
    "id": "CoJKdOR5PQU",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "[ UPICK April Monthly Best Pick ] ENHYPEN NI-KI│ Hapjeong Station CM Board"
  },
  {
    "id": "q7PDs3pSKhk",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "[ UPICK April Monthly Best Pick ] ENHYPEN NI-KI│ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "11gCdZl3c1U",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick K-POP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "2L7Ndgp42Go",
    "artist": "이세계 아이돌 징버거",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick K-POP ARTIST (G) ] 이세계 아이돌 징버거│ COEX Media Tower"
  },
  {
    "id": "ezHaFKJdOGY",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ROOKIE ARTIST (B) ] ZEROBASEONE KIM JIWOONG│ COEX Media Tower"
  },
  {
    "id": "kuIfGFuiW9E",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ROOKIE ARTIST (G) ] BABYMONSTER AHYEON│ COEX Media Tower"
  },
  {
    "id": "VFy9D0MghNI",
    "artist": "EXO D.O.",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Favorite Spring Song 🌸🎶\" Winner│EXO D.O.│Hapjeong Station CM Board"
  },
  {
    "id": "2EJ6Ya5KQbo",
    "artist": "AHOF STEVEN",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Rapper Final Winner│ AHOF STEVEN │Times Square Yeongdeungpo"
  },
  {
    "id": "XCGi9Nt6xs0",
    "artist": "FLARE U",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK Comeback & Debut Anniversary Idol Winner│FLARE U │Airport Railroad digital signage"
  },
  {
    "id": "hCKgd1HAQ7o",
    "artist": "KIM YONGBIN",
    "country": "한국",
    "location": "Hongdae Mirae Plaza",
    "title": "UPICK K BEST Tone Master Winner | KIM YONGBIN│Hongdae Mirae Plaza"
  },
  {
    "id": "H-stsxt3Hhs",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK U Play Complete│ ALPHA DRIVE ONE SANGWON │ COEX 9 to 9 Cube"
  },
  {
    "id": "yz07oFg3wXk",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK May Birthday Idol Winner│ALPHA DRIVE ONE SANGWON│Airport Railroad digital signage"
  },
  {
    "id": "Fxq_HQuGhPo",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Sinchon U-plex Media + LCD",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Sinchon U-plex Media + LCD"
  },
  {
    "id": "i498PD-5ul4",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK U Play Complete│ZEROBASEONE KIM JIWOONG | Airport Railroad digital signage"
  },
  {
    "id": "g6fZUH5I-eI",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "[ UPICK March Monthly Best Pick ] ZEROBASEONE KIM JIWOONG│ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "hoNUmlJ137w",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Myeongdong K-Road Pole",
    "title": "[ UPICK March Monthly Best Pick ] ZEROBASEONE KIM JIWOONG │ Myeongdong K-Road Pole"
  },
  {
    "id": "R-xmf9NasnE",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Dancer Final Winner│ENHYPEN NI-KI│Times Square Yeongdeungpo"
  },
  {
    "id": "s6YC7KjaiCs",
    "artist": "ENHYPEN SUNOO",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"𝕭𝖑𝖔𝖓𝖉𝖊 𝕳𝖆𝖎𝖗 𝕴𝖉𝖔𝖑 👑\" Winner│ENHYPEN SUNOO│Hapjeong Station CM Board"
  },
  {
    "id": "A1cMJCe9bOs",
    "artist": "EVAN (HEESEUNG)",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick KPOP ARTIST (B) ] EVAN (HEESEUNG)│ COEX Media Tower"
  },
  {
    "id": "FscdGtranmA",
    "artist": "IVE JANG WONYOUNG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick KPOP ARTIST (G) ] IVE JANG WONYOUNG│ COEX Media Tower"
  },
  {
    "id": "61EU8PHIfHo",
    "artist": "AHOF CHIHEN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick ROOKIE ARTIST (B) ] AHOF CHIHEN│ COEX Media Tower"
  },
  {
    "id": "ehTSg0NZhVY",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick ROOKIE ARTIST (G) ] BABYMONSTER AHYEON │ COEX Media Tower"
  },
  {
    "id": "45OkIvGoiLg",
    "artist": "ENHYPEN JAY",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK April Birthday Idol Winner│ENHYPEN JAY│Airport Railroad digital signage"
  },
  {
    "id": "62xQzZYAZOI",
    "artist": "ALPHA DRIVE ONE LEO",
    "country": "한국",
    "location": "Times Square Yeongdeungpo",
    "title": "UPICK Best Position Match Visual Final Winner│ALPHA DRIVE ONE LEO│Times Square Yeongdeungpo"
  },
  {
    "id": "BpX5nI-AE4w",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Melo Master Actor 💞📺\" Winner│BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "1zZX82HL-Jk",
    "artist": "CORTIS JUHOON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK U Play Complete│CORTIS JUHOON | Airport Railroad digital signage"
  },
  {
    "id": "a0AQsf2M6qM",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"𝙄𝙙𝙤𝙡𝙨 𝙬𝙞𝙩𝙝 𝙎𝙪𝙜𝙖𝙧 - 𝙎𝙬𝙚𝙚𝙩 𝘾𝙝𝙖𝙧𝙢\" Winner│ENHYPEN JUNGWON│Hapjeong Station CM Board"
  },
  {
    "id": "wLoJhhv6Ssw",
    "artist": "KIM YONGBIN",
    "country": "한국",
    "location": "Hongdae Mirae Plaza",
    "title": "UPICK K BEST Cover Artist Winner | KIM YONGBIN│Hongdae Mirae Plaza"
  },
  {
    "id": "DBqTnqLptrM",
    "artist": "AHOF",
    "country": "한국",
    "location": "Jamsil Lotte World Mall Media Chandelier",
    "title": "UPICK 👑Idol Group Championship 👑 |  AHOF │Jamsil Lotte World Mall Media Chandelier"
  },
  {
    "id": "jlJlhLoCVMs",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"School Uniform Date Idol🎒💕\" Winner│ENHYPEN JUNGWON│Lotte World Mall Art Canvas"
  },
  {
    "id": "_ib1__uoKcY",
    "artist": "CORTIS SEONGHYEON",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Vocal Final Winner│CORTIS SEONGHYEON│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "csTTPskTr_4",
    "artist": "희승 HEESEUNG",
    "country": "일본",
    "location": "🇯🇵 Yunika Vision",
    "title": "[ UPICK February Monthly Best Pick ] 희승 HEESEUNG │ 🇯🇵 Yunika Vision"
  },
  {
    "id": "ayyeL024EkA",
    "artist": "희승 HEESEUNG",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "[ UPICK February Monthly Best Pick ] 희승 HEESEUNG │ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "wghymsZFwYo",
    "artist": "CORTIS MARTIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK U Play Complete │CORTIS MARTIN  | Airport Railroad digital signage"
  },
  {
    "id": "Ez6xNQN2q4s",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick ROOKIE ARTIST (G) ] BABYMONSTER AHYEON │ COEX Media Tower"
  },
  {
    "id": "Q0AckLymPvo",
    "artist": "AHOF JEONGWOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick ROOKIE ARTIST (B) ] AHOF JEONGWOO│ COEX Media Tower"
  },
  {
    "id": "yigbcGMhjm8",
    "artist": "BLACKPINK JISOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick K-POP ARTIST (G) ] BLACKPINK JISOO│ COEX Media Tower"
  },
  {
    "id": "o4HRbuka23M",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick K-POP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "XKEeL1IWBpI",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Who is the most anticipated actor of 2026?✨\" Winner│BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "9ivEkxlfuFE",
    "artist": "TWS DOHOON",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Angtal Challenge Idol🥺🫶\" Winner│TWS DOHOON│Hapjeong Station CM Board"
  },
  {
    "id": "0xOyGNX9pYE",
    "artist": "CORTIS MARTIN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Rapper Final Winner│CORTIS MARTIN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "y81ftWGFHNo",
    "artist": "ALPHA DRIVE ONE XINLONG",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK February Birthday Idol Winner│ALPHA DRIVE ONE XINLONG│Airport Railroad digital signage"
  },
  {
    "id": "LPyVv8A-Uxs",
    "artist": "KIM YONGBIN",
    "country": "한국",
    "location": "Hongdae Mirae Plaza",
    "title": "UPICK K BEST Vocalist Winner | KIM YONGBIN│Hongdae Mirae Plaza"
  },
  {
    "id": "cgjDAyn3z-o",
    "artist": "ALPHADRIVEONE LEO",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Pretty Age 25✨ 2002-born Idol\" Winner│ALPHADRIVEONE LEO│Hapjeong Station CM Board"
  },
  {
    "id": "6iKAXjQx55g",
    "artist": "CORTIS JAMES",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Dancer Final Winner│CORTIS JAMES│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "CJHwJ6UwLRM",
    "artist": "CORTIS KEONHO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK February Birthday Idol Winner│CORTIS KEONHO│Airport Railroad digital signage"
  },
  {
    "id": "3GMytixYEiE",
    "artist": "ENHYPEN NI-KI",
    "country": "중국",
    "location": "🇨🇳 Shanghai Nanjing East Road Century Plaza",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │🇨🇳 Shanghai Nanjing East Road Century Plaza"
  },
  {
    "id": "TFZucEl2Sdo",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK U Play Complete │ENHYPEN JUNGWON | Airport Railroad digital signage"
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
    "id": "62jt9tj21sw",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 2025 1PICK AWARDS winner│ALPHA DRIVE ONE SANGWON│Airport Railroad digital signage"
  },
  {
    "id": "Wjl2D6cia38",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "일본",
    "location": "Japan Pandora Vision",
    "title": "UPICK 2025 1PICK AWARDS winner│ALPHA DRIVE ONE SANGWON│Japan Pandora Vision"
  },
  {
    "id": "nyGuTg9Djnw",
    "artist": "ENHYPEN NI-KI",
    "country": "인도네시아",
    "location": "🇮🇩 Jakarta, META LED",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │🇮🇩 Jakarta, META LED"
  },
  {
    "id": "HaPveRePblI",
    "artist": "ENHYPEN NI-KI",
    "country": "일본",
    "location": "🇯🇵 Yunika Vision",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │🇯🇵 Yunika Vision"
  },
  {
    "id": "v84jsOboQrc",
    "artist": "ENHYPEN NI-KI",
    "country": "일본",
    "location": "🇯🇵 Pandora Vision",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │🇯🇵 Pandora Vision"
  },
  {
    "id": "4g4tFYTASLc",
    "artist": "ENHYPEN NI-KI",
    "country": "미국",
    "location": "🇺🇸 New York Times Square",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │🇺🇸 New York Times Square"
  },
  {
    "id": "mvK868RdySE",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Gangnam City building",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ Gangnam City building"
  },
  {
    "id": "XU2bDd-6l6g",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Konkuk University Station Max Vision",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ Konkuk University Station Max Vision"
  },
  {
    "id": "fOiKReTgCFQ",
    "artist": "ENHYPEN NI-KI",
    "country": "싱가포르",
    "location": "🇸🇬 Wilkie Edge",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ 🇸🇬 Wilkie Edge"
  },
  {
    "id": "QaoS7x13oJ4",
    "artist": "ENHYPEN NI-KI",
    "country": "태국",
    "location": "🇹🇭 Siam Square One Ramp LED",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ 🇹🇭 Siam Square One Ramp LED"
  },
  {
    "id": "Z1cklxCI12U",
    "artist": "ENHYPEN NI-KI",
    "country": "필리핀",
    "location": "🇵🇭 GCC electronic display",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ 🇵🇭 GCC electronic display"
  },
  {
    "id": "xAkZtdfee9c",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Myeong-dong Clue Building",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ Myeong-dong Clue Building"
  },
  {
    "id": "5EdhELEig24",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "yknfLr9FZxE",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ COEX 9 to 9 Cube"
  },
  {
    "id": "GgscZQbz-HU",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Hongdae Scarlet Building",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ Hongdae Scarlet Building"
  },
  {
    "id": "rixOD98Apbw",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Yeouido Station CM Board",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ ENHYPEN NI-KI │ Yeouido Station CM Board"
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
    "id": "ywK7fb2y5AI",
    "artist": "ENHYPEN JUNGWON",
    "country": "태국",
    "location": "Siam Square One Ramp LED",
    "title": "UPICK 2025 BEST POSITION AWARDS winner│ENHYPEN JUNGWON│Siam Square One Ramp LED"
  },
  {
    "id": "dZi6as94AV4",
    "artist": "ENHYPEN JUNGWON",
    "country": "필리핀",
    "location": "GCC electronic display",
    "title": "UPICK 2025 BEST POSITION AWARDS winner│ENHYPEN JUNGWON│GCC electronic display"
  },
  {
    "id": "gipEm33Xtdw",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK 2025 BEST POSITION AWARDS winner│ENHYPEN JUNGWON│COEX 9 to 9 Cube"
  },
  {
    "id": "qnXpKxm81PI",
    "artist": "ENHYPEN JUNGWON",
    "country": "일본",
    "location": "Unica Vision",
    "title": "UPICK 2025 BEST POSITION AWARDS winner│ENHYPEN JUNGWON│Unica Vision"
  },
  {
    "id": "EW63bYMA-_Q",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Hongik University Mirae Plaza",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │ Hongik University Mirae Plaza"
  },
  {
    "id": "HmiCc-zfh-4",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Jamsil Lotte World Mall Art Canvas",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │Jamsil Lotte World Mall Art Canvas"
  },
  {
    "id": "YlVrTEF_9kQ",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Jamsil Lotte World Mall Curved Standing",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │Jamsil Lotte World Mall Curved Standing"
  },
  {
    "id": "zRsDLDdkUv4",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │ Airport Railroad digital signage"
  },
  {
    "id": "qN6g-3JqQa4",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Myeongdong Shinhan Bank Digital Canvas",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │ Myeongdong Shinhan Bank Digital Canvas"
  },
  {
    "id": "H3tyVpzpD5U",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │ Hapjeong Station CM Board"
  },
  {
    "id": "IEil1oA2gLc",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Gangnam Shinsegae Central City Famille DS",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │ Gangnam Shinsegae Central City Famille DS"
  },
  {
    "id": "kkhxzgvLTEs",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Yongsan I’Park Mall Media Wall",
    "title": "UPICK 2025 PICK OF THE YEAR winner│ ENHYPEN NI-KI │Yongsan I’Park Mall Media Wall"
  },
  {
    "id": "9KyDx_Zw5IE",
    "artist": "CORTIS JUHOON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK January Birthday Idol Winner│CORTIS JUHOON│Airport Railroad digital signage"
  },
  {
    "id": "4TyUbfPpSnQ",
    "artist": "BTS V",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK December Birthday Idol Winner│BTS V│Airport Railroad digital signage"
  },
  {
    "id": "g9-R-nr6PLU",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK November Monthly Best Pick ] ZEROBASEONE KIM JIWOONG│U.S.A New York Times Square"
  },
  {
    "id": "HU5CjAKInQA",
    "artist": "izna JEONG SAEBI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK November Monthly Best Pick ] izna JEONG SAEBI│U.S.A New York Times Square"
  },
  {
    "id": "T9I4kZLWXZo",
    "artist": "izna JEONG SAEBI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick ROOKIE ARTIST (G) ] izna JEONG SAEBI│ COEX Media Tower"
  },
  {
    "id": "opLHLxswRlA",
    "artist": "ALPHA DRIVE ONE SANGWON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick ROOKIE ARTIST (B) ] ALPHA DRIVE ONE SANGWON│ COEX Media Tower"
  },
  {
    "id": "GDe0Kx9jQ5o",
    "artist": "IVE JANG WONYOUNG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick K-POP ARTIST (G) ] IVE JANG WONYOUNG│ COEX Media Tower"
  },
  {
    "id": "MAmlwKzTPMU",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick K-POP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "kvMlR08Fhtw",
    "artist": "ALPHADRIVEONE SANGWON",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Ending Fairy Idol 🪽🪄\" Winner│ALPHADRIVEONE SANGWON│Hapjeong Station CM Board"
  },
  {
    "id": "vgQXmcrnIw4",
    "artist": "BTS SUGA",
    "country": "한국",
    "location": "Hongdae Mirae Plaza",
    "title": "UPICK K BEST SINGER Winner | BTS SUGA│Hongdae Mirae Plaza"
  },
  {
    "id": "I-S6FU2Usw4",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Sinchon U-plex Media + LCD",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Sinchon U-plex Media + LCD"
  },
  {
    "id": "PC4w3Ijj0ls",
    "artist": "ROWOON",
    "country": "한국",
    "location": "Myeongdong Digital Canvas",
    "title": "UPICK \"2025 ACTOR AWARDS🏆\" Winner│ROWOON│Myeongdong Digital Canvas"
  },
  {
    "id": "g_7RACyu_H4",
    "artist": "CHUEI LI YU",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Visual Final Winner│CHUEI LI YU│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "tQanpMSSlq0",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Perfect All-Rounder Idol🌟\" Winner│BTS JIMIN│Hapjeong Station CM Board"
  },
  {
    "id": "gz0d3QEEu_U",
    "artist": "ALPHADRIVEONE LEO",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Vocal Final Winner│ALPHADRIVEONE LEO │Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "IMqAGtMXE_c",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK November Birthday Idol Winner│RIIZE SHOTARO│Airport Railroad digital signage"
  },
  {
    "id": "JYu6aP-Uytc",
    "artist": "AHOF DAISUKE",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"BEST MAKNAE IDOL 🍬🥛\" Winner│AHOF DAISUKE│Hapjeong Station CM Board"
  },
  {
    "id": "3b7AptJEGlY",
    "artist": "BABYMONSTER PHARITA",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK October Monthly Best Pick ] BABYMONSTER PHARITA│U.S.A New York Times Square"
  },
  {
    "id": "dnXXkReib34",
    "artist": "ENHYPEN NI-KI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK October Monthly Best Pick ] ENHYPEN NI-KI│U.S.A New York Times Square"
  },
  {
    "id": "WnmfaKw0M50",
    "artist": "JEON YUJIN",
    "country": "한국",
    "location": "Hongdae Mirae Plaza",
    "title": "UPICK K BEST SINGER Winner | JEON YUJIN│Hongdae Mirae Plaza"
  },
  {
    "id": "eQnji-i_8IU",
    "artist": "izna CHOI JUNGEUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick ROOKIE ARTIST (G) ] izna CHOI JUNGEUN│ COEX Media Tower"
  },
  {
    "id": "yiYRrkf8cVQ",
    "artist": "AHOF JUWON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick ROOKIE ARTIST (B) ] AHOF JUWON│ COEX Media Tower"
  },
  {
    "id": "SDewGRtThH8",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick K-POP ARTIST (G) ] TWICE DAHYUN│ COEX Media Tower"
  },
  {
    "id": "ljAh07rX9XI",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick K-POP ARTIST (B) ] BTS JIMIN│ COEX Media Tower"
  },
  {
    "id": "m_MMljp6dQM",
    "artist": "BOY STORY ZIHAO",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Rapper Final Winner│BOY STORY ZIHAO│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "_inVp8G38tM",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Myeongdong Digital Canvas",
    "title": "UPICK \"The Most Multi-Talented Actor🎬🎵\" Winner│BYEON WOOSEOK│Myeongdong Digital Canvas"
  },
  {
    "id": "0-OxvCxhKa4",
    "artist": "ALD1 XINLONG",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Dancer Final Winner│ALD1 XINLONG│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "gHaj4jbEJCc",
    "artist": "BTS SUGA",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Genius Songwriter Idol 🎹🎵\" Winner│BTS SUGA│Hapjeong Station CM Board"
  },
  {
    "id": "Cfs3TIuRZzg",
    "artist": "SMTR25 JUSTIN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Most Anticipated Idol Debut⭐\" Winner│SMTR25 JUSTIN│Hapjeong Station CM Board"
  },
  {
    "id": "dXnPaoagdQQ",
    "artist": "BABYMONSTER PHARTIRA",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK September Monthly Best Pick ] BABYMONSTER PHARTIRA│U.S.A New York Times Square"
  },
  {
    "id": "Whq6DcAC81U",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK September Monthly Best Pick ] BTS JIMIN│U.S.A New York Times Square"
  },
  {
    "id": "mBrp85GwKYI",
    "artist": "KANOU MIYU",
    "country": "한국",
    "location": "Seongsu station Subway Big Screen",
    "title": "UPICK 트롯킹 TROT KING Winner | KANOU MIYU│Seongsu station Subway Big Screen"
  },
  {
    "id": "ioA-I-bEm1M",
    "artist": "NCT 127 JAEHYUN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Visual Final Winner│NCT 127 JAEHYUN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "B3-spbWqOUI",
    "artist": "AHOF CHIHEN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Sports Talent Stolen by K-POP 🔫⚽️🏃\" Winner│AHOF CHIHEN│Hapjeong Station CM Board"
  },
  {
    "id": "CAN1_Fhnc_Y",
    "artist": "TREASURE YOSHI",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Ending Fairy Idol  🪽🪄\" Winner│TREASURE YOSHI│Hapjeong Station CM Board"
  },
  {
    "id": "lXpJHdBORyI",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick KPOP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "WThjIDmMcDM",
    "artist": "aespa NINGNING",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick KPOP ARTIST (G) ] aespa NINGNING│ COEX Media Tower"
  },
  {
    "id": "7_5PdcOwdpo",
    "artist": "AHOF SHUAIBO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick ROOKIE ARTIST (B) ] AHOF SHUAIBO│ COEX Media Tower"
  },
  {
    "id": "oyc3_vOiKkk",
    "artist": "izna RYU SARANG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick ROOKIE ARTIST (Girl) ] izna RYU SARANG│ COEX Media Tower"
  },
  {
    "id": "afWmneWjfFY",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK October Birthday Idol Winner│BTS JIMIN│Airport Railroad digital signage"
  },
  {
    "id": "royJiREOUV8",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Brand PICK No.1  Who’s the hottest ad star?\" Winner│BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "2ecS5D8Qnus",
    "artist": "PLAVE BAMBY",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is Challenge Master Idol?📹\" Winner│PLAVE BAMBY│Hapjeong Station CM Board"
  },
  {
    "id": "cM8xfwTy-Oo",
    "artist": "NCT 127 DOYOUNG",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Vocal Final Winner│NCT 127 DOYOUNG│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "VAO4UWGe-vY",
    "artist": "AHOF HAN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK September Birthday Idol Winner│AHOF HAN│ Airport Railroad digital signage"
  },
  {
    "id": "7yqsdb5RiGY",
    "artist": "JEON YUJIN",
    "country": "한국",
    "location": "Seongsu station Subway Big Screen",
    "title": "UPICK 트롯킹 TROT KING Winner | JEON YUJIN│Seongsu station Subway Big Screen"
  },
  {
    "id": "NgiicxJh3jQ",
    "artist": "NCT 127 JAEHYUN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is the BEST IDOL MUSIC SHOW MC? 🎙️\" Winner│NCT 127 JAEHYUN│Hapjeong Station CM Board"
  },
  {
    "id": "mMtT04EdkdE",
    "artist": "EXO CHANYEOL",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK August Monthly Best Pick ] EXO CHANYEOL│U.S.A New York Times Square"
  },
  {
    "id": "bdEZ9Iqcqxg",
    "artist": "aespa NINGNING",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK August Monthly Best Pick ] aespa NINGNING│U.S.A New York Times Square"
  },
  {
    "id": "yDcyEFkr_QA",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick KPOP ARTIST (B) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "FW_0ulUDabw",
    "artist": "aespa NINGNING",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick KPOP ARTIST (G) ] aespa NINGNING│ COEX Media Tower"
  },
  {
    "id": "yYfLN2qBlbc",
    "artist": "AHOF STEVEN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ROOKIE ARTIST (B) ] AHOF STEVEN│ COEX Media Tower"
  },
  {
    "id": "l883ODT8sZ8",
    "artist": "NiziU MAYUKA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ROOKIE ARTIST (G) ] NiziU MAYUKA│ COEX Media Tower"
  },
  {
    "id": "YNyaM2ciCBE",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Everyone's first love! Romance master actor\" Winner│BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "10Nw7l6v3so",
    "artist": "ZEROBASEONE RICKY",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is Your Pick for Global K-pop Idol?🌟\" Winner│ZEROBASEONE RICKY│Hapjeong Station CM Board"
  },
  {
    "id": "hoSt0tzxDUY",
    "artist": "BTS SUGA",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Rapper Final Winner│BTS SUGA│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "VOfa_bpJWMo",
    "artist": "BOYNEXTDOOR RIWOO",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Dancer Final Winner│BOYNEXTDOOR RIWOO│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "qJ965KuUvTE",
    "artist": "NCT JUNGWOO",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is the best puppy-like Idol?🐶\" Winner│NCT JUNGWOO│Hapjeong Station CM Board"
  },
  {
    "id": "63iLeOlrFEU",
    "artist": "ZEROBASEONE KIM JI WOONG",
    "country": "한국",
    "location": "Hongik University Mirae Plaza",
    "title": "[ UPICK THE CHOICE ] ZEROBASEONE KIM JI WOONG│Hongik University Mirae Plaza"
  },
  {
    "id": "7X8Fh7RijsU",
    "artist": "ZEROBASEONE KIM JI WOONG",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "[ UPICK THE CHOICE ] ZEROBASEONE KIM JI WOONG│Lotte World Mall Media Chandelier"
  },
  {
    "id": "cObdsxz0ROg",
    "artist": "ZEROBASEONE KIM JI WOONG",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "[ UPICK THE CHOICE ] ZEROBASEONE KIM JI WOONG│Airport Railroad digital signage"
  },
  {
    "id": "CNw2E18Hnmc",
    "artist": "AHOF JL",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is the Best Ending Fairy of 2025 So Far? 🧚\" Winner│AHOF JL│Hapjeong Station CM Board"
  },
  {
    "id": "rpoHHhWlmO4",
    "artist": "ZEROBASEONE KIM JI WOONG",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "[ UPICK THE CHOICE ] ZEROBASEONE KIM JI WOONG│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "6-eQbne3Fr8",
    "artist": "KANOU MIYU",
    "country": "한국",
    "location": "Seongsu station Subway Big Screen",
    "title": "UPICK 트롯킹 TROT KING Winner | KANOU MIYU│Seongsu station Subway Big Screen"
  },
  {
    "id": "Q_ujXQQ1Mo8",
    "artist": "EXO SEHUN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Visual Final Winner│EXO SEHUN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "vKbFEoL0Xas",
    "artist": "BABYMONSTER PHARITA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK Monthly Special Pick ROOKIE ARTIST (Girl) ] BABYMONSTER PHARITA│ COEX Media Tower"
  },
  {
    "id": "Mse2ulolDsM",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK Monthly Special Pick ROOKIE ARTIST (Boy) ] RIIZE SHOTARO│ COEX Media Tower"
  },
  {
    "id": "87ByWw4by14",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK Monthly Special Pick KPOP ARTIST (Girl) ] BLACKPINK JENNIE│ COEX Media Tower"
  },
  {
    "id": "SjBHwaXN6Cg",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK Monthly Special Pick KPOP ARTIST (Boy) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "r7Cw3wcYC2c",
    "artist": "BOYNEXTDOOR TAESAN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK August Birthday Idol Winner│BOYNEXTDOOR TAESAN│ Airport Railroad digital signage"
  },
  {
    "id": "d7mz1Go-Z1Q",
    "artist": "ZEROBASEONE HAN YUJIN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who's the Best Maknae Idol🍭?\" Winner│ZEROBASEONE HAN YUJIN│Hapjeong Station CM Board"
  },
  {
    "id": "u1dWHpHHehk",
    "artist": "RIIZE SOHEE",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Vocal Final Winner│RIIZE SOHEE│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "nLgC85Rllq4",
    "artist": "HWANG INYOUP",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Who's Your 2025 First Half Acting Pick\" Winner│HWANG INYOUP│Lotte World Mall Art Canvas"
  },
  {
    "id": "bsnMgKW0Ces",
    "artist": "AHOF PARK HAN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is the Perfect All-Rounder Idol?🌟\" Winner│AHOF PARK HAN│Hapjeong Station CM Board"
  },
  {
    "id": "hd9N43yvRkc",
    "artist": "JEON YUJIN",
    "country": "한국",
    "location": "Seongsu station Subway Big Screen",
    "title": "UPICK 트롯킹 TROT KING Winner | JEON YUJIN│Seongsu station Subway Big Screen"
  },
  {
    "id": "f5AxiPWAlfc",
    "artist": "AHOF",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Idols from global audition! Who's my No.1 Pick?\" Winner│AHOF│Hapjeong Station CM Board"
  },
  {
    "id": "Ty_1m67jPus",
    "artist": "izna BANG JEE MIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK June Monthly Best Pick ] izna BANG JEE MIN│U.S.A New York Times Square"
  },
  {
    "id": "70pzdG64lAs",
    "artist": "ENHYPEN NI-KI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK June Monthly Best Pick ] ENHYPEN NI-KI│U.S.A New York Times Square"
  },
  {
    "id": "qdyFSkzKiQs",
    "artist": "NiziU MAYUKA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick ROOKIE ARTIST (Girl) ] NiziU MAYUKA│ COEX Media Tower"
  },
  {
    "id": "RUx-rmbkLao",
    "artist": "SEUNGHAN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick ROOKIE ARTIST (Boy) ] SEUNGHAN│ COEX Media Tower"
  },
  {
    "id": "qjBdYGKHjmg",
    "artist": "TWICE MINA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick KPOP ARTIST (Girl) ] TWICE MINA│ COEX Media Tower"
  },
  {
    "id": "nXUtN6M5ntY",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick KPOP ARTIST (Boy) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "YfBYEXXjb4Q",
    "artist": "PLAVE BAMBY",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK July Birthday Idol Winner│PLAVE BAMBY│ Airport Railroad digital signage"
  },
  {
    "id": "WaDSTF6lq48",
    "artist": "ENHYPEN JAKE",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Rapper Final Winner│ENHYPEN JAKE│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "nZP5gIjjbBw",
    "artist": "AHOF PARK HAN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK \"Who is the best Kitty-like Idol?🐱\" Winner│AHOF PARK HAN│Hapjeong Station CM Board"
  },
  {
    "id": "STMnemYB1xM",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK \"Shining Visual✨'Face Genius' Actor\" Winner│BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "PAn3BYAJfD8",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Match Dancer Final Winner│RIIZE SHOTARO│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "SzZSZDCdZiE",
    "artist": "ENHYPEN SUNOO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK June Birthday Idol Winner│ENHYPEN SUNOO│ Airport Railroad digital signage"
  },
  {
    "id": "vyPzNovqhKI",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK Best Position Match Final Winner│ENHYPEN JUNGWON│COEX 9 to 9 Cube"
  },
  {
    "id": "VxbCi2esUU0",
    "artist": "izna MAI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK May Monthly Best Pick ] izna MAI│U.S.A New York Times Square"
  },
  {
    "id": "7lFLwZDbJsE",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK May Monthly Best Pick ] ZEROBASEONE KIM JIWOONG│U.S.A New York Times Square"
  },
  {
    "id": "iwGDDmYL690",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick KPOP ARTIST (Boy) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "M2H5fUl5KvY",
    "artist": "TWICE MINA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick KPOP ARTIST (Girl) ] TWICE MINA│ COEX Media Tower"
  },
  {
    "id": "KBPZlzbcf1E",
    "artist": "EVNNE YOO SEUNGEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ROOKIE ARTIST (Boy) ] EVNNE YOO SEUNGEON│ COEX Media Tower"
  },
  {
    "id": "RUi1vsUA3Ds",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ROOKIE ARTIST (Girl) ] BABYMONSTER AHYEON│ COEX Media Tower"
  },
  {
    "id": "_l46FzCCppM",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "Hongdae Airport Railroad Digital Signage",
    "title": "UPICK U Play Complete │TWICE DAHYUN | Hongdae Airport Railroad Digital Signage"
  },
  {
    "id": "Pyj0bPIrxQE",
    "artist": "ENHYPEN NI-KI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK April Monthly Best Pick ] ENHYPEN NI-KI│U.S.A New York Times Square"
  },
  {
    "id": "rGh74g3peio",
    "artist": "TWICE MINA",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK April Monthly Best Pick ] TWICE MINA│U.S.A New York Times Square"
  },
  {
    "id": "dLGWhMX4qX4",
    "artist": "izna CHO IJUNG EUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ROOKIE ARTIST (Girl) ] izna CHO IJUNG EUN│ COEX Media Tower"
  },
  {
    "id": "8rtgBNN-Gqg",
    "artist": "AHOF PARK HAN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ROOKIE ARTIST (Boy) ] AHOF PARK HAN│ COEX Media Tower"
  },
  {
    "id": "C5feyR7a1kA",
    "artist": "TWICE MINA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick KPOP ARTIST (Girl) ] TWICE MINA│ COEX Media Tower"
  },
  {
    "id": "Axu9fBmDpUY",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick KPOP ARTIST (Boy) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "dpUBv2fGmtU",
    "artist": "ZEROBASEONE RICKY",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK May Birthday Idol Winner│ZEROBASEONE RICKY│Airport Railroad digital signage"
  },
  {
    "id": "KCFFUbX_sxA",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Hapjeong station CM Board",
    "title": "UPICK Best Position Match Final Winner│BTS JIMIN│Hapjeong station CM Board"
  },
  {
    "id": "vZMw4B958uQ",
    "artist": "PLAVE NOAH",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK Best Position Match Final Winner│PLAVE NOAH│COEX 9 to 9 Cube"
  },
  {
    "id": "9gvMcTcZQ4M",
    "artist": "TWICE MINA",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK March Monthly Best Pick ] TWICE MINA│U.S.A New York Times Square"
  },
  {
    "id": "rLKYX-7E5bQ",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK March Monthly Best Pick ] ZEROBASEONE KIM JIWOONG│U.S.A New York Times Square"
  },
  {
    "id": "yU9L17htkbc",
    "artist": "ENHYPEN JAY",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK April Birthday Idol Winner│ENHYPEN JAY│Airport Railroad digital signage"
  },
  {
    "id": "O2C4HBeTWfQ",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK K-BEST ACTOR Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "exIzYxS_lx0",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick KPOP ARTIST (Boy) ] ENHYPEN NI-KI│ COEX Media Tower"
  },
  {
    "id": "QPTdrPeoafQ",
    "artist": "TWICE MINA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick KPOP ARTIST (Girl) ] TWICE MINA│ COEX Media Tower"
  },
  {
    "id": "xcZWmL8okIk",
    "artist": "AHOF CHA WOONGKI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick ROOKIE ARTIST (Boy) ] AHOF CHA WOONGKI│ COEX Media Tower"
  },
  {
    "id": "6ylCPNffLNM",
    "artist": "Hearts2Hearts CARMEN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick ROOKIE ARTIST (Girl) ] Hearts2Hearts CARMEN│ COEX Media Tower"
  },
  {
    "id": "zrszF-y15zs",
    "artist": "ENHYPEN HEESEUNG",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK Best Position Match Final Winner│ENHYPEN HEESEUNG│COEX 9 to 9 Cube"
  },
  {
    "id": "oxiihk8a8nA",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "Seongsu Station Subway Big Screen",
    "title": "UPICK Best Position Match Final Winner│RIIZE SHOTARO│Seongsu Station Subway Big Screen"
  },
  {
    "id": "d7ca6YoIBOQ",
    "artist": "JEON YUJIN",
    "country": "한국",
    "location": "Jamsil Lotte World Mall Media Chandelier",
    "title": "UPICK K BEST SINGER Winner | JEON YUJIN│Jamsil Lotte World Mall Media Chandelier"
  },
  {
    "id": "ex2sK45LUXU",
    "artist": "&TEAM EJ",
    "country": "한국",
    "location": "Hapjeong station CM Board",
    "title": "[ UPICK \"Who is the best Puppy-like idol\" Winner ] &TEAM EJ│Hapjeong station CM Board"
  },
  {
    "id": "DzQcBTHC45U",
    "artist": "NiziU AYAKA",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK February Monthly Best Pick ] NiziU AYAKA│U.S.A New York Times Square"
  },
  {
    "id": "we8FvPrnDmQ",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK February Monthly Best Pick ] ZEROBASEONE ZHANG HAO│U.S.A New York Times Square"
  },
  {
    "id": "-Gej2yIUzmg",
    "artist": "ENHYPEN SUNOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick KPOP ARTIST (Boy) ] ENHYPEN SUNOO│ COEX Media Tower"
  },
  {
    "id": "H9gSCoDM270",
    "artist": "aespa KARINA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick KPOP ARTIST (Girl) ] aespa KARINA│ COEX Media Tower"
  },
  {
    "id": "uJDjOBEoFAw",
    "artist": "AHOF JL",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick ROOKIE ARTIST (Boy) ] AHOF JL│ COEX Media Tower"
  },
  {
    "id": "J6coMqDVHUs",
    "artist": "BABYMONSTER PHARITA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick ROOKIE ARTIST (Girl) ] BABYMONSTER PHARITA│ COEX Media Tower"
  },
  {
    "id": "8-YPTeraP5E",
    "artist": "Stray Kids HYUNJIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK March Birthday Idol Winner│Stray Kids HYUNJIN│Airport Railroad digital signage"
  },
  {
    "id": "td1vJIhhs8I",
    "artist": "LEE SEUNGGI",
    "country": "한국",
    "location": "Jamsil Lotte World Mall Media Chandelier",
    "title": "UPICK K BEST SINGER Winner | LEE SEUNGGI│Jamsil Lotte World Mall Media Chandelier"
  },
  {
    "id": "fMmm0viJIvQ",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK K-BEST ACTOR Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "ZdoP_3g-xYE",
    "artist": "UNIS KOTOKO",
    "country": "한국",
    "location": "Sinchon Station Digital Poster",
    "title": "UPICK U Play Complete │UNIS KOTOKO│Sinchon Station Digital Poster"
  },
  {
    "id": "30XHOQkBB6A",
    "artist": "NiziU MAYUKA",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK January Monthly Best Pick ] NiziU MAYUKA│U.S.A New York Times Square"
  },
  {
    "id": "t2e6QuJ_96g",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK January Monthly Best Pick ] BTS JIMIN│U.S.A New York Times Square"
  },
  {
    "id": "aQFiQe1SwKY",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "미국",
    "location": "New York Times Square",
    "title": "UPICK 2024 BEST POSITION AWARDS winner│ ZEROBASEONE KIM JIWOONG │New York Times Square"
  },
  {
    "id": "WFsWn8E6Tvw",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick KPOP ARTIST (Boy) ] BTS JIMIN│ COEX Media Tower"
  },
  {
    "id": "Dsx3CSvvb5w",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick KPOP ARTIST (Girl) ] TWICE DAHYUN│ COEX Media Tower"
  },
  {
    "id": "1QDwdBFP-Ts",
    "artist": "CLOSE YOUR EYES JANG YEOJUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick ROOKIE ARTIST (Boy) ] CLOSE YOUR EYES JANG YEOJUN│ COEX Media Tower"
  },
  {
    "id": "Ro6Xs5kbLAw",
    "artist": "UNIS YUNHA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick ROOKIE ARTIST (Girl) ] UNIS YUNHA│ COEX Media Tower"
  },
  {
    "id": "M9KqCQWiLY0",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "일본",
    "location": "Japan Cross Shinjuku",
    "title": "UPICK 2024 BEST POSITION AWARDS winner│ ZEROBASEONE KIM JIWOONG │ Japan Cross Shinjuku"
  },
  {
    "id": "6KJiYKz2Awg",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "싱가포르",
    "location": "Singapore Wilkie Edge Billboard",
    "title": "UPICK 2024 BEST POSITION AWARDS winner│ ZEROBASEONE KIM JIWOONG │ Singapore Wilkie Edge Billboard"
  },
  {
    "id": "u3qxWhcy-FQ",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "필리핀",
    "location": "Philippines GCC Billboard",
    "title": "UPICK 2024 BEST POSITION AWARDS winner│ ZEROBASEONE KIM JIWOONG │ Philippines GCC Billboard"
  },
  {
    "id": "LSlbG4CzaFM",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "태국",
    "location": "Thailand Walking street LED",
    "title": "UPICK 2024 BEST POSITION AWARDS winner│ ZEROBASEONE KIM JIWOONG │Thailand Walking street LED"
  },
  {
    "id": "Bpin3DHoqoo",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Lotte World Mall UHD",
    "title": "UPICK 2024 BEST POSITION AWARDS winner│ ZEROBASEONE KIM JIWOONG │Lotte World Mall UHD"
  },
  {
    "id": "SvV10xIq76M",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK K-BEST ACTOR Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "ytqSs331LBQ",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK February Birthday Idol Winner│ENHYPEN JUNGWON│ Airport Railroad digital signage"
  },
  {
    "id": "VqJ-_V9xQvw",
    "artist": "BTS JIMIN",
    "country": "프랑스",
    "location": "CITADIUM_Beaubourg",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ CITADIUM_Beaubourg"
  },
  {
    "id": "PPhxetJbqB8",
    "artist": "BTS JIMIN",
    "country": "프랑스",
    "location": "CITADIUM_Beaubourg",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ CITADIUM_Beaubourg"
  },
  {
    "id": "DDcAXXFoSkc",
    "artist": "BTS JIMIN",
    "country": "싱가포르",
    "location": "Wilkie Edge",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ Wilkie Edge"
  },
  {
    "id": "Z76SanaPGrs",
    "artist": "BTS JIMIN",
    "country": "일본",
    "location": "Pandora Vision",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ Pandora Vision"
  },
  {
    "id": "osdDzyng3-4",
    "artist": "BTS JIMIN",
    "country": "일본",
    "location": "Yunika Vision",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ Yunika Vision"
  },
  {
    "id": "qbTiEi_mc6k",
    "artist": "BTS JIMIN",
    "country": "필리핀",
    "location": "GCC 전광판",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ GCC electronic display",
    "publishedAt": "2025-01-23T23:27:36-08:00"
  },
  {
    "id": "7x55mPFDG_c",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "New York Times Square",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ New York Times Square"
  },
  {
    "id": "idBHBdUGZ9g",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Konkuk University Station Max Vision",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │Konkuk University Station Max Vision"
  },
  {
    "id": "nSUC2fbeFYI",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "Z1vH_Iii8CI",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Hongdae Scarlet Building",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ Hongdae Scarlet Building"
  },
  {
    "id": "Bb5O-OJ9xi8",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Yeouido Station CM Board",
    "title": "UPICK 𝗕𝗲𝘀𝘁 𝗣𝗶𝗰𝗸 𝗦𝗽𝗲𝗰𝗶𝗮𝗹 𝗕𝗮𝗱𝗴𝗲 누적 5개 달성│ BTS JIMIN │ Yeouido Station CM Board"
  },
  {
    "id": "8cVUhUapzLQ",
    "artist": "JEON YUJIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK K BEST SINGER Winner | JEON YUJIN│U.S.A New York Times Square"
  },
  {
    "id": "ZjTQfDXGPZU",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK 2024 GLOBAL HOT CHARACTER AWARDS Final winner│BYEON WOOSEOK│Lotte World Mall Media Chandelier"
  },
  {
    "id": "CHtWl3DNFOY",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Airport Railroad Digital Signage",
    "title": "UPICK 2024 GLOBAL HOT CHARACTER AWARDS Final winner│BYEON WOOSEOK│Airport Railroad Digital Signage"
  },
  {
    "id": "kDr7HS9KGxg",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art canvas",
    "title": "UPICK 2024 GLOBAL HOT CHARACTER AWARDS Final winner│BYEON WOOSEOK│Lotte World Mall Art canvas"
  },
  {
    "id": "2SUSW7la4iI",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Gangnam City Building",
    "title": "UPICK 2024 GLOBAL HOT CHARACTER AWARDS Final winner│BYEON WOOSEOK│Gangnam City Building"
  },
  {
    "id": "K_w4Qo8BHgM",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Gangnam-gu Office Station CM Board",
    "title": "UPICK 2024 GLOBAL HOT CHARACTER AWARDS Final winner│BYEON WOOSEOK│Gangnam-gu Office Station CM Board"
  },
  {
    "id": "irsf1RjJAsw",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │ Hapjeong Station CM Board"
  },
  {
    "id": "HjC1cYd8lLQ",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Nonhyeon Building",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │ Nonhyeon Building"
  },
  {
    "id": "f0figufyVFM",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Hongik University Mirae Plaza",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │ Hongik University Mirae Plaza"
  },
  {
    "id": "RHpSg7bL_T0",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Lotte World Mall Art canvas",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │ Lotte World Mall Art canvas"
  },
  {
    "id": "uGPdbGzkVNg",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │ Lotte World Mall Media Chandelier"
  },
  {
    "id": "uZCKYDJSD7g",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Airport Railroad Digital Signage",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │ Airport Railroad Digital Signage"
  },
  {
    "id": "MBqskLHd6nM",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Seongsu Station Digital Information Big Screen",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BTS JIMIN │Seongsu Station Digital Information Big Screen"
  },
  {
    "id": "ckYYPQnx7ZI",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │ Hapjeong Station CM Board"
  },
  {
    "id": "T6QLmiCq9oA",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Nonhyeon Building",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │ Nonhyeon Building"
  },
  {
    "id": "NP9LesB0xZQ",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Hongik University Mirae Plaza",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │ Hongik University Mirae Plaza"
  },
  {
    "id": "-0yWQ-AohhQ",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Lotte World Mall Art canvas",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │ Lotte World Mall Art canvas"
  },
  {
    "id": "G3wQjb5i4DI",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │ Lotte World Mall Media Chandelier"
  },
  {
    "id": "hbNoJ3Mzevs",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Airport Railroad Digital Signage",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │ Airport Railroad Digital Signage"
  },
  {
    "id": "-vRvWZXaCMA",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "Seongsu Station Digital Information Big Screen",
    "title": "UPICK 2024 PICK OF THE YEAR winner│ BLACKPINK JENNIE │Seongsu Station Digital Information Big Screen"
  },
  {
    "id": "BPkrPXVR_ic",
    "artist": "NEXZ TOMOYA",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK January Birthday Idol Winner│NEXZ TOMOYA│ Airport Railroad digital signage"
  },
  {
    "id": "Pl_KPNaZM88",
    "artist": "ILLIT YUNAH",
    "country": "한국",
    "location": "Hongdae Airport Railroad Digital Signage",
    "title": "UPICK U Play Complete │ILLIT YUNAH | Hongdae Airport Railroad Digital Signage"
  },
  {
    "id": "KP18HqqyLFA",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Hongik University Station Max Vision",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Hongik University Station Max Vision"
  },
  {
    "id": "PJ1DkpLe8Ys",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Gangnam City building",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Gangnam City building"
  },
  {
    "id": "_UUEVeoI910",
    "artist": "ILLIT YUNAH",
    "country": "한국",
    "location": "Gongdeok station CM Board",
    "title": "UPICK U Play Complete │ILLIT YUNAH | Gongdeok station CM Board"
  },
  {
    "id": "uGBY4vgRTes",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Hongdae Airport Railroad Digital Signage",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Hongdae Airport Railroad Digital Signage"
  },
  {
    "id": "Y5ssPcQg11w",
    "artist": "BTS V",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK December Birthday Idol Winner│BTS V│ Airport Railroad digital signage"
  },
  {
    "id": "t0dMjf3knM4",
    "artist": "BTS JIN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Position Last Chance Winner│BTS JIN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "I14WQFCqHd0",
    "artist": "BTS V",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK November Monthly Best Pick ] BTS V│U.S.A New York Times Square"
  },
  {
    "id": "g0rQqt9GrNA",
    "artist": "JEON YUJIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK K BEST SINGER Winner | JEON YUJIN│U.S.A New York Times Square"
  },
  {
    "id": "44vfkr3RDtU",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK HOT CHARACTER AWARDS Winner | BYEON WOOSEOK│Airport Railroad digital signage"
  },
  {
    "id": "YAiCmREmW28",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "Hongik Univ M-Screen",
    "title": "UPICK U Play Complete │ZEROBASEONE KIM JIWOONG | Hongik Univ M-Screen"
  },
  {
    "id": "ObIWir5Or5Y",
    "artist": "PLAVE",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP GLOBAL ROOKIE IDOL (B) Winner │PLAVE│ Yeouido station CM Board"
  },
  {
    "id": "Dw3KaX7BUNA",
    "artist": "BABYMONSTER",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP GLOBAL ROOKIE IDOL (G) Winner │BABYMONSTER│ Yeouido station CM Board"
  },
  {
    "id": "ypdU3KT5-jo",
    "artist": "BTS V",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick KPOP ARTIST (Boy) ] BTS V │ COEX Media Tower"
  },
  {
    "id": "94Y4AM0lLR0",
    "artist": "aespa KARINA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick KPOP ARTIST (Girl) ] aespa KARINA │ COEX Media Tower"
  },
  {
    "id": "p34dCAOhBAk",
    "artist": "NEXZ SEITA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick ROOKIE ARTIST (Boy) ] NEXZ SEITA │ COEX Media Tower"
  },
  {
    "id": "UUXc8PVYzEs",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick ROOKIE ARTIST (Girl) ] BABYMONSTER AHYEON │ COEX Media Tower"
  },
  {
    "id": "AC1Fem20dJw",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Dancer Position Final Winner│ENHYPEN NI-KI│Lotte World Mall Media Chandelier"
  },
  {
    "id": "TzP2FWr4BMc",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK October Monthly Best Pick ] BTS JIMIN│U.S.A New York Times Square"
  },
  {
    "id": "gAvmDCty_do",
    "artist": "JEON YUJIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK K BEST SINGER Winner | JEON YUJIN│U.S.A New York Times Square"
  },
  {
    "id": "vDAY8dPw5Ms",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Gangnam-gu office station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Boy) Winner│ENHYPEN NI-KI│Gangnam-gu office station"
  },
  {
    "id": "OuFuG_g4TnE",
    "artist": "izna KOKO",
    "country": "한국",
    "location": "Gangnam-gu office station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Girl) Winner│izna KOKO│Gangnam-gu office station"
  },
  {
    "id": "cE2skt1pVlU",
    "artist": "ZEROBASEONE HANYUJIN",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Visual Position Final Winner│ZEROBASEONE HANYUJIN│Lotte World Mall Media Chandelier"
  },
  {
    "id": "U3Mwok2vcPg",
    "artist": "izna",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP GLOBAL ROOKIE IDOL (G) Winner │izna│ Yeouido station CM Board"
  },
  {
    "id": "WNQa6U8CYNs",
    "artist": "&TEAM",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP GLOBAL ROOKIE IDOL (B) Winner │&TEAM│ Yeouido station CM Board"
  },
  {
    "id": "DtT8E21GBgE",
    "artist": "ENHYPEN JAKE",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK November Birthday Idol Winner│ENHYPEN JAKE│ Airport Railroad digital signage"
  },
  {
    "id": "tI-c0_UViTM",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick KPOP ARTIST (Boy) ] BTS JIMIN │ COEX Media Tower"
  },
  {
    "id": "BHBP6rFihEg",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick ROOKIE ARTIST (Boy) ] ZEROBASEONE ZHANG HAO│ COEX Media Tower"
  },
  {
    "id": "GZVCLcfIld0",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick KPOP ARTIST (Girl) ] TWICE DAHYUN│ COEX Media Tower"
  },
  {
    "id": "BxMMq00Z5KE",
    "artist": "UNIS HYEONJU",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick ROOKIE ARTIST (Girl) ] UNIS HYEONJU│ COEX Media Tower"
  },
  {
    "id": "7ZmRowan9aM",
    "artist": "PLAVE NOAH",
    "country": "한국",
    "location": "Gangnam-gu office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Boy) Winner│PLAVE NOAH│Gangnam-gu office station"
  },
  {
    "id": "GjhgYmiCcBs",
    "artist": "BABYMONSTER RORA",
    "country": "한국",
    "location": "Gangnam-gu office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Girl) Winner│BABYMONSTER RORA│Gangnam-gu office station"
  },
  {
    "id": "X9JwJgTwPM0",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "lksrYmse2JU",
    "artist": "EXO SEHUN",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Rapper Position Final Winner│EXO SEHUN│Lotte World Mall Media Chandelier"
  },
  {
    "id": "usoZf9y4G70",
    "artist": "NCT DREAM MARK",
    "country": "한국",
    "location": "Jamsil station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(Boy) Winner│NCT DREAM MARK│Jamsil station"
  },
  {
    "id": "GYCp0czVTZo",
    "artist": "NiziU RIMA",
    "country": "한국",
    "location": "Jamsil station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(Girl) Winner│NiziU RIMA│Jamsil station"
  },
  {
    "id": "AMuY_WQlBMc",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Vocal Position Final Winner│ZEROBASEONE ZHANG HAO│Lotte World Mall Media Chandelier"
  },
  {
    "id": "IkEoMPb4kMs",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "lTxvkwyKXzY",
    "artist": "&TEAM",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(B) Winner │&TEAM│ Yeouido station CM Board"
  },
  {
    "id": "tP9bCXxxDgw",
    "artist": "UNIS",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(G) Winner │UNIS│ Yeouido station CM Board"
  },
  {
    "id": "qJ5TVupKfnQ",
    "artist": "TXT TAEHYUN",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "[UPICK Best Idol Vocal Position Semi-Final(Boy) Winner] TXT TAEHYUN│Gangnam-gu Office station"
  },
  {
    "id": "0G03CLfw5dI",
    "artist": "TWICE JIHYO",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Vocal Position Semi-Final(Girl) Winner│TWICE JIHYO│Gangnam-gu Office station"
  },
  {
    "id": "Dfw_klyW_CM",
    "artist": "JEON YUJIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK K BEST SINGER Winner | JEON YUJIN│U.S.A New York Times Square"
  },
  {
    "id": "dhBH4Qz5eXA",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK September Monthly Best Pick ] BTS JIMIN│U.S.A New York Times Square"
  },
  {
    "id": "KPUCHIh6fT4",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick KPOP ARTIST (Boy) ] BTS JIMIN │ COEX Media Tower"
  },
  {
    "id": "N8I2WB8a9Z0",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick KPOP ARTIST (Girl) ] TWICE DAHYUN │ COEX Media Tower"
  },
  {
    "id": "vlfaozJbgSk",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick ROOKIE ARTIST (Boy) ] ZEROBASEONE KIM JIWOONG │ COEX Media Tower"
  },
  {
    "id": "Hm-WVMHMapc",
    "artist": "UNIS KOTOKO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick ROOKIE ARTIST (Girl) ] UNIS KOTOKO │ COEX Media Tower"
  },
  {
    "id": "BSq22xJ221E",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK October Birthday Idol Winner│BTS JIMIN│ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "XBLvHA2-fyw",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "Gangnam-gu Office station CM Board",
    "title": "UPICK U Play Complete │TWICE DAHYUN│Gangnam-gu Office station CM Board"
  },
  {
    "id": "A8dp5moCUtE",
    "artist": "BTS J-HOPE",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Dancer Position Final Winner│BTS J-HOPE│Lotte World Mall Media Chandelier"
  },
  {
    "id": "1v9x3bJJ81A",
    "artist": "TWICE TZUYU",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Visual Position Final Winner│TWICE TZUYU│Lotte World Mall Media Chandelier"
  },
  {
    "id": "bxzUGGgIlbE",
    "artist": "UNIS KOTOKO",
    "country": "한국",
    "location": "Gangnam-gu Office station CM Board",
    "title": "UPICK U Play Complete │UNIS KOTOKO│Gangnam-gu Office station CM Board"
  },
  {
    "id": "H4lvy5gxjFc",
    "artist": "BTS",
    "country": "일본",
    "location": "Tokyo Shibuya Center Square Vision",
    "title": "UPICK 1PICK K-POP Global IDOL Group(B) Winner │BTS│Tokyo Shibuya Center Square Vision"
  },
  {
    "id": "q4QWNvR-jIE",
    "artist": "BTS J-HOPE",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Boy) Winner│BTS J-HOPE│Gangnam-gu Office station"
  },
  {
    "id": "Ayp9m3JKNCU",
    "artist": "TWICE MOMO",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Girl) Winner│TWICE MOMO│Gangnam-gu Office station"
  },
  {
    "id": "llejiwKMc5c",
    "artist": "EXO CHANYEOL",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick KPOP ARTIST (Boy) ] EXO CHANYEOL │ COEX Media Tower"
  },
  {
    "id": "dYynoa5FNdg",
    "artist": "TWICE JEONGYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick KPOP ARTIST (Girl) ] TWICE JEONGYEON │ COEX Media Tower"
  },
  {
    "id": "_IBpPTYEBvE",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ROOKIE ARTIST (Boy) ] ZEROBASEONE ZHANG HAO │ COEX Media Tower"
  },
  {
    "id": "3SmXNvLXicc",
    "artist": "BABYMONSTER PHARITA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ROOKIE ARTIST (Girl) ] BABYMONSTER PHARITA │ COEX Media Tower"
  },
  {
    "id": "Uud4QcA8N4Q",
    "artist": "izna",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(G) Winner │izna│ Yeouido station CM Board"
  },
  {
    "id": "ulxjSVFL2aU",
    "artist": "PLAVE YEJUN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK September Birthday Idol Winner│PLAVE YEJUN│ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "0put3RsKA3o",
    "artist": "LEE SEUNGGI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK K BEST SINGER Winner | LEE SEUNGGI│U.S.A New York Times Square"
  },
  {
    "id": "LEdm_SclGGI",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK August Monthly Best Pick ] ZEROBASEONE ZHANG HAO│U.S.A New York Times Square"
  },
  {
    "id": "kn_tprc6Vok",
    "artist": "NCT DREAM JENO",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Boy) Winner│NCT DREAM JENO│Gangnam-gu Office station"
  },
  {
    "id": "lNiWftttRb0",
    "artist": "NewJeans MINJI",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Girl) Winner│NewJeans MINJI│Gangnam-gu Office station"
  },
  {
    "id": "u9Hn-8wt6zI",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "uI6sp3rqM78",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK July Monthly Best Pick ] ZEROBASEONE KIM JIWOONG│U.S.A New York Times Square"
  },
  {
    "id": "Ipfgj3_KBmw",
    "artist": "UNIS YOONA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick ROOKIE ARTIST(Girl) ] UNIS YOONA│ COEX Media Tower"
  },
  {
    "id": "C4HZ0CY6tlk",
    "artist": "BTS JIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick KPOP ARTIST (Boy) ] BTS JIN │ COEX Media Tower"
  },
  {
    "id": "VJQdmqGHHzU",
    "artist": "BLACKPINK LISA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick KPOP ARTIST (Girl) ] BLACKPINK LISA│ COEX Media Tower"
  },
  {
    "id": "Nfeq_arcYTA",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick ROOKIE ARTIST(Boy) ] RIIZE SHOTARO│ COEX Media Tower"
  },
  {
    "id": "rW3Gfn38o4o",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "qlRMjLBIdHE",
    "artist": "SEVENTEEN S.COUPS",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK August Birthday Idol Winner│SEVENTEEN S.COUPS│ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "9EFDbM7JqyE",
    "artist": "UNIS GEHLEE",
    "country": "한국",
    "location": "Jamsil station CM Board",
    "title": "UPICK U Play Complete │UNIS GEHLEE│Jamsil station CM Board"
  },
  {
    "id": "gSaLthRi-iY",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK July Birthday Idol Winner│ZEROBASEONE ZHANG HAO│ Airport Railroad digital signage"
  },
  {
    "id": "omgXbGMGkLc",
    "artist": "BTS V",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK June Monthly Best Pick ] BTS V│U.S.A New York Times Square"
  },
  {
    "id": "9kONK_HNtp8",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "싱가포르",
    "location": "Singapore Wilkie Edge",
    "title": "UPICK BEST POSITION AWARDS Final winner│ ZEROBASEONE KIM JIWOONG│ Singapore Wilkie Edge"
  },
  {
    "id": "NFb5mIiUIXw",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "필리핀",
    "location": "Philippine GCC electronic display",
    "title": "UPICK BEST POSITION AWARDS Final winner│ ZEROBASEONE KIM JIWOONG│ Philippine GCC electronic display"
  },
  {
    "id": "iCPmhnQhy5s",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "일본",
    "location": "Japan Cross Shinjuku Vision",
    "title": "UPICK BEST POSITION AWARDS Final winner│ ZEROBASEONE KIM JIWOONG│ Japan Cross Shinjuku Vision"
  },
  {
    "id": "DAXbrfb_A_U",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "한국",
    "location": "COEX 9to9 Cube",
    "title": "UPICK BEST POSITION AWARDS Final winner│ ZEROBASEONE KIM JIWOONG│ COEX 9to9 Cube"
  },
  {
    "id": "hIEnhue8NQg",
    "artist": "UNIS NANA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick ROOKIE ARTIST (Girl) ] UNIS NANA │ COEX Media Tower"
  },
  {
    "id": "ek42Yac8WGA",
    "artist": "RIIZE SHOTARO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick ROOKIE ARTIST (Boy) ] RIIZE SHOTARO│COEX Media Tower"
  },
  {
    "id": "3pHbQC4Eydc",
    "artist": "BLACKPINK JISOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick KPOP ARTIST (Girl) ] BLACKPINK JISOO │ COEX Media Tower"
  },
  {
    "id": "nyds6CQx4n0",
    "artist": "BTS JIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick KPOP ARTIST (Boy) ] BTS JIN │ COEX Media Tower"
  },
  {
    "id": "jaFzCjCvzQo",
    "artist": "BYEON WOOSEOK",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | BYEON WOOSEOK│Lotte World Mall Art Canvas"
  },
  {
    "id": "-2wnNoAmIN8",
    "artist": "LEE SEUNG GI",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK K BEST SINGER Winner | LEE SEUNG GI│U.S.A New York Times Square"
  },
  {
    "id": "sIVCAZkIEic",
    "artist": "BTS",
    "country": "한국",
    "location": "Konkuk University station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(B) Winner │BTS│ Konkuk University station CM Board"
  },
  {
    "id": "TurOtq_Wb4g",
    "artist": "UNIS",
    "country": "한국",
    "location": "Konkuk University station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(G) Winner │UNIS│ Konkuk University station CM Board"
  },
  {
    "id": "a4MxHgTgc-A",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK May Monthly Best Pick ] BTS JIMIN│U.S.A New York Times Square"
  },
  {
    "id": "uMTk2Nl0Ewc",
    "artist": "ENHYPEN SUNOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick KPOP ARTIST (Boy) ] ENHYPEN SUNOO │ COEX Media Tower"
  },
  {
    "id": "-XHXx5zXHKk",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick KPOP ARTIST (Girl)] TWICE DAHYUN │ COEX Media Tower"
  },
  {
    "id": "o6leqHJxB6g",
    "artist": "ZEROBASEONE SUNG HANBIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ROOKIE ARTIST(Boy) ] ZEROBASEONE SUNG HANBIN │ COEX Media Tower"
  },
  {
    "id": "4Kx-dPFg_SY",
    "artist": "UNIS SEOWON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ROOKIE ARTIST(Girl) ] UNIS SEOWON │ COEX Media Tower"
  },
  {
    "id": "dEXYRGw2eBw",
    "artist": "UNIS GEHLEE",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Rapper Position Final Winner│UNIS GEHLEE│Lotte World Mall Media Chandelier"
  },
  {
    "id": "Y7R_6EK_X9o",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Express Bus Terminal Station CM Board",
    "title": "UPICK 1PICK K-POP MAKNAE IDOL Winner │ENHYPEN NI-KI│Express Bus Terminal Station CM Board"
  },
  {
    "id": "i0HiVEEt_bo",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Express Bus Terminal Station CM Board",
    "title": "UPICK 1PICK K-POP LEADER IDOL Winner │ENHYPEN JUNGWON│Express Bus Terminal Station CM Board"
  },
  {
    "id": "MkXCKtkaKkE",
    "artist": "ZEROBASEONE SUNG HANBIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK June Birthday Idol Winner│ZEROBASEONE SUNG HANBIN│ Airport Railroad digital signage"
  },
  {
    "id": "0rgV6_8rN3k",
    "artist": "BTS",
    "country": "한국",
    "location": "Konkuk University station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(B) Winner │BTS│ Konkuk University station CM Board"
  },
  {
    "id": "YtZ1SoFf10U",
    "artist": "Dreamcatcher",
    "country": "한국",
    "location": "Konkuk University station CM Board",
    "title": "UPICK 1PICK K-POP Global IDOL Group(G) Winner │Dreamcatcher│ Konkuk University station CM Board"
  },
  {
    "id": "h4oJHAc-ztU",
    "artist": "KIM SEJEONG",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | KIM SEJEONG│Lotte World Mall Art Canvas"
  },
  {
    "id": "QpaXhxj7YXM",
    "artist": "ZEROBASEONE KIMJIWOONG",
    "country": "한국",
    "location": "Gangnam-gu Office sta.",
    "title": "UPICK Best Idol Rapper Position Semi-Final(Boy) Winner│ZEROBASEONE KIMJIWOONG│Gangnam-gu Office sta."
  },
  {
    "id": "217TmRISKuE",
    "artist": "NiziU RIMA",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(Girl) Winner│NiziU RIMA│ Gangnam-gu Office station"
  },
  {
    "id": "-BPcGWvRm3A",
    "artist": "Dreamcatcher SIYEON",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Vocal Position Final Winner│Dreamcatcher SIYEON│Lotte World Mall Media Chandelier"
  },
  {
    "id": "RQjguVzHwSc",
    "artist": "NEXZ YUKI",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Vocal Position Semi-Final(Boy) Winner│NEXZ YUKI│ Gangnam-gu Office station"
  },
  {
    "id": "y7dZHflep8s",
    "artist": "Dreamcatcher SIYEON",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Vocal Position Semi-Final(Girl) Winner│Dreamcatcher SIYEON│Gangnam-gu Office station"
  },
  {
    "id": "WaYKzpO0CmU",
    "artist": "ZEROBASEONE KIM JIWOONG",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK April Monthly Best Pick ] ZEROBASEONE KIM JIWOONG│U.S.A New York Times Square"
  },
  {
    "id": "jYPWOz_-2jc",
    "artist": "BTS J-HOPE",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Dancer Position Final Winner│BTS J-HOPE│Lotte World Mall Media Chandelier"
  },
  {
    "id": "dmD_NTu-rxY",
    "artist": "SONG KANG",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | SONG KANG│Lotte World Mall Art Canvas"
  },
  {
    "id": "loZD_9bCRCM",
    "artist": "ZEROBASEONE RICKY",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK May Birthday Idol Winner │ ZEROBASEONE RICKY │ Airport Railroad digital signage"
  },
  {
    "id": "rU1bB7llO34",
    "artist": "UNIS YUNHA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ROOKIE ARTIST (Girl) ] UNIS YUNHA │ COEX Media Tower"
  },
  {
    "id": "1OyVYBUf-Z4",
    "artist": "ZEROBASEONE KIMJIWOONG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ROOKIE ARTIST (Boy) ] ZEROBASEONE KIMJIWOONG │ COEX Media Tower"
  },
  {
    "id": "eLY2FuU1nN0",
    "artist": "TWICE TZUYU",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick KPOP ARTIST (Girl) ] TWICE TZUYU│ COEX Media Tower"
  },
  {
    "id": "-gp92iFp3hI",
    "artist": "BTS V",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick KPOP ARTIST (Boy) ] BTS V │ COEX Media Tower"
  },
  {
    "id": "XRN4HubTIiE",
    "artist": "ISEGYEIDOL LILPA",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Girl) Winner│ISEGYEIDOL LILPA│ Gangnam-gu Office station"
  },
  {
    "id": "IXbiG8VSJ2Q",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Boy) Winner│ENHYPEN NI-KI│ Gangnam-gu Office station"
  },
  {
    "id": "1dRZ_y0suN8",
    "artist": "ZEROBASEONE RICKY",
    "country": "한국",
    "location": "Yangjae station N.SQUARE Grande",
    "title": "UPICK U Play Complete │ ZEROBASEONE RICKY │ Yangjae station N.SQUARE Grande"
  },
  {
    "id": "_cfAtr4tVFI",
    "artist": "BTS V",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Visual Position Final Winner│BTS V│Lotte World Mall Media Chandelier"
  },
  {
    "id": "UcXY-Ql1gY4",
    "artist": "BLACKPINK JISOO",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Girl) Winner│BLACKPINK JISOO│ Gangnam-gu Office station"
  },
  {
    "id": "BUfsNJthMWA",
    "artist": "NEXZ SOGEON",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Boy) Winner│NEXZ SOGEON│ Gangnam-gu Office station"
  },
  {
    "id": "QvZHdvck3ls",
    "artist": "BTS V",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK March Monthly Best Pick ] BTS V │ U.S.A New York Times Square"
  },
  {
    "id": "Pjie2aYKptM",
    "artist": "NEXZ YU",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK April Birthday Idol Winner │ NEXZ YU │ Airport Railroad digital signage"
  },
  {
    "id": "Gwe0Psf70yY",
    "artist": "UNIS GEHLEE",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick ROOKIE ARTIST (Girl) ] UNIS GEHLEE │ COEX Media Tower"
  },
  {
    "id": "rMDWrhZU-Po",
    "artist": "&TEAM K",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick ROOKIE ARTIST (Boy) ] &TEAM K │ COEX Media Tower"
  },
  {
    "id": "NQegLc7pGG4",
    "artist": "TWICE JEONGYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick KPOP ARTIST (Girl) ] TWICE JEONGYEON │ COEX Media Tower"
  },
  {
    "id": "ct0OlzuPJcw",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK March Monthly Pick KPOP ARTIST (Boy) ] BTS JIMIN │ COEX Media Tower"
  },
  {
    "id": "RYM5eYR-kHg",
    "artist": "&TEAM NICHOLAS",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Rapper Position Final Winner│&TEAM NICHOLAS│Lotte World Mall Media Chandelier"
  },
  {
    "id": "OEMynxEtkqQ",
    "artist": "SONG KANG",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | SONG KANG│Lotte World Mall Art Canvas"
  },
  {
    "id": "FKG3mTfLwDM",
    "artist": "NEXZ HYUI",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(BOY) Winner│NEXZ HYUI│ Gangnam-gu Office station"
  },
  {
    "id": "caZdOUrkLGw",
    "artist": "NiziU RIMA",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(GIRL) Winner│NiziU RIMA│Gangnam-gu Office station"
  },
  {
    "id": "oyf_5vl1nW8",
    "artist": "BTS",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK 1PICK K-POP Global IDOL Group Winner │BTS│ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "QJfPF7OD-CA",
    "artist": "BTS JUNGKOOK",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Vocal Position Final Winner│BTS JUNGKOOK│Lotte World Mall Media Chandelier"
  },
  {
    "id": "b8UPkXvzo94",
    "artist": "MAMAMOO WHEEIN",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Vocal Position Semi-Final(GIRL) Winner│MAMAMOO WHEEIN│ Gangnam-gu Office station"
  },
  {
    "id": "zNh2xaKo240",
    "artist": "NEXZ TOMOYA",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Vocal Position Semi-Final(Boy) Winner│NEXZ TOMOYA│ Gangnam-gu Office station"
  },
  {
    "id": "1lgZTiZuOU0",
    "artist": "BTS JIMIN",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK February Monthly Best Pick ] BTS JIMIN │ U.S.A New York Times Square"
  },
  {
    "id": "UysnAfjoGRM",
    "artist": "SONG KANG",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | SONG KANG│Lotte World Mall Art Canvas"
  },
  {
    "id": "RKiNV64HpRg",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick KPOP ARTIST (Boy) ] BTS JIMIN │ COEX Media Tower"
  },
  {
    "id": "spxP4uGkYm8",
    "artist": "BLACKPINK JENNIE",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick KPOP ARTIST (GIRL) ] BLACKPINK JENNIE│ COEX Media Tower"
  },
  {
    "id": "xpbcsUGjV38",
    "artist": "ZEROBASEONE ZHANGHAO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick ROOKIE ARTIST(Boy) ] ZEROBASEONE ZHANGHAO│ COEX Media Tower"
  },
  {
    "id": "1uBDd5i6Gho",
    "artist": "UNIS ELISIA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK February Monthly Pick ROOKIE ARTIST(Girl) ] UNIS ELISIA│ COEX Media Tower"
  },
  {
    "id": "fixYeLRTwTk",
    "artist": "Stray Kids HYUNJIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK March Birthday Idol Winner │ Stray Kids HYUNJIN │ Airport Railroad digital signage"
  },
  {
    "id": "5ty4DpB4Rb0",
    "artist": "ENHYPEN NI_KI",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Dancer Position Final Winner│ENHYPEN NI_KI│Lotte World Mall Media Chandelier"
  },
  {
    "id": "1-d5JVJlLV0",
    "artist": "NEXZ HARU",
    "country": "한국",
    "location": "Express Bus Terminal station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Boy) Winner│NEXZ HARU│  Express Bus Terminal station"
  },
  {
    "id": "vzPhLmmS7uQ",
    "artist": "NiziU RIO",
    "country": "한국",
    "location": "Express Bus Terminal station",
    "title": "UPICK Best Idol Dancer Position Semi-Final(Girl) Winner│NiziU RIO│ Express Bus Terminal station"
  },
  {
    "id": "R9-k6R8Cngc",
    "artist": "UNIS",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK 1PICK K-POP Global IDOL Group Winner │UNIS│ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "7XACzw7Q_MQ",
    "artist": "BTS V",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Visual Position Final Winner│BTS V│Lotte World Mall Media Chandelier"
  },
  {
    "id": "q9Sav_YTA0U",
    "artist": "StrayKids HYUNJIN",
    "country": "한국",
    "location": "Line 2 Jamsil station CM Board",
    "title": "UPICK U Play Complete │ StrayKids HYUNJIN │ Line 2 Jamsil station CM Board"
  },
  {
    "id": "G5MwM-f1kyE",
    "artist": "I'LL-IT YUNAH",
    "country": "한국",
    "location": "Line 2 Jamsil station CM Board",
    "title": "UPICK U Play Complete │ I'LL-IT YUNAH │ Line 2 Jamsil station CM Board"
  },
  {
    "id": "BpRx3HNgFjg",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Girl) Winner│BABYMONSTER AHYEON│Gangnam-gu Office station"
  },
  {
    "id": "6RDLQdHNMj8",
    "artist": "NEXZ YU",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Visual Position Semi-Final(Boy) Winner│NEXZ YU│ Gangnam-gu Office station"
  },
  {
    "id": "7EwkPnNgOyQ",
    "artist": "BTS V",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "[ UPICK January Monthly Best Pick ] BTS V │ U.S.A New York Times Square"
  },
  {
    "id": "HqQsnXckJUk",
    "artist": "BTS V",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick KPOP ARTIST(Boy) ] BTS V │ COEX Media Tower"
  },
  {
    "id": "8sp60K_bvEA",
    "artist": "BLACKPINK ROSE",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick KPOP ARTIST (Girl) ] BLACKPINK ROSE│ COEX Media Tower"
  },
  {
    "id": "BlcMHiTMAiA",
    "artist": "ZEROBASEONE KIMJIWOONG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick KPOP ROOKIE IDOL (Boy) ] ZEROBASEONE KIMJIWOONG│ COEX Media Tower"
  },
  {
    "id": "o8CTyvw9aCQ",
    "artist": "BABYMONSTER PHARITA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK January Monthly Pick KPOP ROOKIE IDOL (Girl) ] BABYMONSTER PHARITA│ COEX Media Tower"
  },
  {
    "id": "tcnaSFyl7ak",
    "artist": "AHN HYOSEOP",
    "country": "한국",
    "location": "Lotte World Mall Art Canvas",
    "title": "UPICK HOT CHARACTER AWARDS Winner | AHN HYOSEOP│Lotte World Mall Art Canvas"
  },
  {
    "id": "cuoqJchK3mo",
    "artist": "BTS RM",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Rapper Position Final Winner│BTS RM│Lotte World Mall Media Chandelier"
  },
  {
    "id": "hllxoMFhiCE",
    "artist": "ZB1 PARKGUNWOOK",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(Boy) Winner│ZB1 PARKGUNWOOK│ Gangnam-gu Office station"
  },
  {
    "id": "VWYzxKbBgQc",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "Gangnam-gu Office station",
    "title": "UPICK Best Idol Rapper Position Semi-Final(Girl) Winner│TWICE DAHYUN│ Gangnam-gu Office station"
  },
  {
    "id": "27Nm_2C0wKQ",
    "artist": "NEXZ",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK 1PICK K-POP Global IDOL Group Winner │NEXZ│ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "cr_hi6D3zWs",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Lotte World Mall Media Chandelier",
    "title": "UPICK Best Idol Vocal Position Final Winner│BTS JIMIN│Lotte World Mall Media Chandelier"
  },
  {
    "id": "ZgpWIrlZ2jk",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK February Birthday Idol Winner │ ENHYPEN JUNGWON │ Airport Railroad digital signage"
  },
  {
    "id": "_Dniw7VqYOg",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Gongdeok station CM Board",
    "title": "UPICK Best Idol Vocal Position Semi-Final(Boy) Winner│BTS JIMIN│Gongdeok station CM Board"
  },
  {
    "id": "PbhPsI6xUMk",
    "artist": "BABYMONSTER PHARITA",
    "country": "한국",
    "location": "Gongdeok station CM Board",
    "title": "UPICK Best Idol Vocal Position Semi-Final(Girl) Winner│BABYMONSTER PHARITA│Gongdeok station CM Board"
  },
  {
    "id": "ERmXOgQyEhU",
    "artist": "BTS V",
    "country": "미국",
    "location": "U.S.A New York Times Square",
    "title": "UPICK BEST POSITION AWARDS Final winner│ BTS V │ U.S.A New York Times Square"
  },
  {
    "id": "vESw1MWZtI8",
    "artist": "BTS V",
    "country": "한국",
    "location": "COEX 9to9 Cube",
    "title": "UPICK BEST POSITION AWARDS Final winner│ BTS V │ COEX 9to9 Cube"
  },
  {
    "id": "siNGi-SQ9k0",
    "artist": "BTS V",
    "country": "일본",
    "location": "Japan Unica Vision",
    "title": "UPICK BEST POSITION AWARDS Final winner│ BTS V │Japan Unica Vision"
  },
  {
    "id": "b-oTqV_Z2b0",
    "artist": "BTS V",
    "country": "싱가포르",
    "location": "Singapore Wilkie Edge Electronic Board",
    "title": "UPICK BEST POSITION AWARDS Final winner│ BTS V │Singapore Wilkie Edge Electronic Board"
  },
  {
    "id": "1oH4fBlcjHo",
    "artist": "BTS V",
    "country": "필리핀",
    "location": "Philippines GCC electronic display",
    "title": "UPICK BEST POSITION AWARDS Final winner│ BTS V │Philippines GCC electronic display"
  },
  {
    "id": "Z8vmQFdBIdM",
    "artist": "ZEROBASEONE ZHANGHAO",
    "country": "한국",
    "location": "Line 5, Jongno 3-ga Station CM Board",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANGHAO │Line 5, Jongno 3-ga Station CM Board"
  },
  {
    "id": "VA2D6HbC598",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Konkuk Univ. Station Digital Poster",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANG HAO │Konkuk Univ. Station Digital Poster"
  },
  {
    "id": "SZ_jTLhqxtY",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Jamsil Lotte World Mall Media Chandelier",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANG HAO │ Jamsil Lotte World Mall Media Chandelier"
  },
  {
    "id": "XycGtuHExlk",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Yeongdeungpo Times Square Art Canvas",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANG HAO │Yeongdeungpo Times Square Art Canvas"
  },
  {
    "id": "avrDkG3tuvU",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Sinchon U-plex LED & DID panel",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANG HAO │ Sinchon U-plex LED & DID panel"
  },
  {
    "id": "2vdudv2BrfY",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Gangnam City building G-Vision",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANG HAO │ Gangnam City building G-Vision"
  },
  {
    "id": "JWo5URsUCTA",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Hongdae Sangjin Building",
    "title": "UPICK 2023 PICK OF THE YEAR winner│ ZEROBASEONE ZHANG HAO │ Hongdae Sangjin Building"
  },
  {
    "id": "sMTtWXrGldw",
    "artist": "I'LL-IT YUNAH",
    "country": "한국",
    "location": "Hongdae Sangjin Building outdoor AD",
    "title": "UPICK U Play Complete │  I'LL-IT YUNAH │ Hongdae Sangjin Building outdoor AD"
  },
  {
    "id": "kOOb8S6lqFo",
    "artist": "TFN",
    "country": "한국",
    "location": "Line 7 Nonhyeon station CM Board",
    "title": "UPICK U Play Complete │ TFN │ Line 7 Nonhyeon station CM Board"
  },
  {
    "id": "OX7JxB-lHgo",
    "artist": "ZEROBASEONE PARKGUNWOOK",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK January Birthday Idol Winner │ ZEROBASEONE PARKGUNWOOK │ Airport Railroad digital signage"
  },
  {
    "id": "U0bhk_76wn0",
    "artist": "ZEROBASEONE SUNGHANBIN",
    "country": "한국",
    "location": "Hongik University Station Digital Poster",
    "title": "UPICK 1PICK 🎬 Fan Casting AD Winner│ZEROBASEONE SUNGHANBIN│ Hongik University Station Digital Poster"
  },
  {
    "id": "CtzD6HTKtac",
    "artist": "KIMJUNMYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick ACTOR ] KIMJUNMYEON │ COEX Media Tower"
  },
  {
    "id": "MfY0nKK4HPI",
    "artist": "POW",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick IDOL GROUP ] POW │ COEX Media Tower"
  },
  {
    "id": "JxWspXwURfY",
    "artist": "TWICE JEONGYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick KPOP ARTIST(Girl) ] TWICE JEONGYEON │ COEX Media Tower"
  },
  {
    "id": "ZCvgQw5Lk4A",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK November Monthly Pick KPOP ARTIST(Boy) ] ENHYPEN NI-KI │ COEX Media Tower"
  },
  {
    "id": "p0wthGH1BDs",
    "artist": "HORI7ON",
    "country": "한국",
    "location": "Gongdeok Station CM Board",
    "title": "UPICK 1PICK IDOL ROOKIE LEAGUE Winner │HORI7ON│ Gongdeok Station CM Board"
  },
  {
    "id": "kEJCHuFGrJ8",
    "artist": "WayV TEN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Dancer Position Final Winner│WayV TEN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "6oGpHvLajb0",
    "artist": "WayV TEN",
    "country": "한국",
    "location": "Yeouido station CM Board",
    "title": "UPICK Best Idol Dancer Position Final Winner│WayV TEN│Yeouido station CM Board"
  },
  {
    "id": "tcA4NfK1qZc",
    "artist": "ZEROBASEONE KIMJIWOONG",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK December Birthday Idol Winner │ ZEROBASEONE KIMJIWOONG │ Airport Railroad digital signage"
  },
  {
    "id": "jsMJ3UiXuGk",
    "artist": "&TEAM K",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Visual Position Final Winner│&TEAM K│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "pkoXMwqRwgY",
    "artist": "RIIZE SUNGCHAN",
    "country": "한국",
    "location": "Hongik University Station Digital Poster",
    "title": "UPICK 1PICK 🎬 Fan Casting AD Winner│RIIZE SUNGCHAN│ Hongik University Station Digital Poster"
  },
  {
    "id": "3euUf1mpjmQ",
    "artist": "KIM SEON HO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick ACTOR ] KIM SEON HO │ COEX Media Tower"
  },
  {
    "id": "S2ZZpOLKZ90",
    "artist": "ZEROBASEONE SUNG HAN BIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick KPOP ARTIST(Boy) ] ZEROBASEONE SUNG HAN BIN │ COEX Media Tower"
  },
  {
    "id": "yc5T2ATWH9U",
    "artist": "I'LL-IT YUNAH",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick KPOP ARTIST(Girl) ] I'LL-IT YUNAH │ COEX Media Tower"
  },
  {
    "id": "FSWYe_vV99M",
    "artist": "&TEAM",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK October Monthly Pick IDOL GROUP ] &TEAM │ COEX Media Tower"
  },
  {
    "id": "MyT_sSDSxjc",
    "artist": "GOT7 BAMBAM",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Rapper Position Final Winner│GOT7 BAMBAM│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "Tdm6lYihMI8",
    "artist": "ENHYPEN JAKE",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 1PICK November Birthday Idol Winner │ ENHYPEN JAKE │ Airport Railroad digital signage"
  },
  {
    "id": "-0QstS41w6o",
    "artist": "PENTAGON HUI",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP LEADER IDOL(Boy) Winner│PENTAGON HUI│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "uq37AzlP_k0",
    "artist": "POW",
    "country": "한국",
    "location": "Gongdeok Station CM Board",
    "title": "UPICK 1PICK IDOL ROOKIE LEAGUE Winner │POW│ Gongdeok Station CM Board"
  },
  {
    "id": "Ggm_-XBsUko",
    "artist": "ZB1 ZHANG HAO",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Vocal Position Final Winner│ZB1 ZHANG HAO│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "10KsHtgOqro",
    "artist": "SEVENTEEN JEONGHAN",
    "country": "한국",
    "location": "Hongik University Station Digital Poster",
    "title": "UPICK 1PICK 🎬 Fan Casting AD Winner│SEVENTEEN JEONGHAN│ Hongik University Station Digital Poster"
  },
  {
    "id": "jzwgzLb28TI",
    "artist": "TWICE JIHYO",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP LEADER IDOL(Girl) Winner│TWICE JIHYO│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "3TMEzqHPTks",
    "artist": "SECRET NUMBER SOODAM",
    "country": "한국",
    "location": "Line 7 Express Bus Terminal Station",
    "title": "UPICK U Play Complete │ SECRET NUMBER SOODAM │ Line 7 Express Bus Terminal Station"
  },
  {
    "id": "BVdvQAwnGPw",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP MAKNAE IDOL(Boy) Winner│ENHYPEN NI-KI│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "_m8EvOZ8_N8",
    "artist": "ZB1 SUNG HAN BIN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Dancer Position Final Winner│ZB1 SUNG HAN BIN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "c86iNZWR5xE",
    "artist": "KIM JUN MYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick ACTOR ] KIM JUN MYEON │ COEX Media Tower"
  },
  {
    "id": "r5GIRHZ15BI",
    "artist": "HORI7ON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick IDOL GROUP ] HORI7ON │ COEX Media Tower"
  },
  {
    "id": "3S-nv5GKiuA",
    "artist": "BABYMONSTER AHYEON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick KPOP ARTIST(Girl) ] BABYMONSTER AHYEON │ COEX Media Tower"
  },
  {
    "id": "dRXtFxdLesY",
    "artist": "BTS J-HOPE",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK September Monthly Pick KPOP ARTIST(Boy) ] BTS J-HOPE │ COEX Media Tower"
  },
  {
    "id": "Cr46ewCSmx4",
    "artist": "BTS JIMIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 1PICK October Birthday Idol Winner │ BTS JIMIN │ Airport Railroad digital signage"
  },
  {
    "id": "O8br7-IhuLY",
    "artist": "ZB1 KIM JI WOONG",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Visual Position Final Winner│ZB1 KIM JI WOONG│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "kyHjcn09N0A",
    "artist": "Lapillus HAEUN",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP MAKNAE IDOL(Girl) Winner│Lapillus HAEUN│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "XJ0SVhsivCQ",
    "artist": "ZEROBASEONE KIM JI WOONG",
    "country": "한국",
    "location": "Hongik Univ Station Digital Poster",
    "title": "UPICK 1PICK 🎬Fan Casting AD Winner│ZEROBASEONE KIM JI WOONG│ Hongik Univ Station Digital Poster"
  },
  {
    "id": "_viVnAuMsxY",
    "artist": "NMIXX HAEWON",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP LEADER IDOL(Girl) Winner│NMIXX HAEWON│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "mW-y5f4z3K0",
    "artist": "PENTAGON HUI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick KPOP ARTIST(Boy) ] PENTAGON HUI│ COEX Media Tower"
  },
  {
    "id": "9Bg9ru7MJXk",
    "artist": "BABYMONSTER PHARITA",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick KPOP ARTIST(Girl) ] BABYMONSTER PHARITA│ COEX Media Tower"
  },
  {
    "id": "wkkLlPqh5nM",
    "artist": "PENTAGON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick IDOL GROUP  ] PENTAGON│ COEX Media Tower"
  },
  {
    "id": "mpEtE8tPoII",
    "artist": "PARK JIN YOUNG",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK August Monthly Pick ACTOR ] PARK JIN YOUNG│ COEX Media Tower"
  },
  {
    "id": "vliiYY9Ltq8",
    "artist": "ZEROBASEONE",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK 1PICK IDOL ROOKIE LEAGUE Winner │ ZEROBASEONE│ Hapjeong Station CM Board"
  },
  {
    "id": "cP63mYgYwnY",
    "artist": "ZB1 PARK GUNWOOK",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Rapper Position Final Winner│ZB1 PARK GUNWOOK │Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "aKxtFyUOVhM",
    "artist": "Stray Kids FELIX",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK U Play Complete │ Stray Kids FELIX │Airport Railroad digital signage"
  },
  {
    "id": "pogwAHTsnh0",
    "artist": "Stray Kids HAN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "[ UPICK 1PICK September Birthday Idol Winner ] Stray Kids HAN │ Airport Railroad digital signage"
  },
  {
    "id": "hM_8cv31NiA",
    "artist": "ZB1 ZHANG HAO",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Vocal Position Final Winner│ZB1 ZHANG HAO │Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "n3qNRb69OPY",
    "artist": "XODIAC HYUNSIK",
    "country": "한국",
    "location": "Line 7 Express Bus Terminal Station",
    "title": "UPICK U Play Complete │ XODIAC HYUNSIK │ Line 7 Express Bus Terminal Station"
  },
  {
    "id": "ib2vtB8SK6U",
    "artist": "XODIAC BEOMSOO",
    "country": "한국",
    "location": "Line 7 Express Bus Terminal Station",
    "title": "UPICK U Play Complete │ XODIAC BEOMSOO │ Line 7 Express Bus Terminal Station"
  },
  {
    "id": "Y2kjNHtcdUA",
    "artist": "ZEROBASEONE SUNG HAN BIN",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP LEADER IDOL(Boy) Winner│ZEROBASEONE SUNG HAN BIN│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "gnx85I-ieSQ",
    "artist": "PENTAGON HUI",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 1PICK August Birthday Idol Winner │ PENTAGON HUI │ Airport Railroad digital signage"
  },
  {
    "id": "8bUWnbin3Cg",
    "artist": "ENHYPEN SUNOO",
    "country": "한국",
    "location": "Hongik University Station Digital Poster",
    "title": "UPICK 1PICK 🎬 Fan Casting AD Winner│ENHYPEN SUNOO│ Hongik University Station Digital Poster"
  },
  {
    "id": "dgSnu_zGlOQ",
    "artist": "ENHYPEN NI-KI",
    "country": "싱가포르",
    "location": "Singapore Wilkie Edge Electronic Board",
    "title": "UPICK 2023 BEST POSITION AWARDS Winner │ ENHYPEN NI-KI │ Singapore Wilkie Edge Electronic Board"
  },
  {
    "id": "r4PcY_T6xsA",
    "artist": "ENHYPEN NI-KI",
    "country": "필리핀",
    "location": "Philippine GCC electronic display",
    "title": "UPICK 2023 BEST POSITION AWARDS Winner │ ENHYPEN NI-KI │ Philippine GCC electronic display"
  },
  {
    "id": "xhxgpnRgwdo",
    "artist": "ENHYPEN NI-KI",
    "country": "일본",
    "location": "Japan Unica Vision",
    "title": "UPICK 2023 BEST POSITION AWARDS Winner │ ENHYPEN NI-KI │ Japan Unica Vision"
  },
  {
    "id": "-zpuCWKh72k",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX 9to9 Cube",
    "title": "UPICK 2023 BEST POSITION AWARDS Winner │ ENHYPEN NI-KI │ COEX 9to9 Cube"
  },
  {
    "id": "6oGM7t0B7zc",
    "artist": "Lapillus HAEUN",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP MAKNAE IDOL(Girl) Winner│Lapillus HAEUN│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "qTBY_U75n4U",
    "artist": "KIM MIN JU",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick ACTOR ] KIM MIN JU│ COEX Media Tower"
  },
  {
    "id": "zFuc0HSma5M",
    "artist": "XODIAC",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick IDOL GROUP ] XODIAC│ COEX Media Tower"
  },
  {
    "id": "-p15RKpWHaA",
    "artist": "NMIXX KYUJIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick KPOP ARTIST(Girl) ] NMIXX KYUJIN│ COEX Media Tower"
  },
  {
    "id": "pC09van5IL4",
    "artist": "ZEROBASEONE SUNG HANBIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK July Monthly Pick KPOP ARTIST(Boy) ] ZEROBASEONE SUNG HANBIN│ COEX Media Tower"
  },
  {
    "id": "X5NdeA8WFZk",
    "artist": "ZEROBASEONE KIM GYU VIN",
    "country": "한국",
    "location": "Line 2 Hapjeong Station CM Board",
    "title": "UPICK U Play Complete │ ZEROBASEONE KIM GYU VIN │ Line 2 Hapjeong Station CM Board"
  },
  {
    "id": "GKLacbN9740",
    "artist": "SECRET NUMBER LEA",
    "country": "한국",
    "location": "Line 7 Gangnam-gu Office Station Station CM Board",
    "title": "UPICK U Play Complete │ SECRET NUMBER LEA │ Line 7 Gangnam-gu Office Station Station CM Board"
  },
  {
    "id": "bY7KkfPV3nE",
    "artist": "ZEROBASEONE HAN YU JIN",
    "country": "한국",
    "location": "Konkuk Univ Station Max Vision",
    "title": "UPICK 1PICK K-POP MAKNAE IDOL(Boy) Winner│ZEROBASEONE HAN YU JIN│ Konkuk Univ Station Max Vision"
  },
  {
    "id": "rPYgqsHXg-Q",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 1PICK July Birthday Idol Winner │ ZEROBASEONE ZHANG HAO │ Airport Railroad digital signage"
  },
  {
    "id": "2LCcbqjaXxw",
    "artist": "NCT MARK",
    "country": "한국",
    "location": "Line 2 Jamsil Station CM Board",
    "title": "UPICK U Play Complete │ NCT MARK │ Line 2 Jamsil Station CM Board"
  },
  {
    "id": "tkBYDDHrA6s",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Hongik University Station Digital Poster",
    "title": "UPICK 1PICK 🎬 Fan Casting AD Winner│ZEROBASEONE ZHANG HAO│ Hongik University Station Digital Poster"
  },
  {
    "id": "dBOvjqPJ2Kk",
    "artist": "CHA EUN WOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick ACTOR ] CHA EUN WOO│ COEX Media Tower"
  },
  {
    "id": "cSXRf_4jQN8",
    "artist": "HORI7ON",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick IDOL GROUP ] HORI7ON│ COEX Media Tower"
  },
  {
    "id": "yKNQc4eDoVM",
    "artist": "NMIXX JIWOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick KPOP ARTIST(Girl) ] NMIXX JIWOO│ COEX Media Tower"
  },
  {
    "id": "lBQ6o47aRu0",
    "artist": "ENHYPEN NI KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK June Monthly Pick KPOP ARTIST(Boy) ] ENHYPEN NI KI│ COEX Media Tower"
  },
  {
    "id": "LXSrvp-J1jU",
    "artist": "XODIAC",
    "country": "한국",
    "location": "Gwanghwamun Station CM Board",
    "title": "UPICK 1PICK IDOL ROOKIE LEAGUE Winner │ XODIAC │ Gwanghwamun Station CM Board"
  },
  {
    "id": "6UPbXaYNi7g",
    "artist": "ZB1 SUNG HAN BIN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Dancer Position Final Winner│ZB1 SUNG HAN BIN│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "VOCmF1_3plM",
    "artist": "ZEROBASEONE KIM TAE RAE",
    "country": "한국",
    "location": "Line 6 Gongdeok Station CM Board",
    "title": "UPICK U Play Complete │ ZEROBASEONE KIM TAE RAE │ Line 6 Gongdeok Station CM Board"
  },
  {
    "id": "8-QY6clsmOU",
    "artist": "ZEROBASEONE ZHANG HAO",
    "country": "한국",
    "location": "Line 2 Hapjeong Station CM Board",
    "title": "UPICK U Play Complete │ ZEROBASEONE ZHANG HAO │ Line 2 Hapjeong Station CM Board"
  },
  {
    "id": "5ZrKQzXpHHc",
    "artist": "ZB1 KIM JI WOONG",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Visual Position Final Winner│ZB1 KIM JI WOONG│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "CuNS5T8X7Vc",
    "artist": "ZEROBASEONE RICKY",
    "country": "한국",
    "location": "Hapjeong CM Board",
    "title": "[UPICK \"BEST Cutest Kids IDOL in the world, PICK !\" Winner]  ZEROBASEONE RICKY│Hapjeong CM Board"
  },
  {
    "id": "axTYNRPUPcw",
    "artist": "DOH KYUNG SOO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick ACTOR ] DOH KYUNG SOO │ COEX Media Tower"
  },
  {
    "id": "miOKQba36tg",
    "artist": "ZEROBASEONE",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick IDOL GROUP ] ZEROBASEONE │ COEX Media Tower"
  },
  {
    "id": "QNJELw-cQyE",
    "artist": "TWICE DAHYUN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick K-POP ARTIST(Girl) ] TWICE DAHYUN │ COEX Media Tower"
  },
  {
    "id": "wCw26DR5Wso",
    "artist": "ZB1 SUNG HAN BIN",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK May Monthly Pick KPOP ARTIST(Boy) ] ZB1 SUNG HAN BIN│ COEX Media Tower"
  },
  {
    "id": "p4bj6fAXm08",
    "artist": "KIM SEON HO",
    "country": "한국",
    "location": "Hongik University Station Digital Poster",
    "title": "UPICK U Play Complete │ KIM SEON HO │ Hongik University Station Digital Poster"
  },
  {
    "id": "4vFA-0fri24",
    "artist": "ZB1 PARK GUN WOOK",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK Best Idol Rapper Position Final Winner│ZB1 PARK GUN WOOK│Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "kEklMznIfAk",
    "artist": "ZEROBASEONE SUNG HAN BIN",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 1PICK June Birthday Idol Winner │ ZEROBASEONE SUNG HAN BIN │ Airport Railroad digital signage"
  },
  {
    "id": "sm75VXGExZk",
    "artist": "ZB1 PARK GUN WOOK",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK Best Idol Rapper Position Semi-Final Winner │ ZB1 PARK GUN WOOK │ Hapjeong Station CM Board"
  },
  {
    "id": "BT1dx89Ct9I",
    "artist": "Stray Kids I.N",
    "country": "한국",
    "location": "Jamsil CM Board",
    "title": "[UPICK 1PICK \"Who are MAKNAE on top in IDOL❓\" Winner]  Stray Kids I.N│Jamsil CM Board"
  },
  {
    "id": "2BQIlAmxc8s",
    "artist": "KIM SEON HO",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick ACTOR ] KIM SEON HO │ COEX Media Tower"
  },
  {
    "id": "zCWxo2huf0U",
    "artist": "Stray Kids",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick IDOL GROUP ] Stray Kids │ COEX Media Tower"
  },
  {
    "id": "Tq4TetTk1XM",
    "artist": "ITZY YEJI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick K-POP ARTIST(Girl) ] ITZY YEJI │ COEX Media Tower"
  },
  {
    "id": "WQBpADCJ1pk",
    "artist": "ENHYPEN NI-KI",
    "country": "한국",
    "location": "COEX Media Tower",
    "title": "[ UPICK April Monthly Pick KPOP ARTIST(Boy) ] ENHYPEN NI-KI │ COEX Media Tower"
  },
  {
    "id": "knNjGP8eITU",
    "artist": "SECRET NUMBER",
    "country": "한국",
    "location": "COEX 9 to 9 Cube",
    "title": "UPICK U Play Complete│ SECRET NUMBER │ COEX 9 to 9 Cube"
  },
  {
    "id": "WH1pE03Pc5g",
    "artist": "EXO SUHO",
    "country": "한국",
    "location": "Airport Railroad digital signage",
    "title": "UPICK 1PICK May Birthday Idol Winner │ EXO SUHO │ Airport Railroad digital signage"
  },
  {
    "id": "thv4w-4skYs",
    "artist": "EXO BAEKHYUN",
    "country": "한국",
    "location": "Times Square Art Canvas Yeongdeungpo",
    "title": "UPICK 1PICK Main Vocal Position Final Winner │ EXO BAEKHYUN │ Times Square Art Canvas Yeongdeungpo"
  },
  {
    "id": "nZB8VxAousE",
    "artist": "NCT DREAM CHENLE",
    "country": "한국",
    "location": "Hapjeong Station CM Board",
    "title": "UPICK 1PICK Main Vocal Position Semi-Final Vote Winner │ NCT DREAM CHENLE│ Hapjeong Station CM Board"
  },
  {
    "id": "EYQFSYk2hNY",
    "artist": "KIM SEON HO",
    "country": "한국",
    "location": "Line 9 Yeouido Station CM Board",
    "title": "UPICK U Play Complete │ KIM SEON HO │ Line 9 Yeouido Station CM Board"
  },
  {
    "id": "Di7yR2rKdvI",
    "artist": "ENHYPEN JUNGWON",
    "country": "한국",
    "location": "Nonhyeon CM Board",
    "title": "[UPICK 1PICK \"Who are the most iconic KPOP IDOL leaders?\" Winner]  ENHYPEN JUNGWON│Nonhyeon CM Board"
  },
  {
    "id": "aK5etBWm0uE",
    "artist": "김선호",
    "country": "한국",
    "location": "코엑스 미디어 타워",
    "title": "[ UPICK 3월 이달의 픽 ACTOR 1위 ]  김선호 │ 코엑스 미디어 타워"
  },
  {
    "id": "vxEFKwMBePo",
    "artist": "스트레이 키즈",
    "country": "한국",
    "location": "코엑스 미디어 타워",
    "title": "[ UPICK 3월 이달의 픽 IDOL GROUP 1위 ] 스트레이 키즈 │ 코엑스 미디어 타워"
  },
  {
    "id": "MmBXlrkOens",
    "artist": "시크릿넘버 수담",
    "country": "한국",
    "location": "코엑스 미디어 타워",
    "title": "[ UPICK 3월 이달의 픽 KPOP ARTIST(Girl) 1위 ] 시크릿넘버 수담 │ 코엑스 미디어 타워"
  },
  {
    "id": "KAH0_LdUvXk",
    "artist": "스트레이 키즈 리노",
    "country": "한국",
    "location": "코엑스 미디어 타워",
    "title": "[ UPICK 3월 이달의 픽 KPOP ARTIST(Boy) 1위 ] 스트레이 키즈 리노 │ 코엑스 미디어 타워"
  },
  {
    "id": "MLvz3ePLyqs",
    "artist": "엑소 세훈",
    "country": "한국",
    "location": "홍대입구 공항철도 디지털 샤이니지",
    "title": "UPICK 원픽 4월 생일 1위 │ 엑소 세훈 │ 홍대입구 공항철도 디지털 샤이니지"
  },
  {
    "id": "ZIO0-I0FC40",
    "artist": "엔하이픈 니키",
    "country": "한국",
    "location": "영등포 타임스퀘어 아트 캔버스",
    "title": "UPICK 원픽 메인 댄서 포지션 결선 1위 │ 엔하이픈 니키 │ 영등포 타임스퀘어 아트 캔버스"
  },
  {
    "id": "euqDsUVZNUc",
    "artist": "엔하이픈 니키",
    "country": "한국",
    "location": "7호선 논현역 CM보드",
    "title": "UPICK 원픽 메인 댄서 포지션 본선 1위 │ 엔하이픈 니키 │ 7호선 논현역 CM보드"
  },
  {
    "id": "Fn12uHraRTQ",
    "artist": "에스파 카리나",
    "country": "한국",
    "location": "2호선 합정역 CM보드",
    "title": "UPICK 유플레이 달성 │ 에스파 카리나 │ 2호선 합정역 CM보드"
  },
  {
    "id": "dDznUTOcz8I",
    "artist": "엑소 시우민",
    "country": "한국",
    "location": "홍대입구 공항철도 디지털 샤이니지",
    "title": "UPICK 원픽3월 생일 1위 │ 엑소 시우민 │ 홍대입구 공항철도 디지털 샤이니지"
  },
  {
    "id": "d-C2ZfwF8PU",
    "artist": "레드벨벳",
    "country": "한국",
    "location": "2호선 건대입구역 CM보드",
    "title": "UPICK 원픽 2022 여자 아이돌 플레이리스트 1위 │ 레드벨벳 │ 2호선 건대입구역 CM보드"
  },
  {
    "id": "Ox37FmI66w0",
    "artist": "엑소 디오 도경수",
    "country": "한국",
    "location": "7호선 고속터미널역 CM보드",
    "title": "UPICK HOT CHARACTER AWARDS 1위 │ 엑소 디오 도경수 │ 7호선 고속터미널역 CM보드"
  },
  {
    "id": "4RgRjcVk5ZM",
    "artist": "스트레이 키즈 필릭스",
    "country": "한국",
    "location": "2호선 신촌역 CM보드",
    "title": "UPICK 유플레이 달성 │ 스트레이 키즈 필릭스 │ 2호선 신촌역 CM보드"
  },
  {
    "id": "WmlIB_DpueM",
    "artist": "스트레이 키즈 필릭스",
    "country": "한국",
    "location": "2호선 사당역 CM보드",
    "title": "UPICK 유플레이 달성 │ 스트레이 키즈 필릭스 │ 2호선 사당역 CM보드"
  },
  {
    "id": "a1zXgIRbZwc",
    "artist": "스트레이 키즈 리노",
    "country": "한국",
    "location": "5호선 목동역 CM보드",
    "title": "UPICK 원픽 메인 비주얼 포지션 본선 1위 │ 스트레이 키즈 리노 │ 5호선 목동역 CM보드"
  },
  {
    "id": "twsz59sz6pY",
    "artist": "엔시티 재현",
    "country": "한국",
    "location": "영등포 타임스퀘어 아트 캔버스",
    "title": "UPICK 원픽 메인 비주얼 포지션 결선 1위 │ 엔시티 재현 │ 영등포 타임스퀘어 아트 캔버스"
  },
  {
    "id": "lvDOPqffJac",
    "artist": "시크릿넘버 주",
    "country": "한국",
    "location": "7호선 강남구청역 CM보드",
    "title": "UPICK 유플레이 달성 │ 시크릿넘버 주 │ 7호선 강남구청역 CM보드"
  },
  {
    "id": "7EXnp6p5d2M",
    "artist": "시크릿넘버 민지",
    "country": "한국",
    "location": "7호선 강남구청역 CM보드",
    "title": "UPICK 유플레이 달성 │ 시크릿넘버 민지 │ 7호선 강남구청역 CM보드"
  },
  {
    "id": "qedBCcuxSlg",
    "artist": "BAE173 도현",
    "country": "한국",
    "location": "7호선 논현역 CM보드",
    "title": "UPICK 원픽 2023년이 기대되는 아이돌 1위 │ BAE173 도현 │ 7호선 논현역 CM보드"
  },
  {
    "id": "olE9E2gsIP8",
    "artist": "레드벨벳 웬디",
    "country": "한국",
    "location": "홍대입구 공항철도 디지털 샤이니지",
    "title": "UPICK 원픽 2월 생일 1위 │ 레드벨벳 웬디 │ 홍대입구 공항철도 디지털 샤이니지"
  },
  {
    "id": "oWVq-wOXCus",
    "artist": "스트레이 키즈 한",
    "country": "한국",
    "location": "2호선 합정역 CM보드",
    "title": "UPICK 원픽 메인 래퍼 포지션 본선 1위 │ 스트레이 키즈 한 │ 2호선 합정역 CM보드"
  },
  {
    "id": "zMABSqxxtEw",
    "artist": "방탄소년단 제이홉",
    "country": "한국",
    "location": "2호선 잠실역 CM보드",
    "title": "UPICK 유플레이 달성 │ 방탄소년단 제이홉 │ 2호선 잠실역 CM보드"
  },
  {
    "id": "w2zzIVeDhBs",
    "artist": "우주소녀",
    "country": "한국",
    "location": "2호선 합정역 CM보드",
    "title": "UPICK 유플레이 달성 │ 우주소녀 │ 2호선 합정역 CM보드"
  },
  {
    "id": "pxGGfhV808I",
    "artist": "엑소 찬열",
    "country": "한국",
    "location": "영등포 타임스퀘어 아트 캔버스",
    "title": "UPICK 원픽 메인 래퍼 포지션 결선 1위 │ 엑소 찬열 │ 영등포 타임스퀘어 아트 캔버스"
  },
  {
    "id": "WTTUPPOlE-0",
    "artist": "갓세븐 진영",
    "country": "한국",
    "location": "7호선 논현역 CM보드",
    "title": "UPICK HOT CHARACTER AWARDS 1위 │ 갓세븐 진영 │ 7호선 논현역 CM보드"
  },
  {
    "id": "CF08R8q88LU",
    "artist": "레드벨벳 슬기",
    "country": "한국",
    "location": "2호선 잠실역 CM보드",
    "title": "UPICK 유플레이 달성 │ 레드벨벳 슬기 │ 2호선 잠실역 CM보드"
  },
  {
    "id": "OoOuJD7MTag",
    "artist": "츄 CHUU",
    "country": "한국",
    "location": "신촌유플렉스 전광판 + 지하 LCD",
    "title": "UPICK 이달의 픽 500만 표 이상 달성 │ 츄 CHUU │ 신촌유플렉스 전광판 + 지하 LCD"
  },
  {
    "id": "bWuYSkVnUMU",
    "artist": "갓세븐 진영",
    "country": "한국",
    "location": "7호선 논현역 CM보드",
    "title": "UPICK 원픽 나의 산타가 되어줬으면 하는 아이돌 1위 │ 갓세븐 진영 │ 7호선 논현역 CM보드"
  },
  {
    "id": "MjsoPdY4flI",
    "artist": "시크릿넘버 진희",
    "country": "한국",
    "location": "7호선 강남구청역 CM보드",
    "title": "UPICK 유플레이 달성 │ 시크릿넘버 진희 │ 7호선 강남구청역 CM보드"
  },
  {
    "id": "YK1ZERyJtdc",
    "artist": "갓세븐 뱀뱀",
    "country": "한국",
    "location": "신촌유플렉스 전광판 + 지하 LCD",
    "title": "UPICK 이달의 픽 500만 표 이상 달성 │ 갓세븐 뱀뱀 │ 신촌유플렉스 전광판 + 지하 LCD"
  },
  {
    "id": "uw1CIhPEWOc",
    "artist": "이달의 소녀",
    "country": "한국",
    "location": "7호선 고속터미널역 CM보드",
    "title": "UPICK 유플레이 달성 │ 이달의 소녀 │ 7호선 고속터미널역 CM보드"
  },
  {
    "id": "4RXovi7_lc0",
    "artist": "김선호",
    "country": "한국",
    "location": "2호선 건대입구역 CM보드",
    "title": "UPICK 유플레이 달성 │ 김선호 │ 2호선 건대입구역 CM보드"
  },
  {
    "id": "OL68HZIBHRk",
    "artist": "레드벨벳 웬디",
    "country": "한국",
    "location": "영등포 타임스퀘어 아트 캔버스",
    "title": "UPICK 원픽 메인 보컬 포지션 1위 │ 레드벨벳 웬디 │ 영등포 타임스퀘어 아트 캔버스"
  },
  {
    "id": "_8NMVmYM0kk",
    "artist": "블랙핑크 지수",
    "country": "한국",
    "location": "2호선 사당역 디지털포스터",
    "title": "UPICK 원픽 1월 생일 1위 │ 블랙핑크 지수 │ 2호선 사당역 디지털포스터"
  },
  {
    "id": "JrQf2TbscXA",
    "artist": "갓세븐 뱀뱀",
    "country": "한국",
    "location": "2호선 합정역 CM보드",
    "title": "UPICK 원픽 영화 같이 보고 싶은 아이돌 1위 │ 갓세븐 뱀뱀 │ 2호선 합정역 CM보드"
  },
  {
    "id": "WK5gfQMxJLM",
    "artist": "방탄소년단 뷔",
    "country": "한국",
    "location": "2호선 삼성역 디지털포스터",
    "title": "UPICK 원픽 12월 생일 1위 │ 방탄소년단 뷔 │ 2호선 삼성역 디지털포스터"
  },
  {
    "id": "0u2AxEcRmlo",
    "artist": "우주소녀 보나",
    "country": "한국",
    "location": "홍대입구 공항철도 디지털 샤이니지",
    "title": "UPICK HOT CHARACTER AWARDS 1위 │ 우주소녀 보나 │ 홍대입구 공항철도 디지털 샤이니지"
  },
  {
    "id": "5s9cHHI-PO0",
    "artist": "방탄소년단 제이홉",
    "country": "한국",
    "location": "영등포 타임스퀘어 아트 캔버스",
    "title": "UPICK 원픽 메인 댄서 포지션 1위 │ 방탄소년단 제이홉 │ 영등포 타임스퀘어 아트 캔버스"
  },
  {
    "id": "8lHRHIILabw",
    "artist": "엔하이픈 성훈",
    "country": "한국",
    "location": "2호선 삼성역 디지털포스터",
    "title": "UPICK 원픽 12월 생일 1위 │ 엔하이픈 성훈 │ 2호선 삼성역 디지털포스터"
  }
];

export const youtubeAds = videos.map(video => ({
  ...video,
  poster: "https://i.ytimg.com/vi/" + video.id + "/maxresdefault.jpg",
  watch: "https://www.youtube.com/watch?v=" + video.id
}));
