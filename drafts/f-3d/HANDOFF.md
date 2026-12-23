# 시안 F-3D 인계 메모 (2026-12-23)

F의 디자인·색감·스크롤 인터랙션을 시안 D 같은 3D 공간으로 옮긴 실험 시안. 콘셉트 "크림 공간 속 젤리 투어".
- 로컬: http://localhost:8095/drafts/f-3d/ (`?perf=1` HUD, `?gl=0` 3D 끔, `?q=low`)
- drafts/index.html 미링크. F·D·c-jelly-1 원본은 건드리지 않음. 에셋은 `../f/assets` 참조.
- 금지 요소(사용자 판정): 밤하늘·별, 리본 흰 선, 정거장 링, 잼 스프라이트.
- 콘텐츠는 F 기본 화면 전부 유지(X 알림 #alerts는 F에서 숨김이라 제외).

## 구조
- 정거장 10개: hero / breath(LP) / VOTE / CHECK(업데모) / WINNER / 전광판→캐러셀 / 릴 / 벤토 / 다운로드 / 푸터
- DOM 담당: index.html, css/f3d.css(+F 복사 css), js/main.js(품질 T0~T4, 3D 지연 로드, HUD), js/scroll.js(진행값 J)
- 3D 담당: js/stage.js, path.js, scenes.js, jelly-u.js, kit.js. 인터페이스 계약은 main.js 맨 위 주석.

## 주의: 1차 수정 도중 중단됨
사용량 한도로 developer(DOM)·motion-engineer(3D) 1차 수정을 **도중에 중단**하고 푸시했다. 일부 파일이 반쯤 수정된 상태일 수 있다.
**먼저 할 일:** 페이지를 열어 콘솔 에러·화면 깨짐을 확인하고, 아래 목록 중 무엇이 반영됐는지 git diff로 확인.

## 남은 일: 1차 수정 목록 (qa·designer·perf 점검 결과)
### P1
1. [DOM] dwell(정거장 정지) 동안 패널이 고정되지 않음. `.f3-st` padding-bottom 안으로 sticky가 안 늘어남 → in-flow 요소/래퍼로 바꾸고 scroll.js 측정 재조정. 정거장마다 hold 0/0.5/1에서 패널 top 고정 확인.
2. [3D+DOM] 전광판 이탈(J 5.0~5.6) 타일이 화면 전체를 덮어 S7 제목이 안 읽힘. 3D: 타일 ≤화면폭 35%, 근접 시 페이드, 리본과 공통 거리 알파 함수. DOM: 이동 중 패널 opacity 연동, S7 패널은 J≈5.6 이후, 이동 중 backdrop-filter 끔. 레일 텍스트와 제목 겹침 정리.
3. [DOM] 모바일 URL바 resize: coarse에서 폭 같고 높이 변화 ≤150px면 무시(또는 lvh 고정), rAF 디바운스.
4. [DOM] 모바일 하단 "앱 다운로드" 바가 패널·S9 버튼 가림 → 패널 margin-bottom calc(72px + safe-area), get 정거장에서 바 숨김.
5. [DOM] HUD는 `?perf=1`일 때만.

### P2 (3D 주인공이 가려짐)
- S1: 핑크 구슬이 헤드라인 "by" 가림. 768에서 "created by the"가 U와 겹침.
- S2: LP 하단이 카드에 가림(카드 투명도 올리지 말 것. 상단 마스크 또는 카드 내리기 + LP 올리기). 구슬이 LP 위에 겹침 → 반경 1.2배 바깥 궤도.
- S3(390): 하트 받침이 폰 뒤. S4: U·체크 구가 패널과 겹침 → 카메라 x +0.8.
- S5: 폰이 시상대 가림, 390에선 U 완전히 가림.
- S7: 3D 소품이 유리 너머 비침. S9: U가 카드 뒤 흐릿 → 패널 min(1080px,84vw)·높이 ≤640, U 위치 이동, 한글 헤드 56px.
- J3.6 이동 중 거대한 라벤더 판. 전광판 LED 모아레.
- reduced-motion S2 패널 높이 1492px(빈 공간).
- hero "SCROLL TO TOUR" x 정렬·간격 32px, 12px 라벨 weight 500+, 모바일 3D 영역 45vh. 푸터 y≈310 경계 그라디언트.
- 누락 복원: hero U 힌트 "누르면 통통 튀며 별가루가 퍼집니다" + aria "젤리 U 흔들기"(투명 버튼 → `stage.poke?.(x,y)`, poke는 3D 쪽에 신규), aria "UPICK 이용 방법".

### P2 성능
- 모바일 면적 상한 t3 0.8MP / t2 0.5MP, adapt 빠른 하향(ema>24면 1초).
- `.f3-panel.is-far .c-reel__track{animation-play-state:paused}`, 모바일 `.c-nav` blur 끄기.
- three modulepreload, 중복 preconnect 정리. 모바일 카드 텍스처 작은 변종. t2 정지 시 30fps. dispose 정리.

## 그다음 순서
1차 수정 완료 → qa-reviewer 재검수(1440/768/390, 콘솔, reduced, gl=0) → 사용자에게 보여주기 → team-lead 마무리.
점검 캡처는 `_audit/`(커밋 제외, 로컬에만 있음).
