/* 홈 사이트 검색 (2026-11-30)
 * 서버·API 없이 data/site-search.json(제목·키워드 색인)을 브라우저에서 검색해 결과 목록을 보여 준다.
 * 새 페이지·섹션은 JSON의 items 배열에 블록만 더하면 된다(이 파일은 고치지 않는다).
 * 화면은 textContent로만 그리고, 링크는 사이트 안 상대 주소나 https만 허용한다.
 * 검색어는 어디에도 보내거나 저장하지 않는다.
 */
(function () {
    'use strict';

    var DATA_URL = 'data/site-search.json?v=1';
    var SHOW_FIRST = 8;      // 처음 보여 줄 결과 수
    var MIN_LEN = 2;         // 검색을 시작할 최소 글자 수(띄어쓰기 제외)

    var form = document.getElementById('siteSearch');
    if (!form) return;
    var input = document.getElementById('siteSearchInput');
    var box = document.getElementById('siteSearchResults');
    var status = document.getElementById('siteSearchStatus');
    form.hidden = false;

    // 문장으로 물을 때 결과를 흐리는 낱말
    var STOP = ['어떻게', '어디서', '어디에', '어디', '방법', '알려', '알려주세요', '주세요', '하고', '싶어요', '싶다', '싶은데',
        '관련', '관련된', '대해', '대한', '대해서', '무엇', '뭐', '뭔가요', '좀', '있나요', '있어요', '하나요', '되나요', '해야',
        '하는', '있는', '우리', '회사', '저희', '궁금', '궁금해요', '알고', '싶습니다', '합니다', '정보', '안내', '받을', '수'];

    var items = null;
    var loading = null;
    var timer = null;
    var lastQuery = '';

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

    // 낱말 하나의 점수: 원래 낱말이 안 맞으면 끝 글자(조사·어미)를 최대 2글자까지 떼어 다시 맞춘다
    function scoreToken(tok, it) {
        var full = tok.length;
        var latin = /^[a-z0-9&+\/]+$/.test(tok);
        var minLen = latin ? full : Math.max(2, full - 2);
        for (var len = full; len >= Math.min(minLen, full); len--) {
            var t = tok.slice(0, len);
            var sc = 0;
            if (fieldHit(t, it.t, it.tl)) sc += 10;
            var kwExact = it.k.indexOf(t) !== -1;
            if (kwExact) sc += 9;
            else if (fieldHit(t, it.k.join('|'), it.kl)) sc += 6;
            if (fieldHit(t, it.p, it.pl)) sc += 4;
            if (fieldHit(t, it.s, it.sl)) sc += 2;
            if (sc > 0) return sc * (len / full);
        }
        return 0;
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
        // 흔한 낱말(예: '수출')은 가볍게, 드문 낱말은 무겁게 (문서 빈도 역수 가중)
        toks.forEach(function (t) {
            var raw = items.map(function (it) { return scoreToken(t, it); });
            var df = raw.filter(function (v) { return v > 0; }).length;
            if (!df) return;
            var idf = Math.log(1 + N / df);
            raw.forEach(function (v, i) { if (v > 0) { total[i] += v * idf; hits[i]++; } });
        });
        var out = [];
        items.forEach(function (it, i) {
            var sc = total[i];
            if (toks.length > 1 && hits[i] === toks.length) sc *= 1.5;
            // 띄어쓰기를 무시한 전체 문구가 제목·키워드에 그대로 있으면 가점
            if (toks.length > 1 && whole.length >= 3) {
                if (it.t.indexOf(whole) !== -1) sc += 40;
                else if (it.k.some(function (k) { return k.indexOf(whole) !== -1; })) sc += 25;
            }
            if (sc > 0) out.push({ it: it, score: sc, idx: i });
        });
        if (!out.length) return [];
        var top = Math.max.apply(null, out.map(function (r) { return r.score; }));
        // 낱말이 여럿(문장)일 때만, 1등 점수의 4분의 1에 못 미치는 결과를 잡음으로 보고 뺀다
        return out.filter(function (r) { return toks.length < 2 || r.score >= top * 0.25; })
            .sort(function (a, b) { return (b.score - a.score) || (a.idx - b.idx); })
            .map(function (r) { return r.it.raw; });
    }

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    function hrefOf(u) {
        // 홈 안 항목은 '#…'로 바꿔 페이지를 다시 불러오지 않는다
        return /^index\.html#/.test(u) ? u.slice('index.html'.length) : u;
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
        top.appendChild(el('span', 'ss-title', r.title));
        if (a.target === '_blank') {
            var ext = el('i', 'fa-solid fa-arrow-up-right-from-square ss-ext');
            ext.setAttribute('aria-hidden', 'true');
            top.appendChild(ext);
        }
        a.appendChild(top);
        if (r.summary) a.appendChild(el('span', 'ss-sum', r.summary));
        li.appendChild(a);
        return li;
    }

    function clearBox() {
        while (box.firstChild) box.removeChild(box.firstChild);
    }

    function render(q, list) {
        clearBox();
        box.hidden = false;
        if (!list.length) {
            status.textContent = '‘' + q + '’에 맞는 페이지를 찾지 못했습니다.';
            var empty = el('div', 'ss-empty');
            empty.appendChild(el('p', null, '낱말을 줄이거나 다른 말(예: 무보 → 무역보험, PI → 견적송장)로 찾아보세요. 우리 회사에 맞는 곳을 바로 찾으려면 아래를 이용해 주세요.'));
            var links = el('p', 'ss-empty-links');
            var g = el('a', 'ss-empty-link', '3분 맞춤 수출 가이드');
            g.href = 'export-guide.html';
            var c = el('a', 'ss-empty-link', '1:1 상담 신청');
            c.href = '#contact';
            links.appendChild(g);
            links.appendChild(c);
            empty.appendChild(links);
            box.appendChild(empty);
            return;
        }
        status.textContent = '‘' + q + '’ 관련 ' + list.length + '건';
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
            });
            box.appendChild(more);
        }
    }

    function run(force) {
        var q = input.value.trim().replace(/\s+/g, ' ');
        if (!force && q === lastQuery) return;
        lastQuery = q;
        if (compact(q).length < MIN_LEN) {
            clearBox();
            box.hidden = true;
            status.textContent = q ? '두 글자 이상 입력해 주세요.' : '';
            return;
        }
        load().then(function () {
            if (input.value.trim().replace(/\s+/g, ' ') !== q) return; // 그사이 바뀐 입력은 무시
            render(q, search(q));
        }).catch(function () {
            clearBox();
            box.hidden = false;
            status.textContent = '검색 목록을 불러오지 못했습니다. 잠시 뒤 다시 시도하거나 아래 서비스 메뉴를 이용해 주세요.';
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
            run(true);
        });
    });

    // Esc: 지우기 / ↓: 첫 결과로, 결과 안에서 ↑↓ 이동
    input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            input.value = '';
            run(true);
        } else if (e.key === 'ArrowDown') {
            var first = box.querySelector('a');
            if (first) { e.preventDefault(); first.focus(); }
        }
    });
    box.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Escape') return;
        var links = Array.prototype.slice.call(box.querySelectorAll('a'));
        var i = links.indexOf(document.activeElement);
        if (i === -1) return;
        e.preventDefault();
        if (e.key === 'Escape') { input.focus(); return; }
        if (e.key === 'ArrowDown' && links[i + 1]) links[i + 1].focus();
        if (e.key === 'ArrowUp') (links[i - 1] || input).focus();
    });

    // 홈 안 항목(#contact 등)은 고정 헤더 높이만큼 띄워 부드럽게 이동
    box.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a) return;
        var target = document.querySelector(a.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        var offset = window.matchMedia('(max-width: 768px)').matches ? 0 : 80;
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // #contact는 script.js가 같은 클릭에서 양식을 펼친다
        setTimeout(function () {
            var top = target.getBoundingClientRect().top + window.pageYOffset - offset;
            window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
        }, 0);
    });
})();
