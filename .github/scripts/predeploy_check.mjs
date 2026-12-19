#!/usr/bin/env node
// 배포 전 경량 자동 점검 스크립트 (외부 패키지 불필요, Node 20+)
// 1) 모든 JS 파일 문법 검사 (node --check)
// 2) JSON 파일(site-search.json, manifest.webmanifest) 유효성 및 검색 색인 대상 파일·앵커 확인
// 3) 모든 HTML 파일의 내부 상대 경로(파일·이미지·CSS·JS) 및 내부 앵커(#id) 존재 확인
// 4) 핵심 회귀 방지(90일 실행계획 인쇄 CSS 충돌, 90일 배분 스모크 테스트, 셀프체크 10문항 이름 동기화)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const root = path.resolve(process.argv[2] || '.');
const errors = [];
const warnings = [];

function fail(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith(ext) && fs.statSync(path.join(dir, f)).isFile())
    .map((f) => path.join(dir, f));
}

// 1. JS 문법 검사
const jsFiles = [
  ...listFiles(root, '.js'),
  ...listFiles(path.join(root, 'js'), '.js'),
];
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (e) {
    fail(`[JS 문법 오류] ${path.relative(root, file)}: ${String(e.stderr || e.message).trim()}`);
  }
}

// HTML 파일과 정적 id 목록 수집
const htmlFiles = listFiles(root, '.html');
const htmlIds = new Map();
const htmlContent = new Map();
for (const file of htmlFiles) {
  const rel = path.basename(file);
  const text = fs.readFileSync(file, 'utf8');
  htmlContent.set(rel, text);
  const ids = new Set();
  for (const m of text.matchAll(/\bid=["']([^"']+)["']/g)) {
    ids.add(m[1]);
  }
  htmlIds.set(rel, ids);
}

// JS 라우팅/동적 해시 허용 목록
const DYNAMIC_HASHES = {
  'export-tools.html': new Set(['calc', 'mail', 'glossary']),
  'support-calendar.html': new Set(['now', ...Array.from({ length: 12 }, (_, i) => `m-${i + 1}`)]),
  'biz-cert.html': new Set(['venture', 'innobiz', 'mainbiz']),
  'export-docs.html': new Set(['offer', 'pi', 'contract', 'ci', 'advice', 'popi']),
  'export-guide.html': new Set(['result', 'start']),
};
// 수출 도구함의 용어 카드(#gl-<영문 이름>)·메일 틀(#mail-<id>)은 export-tools.js가 그린다(통합 검색 '내용 일치', 2026-12-15).
// build_search_content.mjs·export-tools.js 의 glSlug와 같은 규칙으로 허용 목록에 더한다.
{
  const js = fs.readFileSync(path.join(root, 'export-tools.js'), 'utf8');
  const part = (name) => { const a = js.indexOf('var ' + name + ' = ['); return a < 0 ? '' : js.slice(a, js.indexOf('\n    ];', a)); };
  for (const m of part('MAIL_TEMPLATES').matchAll(/\bid: '([a-z0-9-]+)'/g)) DYNAMIC_HASHES['export-tools.html'].add('mail-' + m[1]);
  for (const m of part('GLOSSARY').matchAll(/\ben: '([^']*)'/g)) {
    DYNAMIC_HASHES['export-tools.html'].add('gl-' + m[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
  }
}

function checkLocalRef(sourceLabel, rawUrl, currentHtml = '') {
  const url = String(rawUrl || '').trim();
  if (!url || url === '#' || /^(https?:|mailto:|tel:|javascript:|data:)/i.test(url)) return;
  if (url.startsWith('/lawsearch') || url.startsWith('/pdf')) return;

  const [noHash, hash] = url.split('#');
  const cleanPath = noHash.split('?')[0].replace(/^\//, '');
  const targetHtml = cleanPath || currentHtml;

  if (cleanPath) {
    const full = path.join(root, cleanPath);
    if (!fs.existsSync(full)) {
      fail(`[없는 파일] ${sourceLabel} → ${rawUrl}`);
      return;
    }
  }
  if (hash && targetHtml && targetHtml.endsWith('.html')) {
    const ids = htmlIds.get(targetHtml);
    const dyn = DYNAMIC_HASHES[targetHtml];
    // 핫뉴스 기업마당 공고 카드(#hn-<공고ID>)는 js/hotnews.js가 data/hotnews.json으로 그린다. 공고는 매일 바뀌고,
    // 목록에서 빠진 공고는 화면이 안내 문구(#hnGone)로 처리하므로 모양만 확인한다(2026-12-19).
    const hnCard = targetHtml === 'notices.html' && /^hn-[A-Za-z0-9_-]+$/.test(hash);
    if (ids && !ids.has(hash) && !(dyn && dyn.has(hash)) && !hnCard) {
      fail(`[없는 앵커] ${sourceLabel} → ${targetHtml}#${hash}`);
    }
  }
}

// 2. JSON 파일 및 site-search.json 검증
for (const rel of ['data/site-search.json', 'manifest.webmanifest']) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) { fail(`[필수 JSON 없음] ${rel}`); continue; }
  try {
    const obj = JSON.parse(fs.readFileSync(full, 'utf8'));
    if (rel === 'data/site-search.json') {
      if (!Array.isArray(obj.items) || obj.items.length < 50) {
        fail(`[검색 색인 이상] data/site-search.json items 개수가 너무 적습니다.`);
      } else {
        obj.items.forEach((it, idx) => {
          if (!it.title || !it.url || !it.page || !it.summary || !Array.isArray(it.keywords)) {
            fail(`[검색 색인 필드 누락] data/site-search.json #${idx + 1} (${it.title || '제목없음'})`);
          }
          checkLocalRef(`site-search.json#${idx + 1}`, it.url);
        });
      }
    }
  } catch (e) {
    fail(`[JSON 파싱 오류] ${rel}: ${e.message}`);
  }
}

// 2-1. 통합 검색 '내용 일치' 색인(자동 생성, build_search_content.mjs) 검증
{
  const rel = 'data/site-search-content.json';
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) {
    fail(`[필수 JSON 없음] ${rel} (node .github/scripts/build_search_content.mjs 로 만든다)`);
  } else {
    try {
      const obj = JSON.parse(fs.readFileSync(full, 'utf8'));
      if (!Array.isArray(obj.items) || obj.items.length < 10) fail(`[내용 색인 이상] ${rel} items 개수가 너무 적습니다.`);
      else obj.items.forEach((it, idx) => {
        if (!it.title || !it.url || !Array.isArray(it.lines)) fail(`[내용 색인 필드 누락] ${rel} #${idx + 1}`);
        checkLocalRef(`site-search-content.json#${idx + 1}`, it.url);
      });
    } catch (e) {
      fail(`[JSON 파싱 오류] ${rel}: ${e.message}`);
    }
  }
}

// 3. HTML 내부 링크·정적 자원 점검
for (const [rel, text] of htmlContent.entries()) {
  // HTML 주석과 <script>/<style> 블록 안의 예시 문자열은 제외
  const stripped = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (block) => {
      const m = block.match(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i);
      return m ? `<script src="${m[1]}"></script>` : '';
    })
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');

  for (const m of stripped.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    const v = m[1];
    if (v.includes('${') || v.includes('{{')) continue;
    checkLocalRef(rel, v, rel);
  }
}

// 4-A. 90일 실행계획 인쇄 CSS 회귀 방지 (.xp-list 숨김 충돌 방지)
const planCss = fs.readFileSync(path.join(root, 'export-plan.css'), 'utf8');
for (const m of planCss.matchAll(/@media\s+print\s*\{[\s\S]*?\n\}/g)) {
  const block = m[0];
  if (/(^|[,{\s])\.xp-list\s*\{[^}]*display\s*:\s*none/i.test(block) ||
      /(^|[,{\s])\.xp-list\s*,[^\{]*\{[^}]*display\s*:\s*none/i.test(block)) {
    fail('[인쇄 CSS 회귀] export-plan.css @media print에 .xp-list display:none 규칙이 있습니다(#xpList로 한정 필요).');
  }
}

// 4-B. 90일 실행계획 build() 스모크 테스트
try {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'export-plan-map.js'), 'utf8'), ctx);
  const X = ctx.window.XP_MAP;
  const planSrc = fs.readFileSync(path.join(root, 'export-plan.js'), 'utf8');
  const mArr = planSrc.match(/function arr\(v\)[\s\S]*?\}/)[0];
  const mFk = planSrc.match(/function frameKey\(a\)[\s\S]*?\n    \}/)[0];
  const mBuild = planSrc.match(/function build\(a\)[\s\S]*?\n    \}/)[0];
  const buildFn = new Function('X', `${mArr}\n${mFk}\n${mBuild}\nreturn build;`)(X);

  const smokeCases = [
    ['초보 내수기업(s0)', { q1: 's0', q1b: 'prep', q2: ['smallbiz'], q3: ['living'], q4: ['b2b'], q5: ['undecided'], q6: ['buyer', 'cert'], q7: ['unknown'] }],
    ['협상·샘플+외상(s0d nego)', { q1: 's0', q1b: 'nego', q2: ['small'], q3: ['cosmetic'], q4: ['b2b', 'b2c'], q5: ['na', 'mea'], q6: ['cert', 'hs', 'buyer', 'docs', 'collect', 'fx', 'fund'], q7: ['deferred'], sc: [1, 2, 3, 4, 5, 6, 8, 9] }],
    ['첫 주문(s0d order)', { q1: 's0', q1b: 'order', q2: ['small'], q3: ['machinery'], q4: ['b2b'], q5: ['sea'], q6: ['docs', 'fund'], q7: ['prepay'], sc: [3, 6, 8] }],
    ['1~10만불(s3)', { q1: 's3', q2: ['medium'], q3: ['materials'], q4: ['b2b'], q5: ['cnjp', 'na'], q6: ['buyer', 'collect'], q7: ['deferred'], sc: [8, 9] }],
    ['10만불 이상(s4)', { q1: 's4', q2: ['medium'], q3: ['machinery'], q4: ['b2b'], q5: ['eu', 'na'], q6: ['overdue', 'fx'], q7: ['deferred'], sc: [] }],
  ];
  for (const [label, ans] of smokeCases) {
    const tasks = buildFn(ans);
    const w = [0, 0, 0];
    for (const t of tasks) {
      if (!X.tasks[t.id]) fail(`[90일 계획] ${label}: 없는 과제 id "${t.id}"`);
      if (t.w < 0 || t.w > 2) fail(`[90일 계획] ${label}: 잘못된 구간 ${t.w}`);
      w[t.w]++;
    }
    if (w[0] < 3 || w[1] < 3 || w[2] < 3) {
      fail(`[90일 계획 균형 이상] ${label}: 30/60/90일 배분=${w.join(':')}`);
    }
  }
} catch (e) {
  fail(`[90일 계획 스모크 테스트 실패] ${e.message}`);
}

// 4-C. 1단계 셀프체크 10문항 이름 동기화 확인 (roadmap.js / guide-map.js / apps-script.gs)
function extractNames(rel, regex) {
  const text = fs.readFileSync(path.join(root, rel), 'utf8');
  const m = text.match(regex);
  if (!m) { fail(`[셀프체크 이름 추출 실패] ${rel}`); return null; }
  return vm.runInNewContext(`[${m[1]}]`);
}
const nRoad = extractNames('export-roadmap.js', /var NAMES = \[([\s\S]*?)\];/);
const nMap = extractNames('export-guide-map.js', /var SELF_CHECK = \{[\s\S]*?names:\s*\[([\s\S]*?)\]/);
const nGas = extractNames('export-guide-apps-script.gs', /var SC_NAMES = \[([\s\S]*?)\];/);
if (nRoad && nMap && JSON.stringify(nRoad) !== JSON.stringify(nMap)) {
  fail('[셀프체크 불일치] export-roadmap.js NAMES와 export-guide-map.js SELF_CHECK.names가 다릅니다.');
}
if (nRoad && nGas && JSON.stringify(nRoad) !== JSON.stringify(nGas)) {
  fail('[셀프체크 불일치] export-roadmap.js NAMES와 export-guide-apps-script.gs SC_NAMES가 다릅니다.');
}

// 결과 출력
console.log(`점검 완료: JS ${jsFiles.length}개, HTML ${htmlFiles.length}개, 오류 ${errors.length}개, 경고 ${warnings.length}개`);
for (const w of warnings) console.warn('WARN:', w);
for (const e of errors) console.error('ERROR:', e);
if (errors.length) process.exit(1);
