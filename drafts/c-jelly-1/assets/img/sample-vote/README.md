# 임시 투표 이미지 (백엔드 연결 후 삭제)

투표 페이지 시안에만 쓰는 **예시 배너**입니다. 실제 서비스 이미지가 아닙니다.
백엔드가 연결되면 투표 배너는 서버가 주는 주소(`banner`)로 나오므로 이 폴더는 필요 없습니다.

- 쓰는 곳: `js/vote/sample.js` 한 곳
- 연결 방법: `js/vote/README.md`

## 지우는 순서
1. `js/vote/data.js`의 함수들을 실제 API 호출로 바꾸고 `isDemo`를 `false`로 바꿉니다.
2. 투표 목록과 상세에 서버 이미지가 나오는지 확인합니다.
3. 이 폴더(`assets/img/sample-vote/`)를 통째로 지웁니다.
4. `js/vote/sample.js`도 지웁니다. 단, 관리자 화면(`admin/js/site.js`)이 이 파일의 `grandPick`을 가져다 쓰니 그 부분을 먼저 바꿔야 합니다.
