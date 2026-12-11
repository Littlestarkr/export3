// 수출 6단계 로드맵: 인쇄 버튼, 1단계 수출 역량 진단 체크리스트, GA 이벤트(개인정보 없음).
// roadmap_link_click: step(단계 번호, 수출 가이드 링크는 'guide', 체크리스트 결과 링크는 'sc')·target(주소). roadmap_print: 인쇄 버튼.
// roadmap_selfcheck: not_yet(‘아직’ 개수)·groups(a·b·c). 체크 결과는 이 기기 localStorage 'rmSelfCheck'에만 두고,
// 수출 가이드(export-guide.js)가 읽어 추천에 반영한다. 저장 동의(선택)를 체크하면 같은 웹 앱(action=selfcheck)의 'SelfCheck' 탭에 익명 저장한다.
(function () {
    'use strict';
    var SAVE_URL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';
    var SC_KEY = 'rmSelfCheck';
    var SC_LAST = 'rmSelfCheckLast';
    // 이전 결과 목록(2026-12-10 작가님: 홈 도구함 '수출역량 셀프체크'에서 이전 결과 보기·새로 체크·결과별 삭제).
    // 이 기기 localStorage 'rmSelfCheckHist'(최신순, 최대 10건). 'rmSelfCheck'는 늘 가장 최근 결과(수출 가이드가 읽는다).
    var SC_HIST = 'rmSelfCheckHist', HIST_MAX = 10;
    // 작가님 원문 '다음 행동' 3묶음: a 가격·단가·서류, b 인증·규제·통계, c 자금·무역보험·우대조건
    var NAMES = ['', '제품·스펙 준비', '가격·단가 기준', 'HS코드·품목 분류', '해외인증·규제 확인', '전략물자·법규 리스크',
        '외환·수출 인프라', '목표 시장·채널 방향', '제작·운영 자금 여력', '대금 회수·환리스크 대비', '우대·지원제도 파악'];
    var GROUP = { 1: 'a', 2: 'a', 6: 'a', 3: 'b', 4: 'b', 5: 'b', 7: 'b', 8: 'c', 9: 'c', 10: 'c' };

    function ga(name, params) { if (typeof gtag === 'function') gtag('event', name, params || {}); }
    function $(id) { return document.getElementById(id); }
    function today() {
        var d = new Date();
        return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    }
    function nowText() {
        var d = new Date();
        return today() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }

    var btn = $('rmPrint');
    if (btn) btn.addEventListener('click', function () {
        ga('roadmap_print');
        window.print();
    });
    document.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('a[data-rm]') : null;
        if (!a) return;
        ga('roadmap_link_click', { step: a.getAttribute('data-rm'), target: a.getAttribute('href') });
    });

    /* ---------- 1단계 수출 역량 진단 체크리스트 ---------- */
    var form = $('rmScForm');
    if (!form) return;
    var res = $('rmScResult'), msg = $('rmScMsg');
    var last = null;   // { t, ans: {1:'y'|'n'} , no: [..] }

    function read() {
        var ans = {}, no = [], missing = [];
        for (var i = 1; i <= 10; i++) {
            var c = form.querySelector('input[name="sc' + i + '"]:checked');
            if (!c) { missing.push(i); continue; }
            ans[i] = c.value;
            if (c.value === 'n') no.push(i);
        }
        return { ans: ans, no: no, missing: missing };
    }
    // 셀프체크 결과 취합(2026-12-10 작가님): '예'로 답한 수 / 전체 문항 수. 등급·가중치 없음
    function yesCount(r) { var n = 0; for (var i = 1; i <= 10; i++) if (r.ans[i] === 'y') n++; return n; }
    function tally(r) { return '‘예’ ' + yesCount(r) + ' / 전체 10문항'; }
    function summary(r) {
        var L = ['[1단계 수출 역량 진단 체크 결과] ' + r.t, '셀프체크 결과: ' + tally(r) + " (산식: '예'로 답한 문항 수 ÷ 전체 문항 수)"];
        L.push('아직: ' + (r.no.length ? r.no.map(function (n) { return n + '. ' + NAMES[n]; }).join(', ') : '없음(모두 예)'));
        var yes = [];
        for (var i = 1; i <= 10; i++) if (r.ans[i] === 'y') yes.push(i + '. ' + NAMES[i]);
        if (yes.length) L.push('예: ' + yes.join(', '));
        return L.join('\n');
    }
    function show(r) {
        $('rmScTally').textContent = tally(r);
        $('rmScSum').textContent = r.no.length
            ? '‘아직’ ' + r.no.length + '개: ' + r.no.map(function (n) { return NAMES[n]; }).join(', ') + '. 아래에서 먼저 볼 곳을 골라 보세요.'
            : '10개 모두 ‘예’입니다.';
        var used = {};
        ['a', 'b', 'c'].forEach(function (g) {
            var box = res.querySelector('[data-group="' + g + '"]');
            var items = r.no.filter(function (n) { return GROUP[n] === g; });
            box.hidden = !items.length;
            if (items.length) used[g] = 1;
            box.querySelector('[data-items]').textContent = '‘아직’: ' + items.map(function (n) { return NAMES[n]; }).join(', ');
        });
        $('rmScAll').hidden = r.no.length > 0;
        res.hidden = false;
        return Object.keys(used).join('');
    }
    function save(r) {
        if (!SAVE_URL || !$('rmScConsent').checked) return;
        var prev = 0;
        try { prev = Number(localStorage.getItem(SC_LAST) || 0); } catch (e) {}
        if (prev && Date.now() - prev < 60000) { msg.textContent = '방금 저장한 결과가 있어 이번 결과는 저장하지 않았습니다.'; return; }
        var body = new URLSearchParams();
        body.set('action', 'selfcheck');
        body.set('website', $('rmScHp').value || '');
        var s = '';
        for (var i = 1; i <= 10; i++) s += r.ans[i] || '-';
        body.set('sc', s);
        msg.textContent = '저장하는 중입니다…';
        fetch(SAVE_URL, { method: 'POST', body: body })
            .then(function (x) { return x.json(); })
            .then(function (o) {
                if (!o || o.result !== 'success') throw new Error('fail');
                try { localStorage.setItem(SC_LAST, String(Date.now())); } catch (e) {}
                msg.textContent = '체크 결과를 익명으로 저장했습니다.';
            })
            .catch(function () { msg.textContent = '저장하지 못했습니다. 결과는 그대로 보실 수 있습니다.'; });
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var r = read();
        if (r.missing.length) {
            msg.textContent = r.missing.join(', ') + '번 항목에 ‘예’ 또는 ‘아직’을 골라 주세요.';
            var first = form.querySelector('input[name="sc' + r.missing[0] + '"]');
            if (first) first.focus();
            return;
        }
        if (!$('rmScConsent').checked) {   // 2026-12-10 작가님: 동의해야 다음으로 넘어가고, 넘어가면 자동 저장
            msg.textContent = '저장 동의에 체크해 주세요.';
            $('rmScConsent').focus();
            return;
        }
        msg.textContent = '';
        last = { v: 1, id: Date.now().toString(36), t: today(), at: nowText(), ans: r.ans, no: r.no };
        try { localStorage.setItem(SC_KEY, JSON.stringify(last)); } catch (err) {}
        var h = histGet();
        h.unshift(last);
        histSet(h);
        renderHist();
        var groups = show(last);
        ga('roadmap_selfcheck', { not_yet: last.no.length, groups: groups || 'none' });
        save(last);
        try { res.focus({ preventScroll: true }); } catch (err) {}
        res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    form.addEventListener('change', function (e) {
        if (e.target && e.target.type === 'radio' && !res.hidden) { res.hidden = true; msg.textContent = '답을 바꾸셨습니다. ‘다음 할 일 보기’를 다시 눌러 주세요.'; }
    });
    // '다시 체크'·'새로 체크하기'는 화면의 답만 지운다(이전 결과는 목록의 '삭제'로 지운다)
    form.addEventListener('reset', function () {
        res.hidden = true; msg.textContent = ''; last = null;
        markViewing();
    });
    // 상담 신청: 체크 결과를 '상담 요청 내용'에 채운다(수출 가이드와 같은 egHandoff 방식, script.js가 읽자마자 지운다)
    $('rmScConsult').addEventListener('click', function () {
        if (!last) return;
        try {
            sessionStorage.setItem('egHandoff', summary(last));
            sessionStorage.setItem('egHandoffSrc', 'roadmap_check');
        } catch (e) {}
    });

    /* ---------- 이전 결과 목록 ---------- */
    function okEntry(o) { return !!(o && o.ans && typeof o.ans === 'object' && Array.isArray(o.no)); }
    function histGet() {
        try {
            var h = JSON.parse(localStorage.getItem(SC_HIST) || 'null');
            return Array.isArray(h) ? h.filter(okEntry) : [];
        } catch (e) { return []; }
    }
    function histSet(h) { try { localStorage.setItem(SC_HIST, JSON.stringify(h.slice(0, HIST_MAX))); } catch (e) {} }
    function fill(o) {
        form.reset();
        for (var i = 1; i <= 10; i++) {
            var inp = o.ans[i] && form.querySelector('input[name="sc' + i + '"][value="' + (o.ans[i] === 'y' ? 'y' : 'n') + '"]');
            if (inp) inp.checked = true;
        }
        last = o;
        show(o);
        markViewing();
    }
    function markViewing() {
        var ul = $('rmScHistList');
        if (!ul) return;
        Array.prototype.forEach.call(ul.children, function (li) {
            var on = !!(last && li.getAttribute('data-id') === last.id);
            li.classList.toggle('is-viewing', on);
        });
    }
    function renderHist() {
        var box = $('rmScHist'), ul = $('rmScHistList');
        if (!box || !ul) return;
        var h = histGet();
        ul.textContent = '';
        box.hidden = !h.length;
        $('rmScHistCnt').textContent = h.length ? '(' + h.length + '건)' : '';
        h.forEach(function (o, idx) {
            var li = document.createElement('li');
            li.setAttribute('data-id', o.id);
            var txt = document.createElement('span');
            txt.className = 'rm-sc-hist-t';
            var when = document.createElement('strong');
            when.textContent = String(o.at || o.t || '').slice(0, 16);
            txt.appendChild(when);
            txt.appendChild(document.createTextNode(' · ' + tally(o) + (o.no.length ? ' (‘아직’ ' + o.no.length + '개)' : '') + (idx === 0 ? ' · 최근(수출 가이드에 반영)' : '')));
            var view = document.createElement('button');
            view.type = 'button'; view.className = 'rm-sc-hist-btn'; view.textContent = '보기';
            view.addEventListener('click', function () {
                fill(o);
                ga('roadmap_selfcheck_hist', { act: 'view' });
                res.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            var del = document.createElement('button');
            del.type = 'button'; del.className = 'rm-sc-hist-btn is-del'; del.textContent = '삭제';
            var armed = null;
            del.addEventListener('click', function () {
                if (!armed) {   // 한 번 더 눌러야 지운다(앱 안 브라우저에서도 동작하도록 확인 창 대신)
                    del.textContent = '삭제 확인';
                    del.classList.add('is-armed');
                    armed = setTimeout(function () { armed = null; del.textContent = '삭제'; del.classList.remove('is-armed'); }, 4000);
                    return;
                }
                clearTimeout(armed);
                var rest = histGet().filter(function (x) { return x.id !== o.id; });
                histSet(rest);
                // 가장 최근 결과(수출 가이드 반영분)를 지웠으면 다음 결과로 바꾸고, 없으면 지운다
                var cur = null;
                try { cur = JSON.parse(localStorage.getItem(SC_KEY) || 'null'); } catch (e) {}
                if (!cur || !cur.id || cur.id === o.id) {
                    try {
                        if (rest.length) localStorage.setItem(SC_KEY, JSON.stringify(rest[0]));
                        else localStorage.removeItem(SC_KEY);
                    } catch (e) {}
                }
                if (last && last.id === o.id) form.reset();
                msg.textContent = '이전 결과 1건을 이 기기에서 삭제했습니다.';
                ga('roadmap_selfcheck_hist', { act: 'delete' });
                renderHist();
                markViewing();
            });
            li.appendChild(txt);
            var btns = document.createElement('span');
            btns.className = 'rm-sc-hist-btns';
            btns.appendChild(view); btns.appendChild(del);
            li.appendChild(btns);
            ul.appendChild(li);
        });
        markViewing();
    }
    var newBtn = $('rmScNew');
    if (newBtn) newBtn.addEventListener('click', function () {
        form.reset();
        ga('roadmap_selfcheck_hist', { act: 'new' });
        var first = form.querySelector('input[name="sc1"]');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
    });

    // 이 기기에 남은 지난 체크 결과를 되살린다(목록이 없던 예전 결과는 목록 첫 건으로 옮긴다)
    try {
        var old = JSON.parse(localStorage.getItem(SC_KEY) || 'null');
        var hist = histGet();
        if (okEntry(old) && !old.id) {
            old.id = 'm' + Date.now().toString(36);
            old.at = old.at || old.t;
            localStorage.setItem(SC_KEY, JSON.stringify(old));
            hist.unshift(old);
            histSet(hist);
        } else if (okEntry(old) && !hist.some(function (x) { return x.id === old.id; })) {
            hist.unshift(old);
            histSet(hist);
        }
        renderHist();
        if (okEntry(old)) fill(old);
    } catch (e) {}
})();
