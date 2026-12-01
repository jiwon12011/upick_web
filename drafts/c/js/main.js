// 시안 C 진입점 — 각 모듈을 마운트만 한다
import { mountLines } from './lines.js';
import { mountPhones } from './phone.js';
import { mountBlob } from './blob.js';
import { mountScroll } from './scroll.js';

const lines = mountLines(document.querySelector('[data-lines]'));
const phones = mountPhones(document.querySelectorAll('[data-phone]'));
mountBlob(document.querySelector('[data-blob]'));

const scroll = mountScroll({ flow: document.querySelector('.c-flow'), lines, phones });
export { lines, phones, scroll };
