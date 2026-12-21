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
  ['monthly','이달의 픽','Monthly Pick','가장 많은 표를 받은 아티스트가 이달의 픽에 선정됩니다.'],
  ['birthday','생일 투표','Birthday Pick','생일을 맞는 아티스트에게 축하의 한 표를 보내 주세요.'],
  ['stage','베스트 퍼포먼스','Best Stage','가장 기억에 남는 무대를 보여 준 아티스트를 뽑아 주세요.'],
  ['rookie','라이징 스타','Rising Star','다음 무대가 기대되는 신인 아티스트를 응원해 주세요.'],
  ['voice','베스트 보컬','Best Vocal','다시 듣고 싶은 목소리에 팬들이 보낸 표를 확인하세요.'],
  ['dance','베스트 댄서','Best Dancer','팬들이 뽑은 최고의 댄서와 최종 순위를 확인하세요.']
];

export const polls = campaigns.map(([id,title,bannerText,description],i) => {
  const offset=i<4?0:-1;
  const ranking=standings([2,4,1,5,3,0][i],1674310-i*181291);
  return {
    id, title, description, bannerText, banner: null, color: colors[i],
    status:offset===0?'open':'closed',
    start:monthKey(offset)+'-01T00:00:00+09:00',
    end:new Date(+monthStart(offset+1)-9*3600000-1000).toISOString(),
    updatedAt:now.toISOString(), leader:ranking[0].artist, ranking
  };
});
