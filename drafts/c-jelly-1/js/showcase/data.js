const campaign = (id, country, location, artist) => ({
  id, country, location, artist,
  poster: 'assets/reel/'+id+'.webp',
  video: 'assets/reel/'+id+'.mp4'
});

export const campaigns = [
  campaign('nyc-times-square','미국','뉴욕 타임스스퀘어','ENHYPEN NI-KI'),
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
export const collaborations = [
  { ...campaigns[3],
    goal:'아티스트의 생일에 팬들이 직접 고른 한 문장을 파리 거리에서 전합니다.',
    process:'팬들이 보낸 축하 문구를 투표로 선정하고, 사진과 함께 전광판 비율에 맞춰 편집했습니다.',
    result:'파리 시타디움 보부르 전광판에 생일 광고를 송출하고 현장 모습을 영상으로 남겼습니다.',
    title:'팬과 함께 채운 생일 전광판', text:'팬들이 고른 메시지와 아티스트의 사진을 담은 생일 광고 프로젝트입니다.' },
  { ...campaigns[1],
    goal:'컴백을 기다리는 팬들이 아티스트에게 직접 듣고 싶은 이야기를 고릅니다.',
    process:'팬 투표로 질문을 정한 뒤 아티스트가 직접 답하는 짧은 영상을 촬영했습니다.',
    result:'컴백 카운트다운에 맞춰 유픽에서 팬들이 고른 질문과 영상 답변을 공개했습니다.',
    title:'컴백을 기다리는 팬들에게', text:'새로운 앨범을 기다리는 팬들에게 아티스트가 미공개 영상을 전하는 프로젝트입니다.' }
];
