import fs from 'node:fs/promises';
import path from 'node:path';

const channel='UCHYS3hBmHNv_-Dj4f_m-nDA';
const file=path.resolve('drafts/c-jelly-1/js/showcase/youtube-ads.js');
const original=await fs.readFile(file,'utf8');
const match=original.match(/const videos = (\[[\s\S]*?\]);/);
if(!match)throw new Error('Video data format not recognized');
const videos=JSON.parse(match[1]);
const byId=new Map(videos.map(v=>[v.id,v]));
const locations=[
  [/times square|타임스퀘어/i,'서울 영등포 타임스퀘어','한국'],
  [/coex|코엑스/i,'코엑스 미디어타워','한국'],
  [/hapjeong|합정역/i,'합정역','한국'],
  [/gangnam|강남/i,'강남','한국'],
  [/sinchon|신촌/i,'신촌','한국'],
  [/gwanghwamun|광화문/i,'광화문','한국'],
  [/airport railroad|공항철도/i,'공항철도','한국'],
  [/hongdae|홍대/i,'홍대','한국'],
  [/sinsa|신사/i,'신사','한국'],
  [/yeouido|여의도/i,'여의도','한국'],
  [/seoul station|서울역/i,'서울역','한국'],
  [/gcc electronic|gcc 전광판/i,'GCC 전광판','필리핀']
];
function classify(title){
  if(/new york|nyc|뉴욕/i.test(title)&&/times square|타임스퀘어/i.test(title))
    return {location:'뉴욕 타임스퀘어',country:'미국'};
  const found=locations.find(([pattern])=>pattern.test(title));
  if(!found)return null;
  if(found===locations[0]&&!/yeongdeungpo|영등포/i.test(title))return null;
  return {location:found[1],country:found[2]};
}
async function request(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error('YouTube request failed: '+response.status);
  return response;
}
function extract(object){
  const found=[];
  function walk(value){
    if(!value||typeof value!=='object')return;
    const lockup=value.lockupViewModel;
    if(lockup?.contentId && lockup.contentType==='LOCKUP_CONTENT_TYPE_VIDEO'){
      const title=lockup.metadata?.lockupMetadataViewModel?.title?.content;
      if(title)found.push({id:lockup.contentId,title});
    }
    const video=value.compactVideoRenderer||value.videoRenderer;
    if(video?.videoId){
      const title=video.title?.runs?.map(r=>r.text).join('')||video.title?.simpleText;
      if(title)found.push({id:video.videoId,title});
    }
    Object.values(value).forEach(walk);
  }
  walk(object);
  return found;
}
async function publicVideos(){
  const html=await (await request('https://www.youtube.com/@UPICK_Official/videos?hl=ko')).text();
  const raw=html.match(/var ytInitialData = (.*?);<\/script>/s)?.[1];
  if(!raw)throw new Error('YouTube channel data unavailable');
  const decoded=raw[0]==="'"?JSON.parse('"'+raw.slice(1,-1).replace(/\\(?:x([0-9a-f]{2})|')/gi,(_,h)=>h?'\\u00'+h:"'")+'"'):raw;
  const data=JSON.parse(decoded);
  const tab=data.contents?.singleColumnBrowseResultsRenderer?.tabs?.find(t=>t.tabRenderer?.selected);
  const entries=extract(tab?.tabRenderer?.content||data.contents);
  if(!entries.length)throw new Error('YouTube channel returned no videos');
  return [...new Map(entries.map(v=>[v.id,v])).values()];
}
async function apiVideos(key){
  const entries=[];
  let token='';
  do{
    const params=new URLSearchParams({part:'snippet',playlistId:'UU'+channel.slice(2),maxResults:'50',key});
    if(token)params.set('pageToken',token);
    const data=await (await request('https://www.googleapis.com/youtube/v3/playlistItems?'+params)).json();
    for(const item of data.items||[]){
      const snippet=item.snippet;
      if(snippet?.resourceId?.videoId)entries.push({id:snippet.resourceId.videoId,title:snippet.title,date:snippet.publishedAt});
    }
    token=data.nextPageToken||'';
  }while(token);
  return entries;
}
async function publishDate(id){
  const html=await (await request('https://www.youtube.com/watch?v='+id+'&hl=en')).text();
  return html.match(/"publishDate":"([^"]+)"/)?.[1]||html.match(/"uploadDate":"([^"]+)"/)?.[1];
}
const entries=process.env.YOUTUBE_API_KEY?await apiVideos(process.env.YOUTUBE_API_KEY):await publicVideos();
for(const entry of entries){
  const place=classify(entry.title);
  if(!place||byId.has(entry.id))continue;
  const date=entry.date||await publishDate(entry.id);
  if(!date||!Number.isFinite(Date.parse(date)))continue;
  byId.set(entry.id,{id:entry.id,artist:entry.title,title:entry.title,...place,publishedAt:date});
}
const sorted=[...byId.values()].sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
const output='// Public YouTube titles and publication dates, ordered newest first.\nconst videos = '+JSON.stringify(sorted,null,2)+';\n\nexport const youtubeAds = videos.map(video => ({\n  ...video,\n  poster: "https://i.ytimg.com/vi/" + video.id + "/maxresdefault.jpg",\n  watch: "https://www.youtube.com/watch?v=" + video.id\n}));\n';
if(output!==original)await fs.writeFile(file,output);
console.log('Channel videos checked:',entries.length,'Billboard videos:',sorted.length);
