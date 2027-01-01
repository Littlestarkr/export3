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
import vm from 'node:vm';

const root = path.resolve(process.argv[2] || '.');
const OUT = path.join(root, 'data', 'site-search-content.json');

// 색인할 곳. 나중에 다른 카드 묶음을 넣으려면 여기에 한 줄을 더한다.
const SOURCES = [
  { file: 'policy-finance.html', page: '정책자금 · 금융 우대조건', cardRe: /<details\s+class="pf-pref-card"[^>]*>[\s\S]*?<\/details>/g },
  { file: 'trade-insurance.html', page: '무역보험', kind: 'ti' },
  { file: 'global-expansion.html', page: '글로벌 진출', kind: 'ti', newer: true,
    details: { cls: 'sl-item', title: 'sl-step-title', badge: 'sl-badge', page: '소상공인 첫수출 전략' } },
  { file: 'government-support.html', page: '정부사업 매칭', kind: 'ti', newer: true,
    wholeSections: ['iso-certification', 'public-procurement'] },
  // ESG·해외인증·무역클레임(2026-12-15): id가 붙은 블록을 하나씩. 안에 든 다른 블록(예: #why 안 #csddd)은 바깥 항목에서 뺀다
  { file: 'esg-guide.html', page: 'ESG 대응', kind: 'ids',
    ids: ['situation', 'why', 'csddd', 'cbam', 'scope', 'regions', 'report', 'programs', 'sites', 'action-plan'] },
  { file: 'cert-guide.html', page: '해외인증 가이드', kind: 'ids',
    ids: ['roadmap', 'step1', 'step2', 'step3', 'step4', 'items', 'item-industrial', 'item-food', 'item-cosmetic', 'item-medical', 'verify'] },
  { file: 'trade-claim.html', page: '무역클레임', kind: 'ids',
    ids: ['matrix', 'sit-new', 'sit-mediate', 'sit-quality', 'sit-unpaid', 'sit-writeoff', 'prepare', 'steps', 'step1', 'step2', 'step3', 'step4'] },
  // 수출 도구함: 단가 계산기 설명, 영문 메일 틀 5종(제목·용도만, 본문 제외), 용어사전(용어 하나가 한 항목)
  { file: 'export-tools.html', page: '수출 도구함', kind: 'tools', js: 'export-tools.js' }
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

// id가 붙은 요소의 전체 HTML(같은 이름 태그가 안에 겹쳐 있어도 짝을 맞춘다)
function elementById(html, id) {
  const m = html.match(new RegExp('<([a-z0-9]+)\\b[^>]*\\sid="' + id + '"[^>]*>'));
  if (!m) return null;
  const tag = m[1];
  const re = new RegExp('<' + tag + '\\b[^>]*>|<\\/' + tag + '>', 'g');
  re.lastIndex = m.index + m[0].length;
  let depth = 1, mm;
  while ((mm = re.exec(html))) {
    depth += mm[0][1] === '/' ? -1 : 1;
    if (!depth) return { start: m.index, end: re.lastIndex, outer: html.slice(m.index, re.lastIndex), inner: html.slice(m.index + m[0].length, mm.index) };
  }
  return null;
}
function idBlocks(html, src, items) {
  const found = src.ids.map((id) => ({ id, el: elementById(html, id) })).filter((b) => b.el);
  for (const b of found) {
    let inner = b.el.inner;
    // 안에 든 다른 블록은 그 블록 항목으로 가므로 뺀다
    for (const c of found) {
      if (c !== b && c.el.start > b.el.start && c.el.end <= b.el.end) inner = inner.replace(c.el.outer, '');
    }
    const hm = inner.match(/<(h[2-6])\b[^>]*>([\s\S]*?)<\/\1>/);
    const title = hm ? text(hm[2].replace(/<small[\s\S]*?<\/small>/, '')) : b.id;
    const rest = hm ? inner.replace(hm[0], '') : inner;
    const lines = blockLines(rest);
    if (lines.length < 2) continue;
    items.push({ title, page: src.page, cat: '', url: src.file + '#' + b.id, keywords: '', lines });
  }
}
// 용어 카드 id(export-tools.js 의 glSlug와 같은 규칙)
function glSlug(en) {
  return String(en || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
// export-tools.js 안의 데이터 배열(var NAME = [ … ];)을 읽는다. 문자열·덧셈만 있는 우리 저장소 코드
function jsArray(js, name) {
  const start = js.indexOf('var ' + name + ' = [');
  if (start < 0) throw new Error(name + ' 배열을 찾지 못했습니다');
  const end = js.indexOf('\n    ];', start);
  return vm.runInNewContext(js.slice(start + ('var ' + name + ' = ').length, end + 6), {});
}
function exportTools(html, src, items) {
  const calc = elementById(html, 'panel-calc');
  if (calc) {
    // 설명·안내 문구만(입력칸 값·빠른 선택 단추·저장 목록 상자 제외)
    const lines = blockLines(calc.inner.replace(/<div class="lh-box"[\s\S]*?<\/ul>/, '').replace(/<button[\s\S]*?<\/button>/g, ''))
      .filter((l) => l.length >= 6);
    items.push({ title: '수출 단가 계산기 (Incoterms 2020 기준)', page: src.page + ' · 단가 계산기', cat: '', url: src.file + '?tab=calc', keywords: '', lines });
  }
  const js = fs.readFileSync(path.join(root, src.js), 'utf8');
  for (const t of jsArray(js, 'MAIL_TEMPLATES')) {
    // 제목·용도 중심: 본문(body)·국문 해석은 넣지 않는다
    const subj = String(t.subject || '').replace(/\{[a-z]+\}/g, '…');
    items.push({ title: '영문 메일: ' + t.title, page: src.page + ' · 영문 바이어 메일', cat: '', url: src.file + '?tab=mail#mail-' + t.id, keywords: '',
      lines: [t.label, '영문 제목 예: ' + subj, t.tip ? '활용 팁: ' + t.tip : ''].filter(Boolean) });
  }
  for (const g of jsArray(js, 'GLOSSARY')) {
    const slug = glSlug(g.en);
    if (!slug) continue;
    items.push({ title: g.term, page: src.page + ' · 수출 용어사전', cat: g.cat || '', url: src.file + '?tab=glossary#gl-' + slug, keywords: g.kw || '',
      lines: [g.en, g.def, g.tip ? '실무 팁: ' + g.tip : '', g.diff ? '헷갈리기 쉬운 차이: ' + g.diff : ''].filter(Boolean) });
  }
}

const items = [];
for (const src of SOURCES) {
  const html = fs.readFileSync(path.join(root, src.file), 'utf8');
  if (src.kind === 'ti') { tradeInsurance(html, src, items); continue; }
  if (src.kind === 'ids') { idBlocks(html, src, items); continue; }
  if (src.kind === 'tools') { exportTools(html, src, items); continue; }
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

// 모집 공고 보드(data/recruit-notices.json, 매일 자동 갱신): 접수 가능한 공고 하나가 한 항목.
// 결과를 누르면 모집 공고 페이지의 그 공고 카드(recruit.html#<공고ID>)로 이동해 강조 표시한다.
// id 규칙은 js/recruit.js 의 cardId()와 같아야 한다. 매일 갱신 뒤 배포 때 이 스크립트가 다시 돌아 색인도 따라온다.
// 파일이 없거나 읽지 못하면 공고 항목만 빼고 나머지 색인은 그대로 만든다.
const RECRUIT = path.join(root, 'data', 'recruit-notices.json');
let rcCount = 0;
try {
  const rc = JSON.parse(fs.readFileSync(RECRUIT, 'utf8'));
  for (const it of (Array.isArray(rc.items) ? rc.items : [])) {
    if (it.status === 'closed') continue;
    const title = String(it.title || '').trim();
    const rid = String(it.id || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!title || !rid) continue;
    const url = 'recruit.html#' + rid;
    const fields = Array.isArray(it.fields) ? it.fields : [];
    const roles = Array.isArray(it.roles) ? it.roles : [];
    const primaryCat = roles[0] || fields[0] || it.noticeType || '';
    const head = [it.agency, primaryCat, it.region && it.region !== '전국' ? it.region : ''].filter(Boolean).join(' · ');
    const lines = [
      head,
      it.period ? '신청기간: ' + it.period : (it.deadline ? '마감일: ' + it.deadline : ''),
      it.source ? '출처: ' + it.source : ''
    ].filter(Boolean);
    const kw = [
      it.agency, it.agencyGroup, it.source, it.region, it.noticeType,
      '모집공고', '지원사업', '공고',
      it.sourceId === 'bizinfo' ? '기업마당' : ''
    ].concat(roles, fields).filter(Boolean).join(' ');
    const entry = { title, page: '모집 공고', cat: primaryCat, url, keywords: kw, lines };
    // 네이버 검색 API 약관(AI 입력 제한 보도, 2026)에 따라 네이버 웹문서 검색으로 찾은 공고는 AI 문의 참고자료에서 뺀다.
    // 홈 통합 검색에는 그대로 나온다. js/ai-ask.js 가 noAi 항목을 건너뛴다.
    if (it.sourceId === 'naver_web') entry.noAi = true;
    items.push(entry);
    rcCount++;
  }
} catch (err) {
  if (err.code !== 'ENOENT') console.error('recruit-notices.json 을 읽지 못해 공고 항목은 뺍니다: ' + err.message);
}

if (items.length < 10) {
  console.error('내용 색인 카드가 너무 적습니다: ' + items.length);
  process.exit(1);
}

const out = {
  meta: {
    note: '자동 생성 파일(손으로 고치지 않는다). .github/scripts/build_search_content.mjs 가 정책자금 금융 우대조건 카드, 무역보험·글로벌 진출·정부사업 매칭·ESG·해외인증·무역클레임 페이지의 카드·섹션, 수출 도구함(단가 계산기 설명·영문 메일 틀·용어사전), 모집 공고(data/recruit-notices.json)에서 만든다. 통합 검색의 \'내용 일치\' 결과에 쓴다.',
    sources: SOURCES.map((s) => s.file).concat(rcCount ? ['data/recruit-notices.json'] : [])
  },
  items
};
// 카드 하나를 한 줄로 적어 변경 내용(diff)을 보기 쉽게 한다
const json = '{\n "meta": ' + JSON.stringify(out.meta) + ',\n "items": [\n' +
  out.items.map((it) => '  ' + JSON.stringify(it)).join(',\n') + '\n ]\n}\n';
const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (prev !== json) fs.writeFileSync(OUT, json);
console.log('내용 색인 ' + items.length + '개 카드(모집 공고 ' + rcCount + '건), 줄 ' + items.reduce((n, i) => n + i.lines.length, 0) + '개' + (prev === json ? ' (변경 없음)' : ' → ' + path.relative(root, OUT)));

// ── AI 문의 전용 색인(2026-12-30 작가님): 정책자금 기관 탭(?org=…)의 자금 표·안내 ──
// 홈 통합 검색에는 쓰지 않는다(js/site-search.js의 loadAiContent()로 AI 문의만 불러 쓴다).
// 기관 탭 안 섹션(section.pf-grp)·종목 카드(article.pf-fund)를 무역보험 페이지와 같은 규칙으로 한 항목씩 만들고,
// 섹션 밖 글(기관 머리·안내 상자·맺음 문구)은 기관 탭 주소 하나로 묶는다. 페이지 글자 그대로, 새 내용 없음.
const AI_OUT = path.join(root, 'data', 'ai-ask-content.json');
{
  const pf = fs.readFileSync(path.join(root, 'policy-finance.html'), 'utf8');
  const aiItems = [];
  const orgs = [...pf.matchAll(/<div class="pf-panel" id="panel-([a-z0-9]+)"/g)].map((m) => m[1]);
  for (const org of orgs) {
    const el = elementById(pf, 'panel-' + org);
    if (!el) continue;
    const name = text((el.inner.match(/<h4[^>]*>([\s\S]*?)<\/h4>/) || [])[1] || '') || org;
    const file = 'policy-finance.html?org=' + org;
    const src = { file, page: '정책자금 · ' + name, newer: true };
    const before = aiItems.length;
    tradeInsurance(el.inner, src, aiItems);
    // 기관 이름(탭 머리 글자 그대로)을 키워드로 붙여 '중진공 …'·'수출입은행 …'처럼 기관을 넣어 물어도 찾게 한다
    for (const it of aiItems.slice(before)) it.keywords = name;
    const outside = el.inner.replace(/<section class="pf-grp"[\s\S]*?<\/section>/g, '').replace(/<h4[^>]*>[\s\S]*?<\/h4>/, '');
    const ol = blockLines(outside);
    if (ol.length) aiItems.push({ title: name + ' 정책자금 안내', page: '정책자금', cat: '', url: file, keywords: name, lines: ol });
  }
  // 자주 묻는 질문(2027-01-01 작가님 'Q&A 있는 내용도 AI 문의 답변에 활용'): 홈·수출 가이드·수출캘린더 FAQ는
  // 통합 검색 본문 색인에 없어서, AI 문의 전용 색인에만 FAQ 묶음 하나씩 넣는다(질문과 답을 한 줄로: 'Q. … — A. …').
  // 주소는 제목 색인(site-search.json)과 같게 맞춰, 제목 결과로 나와도 이 본문이 붙는다. 홈 통합 검색 결과는 그대로다.
  const FAQS = [
    { file: 'index.html', anchor: 'export-consulting-faq', cls: 'ls-faq', title: '수출 컨설팅 자주 묻는 질문', page: '홈 · 자주 묻는 질문' },
    { file: 'export-guide.html', anchor: 'eg-faq-heading', cls: 'eg-faq', title: '초보수출기업이 자주 묻는 질문', page: '수출 가이드 · 자주 묻는 질문' },
    { file: 'support-calendar.html', anchor: 'sc-faq', cls: 'sc-faq', title: '수출지원사업 캘린더 자주 묻는 질문', page: '수출캘린더 · 자주 묻는 질문' }
  ];
  for (const f of FAQS) {
    const html = fs.readFileSync(path.join(root, f.file), 'utf8');
    const lines = [];
    for (const dm of html.matchAll(new RegExp('<details class="' + f.cls + '-item"[^>]*>([\\s\\S]*?)<\\/details>', 'g'))) {
      const q = text((dm[1].match(new RegExp('class="' + f.cls + '-q"[^>]*>([\\s\\S]*?)<\\/h[2-6]>')) || [])[1] || '').replace(/^Q\.\s*/, '');
      const a = text((dm[1].match(new RegExp('class="' + f.cls + '-a"[^>]*>([\\s\\S]*?)<\\/(p|div)>')) || [])[1] || '');
      if (q && a) lines.push('Q. ' + q + ' — A. ' + a);
    }
    if (lines.length) aiItems.push({ title: f.title, page: f.page, cat: '', url: f.file + '#' + f.anchor, keywords: '자주 묻는 질문 FAQ Q&A', lines });
    else console.error(f.file + ' 의 자주 묻는 질문을 찾지 못했습니다');
  }
  if (aiItems.length < 20) {
    console.error('AI 문의 색인 항목이 너무 적습니다: ' + aiItems.length);
    process.exit(1);
  }
  const meta = { note: '자동 생성 파일(손으로 고치지 않는다). .github/scripts/build_search_content.mjs 가 정책자금 기관 탭(policy-finance.html ?org=…)의 섹션·자금 카드에서 만든다. AI 문의 참고자료 전용이며 홈 통합 검색에는 쓰지 않는다. 홈·수출 가이드·수출캘린더 자주 묻는 질문 묶음도 넣는다.', sources: ['policy-finance.html', 'index.html', 'export-guide.html', 'support-calendar.html'] };
  const aj = '{\n "meta": ' + JSON.stringify(meta) + ',\n "items": [\n' + aiItems.map((it) => '  ' + JSON.stringify(it)).join(',\n') + '\n ]\n}\n';
  const aprev = fs.existsSync(AI_OUT) ? fs.readFileSync(AI_OUT, 'utf8') : '';
  if (aprev !== aj) fs.writeFileSync(AI_OUT, aj);
  console.log('AI 문의 색인 ' + aiItems.length + '개 항목, 줄 ' + aiItems.reduce((n, i) => n + i.lines.length, 0) + '개' + (aprev === aj ? ' (변경 없음)' : ' → ' + path.relative(root, AI_OUT)));
}
