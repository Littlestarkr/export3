#!/usr/bin/env node
// 통합 검색 '내용 일치' 색인 만들기 (2026-12-15)
// 정책자금 페이지의 금융 우대조건 카드(<details class="pf-pref-card" id="pref-…">)를 카드 단위로 읽어
// 제목·분류·요건·배지·본문 줄을 data/site-search-content.json 에 적는다(외부 패키지 불필요, Node 20+).
// 무역보험 페이지(2026-12-15 추가)는 서비스별 안내의 종목 카드(<article class="pf-fund" id="…">)와
// Q&A 질문(<details class="qa-item" id="qna-…">)을 하나씩 읽는다.
// 글로벌 진출·정부사업 매칭 페이지(2026-12-15 추가)도 같은 방식(섹션 <section class="pf-grp">의 종목 카드·섹션 본문)으로 읽고,
// 소상공인 첫수출 전략(details.sl-item)·무역 자료실 소제목(h6.tl-sub[id])·접힌 질문(details.qa-item[id])은 하나씩,
// ISO 인증·공공조달(정부사업 매칭)은 섹션 하나를 한 항목으로 만든다.
// 카드 문구를 고친 뒤 이 스크립트를 돌리면 색인이 따라온다. 배포(.github/workflows/pages.yml) 때도 자동으로 다시 만든다.
// 사용: node .github/scripts/build_search_content.mjs [저장소 루트]
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '.');
const OUT = path.join(root, 'data', 'site-search-content.json');

// 색인할 곳. 나중에 다른 카드 묶음을 넣으려면 여기에 한 줄을 더한다.
const SOURCES = [
  { file: 'policy-finance.html', page: '정책자금 · 금융 우대조건', cardRe: /<details\s+class="pf-pref-card"[^>]*>[\s\S]*?<\/details>/g },
  { file: 'trade-insurance.html', page: '무역보험', kind: 'ti' },
  { file: 'global-expansion.html', page: '글로벌 진출', kind: 'ti', newer: true,
    details: { cls: 'sl-item', title: 'sl-step-title', badge: 'sl-badge', page: '소상공인 첫수출 전략' } },
  { file: 'government-support.html', page: '정부사업 매칭', kind: 'ti', newer: true,
    wholeSections: ['iso-certification', 'public-procurement'] }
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

// 블록 단위로 줄을 나눈다(표는 한 행을 한 줄로, 칸은 ' · '로). 원문 링크 줄·바로가기 단추는 뺀다.
function blockLines(html) {
  const s = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<p[^>]*class="pf-source"[^>]*>[\s\S]*?<\/p>/g, '')
    .replace(/<(p|div|a)[^>]*class="pf-kon[^"]*"[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<a[^>]*class="pf-site-link[^"]*"[^>]*>[\s\S]*?<\/a>/g, '')
    .replace(/<nav[^>]*class="(pf-jump|tl-jump|sl-jump)[^"]*"[^>]*>[\s\S]*?<\/nav>/g, '')
    .replace(/<\/(td|th)>/gi, ' · ')
    .replace(/<\/?(p|li|tr|div|h[1-6]|ul|ol|table|thead|tbody|summary|details|dt|dd|br|article|section|figure|figcaption|blockquote|nav)\b[^>]*>/gi, '\n');
  const out = [];
  for (let line of s.split('\n')) {
    line = text(line).replace(/(\s*·\s*)+$/, '').replace(/^(\s*·\s*)+/, '').trim();
    if (line.length >= 2 && !out.includes(line)) out.push(line);
  }
  return out;
}

// 무역보험 페이지: 서비스별 안내(#services) 안의 섹션(<section class="pf-grp">)마다
// 종목 카드(article.pf-fund)를 한 항목으로, Q&A(#qna)는 질문 하나를 한 항목으로 만든다.
// 카드에 id가 없으면 섹션 주소로, 섹션의 첫 카드 id가 '<섹션>-f'면 섹션 주소로 보낸다(제목 색인과 주소를 맞춰 중복을 뺀다).
function tradeInsurance(html, src, items) {
  // 접는 상자(details[id], 예: 소상공인 첫수출 전략)는 하나씩(페이지 맨 앞이라 먼저). 주소로 열면 그 페이지 스크립트가 펼친다
  if (src.details) {
    const d = src.details;
    for (const dm of html.matchAll(new RegExp('<details class="' + d.cls + '" id="([a-z0-9-]+)"[^>]*>([\\s\\S]*?)<\\/details>', 'g'))) {
      const t = first(dm[2], d.title);
      const badge = first(dm[2], d.badge);
      // '다음 전략 보기' 단추·맺음 안내 링크(.sl-footer)는 뺀다
      const inner = dm[2].replace(/<summary[\s\S]*?<\/summary>/, '').replace(/<button[\s\S]*?<\/button>/g, '').replace(/<span class="sl-subh-num">[\s\S]*?<\/span>/g, '').replace(/<a[^>]*class="[^"]*sl-[^"]*(btn|cta|link)[^"]*"[^>]*>[\s\S]*?<\/a>/g, '');
      if (t) items.push({ title: (badge ? badge + '. ' : '') + t, page: src.page + ' · ' + d.page, cat: '', url: src.file + '#' + dm[1], keywords: '', lines: blockLines(inner) });
    }
  }
  for (const sm of html.matchAll(/<section class="pf-grp" id="([a-z0-9-]+)">([\s\S]*?)<\/section>/g)) {
    const sid = sm[1], body = sm[2];
    const gtitle = text((body.match(/<h5[^>]*class="pf-grp-title"[^>]*>([\s\S]*?)(<small|<\/h5>)/) || [])[1] || '') || sid;
    const page = src.page + ' · ' + gtitle;
    if (sid === 'qna') {
      for (const am of body.matchAll(/<article class="pf-fund" id="([a-z0-9-]+)">([\s\S]*?)<\/article>/g)) {
        const head = text((am[2].match(/<h6[^>]*>([\s\S]*?)<\/h6>/) || [])[1] || '');
        for (const dm of am[2].matchAll(/<details class="qa-item" id="([a-z0-9-]+)">([\s\S]*?)<\/details>/g)) {
          const q = first(dm[2], 'qa-qt');
          const a = (dm[2].match(/<div class="qa-a">([\s\S]*)<\/div>/) || [])[1] || '';
          if (q) items.push({ title: q, page: src.page + ' · ' + (head || 'Q&A'), cat: '', url: src.file + '#' + dm[1], keywords: '', lines: blockLines(a) });
        }
      }
      continue;
    }
    let body2 = body;
    if (src.newer) {
      // 섹션 안 접힌 질문(details.qa-item[id], 예: 공공 B2B 플랫폼 가이드)은 하나씩. 주소로 열면 펼쳐진다
      body2 = body2.replace(/<details class="qa-item[^"]*" id="([a-z0-9-]+)">([\s\S]*?)<\/details>/g, (m, did, inner) => {
        const q = first(inner, 'qa-qt');
        const a = (inner.match(/<div class="qa-a">([\s\S]*)<\/div>/) || [])[1] || '';
        if (q) items.push({ title: q, page, cat: '', url: src.file + '#' + did, keywords: '', lines: blockLines(a) });
        return '';
      });
      // 소제목(h6[id], 예: 무역 자료실 분류)이 있으면 소제목마다 한 항목으로 나눈다. 첫 소제목 앞 글은 섹션 항목으로
      const subs = [...body2.matchAll(/<h6[^>]*\bid="([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/h6>/g)];
      if (subs.length) {
        const head = body2.slice(0, subs[0].index).replace(/<h5[^>]*class="pf-grp-title"[^>]*>[\s\S]*?<\/h5>/, '');
        const hl = blockLines(head);
        if (hl.length) items.push({ title: gtitle, page: src.page, cat: '', url: src.file + '#' + sid, keywords: '', lines: hl });
        subs.forEach((hm, i) => {
          const end = i + 1 < subs.length ? subs[i + 1].index : body2.length;
          const stitle = text(hm[2].replace(/<small[\s\S]*?<\/small>/, '')) || gtitle;
          const part = body2.slice(hm.index + hm[0].length, end);
          items.push({ title: stitle, page, cat: '', url: src.file + '#' + hm[1], keywords: '', lines: blockLines(part) });
        });
        continue;
      }
    }
    const arts = [...body2.matchAll(/<article class="pf-fund"( id="([a-z0-9-]+)")?>([\s\S]*?)<\/article>/g)];
    if (src.newer && arts.length) {
      // 종목 카드 밖에 있는 글(비교표 등)은 섹션 항목으로 남긴다(무역보험은 예전 그대로)
      const outside = body2.replace(/<article class="pf-fund"[\s\S]*?<\/article>/g, '').replace(/<h5[^>]*class="pf-grp-title"[^>]*>[\s\S]*?<\/h5>/, '');
      const ol = blockLines(outside);
      if (ol.length && !arts.some((am, i) => i === 0 && am[2] === sid + '-f')) {
        items.push({ title: gtitle, page: src.page, cat: '', url: src.file + '#' + sid, keywords: '', lines: ol });
      } else if (ol.length) {
        src._extra = src._extra || {};
        src._extra[sid] = ol;
      }
    }
    if (!arts.length) {
      // 링크 카드만 있는 섹션(환율 정보·국가등급 등)은 섹션 전체를 한 항목으로. '바로가기' 한 줄뿐이면 뺀다(제목 색인에 있음)
      const rest = body2.replace(/<h5[^>]*class="pf-grp-title"[^>]*>[\s\S]*?<\/h5>/, '');
      if (blockLines(rest).length < 2) continue;
      items.push({ title: gtitle, page: src.page, cat: '', url: src.file + '#' + sid, keywords: '', lines: blockLines(rest) });
      continue;
    }
    arts.forEach((am, i) => {
      const aid = am[2] || '';
      const head = text((am[3].match(/<h6[^>]*>([\s\S]*?)<\/h6>/) || [])[1] || '');
      const title = head || gtitle;
      const rest = am[3].replace(/<div class="pf-fund-head">[\s\S]*?<\/div>/, '');
      const url = (!aid || (i === 0 && aid === sid + '-f')) ? sid : aid;
      // 같은 주소(id 없는 활용사례 카드 등)는 한 항목으로 합친다
      const prev = items.find((it) => it.url === src.file + '#' + url);
      const lines = blockLines(rest);
      if (prev) { prev.lines.push(title, ...lines.filter((l) => !prev.lines.includes(l))); return; }
      items.push({ title: (url === sid && !aid) ? gtitle : title, page, cat: '', url: src.file + '#' + url, keywords: '', lines: (url === sid && !aid) ? [title, ...lines] : lines });
    });
    const extra = src._extra && src._extra[sid];
    if (extra) {
      const it = items.find((x) => x.url === src.file + '#' + sid);
      if (it) it.lines.push(...extra.filter((l) => !it.lines.includes(l)));
    }
  }
  // 따로 꾸민 섹션(ISO 인증·공공조달 등)은 섹션 하나를 한 항목으로
  for (const wid of src.wholeSections || []) {
    const m = html.match(new RegExp('<section id="' + wid + '"[^>]*>([\\s\\S]*?)<\\/section>'));
    if (!m) continue;
    const t = text((m[1].match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1] || '') || wid;
    const rest = m[1].replace(/<h3[^>]*>[\s\S]*?<\/h3>/, '');
    items.push({ title: t, page: src.page, cat: '', url: src.file + '#' + wid, keywords: '', lines: blockLines(rest) });
  }
}

const items = [];
for (const src of SOURCES) {
  const html = fs.readFileSync(path.join(root, src.file), 'utf8');
  if (src.kind === 'ti') { tradeInsurance(html, src, items); continue; }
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
    note: '자동 생성 파일(손으로 고치지 않는다). .github/scripts/build_search_content.mjs 가 정책자금 금융 우대조건 카드와 무역보험 종목 카드·Q&A에서 만든다. 통합 검색의 \'내용 일치\' 결과에 쓴다.',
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
