// Fictional fixtures only. No network calls or votes are submitted.
const colors = ['#ffb5c9','#bbb4f6','#ffd594','#97dace','#b0d4fb','#f7b8a5'];
const artists = colors.map((color,i) => ({
  id: String(i+1), name: '아티스트 ' + 'ABCDEF'[i], color, image: null
}));

const now = new Date();
const korea = new Date(+now + 9*3600000);
const monthStart = offset => new Date(Date.UTC(korea.getUTCFullYear(),korea.getUTCMonth()+offset,1));
const monthKey = offset => monthStart(offset).toISOString().slice(0,7);

function standings(start, count) {
  return [1,.85,.68,.43,.25,.12].map((share,i) => ({
    rank: i+1, artist: artists[(start+i)%artists.length], votes: Math.round(count*share)
  }));
}

export const months = Array.from({length:12},(_,i) => ({
  month: monthKey(-i-1),
  ranking: standings((i*5)%6,2184057-i*73516).slice(0,3)
}));

const campaigns = [
  {id:'voice',title:'[라운드2] 포지션어워즈 - 비주얼',bannerText:'POSITION AWARDS · VISUAL',description:'포지션어워즈 라운드2 비주얼 부문에 투표해 주세요.',banner:'assets/img/poll-position-visual-round2.webp',start:'2026-12-01T00:00:00+09:00',end:'2026-12-20T23:59:00+09:00',color:'#42e900'},
  {id:'dance',title:'[라운드2] 포지션어워즈 - 댄서',bannerText:'POSITION AWARDS · DANCER',description:'포지션어워즈 라운드2 댄서 부문에 투표해 주세요.',banner:'assets/img/poll-position-dancer-round2.webp',start:'2026-12-01T00:00:00+09:00',end:'2026-12-20T23:59:00+09:00',color:'#42e900'},
  {id:'monthly',title:'[결선] 올해의 픽',bannerText:'2026 PICK OF THE YEAR · FINAL',description:'팬들의 선택으로 올해의 픽을 완성해 주세요.',banner:'assets/img/poll-pick-of-year-final-900w.webp',start:'2026-12-16T00:00:00+09:00',end:'2026-12-24T23:59:00+09:00',color:'#8a54ca'},
  {id:'rookie',title:'[본선] 2027 넥스트아이콘 - 뉴웨이브',bannerText:'2027 NEXT ICON · PRELIMINARY',description:'새로운 아이콘이 될 아티스트를 응원해 주세요.',banner:'assets/img/poll-next-icon-preliminary.webp',start:'2026-12-19T00:00:00+09:00',end:'2026-12-31T23:59:00+09:00',color:'#bcebe0'},
  {id:'stage',title:'[결선] 포지션어워즈',bannerText:'POSITION AWARDS · FINAL',description:'올해의 포지션 어워즈 결선 투표에 참여해 주세요.',banner:'assets/img/poll-position-awards-final-900w.webp',start:'2026-12-21T00:00:00+09:00',end:'2026-12-28T23:59:00+09:00',color:'#42e900'},
  {id:'birthday',title:'2월 생일 투표',bannerText:'FEBRUARY BIRTHDAY',description:'2월 생일을 맞는 아티스트에게 축하를 전해 주세요.',banner:'assets/img/poll-february-birthday.webp',start:'2026-12-21T00:00:00+09:00',end:'2027-01-07T23:59:00+09:00',color:'#f5b5d5'},
];

export const polls = campaigns.map((campaign,i) => {
  const ranking=standings([2,4,1,5,3,0][i%6],1674310-(i%6)*181291-Math.floor(i/6)*97311);
  const time=Date.now();
  return {
    ...campaign,
    // 시작 전 투표는 upcoming. 화면은 최근 한 달 범위로 거르므로 목록에는 나오지 않는다.
    status:new Date(campaign.start).getTime()>time?'upcoming':new Date(campaign.end).getTime()>=time?'open':'closed',
    updatedAt:now.toISOString(), leader:ranking[0].artist, ranking
  };
});
