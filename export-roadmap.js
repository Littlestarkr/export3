// 수출 6단계 로드맵: 인쇄 버튼, 1단계 수출 역량 진단 체크리스트, GA 이벤트(개인정보 없음).
// roadmap_link_click: step(단계 번호, 수출 가이드 링크는 'guide', 체크리스트 결과 링크는 'sc')·target(주소). roadmap_print: 인쇄 버튼.
// roadmap_selfcheck: not_yet(‘아직’ 개수)·groups(a·b·c). 체크 결과는 이 기기 localStorage 'rmSelfCheck'에만 두고,
// 수출 가이드(export-guide.js)가 읽어 추천에 반영한다. 저장 동의(선택)를 체크하면 같은 웹 앱(action=selfcheck)의 'SelfCheck' 탭에 익명 저장한다.
(function () {
    'use strict';
    var SAVE_URL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';
    var SC_KEY = 'rmSelfCheck';
    var SC_REPORT = 'rmSelfCheckReport';
    var SC_LAST = 'rmSelfCheckLast';
    // 이전 결과 목록(2026-12-10 작가님: 홈 도구함 '수출역량 셀프체크'에서 이전 결과 보기·새로 체크·결과별 삭제).
    // 이 기기 localStorage 'rmSelfCheckHist'(최신순, 최대 10건). 'rmSelfCheck'는 늘 가장 최근 결과(수출 가이드가 읽는다).
    var SC_HIST = 'rmSelfCheckHist', HIST_MAX = 10;
    // 2026-12-12 다듬기: 초보·내수 기업 한 줄 체크용 10개 항목명 및 '아직' 항목별 도구·가이드·1:1 상담 안내
    var NAMES = ['', '제품·스펙 자료', '수출 견적 기준', 'HS코드 확인', '해외인증·규제 점검', '물류·수출신고',
        '판매·고객 응대', '시장·판매 채널', '제작·운영 자금', '대금·환리스크 대비', '우대·지원제도 확인'];
    var GROUP = { 1: 'a', 2: 'a', 6: 'a', 3: 'b', 4: 'b', 5: 'b', 7: 'b', 8: 'c', 9: 'c', 10: 'c' };
    var GUIDE = {
        1: {
            text: '제품 사양·소개자료 초안부터 가볍게 잡아 보세요. 온라인으로 판다면 판매 페이지용 사진·상세 설명도 함께 준비합니다. 영문 홍보물 제작은 KOTRA AI무역지원센터를 활용할 수 있고, 품목별 핵심 기재 사항은 1:1 상담에서 짚어드립니다.',
            links: [
                { t: '수출서류 작성기', u: 'doc-builder.html' },
                { t: 'AI무역지원센터', u: 'global-expansion.html#k-aitc' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        2: {
            text: '원가·물류비를 조건별로 나눠 보는 것이 중요합니다. 수출 단가 계산기로 기준을 잡아 보시고, 온라인 판매라면 플랫폼 수수료·배송비·현지 관세가 판매가에 들어갔는지 확인하세요. 견적·서류 구성은 수출서류 작성기·1:1 상담으로 이어가세요.',
            links: [
                { t: '수출 단가 계산기', u: 'export-tools.html#calc' },
                { t: '수출서류 작성기', u: 'doc-builder.html' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        3: {
            text: '품목번호는 인증·관세·지원사업의 출발점입니다. HS코드 길잡이에서 먼저 찾아보시고, 최종 판정이 필요하면 관세사 검토 및 1:1 상담을 활용하세요.',
            links: [
                { t: '무역통계·HS코드 길잡이', u: 'https://www.littlestar.co.kr/lawsearch/trade/', ext: true },
                { t: '관세사 확인 안내', u: '#ask-expert' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        4: {
            text: '선적 전 필수 인증·라벨·위생 요건을 먼저 확인해야 안전합니다. 해외인증 조회 가이드와 수출 가이드에서 품목·시장별 체크포인트를 살펴보세요.',
            links: [
                { t: '해외인증 조회 가이드', u: 'cert-guide.html' },
                { t: '수출 가이드', u: 'export-guide.html' }
            ]
        },
        5: {
            text: '배송 방법과 수출신고 방법부터 정해 두세요. 우체국·특송으로 보내며 목록통관만 하면 수출실적이 남지 않아 정책자금·지원사업 신청 때 불리할 수 있으니, 소액은 간이수출신고로 신고 기록을 남기세요. 신고 전에는 전략물자 해당 여부도 확인합니다.',
            links: [
                { t: '물류·통관·결제', u: 'global-expansion.html#c-logi' },
                { t: 'B2C 수출실적 인정받기', u: 'global-expansion.html#c-perf' },
                { t: '통관·FTA·수출통제', u: 'global-expansion.html#customs' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        6: {
            text: '대금 받을 계좌와 담당자를 정하고, 바이어·고객 문의에 누가 언제 답할지, 클레임·반품은 어떤 기준으로 처리할지 미리 적어 두세요. B2C나 자체 브랜드로 판다면 진출국 상표 선점 여부도 확인합니다.',
            links: [
                { t: '영문 바이어 메일', u: 'export-tools.html#mail' },
                { t: '외화 계좌 등 준비 순서', u: '#must' },
                { t: '무역클레임 대응 가이드', u: 'trade-claim.html' },
                { t: '지재권·수출애로 상담', u: 'global-expansion.html#ip-help' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        7: {
            text: '첫 단추는 타깃 시장과 거래 방식(직접·간접·B2B·B2C)을 좁히는 것입니다. 무역통계로 우리 품목의 수입 상위국을 보고 경쟁 제품을 살펴 후보국을 2~3곳으로 줄인 뒤, 수출 가이드와 글로벌 진출 안내에서 진입 경로와 지원사업을 찾아보세요.',
            links: [
                { t: '무역통계·HS코드 길잡이', u: 'https://www.littlestar.co.kr/lawsearch/trade/', ext: true },
                { t: '해외시장조사', u: 'global-expansion.html#k-market' },
                { t: 'B2C 판매 준비 점검표', u: 'global-expansion.html#c-quick' },
                { t: '수출 가이드', u: 'export-guide.html' },
                { t: '글로벌 진출 안내', u: 'global-expansion.html' }
            ]
        },
        8: {
            text: '자체자금 외에 정책자금·보증·지원사업 연계 여지를 함께 따져볼 수 있습니다. 정책자금·수출금융을 둘러보시고, 자금 구조 설계는 1:1 상담으로 연결하세요.',
            links: [
                { t: '정책자금·수출금융', u: 'policy-finance.html' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        9: {
            text: '대금 미회수나 환율 변동은 미리 대비할수록 비용과 부담이 줄어듭니다. 무역보험·수출 안전망에서 단기수출보험·신용조사·환변동을 확인해 보세요. 바이어를 사칭해 입금 계좌를 바꿔 달라는 메일(무역사기)은 대금을 통째로 잃는 사고로 이어질 수 있으니, 계좌 변경 요청은 이미 알고 있는 연락처로 다시 확인하세요.',
            links: [
                { t: '무역보험·수출 안전망', u: 'trade-insurance.html' },
                { t: '무역사기 주의', u: 'export-docs.html#fraud' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        },
        10: {
            text: '기업 속성과 실적·업종에 따라 유리한 트랙과 우대 조건이 달라집니다. 수출 가이드에서 맞춤 제도를 확인하시고, 적용 가능 여부는 1:1 상담에서 점검하세요.',
            links: [
                { t: '수출 가이드', u: 'export-guide.html' },
                { t: '금융 우대조건', u: 'policy-finance.html#preferential-conditions' },
                { t: '1:1 상담', u: 'index.html#contact', consult: true }
            ]
        }
    };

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
    var res = $('rmScResult'), msg = $('rmScMsg'), itemsBox = $('rmScItems');
    var last = null;   // { t, ans: {1:'y'|'n'} , no: [..] }

    function clearMissing() {
        Array.prototype.forEach.call(form.querySelectorAll('li[data-sc].is-missing'), function (li) {
            li.classList.remove('is-missing');
        });
    }
    function read() {
        var ans = {}, no = [], missing = [];
        for (var i = 1; i <= 10; i++) {
            var c = form.querySelector('input[name="sc' + i + '"]:checked');
            if (!c) { missing.push(i); continue; }
            ans[i] = c.value;   // y 예 · n 아직 (2026-12-17 작가님: '해당 없음' 보기 삭제)
            if (c.value === 'n') no.push(i);
        }
        return { ans: ans, no: no, missing: missing };
    }
    // 셀프체크 결과 취합(2026-12-10 작가님): '예'로 답한 수 / 전체 문항 수. 등급·가중치 없음
    function yesCount(r) { var n = 0; for (var i = 1; i <= 10; i++) if (r.ans[i] === 'y') n++; return n; }
    function tally(r) { return '‘예’ ' + yesCount(r) + ' / 전체 10문항'; }
    function summary(r, focusItem) {
        var yes = [];
        for (var i = 1; i <= 10; i++) if (r.ans[i] === 'y') yes.push(i + '번');
        var L = [
            '[1단계 수출 역량 체크(10문항) 요약] (' + (r.t || today()) + ' · ' + tally(r) + ')',
            '- 예(준비됨): ' + (yes.length ? yes.join(', ') : '없음'),
            '- 아직(확인 필요): ' + (r.no.length ? r.no.map(function (n) { return n + '번(' + NAMES[n] + ')'; }).join(', ') : '없음(모두 예)')
        ];
        if (focusItem && NAMES[focusItem]) {
            L.push('- 우선 문의 항목: ' + focusItem + '번(' + NAMES[focusItem] + ')');
        }
        L.push('* 점수를 매기지 않은 간편 체크 결과이며, 상세 조건은 상담 시 함께 확인 예정');
        return L.join('\n');
    }
    function buildScReport(r, focusItem) {
        if (!r || !r.ans) return null;
        var items = [];
        for (var i = 1; i <= 10; i++) {
            var val = r.ans[i] === 'y' ? 'y' : 'n';
            items.push({
                n: i,
                name: NAMES[i] || '',
                val: val,
                guide: (val === 'n' && GUIDE[i]) ? GUIDE[i].text : ''
            });
        }
        return {
            v: '1',
            t: r.t || today(),
            at: r.at || '',
            yesCount: yesCount(r),
            total: 10,
            tally: tally(r),
            no: Array.isArray(r.no) ? r.no.slice() : [],
            focus: (focusItem && NAMES[focusItem]) ? { n: focusItem, name: NAMES[focusItem] } : null,
            items: items,
            summary: summary(r, focusItem)
        };
    }
    function saveScReport(r, focusItem) {
        try {
            var rep = buildScReport(r, focusItem);
            if (rep) localStorage.setItem(SC_REPORT, JSON.stringify(rep));
            else localStorage.removeItem(SC_REPORT);
        } catch (e) {}
    }
    function handoff(focusItem) {
        if (!last) return;
        try {
            var rep = buildScReport(last, focusItem);
            sessionStorage.setItem('egHandoff', summary(last, focusItem));
            sessionStorage.setItem('egHandoffSrc', 'roadmap_check');
            if (rep) {
                var json = JSON.stringify(rep);
                sessionStorage.setItem('rmScReport', json);
                localStorage.setItem(SC_REPORT, json);
            }
        } catch (e) {}
    }
    function renderItems(no) {
        if (!itemsBox) return;
        itemsBox.textContent = '';
        itemsBox.hidden = !no.length;
        itemsBox.classList.toggle('is-single', no.length === 1);
        no.forEach(function (n) {
            var g = GUIDE[n];
            if (!g) return;
            var card = document.createElement('article');
            card.className = 'rm-sc-item';

            var head = document.createElement('p');
            head.className = 'rm-sc-item-h';
            var num = document.createElement('span');
            num.className = 'rm-sc-item-num';
            num.textContent = String(n);
            var title = document.createElement('strong');
            title.textContent = NAMES[n];
            var tag = document.createElement('span');
            tag.className = 'rm-sc-item-tag';
            tag.textContent = '아직';
            head.appendChild(num);
            head.appendChild(title);
            head.appendChild(tag);
            card.appendChild(head);

            var desc = document.createElement('p');
            desc.className = 'rm-sc-item-desc';
            desc.textContent = g.text;
            card.appendChild(desc);

            var row = document.createElement('div');
            row.className = 'rm-sc-links';
            g.links.forEach(function (lk) {
                var a = document.createElement('a');
                a.href = lk.u;
                a.className = lk.consult ? 'rm-sc-link is-consult' : 'rm-sc-link';
                a.setAttribute('data-rm', 'sc');
                if (lk.consult) a.setAttribute('data-sc-consult', String(n));
                if (lk.ext) {
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                }
                a.appendChild(document.createTextNode(lk.t));
                if (lk.ext) {
                    a.appendChild(document.createTextNode(' '));
                    var ic = document.createElement('i');
                    ic.className = 'fa-solid fa-arrow-up-right-from-square pf-ext';
                    ic.setAttribute('aria-hidden', 'true');
                    a.appendChild(ic);
                }
                row.appendChild(a);
            });
            card.appendChild(row);
            itemsBox.appendChild(card);
        });
    }
    function show(r) {
        $('rmScTally').textContent = tally(r);
        $('rmScSum').textContent = r.no.length
            ? '‘아직’ ' + r.no.length + '개 항목만 골라 관련 도구·가이드·1:1 상담을 정리했습니다.'
            : '10개 문항 모두 ‘예’입니다.';
        var used = {};
        r.no.forEach(function (n) { if (GROUP[n]) used[GROUP[n]] = 1; });
        renderItems(r.no);
        $('rmScAll').hidden = r.no.length > 0;
        res.hidden = false;
        return Object.keys(used).join('');
    }
    function save(r) {
        if (!SAVE_URL || !$('rmScConsent').checked) return;   // 저장은 동의한 경우에만(결과 보기는 동의와 무관)
        var prev = 0;
        try { prev = Number(localStorage.getItem(SC_LAST) || 0); } catch (e) {}
        if (prev && Date.now() - prev < 60000) { msg.textContent = '방금 저장한 결과가 있어 이번 결과는 저장하지 않았습니다.'; return; }
        var body = new URLSearchParams();
        body.set('action', 'selfcheck');
        body.set('website', $('rmScHp').value || '');
        var s = '';
        // 시트 SelfCheck 탭 응답 칸: y/n (예전 '해당 없음' 결과가 남아 있으면 '-')
        for (var i = 1; i <= 10; i++) s += (r.ans[i] === 'y' || r.ans[i] === 'n') ? r.ans[i] : '-';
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
        clearMissing();
        var r = read();
        if (r.missing.length) {
            r.missing.forEach(function (n) {
                var li = form.querySelector('li[data-sc="' + n + '"]');
                if (li) li.classList.add('is-missing');
            });
            msg.textContent = r.missing.join(', ') + '번 항목에 ‘예’ 또는 ‘아직’을 골라 주세요.';
            var first = form.querySelector('input[name="sc' + r.missing[0] + '"]');
            if (first) first.focus();
            return;
        }
        // 2026-12-15 작가님: 결과는 동의 없이 보이고, 저장 동의(선택)를 체크한 경우에만 시트에 저장(save)
        msg.textContent = '';
        last = { v: 1, id: Date.now().toString(36), t: today(), at: nowText(), ans: r.ans, no: r.no };
        try { localStorage.setItem(SC_KEY, JSON.stringify(last)); } catch (err) {}
        saveScReport(last);
        var h = histGet();
        h.unshift(last);
        histSet(h);
        renderHist();
        var groups = show(last);
        ga('roadmap_selfcheck', { not_yet: last.no.length, groups: groups || 'none', items: last.no.join(',') || 'none' });
        save(last);
        try { res.focus({ preventScroll: true }); } catch (err) {}
        res.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    form.addEventListener('change', function (e) {
        if (e.target && e.target.type === 'radio') {
            var li = e.target.closest ? e.target.closest('li[data-sc]') : null;
            if (li) li.classList.remove('is-missing');
            if (!res.hidden) { res.hidden = true; msg.textContent = '답을 바꾸셨습니다. ‘다음 할 일 보기’를 다시 눌러 주세요.'; }
        }
    });
    // '다시 체크'·'새로 체크하기'는 화면의 답만 지운다(이전 결과는 목록의 '삭제'로 지운다)
    form.addEventListener('reset', function () {
        clearMissing();
        res.hidden = true; msg.textContent = ''; last = null;
        markViewing();
    });
    // 상담 신청: 체크 결과를 '상담 요청 내용'에 채운다(수출 가이드와 같은 egHandoff 방식, script.js가 읽자마자 지운다)
    $('rmScConsult').addEventListener('click', function () { handoff(); });
    if (itemsBox) {
        itemsBox.addEventListener('click', function (e) {
            var a = e.target.closest ? e.target.closest('a[data-sc-consult]') : null;
            if (!a) return;
            handoff(Number(a.getAttribute('data-sc-consult')) || 0);
        });
    }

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
        saveScReport(o);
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
                        if (rest.length) {
                            localStorage.setItem(SC_KEY, JSON.stringify(rest[0]));
                            saveScReport(rest[0]);
                        } else {
                            localStorage.removeItem(SC_KEY);
                            localStorage.removeItem(SC_REPORT);
                        }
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
