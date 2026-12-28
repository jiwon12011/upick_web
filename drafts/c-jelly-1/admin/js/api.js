// 백엔드 연결부 — 서버가 생기면 이 파일만 바꾼다(화면·검사·미리보기는 그대로).
// 지금은 서버가 없어 이 브라우저(IndexedDB)에만 저장한다. 실제 사이트에는 반영되지 않는다.
//
//   함수                     대신 부를 주소
//   getDraft()               GET    /api/admin/drafts               → { awards: { version, value } }  value만 꺼내 돌려주고 version은 여기서 기억
//   saveDraft(name, value)   PUT    /api/admin/drafts/{name}        If-Match: version. value가 undefined면 DELETE(되돌림)
//   uploadImage(blob, name)  POST   /api/admin/media                → { url }
//   publish()                POST   /api/admin/publish
//   latestVideos(known)      GET    /api/admin/youtube/uploads      → [{ id, title }] 최신순. 유튜브 키는 서버가 보관
export const isLocal = true;

const DB = 'upick-admin', STORE = 'draft';
let opened;
const open = () => (opened ??= new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
const tx = async (mode, run) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction(STORE, mode), out = run(t.objectStore(STORE)); t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error); }); };

/* ── 유튜브 채널 업로드 목록(YouTube Data API v3) ──
   서버가 없는 동안은 브라우저가 직접 부른다. 키는 이 브라우저에만 두고 코드·깃허브에는 넣지 않는다. */
const CHANNEL = 'UCHYS3hBmHNv_-Dj4f_m-nDA', KEY = 'upick-admin:youtube-key';
export const youtubeKey = { get: () => localStorage.getItem(KEY) || '', set: (v) => (v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY)) };
async function latestVideos(known) {
  const out = []; let pageToken = '';
  for (let n = 0; n < 20; n++) {   // 한 쪽 50개. 이미 다 있는 쪽을 만나면 멈춘다
    const q = new URLSearchParams({ part: 'snippet,status', maxResults: 50, playlistId: CHANNEL.replace(/^UC/, 'UU'), key: youtubeKey.get(), ...(pageToken && { pageToken }) });
    const r = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${q}`), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error?.message || r.status), { code: /quota/i.test(j.error?.errors?.[0]?.reason) ? 'quota' : r.status === 400 || r.status === 403 ? 'key' : 'net' });
    const page = j.items.filter((v) => v.status?.privacyStatus === 'public').map((v) => ({ id: v.snippet.resourceId.videoId, title: v.snippet.title }));
    out.push(...page); pageToken = j.nextPageToken;
    if (!pageToken || (page.length && page.every((v) => known.has(v.id)))) break;
  }
  return out;
}

export const api = {
  async getDraft() {
    const out = {};
    await tx('readonly', (s) => { s.openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { out[c.key] = c.value; c.continue(); } }; });
    return out;
  },
  saveDraft: (name, value) => tx('readwrite', (s) => { if (value === undefined) s.delete(name); else s.put(value, name); }),
  latestVideos,
  /** 서버가 있으면 올린 뒤 주소를, 지금은 이미지 자체를 문자열로 돌려준다. */
  uploadImage: (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok({ url: r.result }); r.onerror = () => no(r.error); r.readAsDataURL(blob); }),
};
