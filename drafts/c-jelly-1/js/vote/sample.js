// [임시] 백엔드 연결 후 삭제: 이 파일 + assets/img/sample-vote/ 폴더(지우는 순서는 그 폴더의 README.md)
// Fictional fixtures only. No network calls or votes are submitted.
const colors = ['#ffb5c9','#bbb4f6','#ffd594','#97dace','#b0d4fb','#f7b8a5'];
const groups = ['그룹 1','그룹 1','그룹 2',null,'그룹 2','그룹 3'];   // null = 그룹 없음(개인)
const badged = [true,false,false,true,true,false];                    // 앱 목록에서 이름 앞에 붙는 육각 왕관 뱃지
const artists = colors.map((color,i) => ({
  id: String(i+1), name: '아티스트 ' + 'ABCDEF'[i], group: groups[i], badge: badged[i], color, image: null
}));

const now = new Date();
const korea = new Date(+now + 9*3600000);
const monthStart = offset => new Date(Date.UTC(korea.getUTCFullYear(),korea.getUTCMonth()+offset,1));
const monthKey = offset => monthStart(offset).toISOString().slice(0,7);

function standings(start, count, pool = artists) {
  return [1,.85,.68,.43,.25,.12].map((share,i) => ({
    rank: i+1, artist: pool[(start+i)%pool.length], votes: Math.round(count*share)
  }));
}

// 부문 4개: 개인 · 그룹 · 신인(남) · 신인(여). 실제 부문명은 서버 값(category.name)이 그대로 탭 글자가 된다.
const categories = [{id:'artist',name:'ARTIST'},{id:'group',name:'GROUP'},{id:'rookie-m',name:'ROOKIE(M)'},{id:'rookie-f',name:'ROOKIE(F)'}];
// GROUP 부문의 수상 대상은 그룹 자체라 소속 줄(group)이 없다
const teams = colors.map((color,i) => ({ id:'g'+(i+1), name:'그룹 '+(i+1), group:null, badge:false, color, image:null }));
export const months = Array.from({length:12},(_,i) => categories.map((category,c) => ({
  month: monthKey(-i-1), category,
  updatedAt: monthStart(-i).toISOString(),
  ranking: standings((i*5+c*2)%6,2184057-i*73516-c*402318, category.id==='group' ? teams : artists).slice(0,3)
}))).flat().filter(row => !(row.category.id==='group' && row.month===monthKey(-3)));   // GROUP의 석 달 전은 일부러 비움(빈 상태 확인용)

export const grandPick = {
  year: 2027,   // 그랜드픽 시즌 연도 — 매년 여기만 바꾼다(제목 "2027 그랜드픽")
  updatedAt: now.toISOString(),
  artists: [12,9,6,4,2,0].map((badges,i) => ({ artist: artists[i], badges }))
};

const campaigns = [
  {id:'voice',title:'[라운드2] 포지션어워즈 - 비주얼',bannerText:'POSITION AWARDS · VISUAL',banner:'assets/img/sample-vote/poll-position-visual-round2-751w.webp',start:'2026-12-01T00:00:00+09:00',end:'2026-12-20T23:59:00+09:00',color:'#42e900'},
  {id:'dance',title:'[라운드2] 포지션어워즈 - 댄서',bannerText:'POSITION AWARDS · DANCER',banner:'assets/img/sample-vote/poll-position-dancer-round2-751w.webp',start:'2026-12-01T00:00:00+09:00',end:'2026-12-20T23:59:00+09:00',color:'#42e900'},
  {id:'monthly',title:'[결선] 올해의 픽',bannerText:'2026 PICK OF THE YEAR · FINAL',banner:'assets/img/sample-vote/poll-pick-of-year-final-900w.webp',start:'2026-12-16T00:00:00+09:00',end:'2026-12-24T23:59:00+09:00',color:'#8a54ca'},
  {id:'rookie',title:'[본선] 2027 넥스트아이콘 - 뉴웨이브',bannerText:'2027 NEXT ICON · PRELIMINARY',banner:'assets/img/sample-vote/poll-next-icon-preliminary-751w.webp',start:'2026-12-19T00:00:00+09:00',end:'2026-12-31T23:59:00+09:00',color:'#bcebe0'},
  {id:'stage',title:'[결선] 포지션어워즈',bannerText:'POSITION AWARDS · FINAL',banner:'assets/img/sample-vote/poll-position-awards-final-900w.webp',start:'2026-12-21T00:00:00+09:00',end:'2026-12-28T23:59:00+09:00',color:'#42e900'},
  {id:'birthday',title:'2월 생일 투표',bannerText:'FEBRUARY BIRTHDAY',banner:'assets/img/sample-vote/poll-february-birthday.webp',start:'2026-12-21T00:00:00+09:00',end:'2027-01-07T23:59:00+09:00',color:'#f5b5d5'},
];

export const polls = campaigns.map((campaign,i) => {
  const ranking=standings([2,4,1,5,3,0][i%6],1674310-(i%6)*181291-Math.floor(i/6)*97311);
  const time=Date.now();
  return {
    ...campaign,
    // 시작 전 투표는 upcoming. 화면은 최근 한 달 범위로 거르므로 목록에는 나오지 않는다.
    status:new Date(campaign.start).getTime()>time?'upcoming':new Date(campaign.end).getTime()>=time?'open':'closed',
    updatedAt:new Date(Math.min(+now,+new Date(campaign.end))).toISOString(), leader:ranking[0].artist, ranking
  };
});
