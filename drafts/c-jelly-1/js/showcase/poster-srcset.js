// 시상식 상세 히어로 포스터의 srcset · sizes — award-detail.js(<img>)와 award-detail.html head(LCP preload)가 같이 쓴다.
// 한 곳에서만 계산해야 preload한 파일과 <img>가 실제로 고르는 파일이 어긋나지 않는다(어긋나면 두 번 받는다).
//
// 후보: -1000h(708w, 카드용) · posterMid(800w, 선택) · 큰 후보(-1600h 1132w 또는 데이터의 posterLarge)
//   posterMid = 휴대폰 3x용 중간본. 없으면 후보에서 빠진다(이름 규칙으로 추측하지 않음 → 없는 파일을 부르지 않는다)
// sizes: 모바일 실제 표시 폭 = min(100% , 52svh × 3/4) ≈ min(84vw, 39vh)(css/award-detail.css ≤767)
//   3x 휴대폰은 표시 폭 × 3(≈980px)이면 1132w를 받는다 → 2.5dppx 이상에선 폭을 0.8배로 알려 ≈2.4x 밀도(800w)에서 멈춘다.
//   포스터 글자도 2.4x면 충분히 선명하고, 81KB → 45KB.
export function posterSrcset(award){
 const src=award?.poster;
 if(!src||!/-1000h\.webp$/.test(src))return {};
 const [big,bigW]=award.posterLarge||[src.replace('-1000h.webp','-1600h.webp'),1132];
 const list=[src+' 708w'];
 if(award.posterMid)list.push(award.posterMid+' 800w');
 list.push(big+' '+bigW+'w');
 return {
  srcset:list.join(', '),
  sizes:'(max-width:767px) and (min-resolution:2.5dppx) min(67vw, 31vh), (max-width:767px) min(84vw, 39vh), (max-width:900px) 420px, 33vw'
 };
}
