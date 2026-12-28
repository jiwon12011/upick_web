const campaign = (id, country, location, artist) => ({
  id, country, location, artist,
  poster: 'assets/reel/'+id+'.webp',
  video: 'assets/reel/'+id+'.mp4'
});

export const campaigns = [
  campaign('nyc-times-square','미국','뉴욕 타임스퀘어','ENHYPEN NI-KI'),
  campaign('seoul-yeongdeungpo','한국','서울 영등포 타임스퀘어','CORTIS JAMES'),
  campaign('tokyo-unica','일본','도쿄 유니카 비전','ENHYPEN NI-KI'),
  campaign('paris-citadium','프랑스','파리 시타디움 보부르','BTS JIMIN'),
  campaign('ph-gcc','필리핀','GCC 빌보드','ZEROBASEONE KIM JIWOONG'),
  campaign('shanghai-nanjing','중국','상하이 난징동루','ENHYPEN NI-KI'),
  campaign('jakarta-meta','인도네시아','자카르타 META LED','ENHYPEN NI-KI')
];

// Layout samples only. Replace each poster/video with approved project media.
export const awards = [
  { ...campaigns[4], title:'팬 투표로 뽑는 올해의 아티스트', text:'시상식 공식 투표 파트너십' },
  { ...campaigns[2], title:'세계의 팬들이 뽑은 무대', text:'글로벌 인기상 투표' },
  { ...campaigns[0], title:'새로운 시작을 응원하는 한 표', text:'신인상 팬 투표' }
];
export const thanks = [1,3,4,0,2,6].map(i=>({...campaigns[i]}));
/* 콜라보 프로젝트 — projects.html 카드(page.js: title·album·period·poster·text). 상세 페이지는 없다.
   poster에 이미지 경로만 넣으면 그라데이션 커버가 사진으로 바뀐다(16:9로 잘림, 가로 1600 권장). 비우면 그라데이션. */
export const collaborations = [
  {
    id:'heart-of-woman',artist:'FANDOM CAMPAIGN',country:'글로벌',location:'UPICK',poster:'assets/img/collab/heart-of-woman.webp',video:'',
    goal:'', process:'', result:'',
    title:'Heart of Woman', album:'THE 1st MINI ALBUM ETERNAL FADE', period:'2026.10.23 ~ 11.20', text:'',
    start:'2026-10-23', end:'2026-11-20'
  }
];
