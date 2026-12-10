// 수출 6단계 로드맵: 인쇄 버튼, 1단계 수출 역량 진단 체크리스트, GA 이벤트(개인정보 없음).
// roadmap_link_click: step(단계 번호, 수출 가이드 링크는 'guide', 체크리스트 결과 링크는 'sc')·target(주소). roadmap_print: 인쇄 버튼.
// roadmap_selfcheck: not_yet(‘아직’ 개수)·groups(a·b·c). 체크 결과는 이 기기 localStorage 'rmSelfCheck'에만 두고,
// 수출 가이드(export-guide.js)가 읽어 추천에 반영한다. 저장 동의(선택)를 체크하면 같은 웹 앱(action=selfcheck)의 'SelfCheck' 탭에 익명 저장한다.
(function () {
    'use strict';
    var SAVE_URL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';
    var SC_KEY = 'rmSelfCheck';
    var SC_LAST = 'rmSelfCheckLast';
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
    function summary(r) {
        var L = ['[1단계 수출 역량 진단 체크 결과] ' + r.t];
        L.push('아직: ' + (r.no.length ? r.no.map(function (n) { return n + '. ' + NAMES[n]; }).join(', ') : '없음(모두 예)'));
        var yes = [];
        for (var i = 1; i <= 10; i++) if (r.ans[i] === 'y') yes.push(i + '. ' + NAMES[i]);
        if (yes.length) L.push('예: ' + yes.join(', '));
        return L.join('\n');
    }
    function show(r) {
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
        last = { v: 1, t: today(), ans: r.ans, no: r.no };
        try { localStorage.setItem(SC_KEY, JSON.stringify(last)); } catch (err) {}
        var groups = show(last);
        ga('roadmap_selfcheck', { not_yet: last.no.length, groups: groups || 'none' });
        save(last);
        try { res.focus({ preventScroll: true }); } catch (err) {}
        res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    form.addEventListener('change', function (e) {
        if (e.target && e.target.type === 'radio' && !res.hidden) { res.hidden = true; msg.textContent = '답을 바꾸셨습니다. ‘다음 할 일 보기’를 다시 눌러 주세요.'; }
    });
    form.addEventListener('reset', function () {
        res.hidden = true; msg.textContent = ''; last = null;
        try { localStorage.removeItem(SC_KEY); } catch (e) {}
    });
    // 상담 신청: 체크 결과를 '상담 요청 내용'에 채운다(수출 가이드와 같은 egHandoff 방식, script.js가 읽자마자 지운다)
    $('rmScConsult').addEventListener('click', function () {
        if (!last) return;
        try {
            sessionStorage.setItem('egHandoff', summary(last));
            sessionStorage.setItem('egHandoffSrc', 'roadmap_check');
        } catch (e) {}
    });

    // 이 기기에 남은 지난 체크 결과를 되살린다
    try {
        var old = JSON.parse(localStorage.getItem(SC_KEY) || 'null');
        if (old && old.ans) {
            for (var i = 1; i <= 10; i++) {
                var inp = old.ans[i] && form.querySelector('input[name="sc' + i + '"][value="' + old.ans[i] + '"]');
                if (inp) inp.checked = true;
            }
            last = old;
            show(old);
        }
    } catch (e) {}
})();
