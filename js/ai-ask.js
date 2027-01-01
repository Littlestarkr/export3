/* 리틀스타 'AI 문의' (2026-12-30 작가님)
   수출 가이드 결과의 'AI로 이어서 선택지 좁히기' 상자 안 [AI 문의] 버튼.
   - 질문하면 이 브라우저가 사이트 검색 색인(js/site-search.js의 window.SiteSearch)에서 참고자료를 찾아
     질문·가이드 결과 요약(접수번호·기업명 없음)과 함께 별도 Apps Script 웹 앱(ai-ask-apps-script.gs)으로 보낸다.
   - 웹 앱이 한도(기기당 하루 30건·사이트 하루 200건)를 확인하고 Claude(Haiku)에 물어 답을 돌려준다. API 키는 웹 앱 스크립트 속성에만 있다.
   - 기기 구분은 이 기기에서 만든 무작위 값의 SHA-256 해시만 보낸다. 대화 내용은 화면(메모리)에만 두고 저장하지 않는다.
   - 답은 textContent로만 그리고, 근거 링크는 https + 허용한 주소만 연다.
   - 2026-12-30 작가님: 홈 상담 영역(카카오톡 간편 문의 위, #hmAiAsk)에도 같은 AI 문의를 둔다.
     셀프체크·수출 가이드를 먼저 하도록 권하고, '가이드 없이 간단히 문의'(#…Simple)에 체크하면 가이드 결과 없이
     리틀스타 사이트 색인 자료로만 답한다(자료가 없으면 서버가 '찾지 못했습니다'로 답하고 한도에 넣지 않음).
     기기 구분값·동의·하루 한도는 두 곳이 같다. */
(function () {
    'use strict';

    // Apps Script 웹 앱 배포 주소(/exec). 비어 있으면 '곧 문을 엽니다'만 보인다.
    var AI_ASK_URL = 'https://script.google.com/macros/s/AKfycbyAIgTkLA4_OG7sGjLnptRzMQrdKN7Cx6DgDe4RtDqmj4Sgd1XV4Fs17ljXTPsYGk70WQ/exec';

    var DAY_LIMIT = 30;          // 화면 안내용(실제 한도는 웹 앱 스크립트 속성)
    var MAX_TURNS = 6;           // 한 대화 최대 질문 수(6번째 답 뒤 입력 마감)
    var CONSULT_TURN = 4;        // 4번째 질문부터 상담 권유
    var LONG_Q = 300;            // 300자 이상 질문이면 상담 권유
    var GAP_MS = 5000;           // 연속 질문 간격
    var Q_MAX = 500;
    var DEV_KEY = 'aiAskDev', AGREE_KEY = 'aiAskAgree';
    var ALLOW_HOSTS = ['www.littlestar.co.kr', 'littlestar.co.kr', 'pdf.littlestar.co.kr',
        'koreg.or.kr', 'kosmes.or.kr', 'gobizkorea.com', 'semas.or.kr', 'sbiz24.kr', 'kodit.or.kr', 'kibo.or.kr',
        'ksure.or.kr', 'kotra.or.kr', 'kita.net', 'at.or.kr', 'koreaexim.go.kr', 'k-startup.go.kr', 'bok.or.kr',
        'ibk.co.kr', 'exportvoucher.com', 'mssmiv.com', 'bizinfo.go.kr', 'law.go.kr', 'unipass.customs.go.kr', 'customs.go.kr'];

    var devHash = null;
    ['egAiAsk', 'hmAiAsk'].forEach(function (P) { if (document.getElementById(P)) init(P); });

    function init(P) {
    var $ = function (id) { return document.getElementById(P + id); };
    var root = $('');
    var isHome = root.getAttribute('data-page') === 'home';
    var openBtn = $('Open');
    var panel = $('Panel');
    var simple = $('Simple');
    var agree = $('Agree');
    var log = $('Log');
    var form = $('Form');
    var qEl = $('Q');
    var hp = $('Hp');
    var countEl = $('Count');
    var leftEl = $('Left');
    var sendBtn = $('Send');
    var statusEl = $('Status');
    var endBox = $('End');
    var endMsg = $('EndMsg');
    var consultBtn = $('Consult');
    var newBtn = $('New');

    var conv = newConvId();
    var turns = [];          // {q, a}
    var lastRefs = [];
    var busy = false, waitUntil = 0, consultShown = false, ended = false, warned = {}, stepsShown = false;

    function isSimple() { return !!(simple && simple.checked); }
    function hasGuide() { return !!guideCtx(); }
    function modeOk() { return isSimple() || hasGuide(); }

    function ga(act, extra) {
        try {
            if (typeof gtag === 'function') {
                var p = { act: act, page: isHome ? 'home' : 'guide', mode: isSimple() || !hasGuide() ? 'simple' : 'guide' };
                if (extra) for (var k in extra) p[k] = extra[k];
                gtag('event', 'ai_ask', p);
            }
        } catch (e) {}
    }
    function newConvId() {
        var s = Date.now().toString(36);
        try { var b = new Uint8Array(4); crypto.getRandomValues(b); s += '-' + Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); } catch (e) {}
        return s.slice(0, 20);
    }
    function mask(s) {
        return String(s || '')
            .replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, '[가림]')
            .replace(/\b\d{3}-\d{2}-\d{5}\b/g, '[가림]')
            .replace(/(?<!\d)(\+?82[\s\-]?)?0?1[016789][\s\-.]?\d{3,4}[\s\-.]?\d{4}(?!\d)/g, '[가림]')
            .replace(/(?<!\d)0\d{1,2}[\s\-.)]\d{3,4}[\s\-.]\d{4}(?!\d)/g, '[가림]');
    }
    function absUrl(u) {
        u = String(u || '');
        if (/^https:\/\//i.test(u)) return u;
        try { return new URL(u, 'https://www.littlestar.co.kr/').href; } catch (e) { return ''; }
    }
    function allowed(u) {
        var m = String(u || '').match(/^https:\/\/([^\/?#:]+)(?:[\/?#]|$)/i);
        if (!m || /["'<>\s]/.test(u)) return false;
        var h = m[1].toLowerCase();
        return ALLOW_HOSTS.some(function (a) { return h === a || h.slice(-(a.length + 1)) === '.' + a; });
    }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function say(s) { statusEl.textContent = s || ''; }

    function getDevHash() {
        if (devHash) return Promise.resolve(devHash);
        var raw = '';
        try { raw = localStorage.getItem(DEV_KEY) || ''; } catch (e) {}
        if (!/^[a-f0-9]{32}$/.test(raw)) {
            var b = new Uint8Array(16);
            crypto.getRandomValues(b);
            raw = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
            try { localStorage.setItem(DEV_KEY, raw); } catch (e) {}
        }
        if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('no subtle'));
        return crypto.subtle.digest('SHA-256', new TextEncoder().encode('littlestar-ai-ask:' + raw)).then(function (buf) {
            devHash = Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
            return devHash;
        });
    }

    // 가이드 결과 요약(접수번호·기업명 없음) + 먼저 볼 곳·핵심 추천 제목/주소
    function guideCtx() {
        var c = null;
        try { c = window.EgAiContext ? window.EgAiContext() : null; } catch (e) { c = null; }
        if (!c) return '';
        var L = [c.summary || ''];
        var line = function (label, list) {
            if (!list || !list.length) return;
            L.push('[' + label + ']');
            list.forEach(function (x) {
                L.push('- ' + x.t + (x.chk ? ' [공고 확인]' : '') + ' (' + absUrl(x.u) + ')' +
                    (x.why ? ' / 추천 이유: ' + x.why : '') + (x.d ? ' / 내용: ' + x.d : ''));
            });
        };
        line('먼저 볼 곳', c.top);
        line('핵심 추천', c.core);
        return L.join('\n').slice(0, 4500);
    }

    // 사이트 색인에서 참고자료 찾기: 제목·키워드 결과 앞 5개 + 카드 본문 결과 앞 3개
    // 2026-12-30: 각 자료에 그 카드 본문 중 질문과 맞는 줄(이용요건·한도 등)을 함께 붙인다.
    // 예전에는 제목 결과는 요약 한 줄, 본문 결과는 앞 8줄만 보내 '이용요건' 같은 뒤쪽 줄이 AI에 가지 않았다.
    var SYN = [
        [/조건|요건|자격|대상|기준/, '조건 요건 자격 대상 기준 이용요건 신청대상 지원대상'],
        [/가입|이용|신청/, '가입 이용 신청'],
        [/한도|금액|책임금액|얼마/, '한도 금액 책임금액 최대'],
        [/보험료|요율|수수료|비용/, '보험료 요율 수수료 비용'],
        [/금리|이자|이율/, '금리 이자 이율'],
        [/기간|만기|기한/, '기간 만기 기한 결제기간'],
        [/플러스|plus/i, 'plus 플러스'],
        [/제외|제한|안\s*되|불가|못\s*받|거절|사유/, '제외 제한 불가 사유'],
        [/산정|책정|결정|정해/, '산정 책정 결정'],
        [/차이|다른|다르|비교/, '차이 다른 비교'],
        [/신청|절차|방법/, '신청 절차 방법'],
        [/요인|항목|요소|영향/, '요인 항목 요소 영향']
    ];
    function cmp(s) {
        return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s·・()\[\]{}『』「」〈〉《》"'“”‘’.,_\-:;!?~+\/]/g, '');
    }
    function grams(s) {
        var c = cmp(s), g = {};
        for (var i = 0; i < c.length - 1; i++) g[c.slice(i, i + 2)] = 1;
        return g;
    }
    // 카드 본문에서 질문과 맞는 줄을 골라 원래 순서대로 이어 붙인다(새 내용을 만들지 않고 페이지 글자 그대로)
    function passage(lines, q, max) {
        if (!lines || !lines.length) return '';
        var all = lines.join(' / ');
        if (all.length <= max) return all;
        var ex = q;
        SYN.forEach(function (s) { if (s[0].test(q)) ex += ' ' + s[1]; });
        var qg = grams(ex), keys = Object.keys(qg);
        var lg = lines.map(grams), N = lines.length;
        var w = {};
        keys.forEach(function (k) {
            var df = lg.filter(function (g) { return g[k]; }).length;
            w[k] = df ? Math.log(1 + N / df) : 0;
        });
        var sc = lines.map(function (l, i) {
            var s = 0;
            keys.forEach(function (k) { if (lg[i][k]) s += w[k]; });
            return { i: i, s: s / Math.sqrt(Math.max(20, l.length) / 20) };
        });
        var pick = {}, len = 0;
        sc.slice().sort(function (a, b) { return b.s - a.s || a.i - b.i; }).some(function (x) {
            if (x.s <= 0) return true;
            var add = [x.i];
            // 표의 한 행이면 바로 위 머리줄(짧은 줄)도 함께
            if (x.i > 0 && lines[x.i - 1].length < 40 && !pick[x.i - 1]) add.unshift(x.i - 1);
            // 표의 한 행이면 그 표의 '구분 · …' 머리줄도 함께(중소·중견 열 구분을 알 수 있게)
            if (lines[x.i].indexOf(' · ') !== -1) {
                for (var h = x.i - 1; h >= 0 && h >= x.i - 15; h--) {
                    if (/^구분\s*·/.test(lines[h])) { if (add.indexOf(h) === -1) add.unshift(h); break; }
                }
            }
            add.forEach(function (i) {
                if (pick[i] || len >= max) return;
                pick[i] = 1;
                len += lines[i].length + 3;
            });
            return len >= max;
        });
        if (!pick[0] && len + lines[0].length < max) pick[0] = 1;     // 카드 첫 줄(무엇인지)도 넣는다
        var out = [], prev = -2;
        lines.forEach(function (l, i) {
            if (!pick[i]) return;
            out.push((prev >= 0 && i !== prev + 1 ? '… ' : '') + l);
            prev = i;
        });
        return out.join(' / ').slice(0, max);
    }
    var BIG = 1400, SMALL = 350;
    // Q&A 항목: 질문 제목('Q1. …')이거나 Q&A·FAQ 주소(#qna-…·#voucher-qna-…·#…faq…)
    function isQa(raw) {
        if (!raw) return false;
        return /^Q\d*[.\s]/.test(String(raw.title || '')) || /#[a-z0-9-]*(qna|faq)/i.test(String(raw.url || ''));
    }
    var QTAIL = /(무엇|어떻게|어떤|어느|인가요|있나요|되나요|하나요|뭐예요|뭔가요|얼마|경우|때인가요|정도|궁금|알려\s*주?세요|알려\s*줘)/g;
    var ASPECT = /(조건|요건|자격|대상|기준|기간|일정|시기|한도|금액|금리|이자|보험료|요율|비율|수수료|방법|절차|서류|뭐|무엇|얼마|언제|어떻게)/;
    function findRefs(q) {
        var S = window.SiteSearch;
        if (!S) return Promise.resolve([]);
        // 정책자금 기관 탭 자금 표는 AI 문의 전용 색인(data/ai-ask-content.json)에 있다(2026-12-30). 홈 통합 검색은 이 색인을 쓰지 않는다
        var loadAi = S.loadAiContent ? S.loadAiContent().catch(function () { return []; }) : Promise.resolve([]);
        return Promise.all([S.load().catch(function () { return []; }), S.loadContent().catch(function () { return []; }), loadAi]).then(function (res) {
            var byUrl = {};
            (res[1] || []).concat(res[2] || []).forEach(function (ci) { if (ci && ci.raw && ci.raw.url && !ci.raw.noAi && !byUrl[ci.raw.url]) byUrl[ci.raw.url] = ci.raw; });
            var cand = [], seen = {};
            function add(title, url, head) {
                var u = absUrl(url);
                if (!u || seen[u]) return;
                seen[u] = 1;
                cand.push({ t: String(title || ''), url: url, u: u, head: String(head || ''),
                    // 제목 색인의 기관 탭 주소(?org=…#part2)는 그 기관 탭 안내(AI 전용 색인)를 본문으로 쓴다
                    card: byUrl[url] || byUrl[String(url).replace(/#part2$/, '')] });
            }
            S.search(q).slice(0, 5).forEach(function (it) { add(it.title, it.url, String(it.summary || '').slice(0, 200)); });
            var skip = {};
            cand.forEach(function (r) { skip[r.url] = 1; });
            // 사이트 본문 색인과 AI 전용 색인(정책자금 기관 탭)을 같은 점수로 함께 찾는다
            // AI 전용 색인은 낱말이 모두 맞는 자료가 적으면, 낱말 절반 이상이 맞는 자료를 맞은 낱말 수 순으로 덧붙인다
            // ('수출입은행 수출초보기업 한도'처럼 페이지 글자와 다른 낱말이 섞여도 그 기관 자금 카드를 찾게)
            function aiSearch(qq) {
                if (!S.searchAiContent) return [];
                var strict = S.searchAiContent(qq, skip);
                if (strict.length >= 3) return strict;
                var words = qq.split(/\s+/).filter(function (w) { return w.length >= 2; });
                if (words.length < 3) return strict;
                var need = Math.max(2, Math.ceil(words.length / 2)), tally = {}, have = {};
                strict.forEach(function (r) { have[r.raw.url] = 1; });
                words.forEach(function (w) {
                    S.searchAiContent(w, skip).forEach(function (r) {
                        var t = tally[r.raw.url] || (tally[r.raw.url] = { n: 0, s: 0, r: r });
                        t.n++; t.s += r.score;
                    });
                });
                var loose = Object.keys(tally).map(function (u) { return tally[u]; })
                    .filter(function (t) { return t.n >= need && !have[t.r.raw.url]; })
                    .sort(function (a, b) { return (b.n - a.n) || (b.s - a.s); })
                    .map(function (t) { return t.r; });
                return strict.concat(loose).slice(0, 5);
            }
            function both(qq) {
                // noAi: 네이버 검색으로 찾은 모집 공고 — AI에 넣지 않는다(build_search_content.mjs)
                var a = S.searchContent(qq, skip).filter(function (r) { return !(r.raw && r.raw.noAi); });
                return a.concat(aiSearch(qq)).sort(function (x, y) { return y.score - x.score; });
            }
            var cr = both(q);
            // '신청기간'·'이용요건'처럼 묻는 항목 낱말이 본문 글자와 다르면 본문 결과가 0건이 되므로, 주제 낱말만으로 한 번 더 찾는다
            if (cr.length < 3) {
                var topic = q.split(/\s+/).filter(function (w) { return !ASPECT.test(w); }).join(' ');
                if (topic && topic !== q) cr = cr.concat(both(topic));
            }
            // Q&A·자주 묻는 질문(2027-01-01 작가님): 질문과 맞는 Q&A는 묻는 말에 바로 답한 글이라 맨 앞에 두어 긴 몫(BIG)을 준다.
            // 본문 결과 1등 점수의 절반 이상인 Q&A만, 최대 2개. 예전에는 섹션 카드 뒤 6~7번째로 밀려 350자만 갔다
            var top = cr.length ? cr[0].score : 0, qa = [];
            cr.forEach(function (r) {
                if (qa.length < 2 && isQa(r.raw) && r.score >= top * 0.5 && !qa.some(function (x) { return x.raw.url === r.raw.url; })) qa.push(r);
            });
            // Q&A 느슨한 맞춤(2027-01-01 작가님 지적): '한도 산정 … 주 요인'처럼 질문 낱말이 Q&A 글자('한도 책정 … 주요 항목')와
            // 조금만 달라도 본문 검색(낱말 모두 일치)에서 빠져, 제목 결과 'Q&A 묶음'의 요약 한 줄만 갔다.
            // Q&A 질문 제목과 두 글자 묶음이 많이 겹치면(흔한 글자는 가볍게) 그 Q&A를 찾고,
            // 제목 결과에 Q&A 묶음(#qna-g 등)이 있으면 그 묶음 안 질문 중 가장 맞는 것을 꼭 넣는다
            var qaAll = [], qaSeen = {};
            Object.keys(byUrl).forEach(function (u) { var r = byUrl[u]; if (isQa(r) && /^Q/.test(String(r.title || ''))) { qaAll.push(r); qaSeen[u] = 1; } });
            if (qaAll.length) {
                // 묻는 말투('무엇·어떻게·인가요' 등)는 빼고, 같은 뜻 낱말(SYN)은 절반 무게로 더한다
                var qc = q.replace(QTAIL, ' ');
                var syn = '';
                SYN.forEach(function (s) { if (s[0].test(q)) syn += ' ' + s[1]; });
                var qgm = grams(qc), qg = Object.keys(qgm), eg = {};
                qg.forEach(function (k) { eg[k] = 1; });
                Object.keys(grams(syn)).forEach(function (k) { if (!eg[k]) eg[k] = 0.5; });
                var tg = qaAll.map(function (r) { return grams(r.title); });
                var W = {};
                Object.keys(eg).forEach(function (k) {
                    var df = tg.filter(function (g) { return g[k]; }).length;
                    W[k] = Math.log(1 + qaAll.length / (df || 1));
                });
                var den = Object.keys(eg).reduce(function (a, k) { return a + W[k] * eg[k]; }, 0) || 1;
                var scored = qaAll.map(function (r, i) {
                    var s = 0, n = 0;
                    Object.keys(eg).forEach(function (k) { if (tg[i][k]) { s += W[k] * eg[k]; n++; } });
                    return { raw: r, s: Math.min(1, s / den), n: n };
                }).sort(function (a, b) { return b.s - a.s; });
                var sOf = {};
                scored.forEach(function (x) { sOf[x.raw.url] = x.s; });
                var strictQa = qa;
                qa = [];
                var inQa = function (u) { return qa.some(function (x) { return x.raw.url === u; }); };
                var room = function () { return qa.length < 4; };
                // 제목 결과의 Q&A 묶음 안 질문(주소가 '묶음주소-번호')
                // 묶음 안에서는 그 묶음 질문끼리 흔한 글자(예: 모든 질문의 '수출신용보증')를 가볍게 다시 잰다
                cand.concat(S.search(q).slice(5, 10).map(function (it) { return { url: it.url }; })).forEach(function (c) {
                    if (c.card || !/(qna|faq)/i.test(c.url)) return;
                    var pre = String(c.url) + '-';
                    var kids = qaAll.filter(function (r) { return r.url.indexOf(pre) === 0; });
                    if (!kids.length) return;
                    var kg = kids.map(function (r) { return grams(r.title); }), KW = {}, kden = 0;
                    Object.keys(eg).forEach(function (k) {
                        var df = kg.filter(function (g) { return g[k]; }).length;
                        KW[k] = df ? Math.log(kids.length / df) : 0;     // 모든 질문에 있는 글자는 0
                    });
                    Object.keys(eg).forEach(function (k) { kden += (KW[k] || 0) * eg[k]; });
                    if (kden < 1) return;      // 질문 낱말이 모두 묶음 공통 글자뿐이면 고르지 않는다
                    kids.map(function (r, i) {
                        var v = 0, n = 0;
                        Object.keys(eg).forEach(function (k) { if (kg[i][k] && KW[k] > 0) { v += KW[k] * eg[k]; n++; } });
                        return { raw: r, s: Math.min(1, v / kden), n: n };
                    }).sort(function (a, b) { return b.s - a.s; }).slice(0, 2).forEach(function (best) {
                        // 겹친 글자 묶음이 둘 이상이어야('무조건'의 '조건' 하나만 같은 것은 빼기)
                        if (best.s >= 0.2 && best.n >= 2 && room() && !inQa(best.raw.url)) qa.push({ raw: best.raw, s: Math.max(sOf[best.raw.url] || 0, best.s) });
                    });
                });
                scored.forEach(function (x) {
                    if (room() && x.s >= 0.3 && x.n >= 3 && !inQa(x.raw.url)) qa.push({ raw: x.raw, s: x.s });
                });
                strictQa.forEach(function (r) { if (!inQa(r.raw.url)) qa.push({ raw: r.raw, s: sOf[r.raw.url] || 0 }); });
                // 질문 제목이 가장 잘 맞는 순으로 최대 2개. 둘째가 첫째의 절반도 안 맞으면 하나만
                qa.sort(function (a, b) { return b.s - a.s; });
                if (qa.length > 1 && qa[0].s >= 0.3 && qa[1].s < qa[0].s * 0.5) qa = qa.slice(0, 1);
                qa = qa.slice(0, 2);
            }
            var rest = cand;
            cand = []; seen = {};
            qa.forEach(function (r) { add(r.raw.title, r.raw.url, ''); });
            rest.forEach(function (c) { if (!seen[c.u]) { seen[c.u] = 1; cand.push(c); } });
            cand = cand.slice(0, qa.length ? 7 : 8);
            cr.forEach(function (r) { if (cand.length < 8) add(r.raw.title, r.raw.url, ''); });
            // 본문이 있는 자료 앞 3개(Q&A 제외)와 Q&A에 긴 몫(BIG)을, 나머지에는 짧은 몫을 준다
            var big = 0;
            return cand.map(function (c) {
                var max = SMALL;
                // Q&A는 묻는 말에 바로 답한 글이라 순서와 상관없이 긴 몫을 주고, 나머지 자료 앞 3개 몫은 그대로 둔다
                if (c.card && isQa(c.card)) max = BIG;
                else if (c.card && big < 3) { max = BIG; big++; }
                var body = c.card ? passage((c.card.lines || []).map(String), q, max) : '';
                var head = c.head;
                var l = head && body.indexOf(head.slice(0, 30)) === -1 ? head + (body ? ' / ' + body : '') : (body || head);
                l = l.slice(0, max);
                return { t: c.t, u: c.u, l: l, chk: /공고\s*확인/.test(l) };
            });
        });
    }
    window.AiAskRefs = findRefs;     // 시험용(답변 품질 점검)

    // 답 끝 '이어서 물어보기:' 아래 '- 질문' 2개를 떼어 누르면 바로 묻는 단추로 보인다(2027-01-01 작가님)
    function splitFollow(text) {
        var lines = String(text || '').split('\n');
        var at = -1;
        for (var i = lines.length - 1; i >= 0; i--) { if (/^\s*이어서\s*물어보기\s*[:：]?\s*$/.test(lines[i])) { at = i; break; } }
        if (at < 0) return { body: text, follow: [] };
        var follow = [];
        lines.slice(at + 1).forEach(function (l) {
            var m = l.match(/^\s*(?:[-•·*]|\d+[.)])\s*(.+?)\s*$/);
            if (m && follow.length < 2) follow.push(m[1].replace(/^["“]|["”]$/g, '').slice(0, 80));
        });
        if (!follow.length) return { body: text, follow: [] };
        return { body: lines.slice(0, at).join('\n').replace(/\s+$/, ''), follow: follow };
    }

    function addFollow(box, follow) {
        if (!follow.length) return;
        var w = el('div', 'eg-aiask-follow');
        w.appendChild(el('p', 'eg-aiask-follow-h', '이어서 물어보기'));
        follow.forEach(function (f) {
            var b = el('button', 'eg-aiask-follow-btn', f);
            b.type = 'button';
            b.addEventListener('click', function () {
                if (!canType()) { say(ended ? '이 대화는 끝났습니다. 새 대화로 물어 주세요.' : '몇 초 뒤에 다시 눌러 주세요.'); return; }
                if (b.classList.contains('is-picked')) return;
                b.classList.add('is-picked');           // 눌린 표시(2027-01-01 작가님)
                b.setAttribute('aria-pressed', 'true');
                b.disabled = true;
                ga('followup', { turn: turns.length + 1 });
                ask(mask(f).slice(0, Q_MAX), { jump: true });
            });
            w.appendChild(b);
        });
        box.appendChild(w);
    }

    function addMsg(kind, text, refs) {
        var box = el('div', 'eg-aiask-msg is-' + kind);
        var sp = kind === 'a' ? splitFollow(text) : { body: text, follow: [] };
        text = sp.body;
        box.appendChild(document.createTextNode(text));
        if (refs && refs.length) {
            var r = el('p', 'eg-aiask-refs');
            r.appendChild(el('strong', null, '근거 페이지:'));
            refs.forEach(function (x) {
                var u = absUrl(x.u);
                if (!allowed(u)) return;
                var a = el('a', null, x.t || u);
                a.href = u;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                r.appendChild(a);
            });
            if (r.querySelectorAll('a').length) box.appendChild(r);
        }
        if (kind === 'a') addCopy(box, text, refs);
        if (kind === 'a') addFollow(box, sp.follow);
        log.appendChild(box);
        return box;
    }

    // AI 답변 복사: 답변 본문 + 근거 페이지(제목·주소) + 한 줄 안내
    function copyText(text, refs) {
        var L = [text];
        var links = (refs || []).map(function (x) { var u = absUrl(x.u); return allowed(u) ? '- ' + (x.t || u) + ' ' + u : ''; })
            .filter(Boolean);
        if (links.length) L.push('', '근거 페이지:', links.join('\n'));
        L.push('', '(리틀스타 AI 문의 답변 · 일반 안내이며 신청 전 기관 공고 원문을 확인하세요)');
        return L.join('\n');
    }
    function fallbackCopy(t) {
        var ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.top = '-1000px';
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        return ok;
    }
    function addCopy(box, text, refs) {
        var bar = el('div', 'eg-aiask-copybar');
        var b = el('button', 'eg-aiask-copy', '복사');
        b.type = 'button';
        b.setAttribute('aria-label', '이 답변 복사');
        var timer = null;
        function done(ok) {
            b.textContent = ok ? '복사됨 ✓' : '복사 실패 · 길게 눌러 복사';
            b.classList.toggle('is-done', ok);
            clearTimeout(timer);
            timer = setTimeout(function () { b.textContent = '복사'; b.classList.remove('is-done'); }, 2000);
            if (ok) ga('copy');
        }
        b.addEventListener('click', function () {
            var t = copyText(text, refs);
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(fallbackCopy(t)); });
            } else {
                done(fallbackCopy(t));
            }
        });
        bar.appendChild(b);
        box.appendChild(bar);
    }

    function setLeft(used, limit) {
        if (typeof used !== 'number') return;
        var lim = typeof limit === 'number' ? limit : DAY_LIMIT;
        leftEl.textContent = '오늘 남은 질문 ' + Math.max(0, lim - used) + '건';
    }

    function canType() {
        return !!AI_ASK_URL && agree.checked && modeOk() && !busy && !ended && Date.now() >= waitUntil;
    }
    function refresh() {
        var ok = !!AI_ASK_URL && agree.checked && modeOk() && !ended;
        qEl.disabled = !ok || busy;
        var n = qEl.value.length;
        countEl.textContent = n + ' / ' + Q_MAX;
        sendBtn.disabled = !canType() || !qEl.value.trim();
    }

    function showConsult(reason) {
        if (consultShown) return;
        consultShown = true;
        var box = addMsg('note', reason + ' 오주현 경영지도사와 직접 상담하시면 회사 사정에 맞춰 더 정확하게 안내해 드릴 수 있습니다.');
        var b = el('button', 'btn btn-primary eg-aiask-consult-btn', '이 대화로 상담 신청');
        b.type = 'button';
        b.addEventListener('click', toConsult);
        box.appendChild(document.createElement('br'));
        box.appendChild(b);
        ga('consult_suggest');
    }

    function endConv(msg) {
        ended = true;
        endMsg.textContent = msg;
        endBox.hidden = false;
        refresh();
    }

    function toConsult() {
        var L = ['[AI 문의 대화 요약]'];
        turns.forEach(function (t, i) { L.push((i + 1) + '. 질문: ' + t.q.slice(0, 150)); });
        var c = null;
        try { c = window.EgAiContext && !isSimple() ? window.EgAiContext() : null; } catch (e) {}
        if (c && c.summary) L.push('', c.summary.slice(0, 600));
        else L.push('', '(가이드 없이 간단히 문의)');
        try {
            sessionStorage.setItem('egHandoff', L.join('\n').slice(0, 1400));
            sessionStorage.setItem('egHandoffSrc', 'ai_chat');
        } catch (e) {}
        ga('consult');
        // 홈에서는 주소만 #contact로 바꾸면 다시 읽지 않으므로 쿼리를 붙여 새로 연다(script.js가 egHandoff를 읽음)
        location.href = isHome ? 'index.html?from=ai_chat#contact' : 'index.html#contact';
    }

    // 이어서 물어보기로 물으면 그 질문(과 아래 답변) 자리로 화면을 옮긴다(2027-01-01 작가님)
    function jumpTo(node) {
        if (!node || !node.scrollIntoView) return;
        var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { node.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); } catch (e) { node.scrollIntoView(true); }
    }

    function ask(q, opt) {
        opt = opt || {};
        busy = true;
        refresh();
        say('리틀스타 자료에서 찾는 중입니다…');
        var turn = turns.length + 1;
        var ctx = isSimple() ? '' : guideCtx();
        var refs;
        var qBox = addMsg('q', q);
        if (opt.jump) jumpTo(qBox);
        findRefs(q).then(function (found) {
            refs = found.length ? found : lastRefs;     // 이어 묻는 짧은 질문은 앞 질문의 자료를 쓴다
            return getDevHash();
        }).then(function (dev) {
            say('답을 만드는 중입니다…(10초 정도 걸릴 수 있습니다)');
            var body = new URLSearchParams();
            body.append('action', 'ask');
            body.append('dev', dev);
            body.append('conv', conv);
            body.append('turn', String(turn));
            body.append('q', q);
            body.append('ctx', ctx);
            body.append('refs', JSON.stringify(refs));
            body.append('hist', JSON.stringify(turns.slice(-5)));
            body.append('website', hp ? hp.value : '');
            return fetch(AI_ASK_URL, { method: 'POST', body: body }).then(function (r) { return r.json(); });
        }).then(function (d) {
            if (!d || !d.ok) throw new Error((d && d.error) || 'fail');
            var a = String(d.answer || '');
            addMsg(d.status === 'ok' ? 'a' : 'note', a, d.status === 'ok' ? d.refs : null);
            if (opt.jump) jumpTo(qBox);
            setLeft(d.used, d.limit);
            ga('answer', { status: d.status || '' });
            if (d.status === 'ok' || d.status === 'refused') {
                turns.push({ q: q, a: a });
                if (d.status === 'ok' && refs.length) lastRefs = refs;
            }
            if (d.warn && !warned[d.warn]) {
                warned[d.warn] = 1;
                var lim = typeof d.limit === 'number' ? d.limit : DAY_LIMIT;
                var left = Math.max(0, lim - (d.used || 0));
                addMsg('warn', d.warn === 2
                    ? '오늘 질문이 ' + (d.used || '') + '건을 넘었습니다. 남은 질문은 ' + left + '건입니다. 궁금한 점이 많으시면 \'AI·1:1 문의\'를 권해 드립니다.'
                    : '오늘 질문이 ' + (d.used || '') + '건이 되었습니다. 이 기기에서 하루 ' + lim + '건까지 쓸 수 있어 남은 질문은 ' + left + '건입니다.');
            }
            if (!ctx && !stepsShown && (d.status === 'ok' || d.status === 'none')) {
                stepsShown = true;
                var nb = addMsg('note', isHome
                    ? '셀프체크와 수출 가이드를 거치시면 우리 회사 현황과 추천 결과를 바탕으로 더 맞춤형으로 답해 드립니다.'
                    : '체크를 풀면 이 가이드 결과를 바탕으로 더 맞춤형으로 답해 드립니다.');
                if (isHome) {
                    var sb = el('div', 'eg-aiask-steps-btns');
                    [['export-roadmap.html#self-check', '수출역량 셀프체크', 'is-line'], ['export-guide.html', '수출 가이드 하기 (3분)', '']].forEach(function (x) {
                        var a = el('a', x[2], x[1]); a.href = x[0]; sb.appendChild(a);
                    });
                    nb.appendChild(sb);
                }
            }
            if (d.status === 'limit' || d.status === 'cap' || d.status === 'off' || d.status === 'turns') {
                endConv(a);
            } else if (turns.length >= MAX_TURNS) {
                endConv('한 대화에서 질문할 수 있는 ' + MAX_TURNS + '번을 다 쓰셨습니다. 이어서 궁금한 점은 상담을 신청하시거나 새 대화로 물어 주세요.');
            } else if (turn >= CONSULT_TURN) {
                showConsult('대화가 길어지고 있습니다.');
            } else if (q.length >= LONG_Q) {
                showConsult('질문 내용이 자세하네요.');
            }
            say('');
        }).catch(function () {
            addMsg('note', '지금은 답을 받지 못했습니다. 잠시 뒤에 다시 시도하시거나 \'AI·1:1 문의\'를 이용해 주세요.');
            say('');
            ga('answer', { status: 'net_error' });
        }).then(function () {
            busy = false;
            waitUntil = Date.now() + GAP_MS;
            refresh();
            setTimeout(refresh, GAP_MS + 50);
        });
    }

    function hint() {
        if (!AI_ASK_URL) { say(isHome ? 'AI 문의는 곧 문을 엽니다. 지금은 \'AI·1:1 문의\'나 카카오톡 문의를 이용해 주세요.'
            : 'AI 문의는 곧 문을 엽니다. 지금은 아래 \'AI 상담용 내용 복사\'나 \'AI·1:1 문의\'를 이용해 주세요.'); return; }
        if (!modeOk()) say('수출 가이드를 먼저 하시거나, \'가이드 없이 간단히 문의\'에 체크해 주세요.');
        else if (!agree.checked) say('');
        else if (statusEl.textContent.indexOf('가이드 없이') >= 0) say('');
    }
    openBtn.addEventListener('click', function () {
        var open = panel.hidden;
        panel.hidden = !open;
        if (isHome) root.classList.toggle('is-open', open);
        openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            ga('open');
            hint();
            if (AI_ASK_URL && agree.checked && modeOk()) qEl.focus();
        }
    });
    if (simple) simple.addEventListener('change', function () {
        lastRefs = [];
        refresh();
        hint();
        ga(isSimple() ? 'simple_on' : 'simple_off');
        if (isSimple() && agree.checked && AI_ASK_URL) qEl.focus();
    });
    try { agree.checked = localStorage.getItem(AGREE_KEY) === '1'; } catch (e) {}
    agree.addEventListener('change', function () {
        try { if (agree.checked) localStorage.setItem(AGREE_KEY, '1'); else localStorage.removeItem(AGREE_KEY); } catch (e) {}
        refresh();
        hint();
        if (agree.checked && modeOk() && AI_ASK_URL) qEl.focus();
    });
    qEl.addEventListener('input', refresh);
    qEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!sendBtn.disabled) form.requestSubmit ? form.requestSubmit() : sendBtn.click(); }
    });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!AI_ASK_URL) { say('AI 문의는 곧 문을 엽니다.'); return; }
        if (!modeOk()) { hint(); return; }
        if (!agree.checked) { say('위 안내에 동의해 주세요.'); return; }
        if (busy) return;
        if (Date.now() < waitUntil) { say('몇 초 뒤에 다시 보내 주세요.'); return; }
        var q = mask(qEl.value.replace(/\s+/g, ' ').trim()).slice(0, Q_MAX);
        if (!q) return;
        qEl.value = '';
        qEl.style.height = '';   // 끌어 줄인 높이를 처음 크기로 되돌린다(2026-12-30 작가님)
        ga('send', { turn: turns.length + 1, len: q.length });
        ask(q);
    });
    consultBtn.addEventListener('click', toConsult);
    newBtn.addEventListener('click', function () {
        conv = newConvId();
        turns = []; lastRefs = []; consultShown = false; ended = false;
        while (log.firstChild) log.removeChild(log.firstChild);
        endBox.hidden = true;
        say('');
        ga('new');
        refresh();
        qEl.focus();
    });
    refresh();
    }
})();
