// 시안 C 진입점 — 각 모듈을 마운트만 한다
import { mountLines } from './lines.js';
import { mountPhones } from './phone.js';
import { mountBlob } from './blob.js';

const lines = mountLines(document.querySelector('[data-lines]'));
const phones = mountPhones(document.querySelectorAll('[data-phone]'));
mountBlob(document.querySelector('[data-blob]'));

// M3에서 ScrollTrigger가 lines.setProgress(p)와 phones[i].setPose()를 구동한다
export { lines, phones };
