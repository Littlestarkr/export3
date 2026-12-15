#!/usr/bin/env node
// 통합 검색 '내용 일치' 색인 만들기 (2026-12-15)
// 정책자금 페이지의 금융 우대조건 카드(<details class="pf-pref-card" id="pref-…">)를 카드 단위로 읽어
// 제목·분류·요건·배지·본문 줄을 data/site-search-content.json 에 적는다(외부 패키지 불필요, Node 20+).
// 카드 문구를 고친 뒤 이 스크립트를 돌리면 색인이 따라온다. 배포(.github/workflows/pages.yml) 때도 자동으로 다시 만든다.
// 사용: node .github/scripts/build_search_content.mjs [저장소 루트]
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const OUT = path.join(root, 'data', 'site-search-content.json');

// 색인할 곳. 나중에 다른 카드 묶음을 넣으려면 여기에 한 줄을 더한다.
const SOURCES = [
  { file: 'policy-finance.html', page: '정책자금 · 금융 우대조건', cardRe: /<details\s+class="pf-pref-card"[^>]*>[\s\S]*?<\/details>/g }
];

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', times: '×', rarr: '→', larr: '←', hellip: '…', ndash: '–', mdash: '—' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}
function text(html) {
  return decode(String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')
    .replace(/\s+([,.)\]])/g, '$1').replace(/([(\[])\s+/g, '$1').trim();
}
function attr(tag, name) {
  const m = tag.match(new RegExp('\\s' + name + '="([^"]*)"'));
  return m ? decode(m[1]) : '';
}
function first(html, cls) {
  const m = html.match(new RegExp('<([a-z0-9]+)[^>]*class="[^"]*\\b' + cls + '\\b[^"]*"[^>]*>([\\s\\S]*?)<\\/\\1>'));
  return m ? text(m[2]) : '';
}

const items = [];
for (const src of SOURCES) {
  const html = fs.readFileSync(path.join(root, src.file), 'utf8');
  for (const m of html.matchAll(src.cardRe)) {
    const card = m[0];
    const open = card.slice(0, card.indexOf('>') + 1);
    const id = attr(open, 'id');
    const title = first(card, 'pf-pref-card-title');
    if (!/^[a-z0-9-]+$/i.test(id) || !title) continue;
    const lines = [];
    const req = first(card, 'pf-pref-req');
    if (req) lines.push(req);
    const badges = [...card.matchAll(/<span[^>]*class="pf-pref-badge[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((b) => text(b[1])).filter(Boolean);
    if (badges.length) lines.push(badges.join(' · '));
    for (const li of card.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)) {
      const t = text(li[1]);
      if (t) lines.push(t);
    }
    items.push({
      title,
      page: src.page,
      cat: first(card, 'pf-pref-cat-pill'),
      url: src.file + '#' + id,
      keywords: attr(open, 'data-keywords'),
      lines
    });
  }
}

if (items.length < 10) {
  console.error('내용 색인 카드가 너무 적습니다: ' + items.length);
  process.exit(1);
}

const out = {
  meta: {
    note: '자동 생성 파일(손으로 고치지 않는다). .github/scripts/build_search_content.mjs 가 정책자금 금융 우대조건 카드에서 만든다. 통합 검색의 \'내용 일치\' 결과에 쓴다.',
    sources: SOURCES.map((s) => s.file)
  },
  items
};
// 카드 하나를 한 줄로 적어 변경 내용(diff)을 보기 쉽게 한다
const json = '{\n "meta": ' + JSON.stringify(out.meta) + ',\n "items": [\n' +
  out.items.map((it) => '  ' + JSON.stringify(it)).join(',\n') + '\n ]\n}\n';
const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (prev !== json) fs.writeFileSync(OUT, json);
console.log('내용 색인 ' + items.length + '개 카드, 줄 ' + items.reduce((n, i) => n + i.lines.length, 0) + '개' + (prev === json ? ' (변경 없음)' : ' → ' + path.relative(root, OUT)));
