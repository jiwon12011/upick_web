// UI contract. The server owns eligibility, status, counts and final results.
// Replace these reads with the app API adapter when its schema is available.
import { months, polls, grandPick } from './sample.js';

export const isDemo = true;

/** Newest first. One entry per month × category: { month, category:{id,name}, updatedAt, ranking }. */
export async function getMonthlyResults() {
  return months;
}

/** 그랜드픽 뱃지 현황: { goal, updatedAt, artists:[{ artist, badges }] }. artist.image(원형 사진 URL, 없으면 null → 색 원 + 이니셜). 화면은 개수 많은 순으로 다시 정렬(goal은 안 씀). */
export async function getGrandPick() {
  return grandPick;
}

/** 목록 기간(일). 오늘 기준 이 기간 안에 한 번이라도 열려 있던 투표를 모두 보여준다. */
export const POLL_WINDOW_DAYS = 30;

/** 앱 투표 화면으로 가는 주소. {id}는 투표 id로 바뀐다.
 *  TODO: 앱 딥링크(또는 웹 → 앱 연결 URL)가 정해지면 이 한 줄만 교체. '#'이면 버튼은 보이되 이동하지 않는다. */
export const APP_VOTE_URL = '#';

/**
 * Summary fields include the leading artist so cards need no extra requests.
 * from~to 기간과 겹치는(start <= to && end >= from) 투표 전체. 서버도 같은 조건으로 거르면 된다.
 */
export async function getPolls({ from, to } = {}) {
  return polls
    .filter(poll => (!to || new Date(poll.start) <= to) && (!from || new Date(poll.end) >= from))
    .map(({ ranking, description, ...summary }) => summary);
}

/** Read fresh standings only when opening the detail view. */
export async function getPoll(id) {
  const poll = polls.find(item => item.id === id);
  if (!poll) throw new Error('Unknown poll');
  return poll;
}
