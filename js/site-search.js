/* 사이트 통합 검색 (2026-11-30 · 2026-12-12 상단 메뉴 돋보기 모달 전환)
 * 서버·API 없이 data/site-search.json(제목·키워드 색인)을 브라우저에서 검색해 결과 목록을 보여 준다.
 * 새 페이지·섹션은 JSON의 items 배열에 블록만 더하면 된다(이 파일은 고치지 않는다).
 * 화면은 textContent로만 그리고, 링크는 사이트 안 상대 주소나 https만 허용한다.
 * 검색어 익명 집계(2026-11-30): 입력을 멈추고 2초가 지나거나 결과를 누르면 검색어·결과 수·누른 결과 제목만
 * 수출 가이드와 같은 Apps Script 웹 앱(export-guide-apps-script.gs, 'Searches' 탭)으로 보낸다.
 * 이름·기기 정보는 보내지 않고, 예시 낱말 단추로 찾은 것은 결과를 누를 때만 보낸다. LOG_URL을 비우면 보내지 않는다.
 */
(function () {
    'use strict';

    // 404.html처럼 루트 절대 경로('/js/site-search.js')로 불린 경우 데이터·링크도 루트 기준으로 맞춘다
    var curScript = document.currentScript;
    var BASE = (curScript && /^\/(?!\/)/.test(curScript.getAttribute('src') || '')) ? '/' : '';
    var IS_HOME = /(?:^|\/)(?:index\.html)?$/.test(location.pathname);

    var DATA_URL = BASE + 'data/site-search.json?v=73';
    // 내용 일치 색인(2026-12-15): 정책자금 금융 우대조건 카드·무역보험 종목 카드·Q&A의 본문 줄. .github/scripts/build_search_content.mjs가 만든다
    var CONTENT_URL = BASE + 'data/site-search-content.json?v=25';
    var AI_CONTENT_URL = BASE + 'data/ai-ask-content.json?v=2';
    var CONTENT_FIRST = 5;   // '내용 일치'에서 처음 보여 줄 수
    var SHOW_FIRST = 8;      // 처음 보여 줄 결과 수
    var MIN_LEN = 2;         // 검색을 시작할 최소 글자 수(띄어쓰기 제외)
    // 검색어 익명 집계 주소(export-guide.js의 GUIDE_URL과 같은 웹 앱). 비우면 집계하지 않는다.
    var LOG_URL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';
    var LOG_WAIT = 2000;     // 입력을 멈추고 이만큼 지나면 한 건으로 본다
    var SAMPLE_TERMS = ['수출바우처', '환변동보험', 'HS코드', '무역금융', '계약서 작성'];

    var trigger = document.getElementById('navSearchBtn');
    var form = document.getElementById('siteSearch');
    var modal = document.getElementById('siteSearchModal');
    var closeBtn = null;

    if (!trigger && !form) return;

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    // 상단 메뉴 돋보기 버튼이 있으면 모달 DOM을 한 번만 만들어 붙인다(24개 페이지 공통)
    if (trigger && !modal) {
        modal = el('div', 'ss-modal');
        modal.id = 'siteSearchModal';
        modal.hidden = true;
        modal.setAttribute('aria-hidden', 'true');

        var dialog = el('div', 'ss-dialog');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'siteSearchTitle');

        var head = el('div', 'ss-head');
        var heading = el('h2', 'ss-heading');
        heading.id = 'siteSearchTitle';
        var hIcon = el('i', 'fa-solid fa-magnifying-glass');
        hIcon.setAttribute('aria-hidden', 'true');
        heading.appendChild(hIcon);
        heading.appendChild(document.createTextNode('리틀스타 통합 검색'));

        closeBtn = el('button', 'ss-close');
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', '검색 창 닫기');
        closeBtn.textContent = '×';
        head.appendChild(heading);
        head.appendChild(closeBtn);
        dialog.appendChild(head);

        form = el('form', 'site-search');
        form.id = 'siteSearch';
        form.setAttribute('role', 'search');
        form.setAttribute('aria-label', '사이트 검색');

        var bar = el('div', 'ss-bar');
        var bIcon = el('i', 'fa-solid fa-magnifying-glass ss-icon');
        bIcon.setAttribute('aria-hidden', 'true');
        var lbl = el('label', 'ss-label', '사이트 검색');
        lbl.setAttribute('for', 'siteSearchInput');
        var inp = el('input', 'ss-input');
        inp.type = 'search';
        inp.id = 'siteSearchInput';
        inp.placeholder = '찾는 내용을 입력하세요';
        inp.autocomplete = 'off';
        inp.setAttribute('enterkeyhint', 'search');
        inp.maxLength = 60;
        inp.setAttribute('aria-describedby', 'siteSearchStatus');
        inp.setAttribute('aria-controls', 'siteSearchResults');
        var sub = el('button', 'ss-submit', '검색');
        sub.type = 'submit';
        bar.appendChild(bIcon);
        bar.appendChild(lbl);
        bar.appendChild(inp);
        bar.appendChild(sub);
        form.appendChild(bar);

        var terms = el('div', 'ss-terms');
        terms.setAttribute('aria-label', '추천 검색어');
        terms.appendChild(el('span', 'ss-terms-label', '추천'));
        SAMPLE_TERMS.forEach(function (term) {
            var tb = el('button', null, term);
            tb.type = 'button';
            tb.setAttribute('data-ss-term', term);
            terms.appendChild(tb);
        });
        form.appendChild(terms);

        var note = el('p', 'ss-note');
        note.appendChild(document.createTextNode('검색어는 검색을 더 낫게 만들려고 이름 없이 저장합니다. 이름·연락처는 적지 마세요. '));
        var priv = el('a', null, '개인정보 처리방침');
        priv.href = BASE + 'privacy.html';
        note.appendChild(priv);
        form.appendChild(note);

        var st = el('p', 'ss-status');
        st.id = 'siteSearchStatus';
        st.setAttribute('role', 'status');
        st.setAttribute('aria-live', 'polite');
        form.appendChild(st);

        var res = el('div', 'ss-results');
        res.id = 'siteSearchResults';
        res.hidden = true;
        form.appendChild(res);

        dialog.appendChild(form);
        modal.appendChild(dialog);
        document.body.appendChild(modal);
    }

    if (!form) return;
    var input = document.getElementById('siteSearchInput');
    var box = document.getElementById('siteSearchResults');
    var status = document.getElementById('siteSearchStatus');
    form.hidden = false;

    var prevOverflow = '';
    function isModalOpen() {
        return !!(modal && !modal.hidden);
    }
    function openModal() {
        if (!modal) return;
        prevOverflow = document.body.style.overflow;
        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
        load().catch(function () {});
        setTimeout(function () {
            if (input) {
                input.focus();
                input.select();
            }
        }, 0);
    }
    function closeModal(restoreFocus) {
        if (!modal || modal.hidden) return;
        flush('');
        modal.hidden = true;
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = prevOverflow;
        if (trigger) {
            trigger.setAttribute('aria-expanded', 'false');
            if (restoreFocus !== false) trigger.focus({ preventScroll: true });
        }
    }

    if (trigger && modal) {
        trigger.addEventListener('click', function () {
            if (isModalOpen()) closeModal(true);
            else openModal();
        });
        if (closeBtn) {
            closeBtn.addEventListener('click', function () { closeModal(true); });
        }
        modal.addEventListener('click', function (e) {
            if (e.target === modal) closeModal(true);
        });
        document.addEventListener('keydown', function (e) {
            if (!isModalOpen()) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                closeModal(true);
                return;
            }
            if (e.key !== 'Tab') return;
            var focusables = Array.prototype.slice.call(
                modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
            ).filter(function (node) { return node.offsetParent !== null; });
            if (!focusables.length) return;
            var first = focusables[0], last = focusables[focusables.length - 1];
            if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
                e.preventDefault();
                first.focus();
            }
        });
    }

    // 문장으로 물을 때 결과를 흐리는 낱말
    var STOP = ['어떻게', '어디서', '어디에', '어디', '방법', '알려', '알려주세요', '주세요', '하고', '싶어요', '싶다', '싶은데',
        '관련', '관련된', '대해', '대한', '대해서', '무엇', '뭐', '뭔가요', '좀', '있나요', '있어요', '하나요', '되나요', '해야',
        '하는', '있는', '우리', '회사', '저희', '궁금', '궁금해요', '알고', '싶습니다', '합니다', '정보', '안내', '받을', '수'];

    var items = null;
    var loading = null;
    var timer = null;
    var lastQuery = '';
    var pending = null;      // 아직 보내지 않은 검색 {q, n, chip}
    var current = null;      // 지금 화면에 보이는 결과의 검색 {q, n}
    var logTimer = null;
    var sent = {};           // 이 화면에서 이미 보낸 검색어(같은 말을 여러 번 보내지 않는다)
    var fromChip = false;

    // 'AI 문의'(js/ai-ask.js)가 같은 색인으로 참고자료를 찾도록 검색 함수만 내보낸다(2026-12-30). 화면 동작은 그대로.
    window.SiteSearch = {
        load: load,
        search: function (q) { return items ? search(q) : []; },
        loadContent: loadContent,
        searchContent: function (q, skip) { return searchContent(q, skip || {}); },
        loadAiContent: loadAiContent,
        searchAiContent: function (q, skip) { return aItems ? searchContent(q, skip || {}, aItems) : []; }
    };

    function load() {
        if (items) return Promise.resolve(items);
        if (loading) return loading;
        loading = fetch(DATA_URL, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (d) {
                items = (d && Array.isArray(d.items) ? d.items : []).filter(function (it) {
                    return it && it.title && safeUrl(it.url);
                }).map(prepare);
                return items;
            })
            .catch(function (e) { loading = null; throw e; });
        return loading;
    }

    // 비교용: 소문자 + 띄어쓰기·가운뎃점·괄호·하이픈 등 제거 (K-SURE = ksure, HS 코드 = hs코드)
    function compact(s) {
        return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s·・()\[\]{}『』「」〈〉《》"'“”‘’.,_\-:;!?~]/g, '');
    }
    function lower(s) { return String(s || '').normalize('NFKC').toLowerCase(); }

    function prepare(it) {
        var kw = Array.isArray(it.keywords) ? it.keywords : [];
        return {
            raw: it,
            t: compact(it.title), tl: lower(it.title),
            p: compact(it.page), pl: lower(it.page),
            s: compact(it.summary), sl: lower(it.summary),
            k: kw.map(compact), kl: lower(kw.join(' | '))
        };
    }

    function safeUrl(u) {
        if (typeof u !== 'string' || !u) return false;
        if (/^https:\/\/[^\s"'<>]+$/i.test(u)) return true;
        return /^[a-z0-9][a-z0-9\-_.\/]*(\?[a-z0-9=&\-_]*)?(#[a-z0-9\-_]*)?$/i.test(u);
    }

    // 짧은 영문 약어(PI·CI·HS 등)는 낱말 경계로만 맞춘다(shipping 속 pi 같은 오탐 방지)
    function hasShortLatin(tok, rawLower) {
        var re = new RegExp('(^|[^a-z0-9])' + tok + '([^a-z0-9]|$)');
        return re.test(rawLower);
    }

    function fieldHit(tok, compactText, rawLower) {
        if (/^[a-z0-9]{1,3}$/.test(tok)) return hasShortLatin(tok, rawLower);
        return compactText.indexOf(tok) !== -1;
    }

    // 낱말 하나가 항목 하나에 맞는 점수
    function scoreToken(t, it) {
        var sc = 0;
        if (fieldHit(t, it.t, it.tl)) sc += 10;
        if (it.k.indexOf(t) !== -1) sc += 9;
        else if (fieldHit(t, it.k.join('|'), it.kl)) sc += 6;
        if (fieldHit(t, it.p, it.pl)) sc += 4;
        if (fieldHit(t, it.s, it.sl)) sc += 2;
        return sc;
    }

    // 낱말 하나(자르지 않은 그대로)의 항목별 점수. 하나도 안 맞으면 null
    function exactScores(t) {
        var raw = items.map(function (it) { return scoreToken(t, it); });
        return raw.some(function (v) { return v > 0; }) ? raw : null;
    }

    // 낱말이 어느 항목에도 안 맞으면 끝 글자(조사·어미)를 떼어 다시 맞춘다.
    // 한 번에 모든 항목에 같은 길이를 쓰고(어떤 항목엔 '무역금융', 다른 항목엔 '무역'으로 맞추지 않게),
    // 최대 2글자까지, 3글자 밑으로는 떼지 않는다. 영문은 떼지 않는다.
    function tokenScores(tok) {
        var full = tok.length;
        var latin = /^[a-z0-9&+\/]+$/.test(tok);
        var minLen = (latin || full <= 3) ? full : Math.max(3, full - 2);
        for (var len = full; len >= minLen; len--) {
            var t = tok.slice(0, len);
            var w = len / full;
            var raw = items.map(function (it) { return scoreToken(t, it) * w; });
            if (raw.some(function (v) { return v > 0; })) return raw;
        }
        return null;
    }

    // 붙여 쓴 긴 말(예: '무역보험보험료지원사업')을 색인에 있는 낱말로 쪼갠다(2026-12-01).
    // 제목·키워드의 낱말을 사전으로 삼아 앞에서부터 가장 긴 낱말을 고른다. 영문은 4글자 이상만 사전에 넣는다.
    var vocab = null;
    function buildVocab() {
        var seen = {};
        items.forEach(function (it) {
            var words = [];
            var raws = [it.raw.title, it.raw.page].concat(Array.isArray(it.raw.keywords) ? it.raw.keywords : []);
            raws.forEach(function (r) {
                words.push(compact(r));
                lower(r).split(/[\s·\/()\[\]]+/).forEach(function (w) { words.push(compact(w)); });
            });
            words.forEach(function (w) {
                if (!w || w.length < 2 || w.length > 12) return;
                if (/^[a-z0-9&+]+$/.test(w) && w.length < 4) return;
                seen[w] = true;
            });
        });
        vocab = Object.keys(seen);
    }
    function segment(tok) {
        if (!vocab) buildVocab();
        var parts = [];
        var covered = 0;
        var first = -1;
        var i = 0;
        while (i < tok.length) {
            var best = '';
            for (var j = 0; j < vocab.length; j++) {
                var w = vocab[j];
                if (w.length > best.length && tok.substr(i, w.length) === w) best = w;
            }
            if (best) { if (first < 0) first = i; parts.push(best); covered += best.length; i += best.length; }
            else i++;
        }
        // 두 조각 이상이거나, 남는 글자가 조사·어미 정도(2글자 이하)일 때만 쓴다
        // 한 조각뿐이면 낱말 맨 앞에서 시작해야 한다(가운데 글자로 엉뚱한 낱말을 잡지 않게)
        if (!parts.length || (parts.length < 2 && (first !== 0 || tok.length - covered > 2))) return null;
        if (parts.length === 1 && parts[0] === tok) return null;
        return parts;
    }

    // 검색어 낱말 → 실제로 맞춰 볼 낱말과 점수 목록
    // 1) 그대로 맞으면 그대로 2) 안 맞으면 색인 낱말로 쪼개기 3) 그래도 안 되면 끝 글자 떼기
    function expandTokens(toks) {
        var list = [];
        var used = {};
        function add(t, raw) {
            if (!raw || used[t]) return;
            used[t] = true;
            list.push({ t: t, raw: raw });
        }
        toks.forEach(function (t) {
            var raw = exactScores(t);
            if (raw) { add(t, raw); return; }
            var seg = /^[a-z0-9&+\/]+$/.test(t) ? null : segment(t);
            if (seg) {
                var got = false;
                seg.forEach(function (p) { var r = exactScores(p); if (r) { add(p, r); got = true; } });
                if (got) return;
            }
            add(t, tokenScores(t));
        });
        return list;
    }

    function search(q) {
        var whole = compact(q);
        var toks = lower(q).split(/\s+/).map(compact).filter(function (t) {
            return t && STOP.indexOf(t) === -1;
        });
        if (!toks.length && whole) toks = [whole];
        var N = items.length;
        var total = items.map(function () { return 0; });
        var hits = items.map(function () { return 0; });
        var ex = expandTokens(toks);
        // 흔한 낱말(예: '수출')은 가볍게, 드문 낱말은 무겁게 (문서 빈도 역수 가중)
        ex.forEach(function (e) {
            var df = e.raw.filter(function (v) { return v > 0; }).length;
            if (!df) return;
            var idf = Math.log(1 + N / df);
            e.raw.forEach(function (v, i) { if (v > 0) { total[i] += v * idf; hits[i]++; } });
        });
        var out = [];
        items.forEach(function (it, i) {
            var sc = total[i];
            if (ex.length > 1 && hits[i] === ex.length) sc *= 1.5;
            // 띄어쓰기를 무시한 전체 문구가 제목·키워드에 그대로 있으면 가점
            if (ex.length > 1 && whole.length >= 3) {
                if (it.t.indexOf(whole) !== -1) sc += 40;
                else if (it.k.some(function (k) { return k.indexOf(whole) !== -1; })) sc += 25;
            }
            if (sc > 0) out.push({ it: it, score: sc, idx: i });
        });
        if (!out.length) return [];
        var top = Math.max.apply(null, out.map(function (r) { return r.score; }));
        // 낱말이 여럿(문장)일 때만, 1등 점수의 4분의 1에 못 미치는 결과를 잡음으로 보고 뺀다
        return out.filter(function (r) { return ex.length < 2 || r.score >= top * 0.25; })
            .sort(function (a, b) { return (b.score - a.score) || (a.idx - b.idx); })
            .map(function (r) { return r.it.raw; });
    }

    function hrefOf(u) {
        if (/^https:/i.test(u)) return u;
        // 홈에서는 'index.html#…'를 '#…'로 바꿔 페이지를 다시 불러오지 않는다
        if (IS_HOME && /^index\.html#/.test(u)) return u.slice('index.html'.length);
        return BASE + u;
    }

    function renderItem(r) {
        var li = el('li', 'ss-li');
        var a = el('a', 'ss-item');
        a.href = hrefOf(r.url);
        if (r.newTab && /^https:/i.test(r.url)) {
            a.target = '_blank';
            a.rel = 'noopener';
        }
        var top = el('span', 'ss-top');
        top.appendChild(el('span', 'ss-page', r.page || ''));
        var title = el('span', 'ss-title', r.title);
        a.setAttribute('data-title', r.title);
        if (a.target === '_blank') {
            // 아이콘은 제목 안(글자 바로 뒤)에 두어, 제목이 줄바꿈돼도 끝에 붙어 다닌다. \u2060 = 줄바꿈 금지 결합자
            title.appendChild(document.createTextNode('\u2060'));
            var ext = el('i', 'fa-solid fa-arrow-up-right-from-square ss-ext');
            ext.setAttribute('aria-hidden', 'true');
            title.appendChild(ext);
        }
        top.appendChild(title);
        a.appendChild(top);
        if (r.summary) a.appendChild(el('span', 'ss-sum', r.summary));
        li.appendChild(a);
        return li;
    }

    // ── 내용 일치(2026-12-15) ─────────────────────────────────────────────
    // 제목·키워드 색인(위 search)은 그대로 두고, 카드 본문에 검색어가 있는 곳을 따로 찾아 제목 결과 아래에 보여 준다.
    var cItems = null;
    var cLoading = null;
    function prepContent(d) {
        return (d && Array.isArray(d.items) ? d.items : []).filter(function (it) {
            // 바깥 주소는 새 창으로 여는 항목(핫뉴스 기업마당 공고 원문, 2026-12-19)만 받는다
            return it && it.title && safeUrl(it.url) && (!/^https:/i.test(it.url) || it.newTab === true);
        }).map(function (it) {
            var lines = Array.isArray(it.lines) ? it.lines.map(String) : [];
            return {
                raw: it,
                t: compact(it.title), tl: lower(it.title),
                k: compact(it.keywords), kl: lower(it.keywords),
                lines: lines.map(function (l) { return { raw: l, c: compact(l), l: lower(l) }; })
            };
        });
    }
    function loadContent() {
        if (cItems) return Promise.resolve(cItems);
        if (cLoading) return cLoading;
        cLoading = fetch(CONTENT_URL, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (d) { cItems = prepContent(d); return cItems; })
            .catch(function () { cLoading = null; return []; });
        return cLoading;
    }
    // AI 문의 전용 색인(2026-12-30): 정책자금 기관 탭 자금 표. 홈 통합 검색은 이 색인을 쓰지 않는다
    var aItems = null, aLoading = null;
    function loadAiContent() {
        if (aItems) return Promise.resolve(aItems);
        if (aLoading) return aLoading;
        aLoading = fetch(AI_CONTENT_URL, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (d) { aItems = prepContent(d); return aItems; })
            .catch(function () { aLoading = null; return []; });
        return aLoading;
    }

    function cardHit(t, ci) {
        // 분류 이름(예: '여성·장애인·사회적')은 여러 카드가 함께 쓰므로 맞춰 보지 않는다
        if (fieldHit(t, ci.t, ci.tl) || fieldHit(t, ci.k, ci.kl)) return true;
        return ci.lines.some(function (ln) { return fieldHit(t, ln.c, ln.l); });
    }

    // 낱말이 어느 카드에도 없으면 끝 글자(조사·어미)를 2글자까지 떼어 본다(제목 검색과 같은 규칙)
    // 제목 결과에 이미 나온 카드(skipUrls)는 보지 않는다 — 그 카드에만 있는 낱말 때문에 내용 일치가 0건이 되지 않게(2026-12-15)
    function contentToken(tok, skipUrls, list) {
        var latin = /^[a-z0-9&+\/]+$/.test(tok);
        var minLen = (latin || tok.length <= 3) ? tok.length : Math.max(3, tok.length - 2);
        for (var len = tok.length; len >= minLen; len--) {
            var t = tok.slice(0, len);
            if (list.some(function (ci) { return !skipUrls[ci.raw.url] && cardHit(t, ci); })) return t;
        }
        return null;
    }

    function searchContent(q, skipUrls, list) {
        list = list || cItems;
        if (!list || !list.length) return [];
        var toks = lower(q).split(/\s+/).map(compact).filter(function (t) {
            return t && STOP.indexOf(t) === -1;
        });
        var whole = compact(q);
        if (!toks.length && whole) toks = [whole];
        var eff = [];
        toks.forEach(function (t) { var e = contentToken(t, skipUrls, list); if (e && eff.indexOf(e) === -1) eff.push(e); });
        // 낱말 하나뿐인데 어디에도 없으면 결과 없음. 여러 낱말이면 맞는 낱말만으로 찾는다
        if (!eff.length) return [];
        var out = [];
        list.forEach(function (ci, idx) {
            if (skipUrls[ci.raw.url]) return;
            if (!eff.every(function (t) { return cardHit(t, ci); })) return;
            var score = 0;
            var best = null, bestN = 0;
            eff.forEach(function (t) {
                if (fieldHit(t, ci.t, ci.tl)) score += 5;
                if (fieldHit(t, ci.k, ci.kl)) score += 3;
            });
            ci.lines.forEach(function (ln) {
                var n = eff.filter(function (t) { return fieldHit(t, ln.c, ln.l); }).length;
                if (n) score += Math.min(n, 3);
                if (n > bestN) { bestN = n; best = ln.raw; }
            });
            out.push({ raw: ci.raw, score: score, idx: idx, line: best || (ci.lines[0] && ci.lines[0].raw) || '', toks: eff });
        });
        return out.sort(function (a, b) { return (b.score - a.score) || (a.idx - b.idx); });
    }

    // 본문 줄을 검색어 근처로 줄이고, 검색어(그대로 들어 있는 경우)를 <mark>로 표시한다
    function snippet(line, toks) {
        var low = lower(line);
        var at = -1, len = 0;
        toks.forEach(function (t) {
            var i = low.indexOf(t);
            if (i !== -1 && (at === -1 || i < at)) { at = i; len = t.length; }
        });
        var MAX = 110;
        var start = 0, text = line;
        if (line.length > MAX) {
            start = at > 40 ? at - 30 : 0;
            text = (start ? '…' : '') + line.slice(start, start + MAX) + (start + MAX < line.length ? '…' : '');
        }
        var frag = el('span', 'ss-snip');
        var tl = lower(text);
        var marks = [];
        toks.forEach(function (t) {
            if (!t) return;
            var i = tl.indexOf(t);
            while (i !== -1) { marks.push([i, i + t.length]); i = tl.indexOf(t, i + t.length); }
        });
        marks.sort(function (a, b) { return a[0] - b[0]; });
        var pos = 0;
        marks.forEach(function (m) {
            if (m[0] < pos) return;
            if (m[0] > pos) frag.appendChild(document.createTextNode(text.slice(pos, m[0])));
            frag.appendChild(el('mark', 'ss-mark', text.slice(m[0], m[1])));
            pos = m[1];
        });
        if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
        return frag;
    }

    function renderContentItem(r) {
        var li = el('li', 'ss-li');
        var a = el('a', 'ss-item ss-citem');
        a.href = hrefOf(r.raw.url);
        a.setAttribute('data-title', r.raw.title);
        var ext = r.raw.newTab === true && /^https:/i.test(r.raw.url);
        if (ext) {
            a.target = '_blank';
            a.rel = 'noopener';
        }
        var top = el('span', 'ss-top');
        top.appendChild(el('span', 'ss-page', r.raw.page || ''));
        var title = el('span', 'ss-title', r.raw.title);
        if (ext) {
            title.appendChild(document.createTextNode('\u2060'));
            var ic = el('i', 'fa-solid fa-arrow-up-right-from-square ss-ext');
            ic.setAttribute('aria-hidden', 'true');
            title.appendChild(ic);
        }
        top.appendChild(title);
        a.appendChild(top);
        if (r.line) a.appendChild(snippet(r.line, r.toks));
        li.appendChild(a);
        return li;
    }

    function renderContent(q, clist) {
        var sec = el('div', 'ss-content');
        var h = el('p', 'ss-content-head');
        var ic = el('i', 'fa-solid fa-align-left');
        ic.setAttribute('aria-hidden', 'true');
        h.appendChild(ic);
        h.appendChild(document.createTextNode(' 내용 일치 ' + clist.length + '건'));
        h.appendChild(el('span', 'ss-content-sub', '카드 안 본문에 ‘' + q + '’이(가) 들어 있는 곳'));
        sec.appendChild(h);
        var ul = el('ul', 'ss-list');
        clist.slice(0, CONTENT_FIRST).forEach(function (r) { ul.appendChild(renderContentItem(r)); });
        sec.appendChild(ul);
        if (clist.length > CONTENT_FIRST) {
            var more = el('button', 'ss-more', '내용 일치 ' + (clist.length - CONTENT_FIRST) + '건 더 보기');
            more.type = 'button';
            more.addEventListener('click', function () {
                clist.slice(CONTENT_FIRST).forEach(function (r) { ul.appendChild(renderContentItem(r)); });
                more.remove();
                var first = ul.children[CONTENT_FIRST];
                if (first) first.querySelector('a').focus();
                updateHint();
            });
            sec.appendChild(more);
        }
        return sec;
    }

    function clearBox() {
        while (box.firstChild) box.removeChild(box.firstChild);
    }

    // 스크롤 힌트: 결과 상자 아래에 더 볼 내용이 있을 때만 보이는 '아래로 스크롤' 표시(레이아웃 높이 0, 클릭 통과)
    var hint = null;
    function updateHint() {
        if (!hint || !hint.parentNode) return;
        var more = box.scrollHeight - box.scrollTop - box.clientHeight > 12;
        hint.classList.toggle('is-off', !more);
    }
    function addHint() {
        hint = el('div', 'ss-hint');
        hint.setAttribute('aria-hidden', 'true');
        var chip = el('span', null, '아래로 스크롤하면 더 있어요 ');
        var ic = el('i', 'fa-solid fa-chevron-down');
        chip.appendChild(ic);
        hint.appendChild(chip);
        // 힌트를 누르면 결과 링크로 넘어가지 않고 한 화면 아래로 내려간다
        chip.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
            box.scrollBy({ top: Math.max(120, box.clientHeight * 0.8), behavior: reduce ? 'auto' : 'smooth' });
        });
        box.appendChild(hint);
        box.scrollTop = 0;
        updateHint();
        if (window.requestAnimationFrame) requestAnimationFrame(updateHint);
    }
    box.addEventListener('scroll', updateHint, { passive: true });
    window.addEventListener('resize', updateHint);

    function render(q, list, clist) {
        clearBox();
        box.hidden = false;
        clist = clist || [];
        if (!list.length && clist.length) {
            status.textContent = '‘' + q + '’ 제목 일치 결과는 없고, 내용 일치 ' + clist.length + '건';
            box.appendChild(renderContent(q, clist));
            addHint();
            return;
        }
        if (!list.length) {
            status.textContent = '‘' + q + '’에 맞는 페이지를 찾지 못했습니다.';
            var empty = el('div', 'ss-empty');
            empty.appendChild(el('p', null, '낱말을 줄이거나 다른 말(예: 무보 → 무역보험, PI → 견적송장)로 찾아보세요. 우리 회사에 맞는 곳을 바로 찾으려면 아래를 이용해 주세요.'));
            var links = el('p', 'ss-empty-links');
            var g = el('a', 'ss-empty-link', '3분 맞춤 수출 가이드');
            g.href = BASE + 'export-guide.html';
            var c = el('a', 'ss-empty-link', 'AI·1:1 문의');
            c.href = IS_HOME ? '#contact' : BASE + 'index.html#contact';
            links.appendChild(g);
            links.appendChild(c);
            empty.appendChild(links);
            box.appendChild(empty);
            return;
        }
        status.textContent = '‘' + q + '’ 관련 ' + list.length + '건' + (clist.length ? ' · 내용 일치 ' + clist.length + '건' : '');
        var ul = el('ul', 'ss-list');
        list.slice(0, SHOW_FIRST).forEach(function (r) { ul.appendChild(renderItem(r)); });
        box.appendChild(ul);
        if (list.length > SHOW_FIRST) {
            var more = el('button', 'ss-more', '결과 ' + (list.length - SHOW_FIRST) + '건 더 보기');
            more.type = 'button';
            more.addEventListener('click', function () {
                list.slice(SHOW_FIRST).forEach(function (r) { ul.appendChild(renderItem(r)); });
                more.remove();
                var first = ul.children[SHOW_FIRST];
                if (first) first.querySelector('a').focus();
                updateHint();
            });
            box.appendChild(more);
        }
        if (clist.length) box.appendChild(renderContent(q, clist));
        addHint();
    }

    function send(q, n, pick) {
        if (!LOG_URL) return;
        var key = q + '|' + (pick || '');
        if (sent[key]) return;
        sent[key] = true;
        var body = new URLSearchParams({ action: 'search', q: q.slice(0, 60), n: String(n), pick: (pick || '').slice(0, 60) });
        try {
            if (navigator.sendBeacon) navigator.sendBeacon(LOG_URL, body);
            else fetch(LOG_URL, { method: 'POST', body: body, keepalive: true, mode: 'no-cors' });
        } catch (e) { /* 집계 실패는 무시 */ }
    }
    function flush(pick) {
        clearTimeout(logTimer);
        var p = pending;
        pending = null;
        if (!p) return;
        if (p.chip && !pick) return;   // 예시 단추 검색은 결과를 누른 경우만
        send(p.q, p.n, pick);
    }
    function queueLog(q, n) {
        clearTimeout(logTimer);
        pending = { q: q, n: n, chip: fromChip };
        current = { q: q, n: n };
        logTimer = setTimeout(function () { flush(''); }, LOG_WAIT);
    }

    function run(force) {
        var q = input.value.trim().replace(/\s+/g, ' ');
        if (!force && q === lastQuery) return;
        lastQuery = q;
        if (compact(q).length < MIN_LEN) {
            clearTimeout(logTimer);
            pending = null;
            current = null;
            clearBox();
            box.hidden = true;
            status.textContent = q ? '두 글자 이상 입력해 주세요.' : '';
            return;
        }
        Promise.all([load(), loadContent()]).then(function () {
            if (input.value.trim().replace(/\s+/g, ' ') !== q) return; // 그사이 바뀐 입력은 무시
            var list = search(q);
            var skip = {};
            list.forEach(function (r) { skip[r.url] = true; });
            render(q, list, searchContent(q, skip));
            queueLog(q, list.length);
            fromChip = false;
        }).catch(function () {
            clearBox();
            box.hidden = false;
            status.textContent = '검색 목록을 불러오지 못했습니다. 잠시 뒤 다시 시도하거나 상단 서비스 메뉴를 이용해 주세요.';
        });
    }

    input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () { run(false); }, 160);
    });
    input.addEventListener('focus', function () { load().catch(function () {}); }, { once: true });

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearTimeout(timer);
        run(true);
    });

    // 예시 낱말 단추
    Array.prototype.forEach.call(form.querySelectorAll('[data-ss-term]'), function (b) {
        b.addEventListener('click', function () {
            input.value = b.getAttribute('data-ss-term');
            fromChip = true;
            run(true);
            input.focus();
        });
    });

    // ↓: 첫 결과로, 결과 안에서 ↑↓ 이동
    input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
            var first = box.querySelector('a');
            if (first) { e.preventDefault(); first.focus(); }
        }
    });
    box.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        var links = Array.prototype.slice.call(box.querySelectorAll('a'));
        var i = links.indexOf(document.activeElement);
        if (i === -1) return;
        e.preventDefault();
        if (e.key === 'ArrowDown' && links[i + 1]) links[i + 1].focus();
        if (e.key === 'ArrowUp') (links[i - 1] || input).focus();
    });

    // 결과를 누르면 그 검색어와 누른 결과 제목을 바로 보낸다
    box.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a.ss-item');
        if (!a || !current) return;
        clearTimeout(logTimer);
        pending = null;
        send(current.q, current.n, a.getAttribute('data-title') || '');
    });
    // 화면을 떠날 때 남은 검색을 보낸다
    window.addEventListener('pagehide', function () { flush(''); });

    // 내용 일치 카드가 지금 보고 있는 페이지에 있으면(정책자금·무역보험·글로벌 진출·정부사업 매칭·ESG·해외인증·무역클레임·수출 도구함 페이지에서 검색) 모달을 닫고 그 카드로 간다.
    // 주소 #pref-…·#qna-…가 이미 같으면 hashchange가 일어나지 않으므로 직접 알린다(policy-finance.js·아래 Q&A 펼치기가 받는다).
    box.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a.ss-citem');
        if (!a || a.pathname !== location.pathname || !a.hash) return;
        closeModal(false);
        if (a.hash === location.hash) {
            e.preventDefault();
            try { window.dispatchEvent(new HashChangeEvent('hashchange')); }
            catch (err) { var ev = document.createEvent('Event'); ev.initEvent('hashchange', false, false); window.dispatchEvent(ev); }
        }
    });

    // 같은 페이지 안 항목(#contact 등)은 모달을 닫고 고정 헤더 높이만큼 띄워 부드럽게 이동
    box.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a) return;
        var target = document.querySelector(a.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        closeModal(false);
        var offset = window.matchMedia('(max-width: 768px)').matches ? 0 : 80;
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // #contact는 script.js가 같은 클릭에서 양식을 펼친다
        setTimeout(function () {
            var top = target.getBoundingClientRect().top + window.pageYOffset - offset;
            window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
        }, 0);
    });
})();

// 주소가 접힌 질문(<details class="qa-item" id="…">, 무역보험 Q&A 등)·첫수출 전략(<details class="sl-item">)을 가리키면 펼친다(2026-12-15).
// 통합 검색 '내용 일치'에서 질문을 누르면 그 질문의 답이 바로 보이게 한다.
(function () {
    'use strict';
    function openFromHash(e) {
        var h = location.hash;
        if (h.length < 2) return;
        var id;
        try { id = decodeURIComponent(h.slice(1)); } catch (err) { return; }
        var t = document.getElementById(id);
        // qa-item: 무역보험 Q&A·공공 B2B 플랫폼 가이드, sl-item: 소상공인 첫수출 전략(글로벌 진출)
        if (!t) return;
        // 접힌 칸 안에 든 칸(예: 수출바우처 '14대 메뉴판 상세')을 가리키면 바깥 칸도 함께 펼친다(2027-01-01)
        var outer = false;
        for (var p = t.parentElement && t.parentElement.closest('details.qa-item, details.sl-item'); p; p = p.parentElement && p.parentElement.closest('details.qa-item, details.sl-item')) {
            p.open = true; outer = true;
        }
        var self = t.tagName === 'DETAILS' && (t.classList.contains('qa-item') || t.classList.contains('sl-item'));
        if (!self && !outer) return;
        if (self) t.open = true;
        if (e) {
            // 페이지가 길어 부드러운 스크롤은 몇 초씩 걸리므로 바로 옮긴다(검색 모달을 닫으며 생긴 이동도 바로잡는다)
            setTimeout(function () {
                var de = document.documentElement;
                de.style.scrollBehavior = 'auto';
                t.scrollIntoView({ block: 'start' });
                de.style.scrollBehavior = '';
            }, 0);
        }
    }
    openFromHash(true);   // 처음 열 때도 펼친 칸으로 옮긴다(2027-01-01: 카드가 접힌 칸으로 바뀐 주소 대비)
    window.addEventListener('hashchange', openFromHash);
})();
