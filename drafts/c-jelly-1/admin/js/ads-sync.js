// 광고 영상 자동 가져오기: 채널 업로드 목록 → 사이트에 없는 광고만 골라 제자리에 넣는다.
import { api } from './api.js';
import { data, touch } from './store.js';

/** 영상 제목 → { artist, location }. "제목 │ 아티스트 │ 장소" 또는 "[ 제목 ] 아티스트ㅣ장소". 형식이 아니면 {} (= 광고가 아닌 영상) */
export function splitTitle(title) {
  const p = title.split(/[│|｜]/).map((s) => s.trim()).filter(Boolean);
  if (p.length >= 3) return { artist: p.at(-2), location: p.at(-1) };
  const m = title.match(/^\[[^\]]*UPICK[^\]]*\]\s*(.+?)\s*ㅣ\s*(.+)$/i);
  return m ? { artist: m[1], location: m[2].trim() } : {};
}
const ABROAD = [['미국', /🇺🇸|\bU\.?S\.?A\b|New ?York|뉴욕/i], ['일본', /🇯🇵|Japan|Tokyo|Shibuya|Shinjuku|Yuni[kc]a|Unica|Pandora|일본|도쿄|시부야|신주쿠|유니카/i], ['태국', /🇹🇭|Thailand|Bangkok|Siam|태국|방콕/i], ['필리핀', /🇵🇭|Philippine|Manila|\bGCC\b|필리핀|마닐라/i],
  ['싱가포르', /🇸🇬|Singapore|Wilkie|싱가포르/i], ['중국', /🇨🇳|China|Shanghai|Beijing|중국|상하이|베이징/i], ['인도네시아', /🇮🇩|Indonesia|Jakarta|인도네시아|자카르타/i], ['프랑스', /🇫🇷|France|Paris|Citadium|프랑스|파리 /i]];
export const countryOf = (location) => ABROAD.find(([, re]) => re.test(location))?.[0] || '한국';

/** @returns {{added: object[], skipped: {id,title}[]}} */
export async function syncAds() {
  const uploads = await api.latestVideos(new Set(data.ads.map((a) => a.id)));   // 최신순
  const added = [], skipped = [];
  for (let i = uploads.length - 1; i >= 0; i--) {
    const { id, title } = uploads[i];
    if (data.ads.some((a) => a.id === id)) continue;
    const { artist, location } = splitTitle(title);
    if (!artist) { skipped.unshift({ id, title }); continue; }
    const row = { id, title, artist, country: countryOf(location), location };
    const older = new Set(uploads.slice(i + 1).map((v) => v.id)), at = data.ads.findIndex((a) => older.has(a.id));   // 바로 다음으로 오래된 영상 앞 = 올린 순서 유지
    data.ads.splice(at < 0 ? 0 : at, 0, row); added.unshift(row);
  }
  if (added.length) touch('ads');
  return { added, skipped };
}
