/* AI 상담용 복사 글에 넣을 '사이트 핵심' (2026-12-18 작가님)
   사이트를 열지 못하는 AI도 답할 수 있게, 추천 항목 주소에 맞는 리틀스타 페이지 내용을
   이미 있는 검색 색인 두 개에서 가져온다(새 수치를 만들지 않는다).
   - data/site-search-content.json: 카드 본문 줄(lines) — 통합 검색 '내용 일치'와 같은 자료
   - data/site-search.json: 항목 한 줄 설명(summary)
   수출 가이드(export-guide.js)와 90일 계획(export-plan.js)이 같이 쓴다. */
(function () {
    'use strict';
    var BASE = (function () {
        var s = document.currentScript && document.currentScript.src;
        return s ? s.replace(/js\/ai-facts\.js.*$/, '') : '';
    })();
    var CONTENT_URL = BASE + 'data/site-search-content.json?v=12';   // js/site-search.js 의 CONTENT_URL 과 같은 값
    var DATA_URL = BASE + 'data/site-search.json?v=58';             // js/site-search.js 의 DATA_URL 과 같은 값
    var SITE = 'https://www.littlestar.co.kr/';
    var lines = {}, sums = {}, ready = false, loading = null;

    function key(u) {
        u = String(u || '').trim();
        if (u.indexOf(SITE) === 0) u = u.slice(SITE.length);
        else if (/^https?:\/\//i.test(u)) return '';
        u = u.replace(/^\.?\//, '');
        var h = '', i = u.indexOf('#');
        if (i >= 0) { h = u.slice(i); u = u.slice(0, i); }
        u = u.replace(/\?.*$/, '');
        if (!u) u = 'index.html';
        return u + h;
    }
    function load() {
        if (ready) return Promise.resolve(true);
        if (loading) return loading;
        function get(url) {
            return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
        }
        loading = Promise.all([
            get(CONTENT_URL).catch(function () { return null; }),
            get(DATA_URL).catch(function () { return null; })
        ]).then(function (res) {
            ((res[0] && res[0].items) || []).forEach(function (it) {
                var k = key(it.url);
                if (k && Array.isArray(it.lines) && it.lines.length && !lines[k]) lines[k] = it.lines;
            });
            ((res[1] && res[1].items) || []).forEach(function (it) {
                var k = key(it.url);
                if (k && it.summary && !sums[k]) sums[k] = String(it.summary);
            });
            ready = true;
            return true;
        });
        return loading;
    }
    function clip(s, n) {
        s = String(s || '').replace(/\s+/g, ' ').trim();
        return s.length > n ? s.slice(0, n - 1) + '…' : s;
    }
    // url 에 맞는 핵심 줄. 카드 본문이 있으면 앞 maxLines 줄, 없으면 한 줄 설명
    function facts(url, maxLines, maxLen) {
        var k = key(url), out = [];
        if (!k) return out;
        var ls = lines[k];
        if (ls) {
            // 앞 10줄 안에서 고른다. '지원 대상'·'1. 지원 대상 및 주요 내용' 같은 소제목(짧은 줄)은 건너뛴다
            for (var i = 0; i < ls.length && i < 10 && out.length < (maxLines || 3); i++) {
                var raw = String(ls[i] || '').replace(/\s+/g, ' ').trim();
                if (raw.length < 25 || (/^\d+[.)]\s/.test(raw) && raw.length < 45)) continue;
                var t = clip(raw, maxLen || 160);
                if (out.indexOf(t) < 0) out.push(t);
            }
        } else if (sums[k]) {
            out.push(clip(sums[k], maxLen || 160));
        }
        return out;
    }
    window.AiFacts = { load: load, facts: facts, isReady: function () { return ready; } };
})();
