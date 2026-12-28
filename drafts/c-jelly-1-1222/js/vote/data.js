// UI contract. The server owns eligibility, status, counts and final results.
// Replace these reads with the app API adapter when its schema is available.
import { months, polls } from './sample.js';

export const isDemo = true;

/** Newest first. Each entry has a YYYY-MM key and ranked people. */
export async function getMonthlyResults() {
  return months;
}

/** Summary fields include the leading artist so cards need no extra requests. */
export async function getPolls() {
  return polls.map(({ ranking, description, ...summary }) => summary);
}

/** Read fresh standings only when opening the detail view. */
export async function getPoll(id) {
  const poll = polls.find(item => item.id === id);
  if (!poll) throw new Error('Unknown poll');
  return poll;
}
