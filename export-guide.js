/* =========================================
   수출 가이드 (export-guide.html)
   - 질문·링크·점수 데이터는 export-guide-map.js(window.EG_MAP)
   - 규칙 기반, 브라우저 안에서 계산한다. 이름·연락처는 받지 않는다.
   - GUIDE_URL(Apps Script 웹 앱 주소)을 넣고, 방문자가 '저장 동의'를 체크한 경우에만
     고른 답(코드값)을 구글 시트에 익명으로 보낸다. 웹은 시트를 읽지 않는다(쓰기 전용).
   - 저장한 결과는 이 기기(localStorage 'egHistory')에서만 '내 이전 결과'로 다시 볼 수 있다.
   ========================================= */
(function () {
    'use strict';

    // 배포 후 export-guide-apps-script.gs 의 웹 앱 URL(…/exec)을 넣는다. 비어 있으면 저장 없이 결과만 보여 준다.
    var GUIDE_URL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';

    var M = window.EG_MAP;
    var ITEM_ALIAS = M.itemAlias || {};
    if (!M) return;
    var root = document.getElementById('egApp');
    if (!root) return;

    var KAKAO = 'https://open.kakao.com/o/sYyKojDh';
    var SITE_ORIGIN = 'https://www.littlestar.co.kr/';
    var HIST_KEY = 'egHistory';
    var NOW_KEY = 'egNow';   // 이 탭에서 마지막으로 본 결과(뒤로가기 복원용, sessionStorage)
    var LAST_KEY = 'egLast';
    var HAND_KEY = 'egHandoff';
    var REPORT_KEY = 'egReport'; // 상담 신청 시 메일 첨부용 전체 추천 결과(sessionStorage)
    var LAST_REPORT_KEY = 'egLastReport'; // 90일 실행계획 경유 상담 신청 시에도 함께 첨부하기 위한 최신 결과(localStorage)
    var HIST_MAX = 20;

    var a = {};          // 답
    var step = 0;        // 보이는 질문 중 현재 위치
    var moreViewed = false; // Q6 '다른 어려움 더 보기'를 한 번이라도 펼쳐 보았는지 여부
    var started = false;
    var saved = null;    // { id } 저장 성공 시
    var lastSummary = '';
    var lastReport = null;
    var TOP_SUM_MAX = 6; // 핵심 요약 보기에서 보여 줄 '먼저 볼 곳' 카드 수
    var viewMode = 'summary'; // 'summary' (핵심 요약) | 'full' (전체 상세)
    var curCtx = null;   // 최근 추천 계산 컨텍스트(지역신보 맞춤 매칭용)
    var PRESET_ISSUES = { fund: ['fund'] };
    var urlPreset = (function () {
        try {
            var p = new URLSearchParams(window.location.search).get('preset') || '';
            return PRESET_ISSUES[p] ? p : '';
        } catch (e) { return ''; }
    })();

    // 로드맵 1단계 수출 역량 진단 체크리스트(2026-12-10) 결과: 이 기기 localStorage 'rmSelfCheck'. a.sc = '아직' 번호 배열, a.scT = 체크한 날
    function scStored() {
        var SC = M.selfCheck;
        if (!SC) return null;
        try {
            var o = JSON.parse(localStorage.getItem(SC.key) || 'null');
            if (!o || !o.ans) return null;
            var no = arr(o.no).map(Number).filter(function (n) { return n >= 1 && n <= 10; });
            return { no: no, t: String(o.t || '').slice(0, 10) };
        } catch (e) { return null; }
    }
    function scNo() { return Array.isArray(a.sc) ? a.sc : []; }
    function scLine() {
        if (!Array.isArray(a.sc)) return '';
        var N = M.selfCheck.names;
        return '1단계 수출 역량 진단 체크' + (a.scT ? '(' + a.scT + ')' : '') + ' 아직: ' +
            (a.sc.length ? a.sc.map(function (n) { return N[n]; }).join(', ') : '없음(모두 예)');
    }

    function absUrl(u) {
        u = String(u || '').trim();
        if (!u) return '';
        if (/^https?:\/\//i.test(u)) return u;
        return SITE_ORIGIN + u.replace(/^\/+/, '');
    }

    var $ = function (id) { return document.getElementById(id); };
    var vStart = $('egStart'), vQ = $('egQ'), vRes = $('egResult');

    function ga(name, params) {
        try { if (typeof gtag === 'function') gtag('event', name, params || {}); } catch (e) {}
    }
    function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
    function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }
    function arr(v) { return Array.isArray(v) ? v : []; }
    // Q3 품목은 2026-11-22에 복수 선택으로 바뀌었다. 이전 결과(문자열 한 개)도 읽는다.
    // 2026-11-30 품목 10개로 세분화: 옛 결과의 consumer·industrial은 새 두 코드로 펼쳐 읽는다.
    function items(o) {
        var v = (o || a).q3;
        v = typeof v === 'string' ? (v ? [v] : []) : arr(v);
        var out = [];
        v.forEach(function (c) {
            (ITEM_ALIAS[c] || [c]).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
        });
        return out;
    }
    // '기타'에 적은 글(Q6·Q2). 화면에는 textContent·value 로만 넣는다(HTML로 넣지 않음)
    function etcValue() { return String(a.q6etc || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 100); }
    function q2EtcValue() { return String(a.q2etc || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 100); }
    // 옛 묶음 코드(consumer·industrial)를 묻는 추천 규칙은 새 두 코드 중 하나라도 골랐으면 그대로 걸린다(추천이 줄지 않게).
    function hasItem(v) {
        var it = items();
        return (ITEM_ALIAS[v] || [v]).some(function (x) { return it.indexOf(x) >= 0; });
    }
    // Q8은 2026-11-22에 복수 선택으로 바뀌었다. 이전 결과(문자열 한 개, 옛 'tool' 코드)도 읽는다.
    function needList(a) {
        var v = typeof a.q8 === 'string' ? (a.q8 ? [a.q8] : []) : arr(a.q8);
        var out = [];
        v.forEach(function (c) { if (c === 'tool') c = 'info'; if (out.indexOf(c) < 0) out.push(c); });
        return out;
    }
    // Q2(창업 연차·기업 규모)는 복수 선택. 예전 기록(문자열)도 읽는다.
    function has2(v) { return (Array.isArray(a.q2) ? a.q2 : (a.q2 ? [a.q2] : [])).indexOf(v) >= 0; }
    function stageIdx(v) {
        for (var i = 0; i < M.stages.length; i++) if (M.stages[i].v === v) return i;
        return 0;
    }
    function revObj(v) {
        var list = M.revenues || [];
        for (var i = 0; i < list.length; i++) if (list[i].v === v) return list[i];
        return null;
    }
    function revIdx(v) {
        var rv = revObj(v);
        return rv ? (rv.tier || 0) : 0;
    }
    function regionObj(v) {
        var list = M.regions || [];
        var code = v !== undefined ? v : a.q2reg;
        for (var i = 0; i < list.length; i++) if (list[i].v === code) return list[i];
        return null;
    }
    function qById(id) {
        for (var i = 0; i < M.questions.length; i++) {
            if (M.questions[i].id === id) return M.questions[i];
            if (M.questions[i].extraOne && M.questions[i].extraOne.id === id) return M.questions[i].extraOne;
            if (M.questions[i].followOne && M.questions[i].followOne.id === id) return M.questions[i].followOne;
        }
        return null;
    }
    function label(qid, v) {
        var q = qById(qid);
        if (!q) return v;
        for (var i = 0; i < q.options.length; i++) if (q.options[i].v === v) return q.options[i].label;
        return v;
    }
    // 진행 거래 계약금액(Q1 보조 질문의 꼬리 질문): 협상·첫 주문일 때만 의미가 있다
    function dealObj() {
        if (!(a.q1b === 'nego' || a.q1b === 'order')) return null;
        var list = M.deals || [];
        for (var i = 0; i < list.length; i++) if (list[i].v === a.q1c) return list[i];
        return null;
    }
    function followOn(q) { return !!(q.followOne && q.followOne.when(a)); }
    // 진행 거래(q1b) 짧은 이름: 실적 있음이면 '첫 주문' 대신 '새 주문'
    function q1bShort() {
        if (!a.q1b) return '';
        if (a.q1 !== 's0') return ({ prep: '진행 중 새 거래 없음', nego: '협상·샘플 진행 중', order: '새 주문 받음' })[a.q1b] || '';
        return M.short.q1b[a.q1b] || '';
    }
    var NO_EXPORT_SKIP_QS = ['q1b', 'q4', 'q5', 'q7']; // 2번, 5번, 6번, 8번 문항
    function isNoExport() { return !!a.noExport; }
    var NO_EXPORT_Q6 = ['fund', 'support', 'esg', 'trouble']; // 내수 전용일 때 Q6에 남기는 보기(나머지 수출 애로는 숨김, '기타'는 따로)
    function dealFundOn() { return !isNoExport() && !!(M.dealFund && M.dealFund.when(a)); }
    function isPlan() { return a.q1 === 's0' && a.q1b === 'prep'; }
    function canUnknownPay() { return a.q1 === 's0' || a.q1b === 'prep' || a.q1b === 'nego'; }
    function mainCount() {
        return M.questions.filter(function (q) {
            if (q.sub || q.retired) return false;
            if (isNoExport() && NO_EXPORT_SKIP_QS.indexOf(q.id) >= 0) return false;
            return true;
        }).length;
    }
    function visible() {
        return M.questions.filter(function (q) {
            if (q.retired) return false;
            if (isNoExport() && NO_EXPORT_SKIP_QS.indexOf(q.id) >= 0) return false;
            return !q.when || q.when(a);
        });
    }
    // 시작 화면·제목의 '현황 N가지'를 실제 질문 수로 맞춘다(HTML 숫자는 JS가 꺼졌을 때·검색 설명용)
    [].forEach.call(document.querySelectorAll('[data-eg-count]'), function (n) { n.textContent = mainCount(); });
    function show(view) {
        [vStart, vQ, vRes].forEach(function (v) { v.hidden = v !== view; });
        // 질문에 답하는 동안에는 떠 있는 '이전 화면'·'홈' 단추(back-nav.js)를 숨긴다. 휴대폰에서 보기 단추 위에 겹쳐
        // 화면을 넘기다 잘못 눌리거나 질문의 '이전'으로 착각해 홈으로 나가 버리던 문제(2026-11-24)
        document.body.classList.toggle('eg-asking', view === vQ);
        document.body.classList.toggle('eg-res-open', view === vRes);
        var sbar = $('egStickyBar');
        if (sbar && view !== vRes) { sbar.hidden = true; sbar.classList.remove('is-show'); }
    }
    /* ---------- 휴대폰 뒤로가기로 이전 질문 가기(2026-12-01) ----------
       질문을 넘길 때마다 history 항목을 하나씩 쌓아, 뒤로가기를 누르면 페이지를 떠나지 않고 이전 질문으로 간다
       (고른 답은 그대로). 항목 state: { eg: 'start'|'q'|'res', rid: 이번 답하기의 표시, step, egDepth: 이 페이지
       첫 항목에서 몇 칸 위인지, egBase: 시작 화면 항목의 egDepth }. back-nav.js의 '이전 화면'은 egDepth를 보고
       이 페이지에 쌓인 항목을 건너뛰어 예전처럼 직전 페이지로 간다. */
    var rid = '';        // 이번 답하기(시작하기~결과) 표시. 다른 회차의 항목은 뒤로가기 때 건너뛴다
    var baseDepth = 0;   // 시작 화면 항목의 egDepth
    function newRid() { return String(Date.now()) + Math.random().toString(36).slice(2, 6); }
    function hs() { var s = null; try { s = history.state; } catch (e) {} return s && s.eg ? s : null; }
    function curDepth() { var s = hs(); return s && typeof s.egDepth === 'number' ? s.egDepth : 0; }
    function hState(view, depth, extra) {
        var o = { eg: view, rid: rid, step: step, egDepth: depth, egBase: baseDepth };
        if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
        return o;
    }
    function hPush(view, extra) { try { history.pushState(hState(view, curDepth() + 1, extra), ''); } catch (e) {} }
    function hReplace(view, extra) { try { history.replaceState(hState(view, curDepth(), extra), ''); } catch (e) {} }
    function scrollToApp(instant) {
        var reduce = instant || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        var top = Math.max(0, root.getBoundingClientRect().top + window.pageYOffset - (window.innerWidth > 768 ? 90 : 10));
        if (window.pageYOffset > top || top - window.pageYOffset > 40) {
            if (reduce) {
                try { window.scrollTo({ top: top, behavior: 'instant' }); } catch (e) { window.scrollTo(0, top); }
            } else {
                window.scrollTo({ top: top, behavior: 'smooth' });
            }
        }
    }

    /* ---------- 시작 화면 ---------- */
    function syncNoExportUI() {
        var cb = $('egNoExport'), box = $('egNoExportBox');
        var noExp = !!(cb && cb.checked);
        if (box) box.classList.toggle('is-on', noExp);
        var scs = scStored();
        var scNote = $('egScNote');
        if (scNote) {
            scNote.hidden = noExp || !scs;
            if ($('egScInvite')) $('egScInvite').hidden = noExp || !!scs;   // 체크한 기기는 '다시 체크' 안내가 대신 나온다
            if (scs) $('egScNoteText').textContent = '체크 결과 ‘예’ ' + (10 - scs.no.length) + ' / 전체 10문항' + (scs.no.length ? ' (‘아직’ ' + scs.no.length + '개)' : '') + (scs.t ? ' · ' + scs.t + ' 체크' : '') + '. 아래 ‘시작하기’를 누르면 이 결과가 추천에 함께 반영됩니다.';
        }
        var wantNote = $('egPlanWant');
        if (wantNote) {
            var w = false;
            try { w = sessionStorage.getItem('xpWant') === '1'; } catch (e) {}
            wantNote.hidden = noExp || !w;
        }
        var cnt = M.questions.filter(function (q) {
            if (q.sub || q.retired) return false;
            if (noExp && NO_EXPORT_SKIP_QS.indexOf(q.id) >= 0) return false;
            return true;
        }).length;
        [].forEach.call(document.querySelectorAll('[data-eg-count]'), function (n) { n.textContent = cnt; });
    }
    function renderStart() {
        show(vStart);
        var consentBox = $('egConsentBox');
        consentBox.hidden = !GUIDE_URL;
        syncNoExportUI();
        var presetNote = $('egPresetNote');
        if (presetNote) presetNote.hidden = !urlPreset;
        var hist = arr(lsGet(HIST_KEY));
        var box = $('egHistory');
        var list = $('egHistoryList');
        list.textContent = '';
        box.hidden = !hist.length;
        hist.forEach(function (h, idx) {
            var li = el('li', 'eg-hist-row');
            var b = el('button', 'eg-hist-item');
            b.type = 'button';
            var st = M.stages[stageIdx(h.a && h.a.q1)];
            var rv = revObj(h.a && h.a.q1r);
            var rg = regionObj(h.a && h.a.q2reg);
            var prefix = h.client ? '[' + h.client + '] ' : '';
            b.textContent = prefix + (h.t || '') + ' · ' + h.id + ' · 수출 ' + st.short + (rv ? ' · 매출 ' + rv.short : '') + (rg ? ' · ' + rg.short : '');
            b.addEventListener('click', function () {
                a = JSON.parse(JSON.stringify(h.a || {}));
                a.q3 = items(a);
                saved = { id: h.id, fromHistory: true, client: h.client || '', memo: h.memo || '' };
                if ($('egClientName')) $('egClientName').value = h.client || '';
                if ($('egClientMemo')) $('egClientMemo').value = h.memo || '';
                rid = newRid();
                hPush('res', { fh: true });
                renderResult(true);
            });
            var del = el('button', 'eg-hist-del', '삭제');
            del.type = 'button';
            del.setAttribute('aria-label', '이 저장 결과 삭제');
            del.addEventListener('click', function () {
                var cur = arr(lsGet(HIST_KEY));
                cur.splice(idx, 1);
                lsSet(HIST_KEY, cur);
                renderStart();
            });
            li.appendChild(b);
            li.appendChild(del);
            list.appendChild(li);
        });
    }

    if ($('egScClear')) $('egScClear').addEventListener('click', function () {
        try { localStorage.removeItem(M.selfCheck.key); localStorage.removeItem('rmSelfCheckReport'); } catch (e) {}
        $('egScNote').hidden = true;
        if ($('egScInvite')) $('egScInvite').hidden = false;
    });
    if ($('egPresetClear')) $('egPresetClear').addEventListener('click', function () {
        urlPreset = '';
        if ($('egPresetNote')) $('egPresetNote').hidden = true;
        try {
            var u = new URL(window.location.href);
            u.searchParams.delete('preset');
            history.replaceState(history.state, '', u.pathname + u.search + u.hash);
        } catch (e) {}
    });
    $('egClearHist').addEventListener('click', function () {
        try { localStorage.removeItem(HIST_KEY); localStorage.removeItem(LAST_REPORT_KEY); } catch (e) {}
        renderStart();
    });
    if ($('egNoExport')) $('egNoExport').addEventListener('change', syncNoExportUI);
    $('egBegin').addEventListener('click', function () {
        if ($('egAiText')) { $('egAiText').value = ''; $('egAiMsg').textContent = ''; $('egAiPreview').open = false; }
        a = {}; step = 0; moreViewed = false; saved = null; viewMode = 'summary'; nowClear();
        var noExp = !!($('egNoExport') && $('egNoExport').checked);
        if (noExp) {
            a.noExport = true;
            a.q1 = 's0';
        } else {
            var scs = scStored();
            if (scs) { a.sc = scs.no; a.scT = scs.t; }
        }
        if ($('egClientName')) $('egClientName').value = '';
        if ($('egClientMemo')) $('egClientMemo').value = '';
        if (!started) { started = true; ga('guide_start'); }
        rid = newRid(); baseDepth = curDepth();
        hReplace('start');
        hPush('q');
        renderQ();
        scrollToApp();
    });

    /* ---------- 질문 화면 ---------- */
    function renderQ() {
        show(vQ);
        var qs = visible();
        if (step >= qs.length) { finish(); return; }
        var q = qs[step];
        // 기본값(작가님 2026-11-22: Q7은 외상거래 미리 선택). 처음 볼 때만 넣고, 사용자가 바꾼 값(빈 선택 포함)은 그대로 둔다.
        if (q.def && a[q.id] === undefined) a[q.id] = q.def.slice();
        if (q.id === 'q6' && urlPreset && PRESET_ISSUES[urlPreset] && a.q6 === undefined) {
            a.q6 = PRESET_ISSUES[urlPreset].slice();
        }
        // 진행 표시는 본 질문(보충 질문 sub 제외)만 센다: 시작 화면의 '현황 N가지'와 같은 숫자
        var total = mainCount();
        var num = qs.slice(0, step + 1).filter(function (x) { return !x.sub; }).length;
        $('egStep').textContent = num + ' / ' + total + (q.sub ? ' · 보충 질문' : '');
        $('egBar').value = num;
        $('egBar').max = total;
        var title = $('egTitle');
        title.textContent = (q.id === 'q7' && isPlan() && q.titlePlan) ? q.titlePlan : q.title;
        var help = q.help || '';
        if (q.id === 'q6') help = (M.issueHelp[a.q1] || '') + ' ' + help;
        var helpEl = $('egHelp');
        helpEl.textContent = help;
        // '전체 선택'(2026-11-22 작가님, Q6만): 안내문 끝의 체크 상자. 접힌 보기까지 모두 고르고, 하나라도 풀면 체크가 풀린다
        if (q.selectAll) {
            var lab = el('label', 'eg-all');
            var cb = el('input');
            cb.type = 'checkbox';
            cb.id = 'egAll';
            cb.addEventListener('change', function () {
                var keepEtc = arr(a[q.id]).indexOf('etc') >= 0;
                a[q.id] = cb.checked ? allVals(q) : [];
                if (keepEtc) a[q.id].push('etc');
                if (cb.checked) {
                    moreViewed = true;
                    $('egMore').open = true;
                    $('egMore').classList.remove('is-warn-open');
                    if ($('egMoreWarn')) $('egMoreWarn').hidden = true;
                }
                $('egMsg').textContent = '';
                refreshOpts(q);
                updateNext(q);
            });
            lab.appendChild(cb);
            lab.appendChild(document.createTextNode(' 전체 선택'));
            helpEl.appendChild(document.createTextNode(' '));
            helpEl.appendChild(lab);
        }
        $('egMsg').textContent = '';

        var opts = q.options.slice();
        if (q.id === 'q1b' && a.q1 !== 's0') opts = opts.map(function (o) { return o.labelExp ? { v: o.v, label: o.labelExp } : o; });
        opts = opts.filter(function (o) { return !o.retired; });
        if (q.id === 'q7') {
            opts = opts.filter(function (o) {
                if (o.planOrNegoOnly) return canUnknownPay();
                if (o.planOnly) return isPlan();
                return true;
            });
        }
        var more = [];
        if (q.id === 'q6') {
            var order = (M.issueOrder[a.q1] || M.issueOrder.s0).slice();
            if (urlPreset && PRESET_ISSUES[urlPreset]) {
                PRESET_ISSUES[urlPreset].forEach(function (k) {
                    var idx = order.indexOf(k);
                    if (idx >= 0) order.splice(idx, 1);
                    order.unshift(k);
                });
            }
            var first = order.map(function (k) { return { v: k, label: M.issues[k] }; });
            more = opts.filter(function (o) { return order.indexOf(o.v) < 0 && o.v !== 'etc'; });
            // 2026-11-24 작가님: '기타'가 첫 목록 끝에 있으면 거기서 끝나는 줄 알게 된다 →
            // 첫 목록이 8개가 되도록 '더 보기'에서 앞의 것을 올리고, '기타'는 '더 보기' 맨 끝으로
            while (first.length < 8 && more.length) first.push(more.shift());
            more.push({ v: 'etc', label: M.issues.etc });
            opts = first;
            // 2026-12-27 작가님: '수출계획 없는 기업'(내수 전용)이면 수출 관련 애로 보기는 숨기고
            // 자금·정부지원사업·ESG·경영애로·기타만 보인다(고른 수출 애로가 추천에 반영되지 않던 어긋남 해소)
            if (isNoExport()) {
                opts = NO_EXPORT_Q6.filter(function (k) { return M.issues[k]; }).map(function (k) { return { v: k, label: M.issues[k] }; });
                opts.push({ v: 'etc', label: M.issues.etc });
                more = [];
            }
        }
        var oldFollowM = $('egFollowMulti');
        if (oldFollowM && oldFollowM.parentNode) oldFollowM.parentNode.removeChild(oldFollowM);
        var box = $('egOpts');
        box.textContent = '';
        box.classList.toggle('eg-opts-grid2', !!q.grid2);
        if (q.extraOne) {
            box.removeAttribute('role');
            box.removeAttribute('aria-labelledby');
            box.classList.add('eg-opts-grouped');
            var h1 = el('p', 'eg-grp-h', q.subLabel || q.title);
            h1.id = 'egGrp1';
            box.appendChild(h1);
            var sub1 = el('div', 'eg-opts');
            sub1.setAttribute('role', 'radiogroup');
            sub1.setAttribute('aria-labelledby', 'egGrp1');
            var lockQ1 = q.id === 'q1' && isNoExport();
            if (lockQ1) {
                a.q1 = 's0';
                box.appendChild(el('p', 'eg-no-export-qnote', '수출실적은 ‘없음’으로 자동 선택되었습니다. 아래 매출실적만 골라 주세요.'));
            }
            opts.forEach(function (o) {
                var b = optBtn(q, o);
                if (lockQ1 && o.v !== 's0') {
                    b.classList.add('is-locked');
                    b.disabled = true;
                }
                sub1.appendChild(b);
            });
            box.appendChild(sub1);

            var h2 = el('p', 'eg-grp-h', q.extraOne.label);
            h2.id = 'egGrp2';
            box.appendChild(h2);
            var sub2 = el('div', 'eg-opts');
            sub2.setAttribute('role', 'radiogroup');
            sub2.setAttribute('aria-labelledby', 'egGrp2');
            var qSub = { id: q.extraOne.id, type: 'one', options: q.extraOne.options };
            q.extraOne.options.forEach(function (o) { sub2.appendChild(optBtn(qSub, o)); });
            box.appendChild(sub2);
        } else if (q.followOne && q.type === 'one') {
            // 꼬리 질문이 있는 질문(Q1 보조 '진행 거래'): 위 보기 + 아래 꼬리 질문(조건이 맞을 때만 보임)
            box.removeAttribute('role');
            box.removeAttribute('aria-labelledby');
            box.classList.add('eg-opts-grouped');
            var main = el('div', 'eg-opts');
            main.setAttribute('role', 'radiogroup');
            main.setAttribute('aria-labelledby', 'egTitle');
            opts.forEach(function (o) { main.appendChild(optBtn(q, o)); });
            box.appendChild(main);
            var fw = el('div', 'eg-follow');
            fw.id = 'egFollow';
            fw.hidden = !followOn(q);
            var fh = el('p', 'eg-grp-h', q.followOne.label);
            fh.id = 'egGrpF';
            fw.appendChild(fh);
            if (q.followOne.help) fw.appendChild(el('p', 'eg-follow-help', q.followOne.help));
            var fsub = el('div', 'eg-opts');
            fsub.setAttribute('role', 'radiogroup');
            fsub.setAttribute('aria-labelledby', 'egGrpF');
            var qF = { id: q.followOne.id, type: 'one', options: q.followOne.options };
            q.followOne.options.forEach(function (o) { fsub.appendChild(optBtn(qF, o)); });
            fw.appendChild(fsub);
            box.appendChild(fw);
        } else {
            box.setAttribute('role', q.type === 'one' ? 'radiogroup' : 'group');
            box.setAttribute('aria-labelledby', 'egTitle');
            box.classList.toggle('eg-opts-grouped', !!q.groups);
            if (q.groups) {
                q.groups.forEach(function (g) {
                    box.appendChild(el('p', 'eg-grp-h', g.label));
                    var sub = el('div', 'eg-opts');
                    opts.forEach(function (o) { if (g.vs.indexOf(o.v) >= 0) sub.appendChild(optBtn(q, o)); });
                    box.appendChild(sub);
                    if (g.note && g.note.length) {
                        var gn = el('div', 'eg-grp-note');
                        g.note.forEach(function (line) { gn.appendChild(el('p', '', line)); });
                        box.appendChild(gn);
                    }
                    // Q2 우대 조건: '혁신·녹색·우수조달제품' 세부 선택 + '기타' 직접 입력칸 (2026-11-26)
                    if (q.id === 'q2' && g.multi) {
                        var procBox = el('div', 'eg-subbox');
                        procBox.id = 'egProcSub';
                        procBox.hidden = !has2('proc_cert');
                        procBox.appendChild(el('p', 'eg-subbox-l', '해당 항목을 고르시면 맞춤 추천합니다 (미선택 시 3종 모두 추천)'));
                        var procOpts = el('div', 'eg-sub-opts');
                        procOpts.setAttribute('role', 'group');
                        procOpts.setAttribute('aria-label', '혁신·녹색·우수조달제품 세부 선택');
                        (M.q2ProcOpts || []).forEach(function (po) {
                            var pb = el('button', 'eg-sub-opt', po.label);
                            pb.type = 'button';
                            pb.dataset.proc = po.v;
                            var on = arr(a.q2proc).indexOf(po.v) >= 0;
                            pb.classList.toggle('is-on', on);
                            pb.setAttribute('aria-pressed', on ? 'true' : 'false');
                            pb.addEventListener('click', function () {
                                var cur = arr(a.q2proc).slice();
                                var idx = cur.indexOf(po.v);
                                if (idx >= 0) cur.splice(idx, 1); else cur.push(po.v);
                                a.q2proc = cur;
                                refreshOpts(q);
                            });
                            procOpts.appendChild(pb);
                        });
                        procBox.appendChild(procOpts);
                        box.appendChild(procBox);

                        var q2eb = el('div', 'eg-etc eg-q2-etc');
                        q2eb.id = 'egQ2EtcBox';
                        q2eb.hidden = !has2('pref_etc');
                        var q2lab = el('label', 'eg-etc-l', '기타 우대 조건');
                        q2lab.setAttribute('for', 'egQ2Etc');
                        var q2inp = el('input');
                        q2inp.type = 'text';
                        q2inp.id = 'egQ2Etc';
                        q2inp.maxLength = 100;
                        q2inp.placeholder = '지방소재 등 우대지원 가능한 항목을 적어주세요.';
                        q2inp.autocomplete = 'off';
                        q2inp.value = a.q2etc || '';
                        q2inp.addEventListener('input', function () { a.q2etc = this.value.slice(0, 100); });
                        q2eb.appendChild(q2lab);
                        q2eb.appendChild(q2inp);
                        q2eb.appendChild(el('p', 'eg-note', '예: 지방소재, 비수도권, ESG, 소부장, ISO, 뿌리기업, 가족친화 등 (개인정보 입력 금지, 100자 이내)'));
                        box.appendChild(q2eb);
                    }
                });
                if (q.regionSelect && (M.regions || []).length) {
                    var regBox = el('div', 'eg-reg-box');
                    var regLab = el('label', 'eg-reg-label');
                    regLab.setAttribute('for', 'egRegion');
                    regLab.appendChild(document.createTextNode('사업장 소재지 (시·도) '));
                    regLab.appendChild(el('small', null, '선택 사항 · 관할 지역신보·해당 지역 경제진흥원·지자체 단체보험·비수도권 지역우대 매칭'));
                    var regSel = el('select', 'eg-reg-select');
                    regSel.id = 'egRegion';
                    var defOpt = el('option', null, '선택 안 함 (전국 공통 안내)');
                    defOpt.value = '';
                    regSel.appendChild(defOpt);
                    M.regions.forEach(function (rg) {
                        var op = el('option', null, rg.label + ' (' + rg.shinbo + ')');
                        op.value = rg.v;
                        regSel.appendChild(op);
                    });
                    var regHint = el('p', 'eg-reg-hint');
                    regHint.id = 'egRegHint';
                    function syncRegHint() {
                        var curRg = regionObj(regSel.value);
                        if (curRg && curRg.nonCapital) {
                            var agTxt = curRg.agency ? ('·' + curRg.agency.name) : '';
                            regHint.textContent = '✓ ' + curRg.label + ' (비수도권) — 결과에서 ' + curRg.shinbo + agTxt + '과 함께 중진공 한도 확대(60억→70억)·신보 지역성장형 보증·혁신바우처 보조율 우대·TIPS 선투자 완화 등 지역우대 혜택을 추천합니다.';
                            regHint.hidden = false;
                        } else if (curRg && curRg.agency) {
                            regHint.textContent = '✓ ' + curRg.label + ' — 결과에서 관할 ' + curRg.shinbo + '과 ' + curRg.agency.name + ' 지원사업을 함께 추천합니다.';
                            regHint.hidden = false;
                        } else {
                            regHint.textContent = '';
                            regHint.hidden = true;
                        }
                    }
                    regSel.value = a.q2reg || '';
                    syncRegHint();
                    regSel.addEventListener('change', function () {
                        if (this.value) a.q2reg = this.value;
                        else delete a.q2reg;
                        syncRegHint();
                    });
                    regBox.appendChild(regLab);
                    regBox.appendChild(regSel);
                    regBox.appendChild(regHint);
                    box.appendChild(regBox);
                }
            } else {
                opts.forEach(function (o) { box.appendChild(optBtn(q, o)); });
            }
        }

        var moreWrap = $('egMore');
        var moreBox = $('egMoreOpts');
        var moreWarn = $('egMoreWarn');
        var moreCnt = $('egMoreCnt');
        moreBox.textContent = '';
        moreWrap.hidden = !more.length;
        moreWrap.classList.remove('is-warn-open');
        if (moreWarn) moreWarn.hidden = true;
        if (more.length) {
            if (moreCnt) moreCnt.textContent = '+ ' + more.length + '개 항목 더 있음';
            var anyMoreSel = more.some(function (o) { return arr(a[q.id]).indexOf(o.v) >= 0; });
            if (anyMoreSel) moreViewed = true;
            moreWrap.open = anyMoreSel || moreViewed;
            more.forEach(function (o) { moreBox.appendChild(optBtn(q, o)); });
        }
        if (q.followOne && q.type === 'multi') {
            var fwM = el('div', 'eg-follow eg-follow-inline');
            fwM.id = 'egFollowMulti';
            fwM.hidden = !followOn(q);
            var fhM = el('p', 'eg-grp-h', q.followOne.label);
            fhM.id = 'egGrpFM';
            fwM.appendChild(fhM);
            if (q.followOne.help) fwM.appendChild(el('p', 'eg-follow-help', q.followOne.help));
            var fsubM = el('div', 'eg-opts');
            fsubM.setAttribute('role', 'radiogroup');
            fsubM.setAttribute('aria-labelledby', 'egGrpFM');
            var qFM = { id: q.followOne.id, type: 'one', options: q.followOne.options };
            q.followOne.options.forEach(function (o) { fsubM.appendChild(optBtn(qFM, o)); });
            fwM.appendChild(fsubM);
            placeMultiFollow(q, fwM, '');
        }

        $('egPrev').disabled = step === 0;
        refreshOpts(q);
        updateNext(q);
        title.focus({ preventScroll: true });
    }

    function isSel(q, v) {
        return q.type === 'one' ? a[q.id] === v : arr(a[q.id]).indexOf(v) >= 0;
    }
    function optBtn(q, o) {
        var b = el('button', 'eg-opt');
        if (o.sub) {
            b.classList.add('eg-opt-has-sub');
            b.appendChild(el('span', 'eg-opt-main', o.label));
            b.appendChild(el('small', 'eg-opt-sub', o.sub));
        } else {
            b.textContent = o.label;
        }
        b.type = 'button';
        b.dataset.qid = q.id;
        b.dataset.v = o.v;
        if (q.type === 'one') b.setAttribute('role', 'radio');
        b.setAttribute(q.type === 'one' ? 'aria-checked' : 'aria-pressed', isSel(q, o.v) ? 'true' : 'false');
        if (isSel(q, o.v)) b.classList.add('is-on');
        b.addEventListener('click', function () { pick(q, o.v); });
        return b;
    }
    function pick(q, v) {
        $('egMsg').textContent = '';
        var stepQ = visible()[step] || q;
        if (q.type === 'one') {
            var changed = a[q.id] !== v;
            a[q.id] = v;
            // '아직 없음(준비 중)'으로 바꾸면 꼬리 질문(계약금액)에서 고른 값을 지운다
            if (q.followOne && !q.followOne.when(a)) delete a[q.followOne.id];
            if (q.id === 'q1' && changed) { delete a.q6; moreViewed = false; }
            if ((q.id === 'q1' || q.id === 'q1b') && changed && arr(a.q7).indexOf('unknown') >= 0 && !canUnknownPay()) {
                a.q7 = arr(a.q7).filter(function (x) { return x !== 'unknown'; });
            }
            var fw = $('egFollow');
            var wasHidden = fw ? fw.hidden : true;
            refreshOpts(stepQ);
            updateNext(stepQ);
            // 꼬리 질문이 새로 나타나면 화면 안으로 살짝 내려 보여 준다(모바일에서 아래에 가려지지 않게)
            if (fw && wasHidden && !fw.hidden && fw.scrollIntoView) {
                fw.scrollIntoView({ block: 'nearest', behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth' });
            }
            // 2026-11-22 작가님: 하나만 고르는 질문도 자동으로 넘기지 않고 '다음'을 눌러 넘어간다(복수 질문과 같게)
            return;
        }
        var cur = arr(a[q.id]).slice();
        var i = cur.indexOf(v);
        var addedPrefEtc = false;
        if (i >= 0) {
            cur.splice(i, 1);
            if (q.id === 'q2' && v === 'proc_cert') delete a.q2proc;
        } else {
            var ex = q.exclusive || [];
            (q.groups || []).forEach(function (g) {
                if (!g.multi && g.vs.indexOf(v) >= 0) cur = cur.filter(function (x) { return g.vs.indexOf(x) < 0; });
            });
            if (ex.indexOf(v) >= 0) cur = [];
            else cur = cur.filter(function (x) { return ex.indexOf(x) < 0; });
            if (q.max && cur.length >= q.max) {
                $('egMsg').textContent = '최대 ' + q.max + '개까지 고를 수 있습니다. 다른 것을 먼저 해제해 주세요.';
                return;
            }
            cur.push(v);
            if (q.id === 'q2' && v === 'pref_etc') addedPrefEtc = true;
        }
        a[q.id] = cur;
        if (q.followOne && !q.followOne.when(a)) delete a[q.followOne.id];
        var fwM = $('egFollowMulti');
        var wasHiddenM = fwM ? fwM.hidden : true;
        if (q.followOne && fwM) placeMultiFollow(q, fwM, i < 0 ? v : '');
        refreshOpts(stepQ);
        updateNext(stepQ);
        if (fwM && wasHiddenM && !fwM.hidden && fwM.scrollIntoView) {
            fwM.scrollIntoView({ block: 'nearest', behavior: (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth' });
        }
        if (addedPrefEtc) {
            var q2inp = $('egQ2Etc');
            if (q2inp) q2inp.focus();
        }
    }
    function placeMultiFollow(q, fwM, preferredVal) {
        if (!q || !q.followOne || !fwM) return;
        var selected = arr(a[q.id]);
        var btns = Array.prototype.slice.call(vQ.querySelectorAll('.eg-opt')).filter(function (b) {
            return (b.dataset.qid || q.id) === q.id;
        });
        var anchor = null;
        if (preferredVal && selected.indexOf(preferredVal) >= 0) {
            var testA = {}; testA[q.id] = [preferredVal];
            if (q.followOne.when(testA)) {
                anchor = btns.find(function (b) { return b.dataset.v === preferredVal; }) || null;
            }
        }
        if (!anchor) {
            anchor = btns.find(function (b) {
                if (selected.indexOf(b.dataset.v) < 0) return false;
                var testA = {}; testA[q.id] = [b.dataset.v];
                return q.followOne.when(testA);
            }) || null;
        }
        if (anchor && anchor.parentNode) {
            if (anchor.nextSibling !== fwM) anchor.parentNode.insertBefore(fwM, anchor.nextSibling);
        } else {
            var msgEl = $('egMsg');
            if (msgEl && msgEl.parentNode && fwM.parentNode !== msgEl.parentNode) {
                msgEl.parentNode.insertBefore(fwM, msgEl);
            }
        }
    }
    // 전체 선택이 고르는 값(Q6 '기타'는 직접 적는 칸이라 빼고)
    function allVals(q) {
        if (q.id === 'q6' && isNoExport()) return NO_EXPORT_Q6.slice();
        return q.options.map(function (o) { return o.v; }).filter(function (v) { return v !== 'etc'; });
    }
    function refreshOpts(q) {
        var all = $('egAll');
        if (all && q.selectAll) all.checked = allVals(q).every(function (v) { return isSel(q, v); });
        // '기타' 입력칸(Q6) · Q2 우대 조건 세부/기타 입력칸
        var fw = $('egFollow') || $('egFollowMulti');
        if (fw) fw.hidden = !followOn(q);
        var eb = $('egEtcBox');
        if (eb) {
            var showEtc = q.id === 'q6' && isSel(q, 'etc');
            eb.hidden = !showEtc;
            var inp = $('egEtc');
            if (showEtc && inp.value !== (a.q6etc || '')) inp.value = a.q6etc || '';
        }
        var ps = $('egProcSub');
        if (ps) {
            var showProc = q.id === 'q2' && isSel(q, 'proc_cert');
            ps.hidden = !showProc;
            Array.prototype.forEach.call(ps.querySelectorAll('.eg-sub-opt'), function (pb) {
                var on = arr(a.q2proc).indexOf(pb.dataset.proc) >= 0;
                pb.classList.toggle('is-on', on);
                pb.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
        }
        var q2eb = $('egQ2EtcBox');
        if (q2eb) {
            var showQ2Etc = q.id === 'q2' && isSel(q, 'pref_etc');
            q2eb.hidden = !showQ2Etc;
            var q2i = $('egQ2Etc');
            if (showQ2Etc && q2i && q2i.value !== (a.q2etc || '')) q2i.value = a.q2etc || '';
        }
        Array.prototype.forEach.call(vQ.querySelectorAll('.eg-opt'), function (b) {
            var qid = b.dataset.qid || q.id;
            var on = (qid === q.id) ? isSel(q, b.dataset.v) : (a[qid] === b.dataset.v);
            var isRadio = b.getAttribute('role') === 'radio';
            b.classList.toggle('is-on', on);
            b.setAttribute(isRadio ? 'aria-checked' : 'aria-pressed', on ? 'true' : 'false');
        });
    }
    function answered(q) {
        if (q.extraOne) return !!a[q.id] && !!a[q.extraOne.id];
        if (followOn(q)) return !!a[q.id] && !!a[q.followOne.id];
        return q.type === 'one' ? !!a[q.id] : arr(a[q.id]).length > 0;
    }
    function updateNext(q) {
        var qs = visible();
        var last = step === qs.length - 1;
        var btn = $('egNext');
        btn.textContent = last ? '결과 보기' : '다음';
        btn.disabled = !answered(q);
    }
    function next() {
        var qs = visible();
        var q = qs[step];
        if (!q) return;
        if (!answered(q)) {
            $('egMsg').textContent = '하나 이상 골라 주세요.';
            return;
        }
        step++;
        if (step >= visible().length) { hPush('res'); finish(); } else { hPush('q'); renderQ(); scrollToApp(true); }
    }
    $('egMore').addEventListener('toggle', function () {
        if (this.open) moreViewed = true;
    });
    $('egNext').addEventListener('click', next);
    $('egEtc').addEventListener('input', function () { a.q6etc = this.value.slice(0, 100); });
    // '이전' 단추도 뒤로가기와 같은 길로 간다(history 항목과 화면이 어긋나지 않게)
    $('egPrev').addEventListener('click', function () {
        if (step <= 0) return;
        var s = hs();
        if (s && s.eg === 'q' && s.rid === rid && s.step === step) { history.back(); return; }
        step--; hReplace('q'); renderQ(); scrollToApp(true);
    });
    window.addEventListener('popstate', function () {
        var s = hs();
        if (!s) return;   // 이 페이지 안 # 이동 등 가이드와 상관없는 항목
        if (s.eg === 'start') {
            if (!vStart.hidden) return;
            renderStart();
            scrollToApp(true);
            return;
        }
        // 다른 회차(처음부터 다시·새로 고침 전)의 항목이면 건너뛴다
        if (s.rid !== rid || !a.q1 && s.eg === 'res') { history.back(); return; }
        if (s.eg === 'cat') {
            if (vRes.hidden) renderResult(!!s.fh);
            openCat(s.cat, false);
            return;
        }
        if (s.eg === 'res' && catOpen) { closeCat(); return; }
        if (s.eg === 'q') {
            var n = visible().length;
            step = Math.max(0, Math.min(s.step || 0, n - 1));
            renderQ();
            scrollToApp(true);
        } else if (s.eg === 'res') {
            if (!vRes.hidden) return;
            // 앞으로 가기로 결과에 다시 온 경우: 다시 저장·집계하지 않고 화면만 그린다
            renderResult(!!s.fh);
            scrollToApp(true);
        }
    });

    /* ---------- 추천 계산 ---------- */
    function tagWhy(hit) {
        var names = hit.slice(0, 2).map(function (t) {
            if (t.indexOf('need:') === 0) return "'" + label('q8', t.slice(5)) + "'";
            if (t.indexOf('form:') === 0) return "'" + label('q4', t.slice(5)) + "'";
            if (t.indexOf('pay:') === 0) return "'" + label('q7', t.slice(4)) + "'";
            return "'" + M.issues[t] + "'";
        });
        return names.join('·') + '를 골라서';
    }

    var SMALLBIZ_ONLY_IDS = ['op-semas', 'op-semas-logi', 'hope', 'ibk-smallbiz', 'sb27-all', 'sb27-innov', 'sb27-lips', 'sb27-brand', 'sb27-smart-maker'];
    function isSmallbizOnlyId(id) {
        return id.indexOf('semas-') === 0 || SMALLBIZ_ONLY_IDS.indexOf(id) >= 0;
    }
    function isNonSmallSize() {
        return !has2('smallbiz') && (has2('small') || has2('medium') || has2('mid') || has2('large'));
    }
    // 2026-12-17 작가님(외부 지적 ① 자격 충돌): 중견·대기업에게 중소기업 전용 상품을, 대기업에게 중소·중견 전용 상품을 어느 목록에서도 추천하지 않는다.
    // PROGRAMS(c.sme)에서는 빠지던 카드가 '더 찾아볼 곳'·먼저 볼 곳·거래 형태별 참고·수출계약 맞춤 안내에서 다시 나오던 문제를 한곳에서 막는다.
    var SME_ONLY_IDS = ['ksure-dplus', 'ksure-group', 'kita-fund', 'trade-sure', 'seoul-shinbo', 'kodit-export', 'gm-kosmes', 'innovation-voucher', 'kibo-ip',
        'women-accel', 'voucher-base-youth', 'pp-women', 'pp-disabled', 'pp-youth', 'pp-venture', 'pp-small', 'pp-sme-mfg'];
    var LARGE_EXCL_IDS = ['ksure-plus', 'voucher'];
    function isSmeOnlyId(id) {
        return id.indexOf('kosmes-') === 0 || SME_ONLY_IDS.indexOf(id) >= 0;
    }
    function isLargeExclId(id) {
        return isSmeOnlyId(id) || LARGE_EXCL_IDS.indexOf(id) >= 0 ||
            id === 'kibo' || id.indexOf('kibo-') === 0 || id === 'kodit' || id.indexOf('kodit-') === 0;
    }
    // 규모 때문에 대상이 아닌 상품인지(소상공인 전용·중소 전용·중소중견 전용)
    function sizeBlocked(id) {
        if (!id) return false;
        if (isNonSmallSize() && isSmallbizOnlyId(id)) return true;
        if (has2('large') && isLargeExclId(id)) return true;
        if (has2('mid') && isSmeOnlyId(id)) return true;
        return false;
    }
    // 수출실적·향후 수출계획 없음(내수 전용) 체크 시 제외할 모든 수출·무역 관련 상품/제도
    // (무역보험공사·수출입은행·KOTRA 전체, 무역협회자금, 중진공 수출기업융자(구 신시장진출지원자금), 무역금융·수출관련 상품·지원제도 전반)
    var NO_EXPORT_EXCL_IDS = [
        // 중진공 수출기업융자(구 신시장진출지원자금)
        'kosmes-dom', 'kosmes-glb',
        // 무역보험공사(K-SURE) 전체
        'guarantee', 'fx', 'fx-option', 'fxinfo', 'credit', 'debt-collect', 'debt-writeoff',
        'claim', 'claim-exempt', 'nationgrade', 'ins-support', 'kon', 'qna-f', 'qna-fx',
        'import-ins', 'ins-cases', 'trade-sure',
        // 수출입은행(KEXIM) 전체
        'exim', 'exim-promo', 'exim-growth', 'exim-perform',
        // KOTRA 전체
        'k-domestic', 'k-market', 'k-branch', 'k-exhib', 'k-bts', 'k-aitc', 'k-cases',
        'kotra-ai', 'kotra-dream', 'buykorea', 'buykorea-portal', 'tribig', 'tribig-mkt',
        'tribig-nation', 'dream-nation', 'ksight', 'b-potential', 'c-more',
        // 무역협회 자금 및 무역/수출 전용 서비스
        'kita-fund', 'kita-perf', 'kita-portal', 'utradehub',
        // 한국은행·IBK 무역금융, 신보·기보 수출보증, aT·수협 농수산 수출자금/보험
        'bok-tf', 'bok-local', 'ibk-export', 'kodit-export', 'kodit-service', 'kibo',
        'at', 'at-ops', 'at-facility', 'at-ins', 'at-pkg', 'kfta-ins', 'agri', 'kati',
        // 수출바우처·중기부 글로벌/수출 지원사업
        'voucher', 'voucher-base-youth', 'voucher-portal', 'mss-1000plus', 'mss-consortium', 'mss-winwin',
        'mss-kstrategic', 'mss-gbc', 'mss-sth', 'mss-startup-expo', 'mss-aroundx',
        'mss-accel', 'mss-ksc', 'mss-smb-global', 'women-accel',
        // 해외전시·역직구·글로벌 쇼핑몰·소진공 해외플랫폼·해외마케팅/물류
        'smb-strategy', 'c-amazon', 'gm-kosmes', 'gobizkorea', 'c-perf', 'op-semas',
        'op-semas-logi', 'sba-ecommerce', 'b2c', 'b-data', 'b-b2b', 'buyer', 'akei',
        'cosmetic', 'kocei', 'kcii', 'logi-support', 'c-logi',
        // 해외인증·IP·통관·FTA·수출서류·무역클레임·무역도구·수출 로드맵·협력사
        'cert', 'cert-medical', 'cert-elec', 'ip-help', 'ip-desk', 'doc-builder',
        'contract', 'export-docs', 'fraud', 'trade-claim', 'kcab', 'law-adr',
        'trade-stats', 'customs', 'fta-portal', 'trade-navi', 'export-calc',
        'export-mail', 'export-glossary', 'roadmap', 'roadmap-must', 'p-tradeit', 'p-globalep'
    ];
    var NO_EXPORT_EXCL_URL_PARTS = [
        'trade-insurance.html', 'org=ksure', 'org=exim', 'org=kita', 'org=bok', 'org=at',
        'global-expansion.html', 'global-mall.html', 'overseas-platform.html',
        'cert-guide.html', 'export-docs.html', 'doc-builder.html', 'contract-builder.html',
        'trade-claim.html', 'export-tools.html', 'export-roadmap.html',
        'kotra.or.kr', 'ksure.or.kr', 'kita.net', 'exportvoucher.com', 'utradehub.or.kr',
        'fta.go.kr', 'kati.net', 'ip-navi.or.kr', 'kcii.re.kr', 'gobizkorea.com',
        'buykorea.org', 'kcab.or.kr', 'lawsearch/trade'
    ];
    function noExportBlocked(id) {
        if (!isNoExport() || !id) return false;
        if (id.indexOf('ksure-') === 0 || id.indexOf('exim-') === 0 || id.indexOf('kita-') === 0 ||
            id.indexOf('bok-') === 0 || id.indexOf('at-') === 0 || id.indexOf('mss-') === 0) return true;
        if (NO_EXPORT_EXCL_IDS.indexOf(id) >= 0) return true;
        var u = (M.links[id] && M.links[id].u) || '';
        return u ? NO_EXPORT_EXCL_URL_PARTS.some(function (p) { return u.indexOf(p) >= 0; }) : false;
    }

    function recommend() {
        var st = stageIdx(a.q1);
        var stShort = M.stages[st].short;
        var S = {}, R = {}, order = [];
        var consultTop = false;
        var urgentConsult = false;
        function add(id, pts, why) {
            if (!M.links[id]) return;
            if (!(id in S)) { S[id] = 0; R[id] = []; order.push(id); }
            S[id] += pts;
            R[id].push([pts, why]);
        }
        // 다이렉트-중소Plus+는 중소기업만 가입할 수 있어 중견·대기업은 실적과 상관없이 중소중견Plus+로(대기업은 아래 sizeSkip에서 빠짐)
        var ins = (st <= 2 && !has2('mid') && !has2('large')) ? 'ksure-dplus' : 'ksure-plus';
        var issues = arr(a.q6), forms = arr(a.q4), pays = arr(a.q7), mk = arr(a.q5);
        var nonSmallSize = isNonSmallSize();
        var pureB2b = forms.indexOf('b2b') >= 0 && forms.indexOf('b2c') < 0;
        var directExport = forms.some(function (f) { return f !== 'local' && f !== 'import'; });
        // 2026-12-15 평가서: 바이어(기업)와 외상·추심으로 거래하는 형태(B2B·중계무역·기타)일 때만 단기수출보험·국외기업 신용조사를 권한다.
        // B2C 온라인 판매만이면 소비자·플랫폼 정산이라 '바이어 한도'가 맞지 않는다(대금 걱정을 직접 고른 경우는 그대로 추천).
        var buyerExport = forms.some(function (f) { return f === 'b2b' || f === 'relay' || f === 'other'; });

        // 1) 수출실적 단계 기본 추천(●)
        var kDomOk = st <= 3 && !has2('large') && !(forms.length === 1 && forms[0] === 'import' && issues.indexOf('buyer') < 0 && issues.indexOf('market') < 0 && issues.indexOf('support') < 0 && issues.indexOf('mall') < 0);
        Object.keys(M.stageMap).forEach(function (id) {
            if (id === 'k-domestic' && !kDomOk) return;
            if (M.stageMap[id].s[st] === 2) add(id, 2, '수출실적 ' + stShort + ' 단계에서 많이 쓰는 제도라서');
        });
        if (kDomOk && a.q1b === 'prep') {
            add('k-domestic', 3, st === 0
                ? '아직 바이어 발굴·거래 진행 전 내수기업이라서(KOTRA 수출전문위원 1:1 멘토링·바이어 매칭)'
                : '수출실적 10만 달러 미만 · 새 바이어 발굴·거래 준비 단계라서(KOTRA 수출전문위원 1:1 멘토링·바이어 매칭)');
        }
        if (st === 0 && (a.q1b === 'nego' || a.q1b === 'order')) {
            add('doc-builder', 2, '첫 거래를 진행 중이라서');
            add('fraud', 2, '첫 거래를 진행 중이라서');
            if (buyerExport) {
                add(ins, 4, '수출실적이 없어도 첫 계약·선적 전부터 대금 미회수에 대비할 수 있는 단기수출보험이라서');
                add('credit', 3, '첫 바이어와 계약·선적 전에 상대방 신용도를 미리 확인할 수 있는 무보 국외기업 신용조사라서');
            }
        } else if (st === 0 && buyerExport) {
            add(ins, 3, '수출실적이 아직 없어도 첫 수출 전부터 미리 알아두면 좋은 단기수출보험이라서');
            add('credit', 2, '첫 바이어 발굴·거래 전에 상대방 신용도를 미리 확인할 수 있는 무보 국외기업 신용조사라서');
        }

        // 2) 애로사항(Q6)
        var I = {
            buyer:   function (w) {
                add('buyer', 3, w);
                if (kDomOk) add('k-domestic', 4, w + '(수출실적 10만 달러 미만 · KOTRA 수출전문위원 1:1 멘토링 및 해외무역관 바이어 매칭)');
            },
            docs:    function (w) { add('doc-builder', 3, w); add('export-docs', 2, w); add('contract', 2, w); },
            collect: function (w) { add(ins, 9, w + '(수출실적이 없어도 선적 전 단기수출보험 가입 검토)'); if (hasItem('service')) add('ksure-service', 6, w); add('credit', 5, w + '(거래 전 바이어 신용 확인)'); add('claim', 2, w); },
            importer: function (w) { add('credit', 9, w + '(계약·선적 전 해외 바이어 신용도·재무상태 사전 확인)'); add(ins, 5, w); },
            factoring: function (w) { add('ksure-postship', 3, w); add('ksure-after', 2, w); },
            // 무역클레임(작가님 확정): 무역클레임 대응 가이드(trade-claim.html, 2026-11-22)를 맨 앞에, 중소중견Plus+(클레임위험 특약)·농수산물패키지(클레임비용위험)·대한상사중재원. 계약서·중재 법령은 보조
            tclaim:  function (w) {
                add('trade-claim', 6, w); add('ksure-plus', 3, w); add('kcab', 4, w); add('ksure-agri', hasItem('agri') ? 3 : 1, w);
                add('contract', 1, w); add('law-adr', 1, w); consultTop = true;
            },
            fx:      function (w) { add('fx', 3, w); add('rate-fx', 3, w + '(하나은행 현재환율 PC·모바일 조회 및 주요 기준금리)'); add('qna-fx', 2, w); },
            fund:    function (w) {
                add('policy-fund', 3, w); add('guarantee', 2, w); add('semas-innov', 3, w);
                add('rate-fx', 2, w + '(소진공·중진공 정책금융 기준금리 및 시중은행 금리 조회)');
                if (hasItem('agri')) add('at', 2, w);
            },
            // '해외인증·규제를 모른다'(2026-11-24): 고르면 해외인증 조회 가이드가 '먼저 볼 곳'에 오도록 6점(전엔 3점이라 상위 3곳에 못 들었다)
            cert:    function (w) {
                add('cert', 6, w);
                if (hasItem('cosmetic')) add('cosmetic', 2, w);
                if (hasItem('agri')) add('agri', 2, w);
                if (hasItem('medical')) add('cert-medical', 3, w);
                if (hasItem('electronics') || hasItem('industrial')) add('cert-elec', 2, w);
            },
            hs:      function (w) { add('customs', 8, w); add('trade-stats', 8, w); add('fta-portal', 6, w); add('trade-navi', 4, w); add('lawsearch', 2, w); },
            support: function (w) {
                add('voucher', 3, w);
                if (kDomOk) add('k-domestic', 3, w);
                if (has2('startup')) add('rnd-early', 3, w);
                else if (has2('y7')) add('rnd-leap', 3, w);
                if (has2('pre') || has2('startup') || has2('y7')) add('rnd', 2, w);
            },
            fraud:   function (w) { add('fraud', 3, w); add('export-docs', 2, w); },
            market:  function (w) { add('trade-stats', 3, w); add('k-market', 2, w); add('nationgrade', 2, w); },
            logistics: function (w) {
                add('logi-support', 5, w); add('c-logi', 3, w); add('voucher', 2, w);
                if (forms.indexOf('b2c') >= 0) add('c-more', 2, w);
                if (has2('smallbiz')) add('op-semas-logi', 4, w);
                if (hasItem('agri')) add('agri', 2, w);
            },
            overdue: function (w) {
                add('debt-collect', 10, w); add('claim', 8, w); add('debt-writeoff', 7, w); add('trade-claim', 4, w);
                consultTop = true; urgentConsult = true;
            },
            mall: function (w) {
                if (kDomOk) add('k-domestic', 3, w + '(수출실적 10만 달러 미만 · KOTRA 수출전문위원 1:1 멘토링·해외 마케팅 우대)');
                if (pureB2b) {
                    add('b-b2b', 5, w); add('gobizkorea', 4, w); add('buykorea', 3, w);
                    return;
                }
                if (!has2('mid') && !has2('large')) add('gm-kosmes', 8, w);
                add('c-more', 8, w);
                if (!nonSmallSize) add('op-semas', has2('smallbiz') ? 8 : 5, w);
                add('c-amazon', 7, w); add('b2c', 4, w);
            },
            ip: function (w) {
                add('ip-help', 8, w); add('ip-desk', 7, w);
                add('voucher', 6, "'" + M.issues.ip + "'를 골라서(수출바우처 '특허/지재권/시험' 메뉴 활용 추천)");
                if (!has2('mid') && !has2('large')) add('kibo-ip', 3, w);
                if (has2('venture') || has2('innobiz') || has2('lab')) add('kibo-rnd', 2, w);
            },
            promo: function (w) {
                add('k-aitc', 10, "'" + M.issues.promo + "'를 골라서(KOTRA AI무역지원센터 상품사진 촬영·보정 및 AI 수출상품 콘텐츠 무료 제작 추천)");
                add('voucher', 10, "'" + M.issues.promo + "'를 골라서(수출바우처 홍보/광고·디자인 개발·홍보 동영상 제작 활용 추천)");
                add('gobizkorea', 9, "'" + M.issues.promo + "'를 골라서(중진공 고비즈코리아 영문 상품페이지·홍보 동영상 제작 지원)");
                if (!pureB2b && !has2('mid') && !has2('large')) {
                    add('gm-kosmes', 9, "'" + M.issues.promo + "'를 골라서(중진공 글로벌쇼핑몰 마케팅·상품페이지/영상 콘텐츠 제작 지원 · 공고 확인)");
                }
                if (has2('smallbiz')) {
                    add('op-semas', 9, "소상공인 + '" + M.issues.promo + "'를 골라서(소진공 해외 온라인 플랫폼 콘텐츠 제작·직접/간접 홍보 마케팅 지원 · 공고 확인)");
                } else if (!nonSmallSize && !pureB2b) {
                    add('op-semas', 7, "'" + M.issues.promo + "'를 골라서(소진공 해외 온라인 플랫폼 콘텐츠 제작·홍보 마케팅 지원 · 소상공인 대상, 공고 확인)");
                }
                if (has2('mfg') && !has2('mid') && !has2('large')) {
                    add('innovation-voucher', 7, "제조업 + '" + M.issues.promo + "'를 골라서(중진공 중소기업 혁신바우처 마케팅·홍보 지원)");
                }
                add('buykorea', 5, w);
            },
            esg: function () {
                add('esg-guide', 12, "'" + M.issues.esg + "'을 골라서(EU CSDDD·CBAM·Scope 3, 주요 수출국별 ESG 항목, 지속가능경영보고서·정부 지원사업·3가지 액션 플랜)");
                if (!has2('large')) add('kibo-green', 4, "'" + M.issues.esg + "'을 골라서(기보 탄소가치평가보증·택소노미평가보증 · 기보 ESG 자가진단 연계)");
                add('iso-cert', 4, "'" + M.issues.esg + "'을 골라서(환경·안전보건 ISO 14001·45001 경영시스템 인증 연계)");
            },
            indirect: function (w) {
                add('utradehub', 8, w); add('bok-local', 8, w); add('kita-perf', 7, w);
                add('customs', 3, w);
                if (hasItem('service')) add('trade-sure', 2, w);
            }
        };
        issues.forEach(function (k) { if (I[k]) I[k]("'" + M.issues[k] + "'를 골라서"); });
        // '기타'에 적은 글: 사이트 서비스 낱말과 맞으면 그곳을 추천, 맞는 게 없으면 상담 상자를 위로
        var etcNoMatch = false;
        var etcText = issues.indexOf('etc') >= 0 ? etcValue() : '';
        if (etcText) {
            var low = etcText.toLowerCase(), hit = 0;
            (M.etcKeywords || []).forEach(function (g) {
                if (!g.k.some(function (w) { return low.indexOf(w) >= 0; })) return;
                g.ids.forEach(function (id, j) { if (M.links[id] && (id !== 'k-domestic' || kDomOk)) { add(id, j === 0 ? 5 : 3, "'기타'에 적어 주신 내용과 관련된 곳이라서"); hit++; } });
            });
            if (!hit) { etcNoMatch = true; consultTop = true; }
        } else if (issues.indexOf('etc') >= 0) consultTop = true;

        // 로드맵 1단계 수출 역량 진단 체크리스트에서 '아직'으로 고른 항목(2026-12-10 작가님)
        if (!isNoExport()) scNo().forEach(function (n) {
            var recs = (M.selfCheck.recs || {})[n] || [];
            recs.forEach(function (x) {
                add(x[0] === '$ins' ? ins : x[0], x[1], "1단계 역량 진단에서 '" + M.selfCheck.names[n] + "' 항목을 ‘아직’으로 체크해서");
            });
        });

        // 3) 수출 형태(Q4)
        forms.forEach(function (f) {
            var w = "거래 형태로 '" + label('q4', f) + "'를 골라서";
            if (f === 'local') { if (kDomOk) add('k-domestic', 2, w); add('qna-fx', 2, w); }
            if (f === 'b2c') {
                add('b2c', 2, w);
                if (kDomOk) add('k-domestic', 3, w + '(수출실적 10만 달러 미만 B2C 추진 기업 · KOTRA 수출전문위원 1:1 멘토링·수출전략보고서)');
            }
            if (f === 'b2b') { add('buyer', 2, w); add('doc-builder', 1, w); }
            if (f === 'relay') { add('ksure-plus', 2, w); add('claim-exempt', 2, w); }
            if (f === 'import') { add('import-ins', 3, w); add('customs', 2, w); add('trade-stats', 1, w); add('lawsearch', 1, w); }
            if (f === 'other') consultTop = true;
        });

        // 4) 규모·우대 조건(Q2)·품목(Q3)
        if (has2('pre')) { add('rnd', 1, '예비창업자(창업·R&D 지원사업)라서'); }
        if (has2('startup')) { add('rnd-early', 3, '창업 3년 이내 기업(창진원 초기창업패키지)이라서'); add('rnd', 1, '창업 3년 이내 기업(디딤돌·TIPS R&D)이라서'); }
        if (has2('y7')) { add('rnd-leap', 3, '창업 3년 초과~7년 이내 기업(창진원 창업도약패키지·글로벌 시장 확대)이라서'); add('rnd', 1, '창업 7년 이내 기업(디딤돌·TIPS R&D)이라서'); }
        if (has2('smallbiz')) { add('semas-innov', 3, '최근 1년 직·간접 수출실적 1천 달러 이상 소상공인이라서'); add('hope', 1, '소상공인이라서'); }
        var prefPicked = (M.prefVals || []).filter(function (v) { return v !== 'mfg' && v !== 'lab' && v !== 'youth' && v !== 'pref_etc' && has2(v); }); // 연구소·제조업·청년은 아래 전용 카드(#pref-lab·#pref-mfg·#pref-youth)로
        if (has2('youth')) add('pref-youth', 3, "우대 조건('청년기업')을 골라서"); // 청년 우대 우선(2026-12-09 작가님)
        if (has2('lab')) add('pref-lab', (issues.indexOf('fund') >= 0 || issues.indexOf('support') >= 0) ? 3 : 2, "우대 조건('기업부설연구소·전담부서')을 골라서");
        if (has2('mfg')) add('pref-mfg', (issues.indexOf('fund') >= 0 || issues.indexOf('support') >= 0) ? 3 : 2, "우대 조건('제조업')을 골라서");
        if (prefPicked.length) {
            var prefPts = (issues.indexOf('fund') >= 0 || issues.indexOf('support') >= 0 || needList(a).indexOf('fund') >= 0) ? 3 : 2;
            add('pref-cond', prefPts, "우대 조건('" + listLabels('q2', prefPicked) + "')을 골라서");
        }
        // Q2 우대 조건 '기타' 입력 키워드 매칭 (지방소재·비수도권·ESG·소부장·ISO 등, 2026-11-26)
        var q2EtcText = has2('pref_etc') ? q2EtcValue() : '';
        var q2Flags = {};
        var q2EtcProgs = [];
        if (q2EtcText) {
            var q2Low = q2EtcText.toLowerCase(), q2Hit = 0;
            (M.q2EtcKeywords || []).forEach(function (g) {
                if (!g.k.some(function (w) { return q2Low.indexOf(w) >= 0; })) return;
                (g.flags || []).forEach(function (fl) { q2Flags[fl] = true; });
                var q2Why = "우대 조건 기타('" + q2EtcText + "')에 해당해서(" + (g.why || '관련 우대 지원 추천') + ')';
                (g.ids || []).forEach(function (id, j) {
                    if (!M.links[id]) return;
                    add(id, j === 0 ? 5 : 3, q2Why);
                    q2EtcProgs.push({ id: id, why: q2Why, pri: 2 });
                    q2Hit++;
                });
            });
            if (!q2Hit) {
                add('pref-cond', 3, "우대 조건 기타('" + q2EtcText + "')에 맞춰 우대조건 매칭 안내");
                q2EtcProgs.push({ id: 'pref-cond', why: "우대 조건 기타('" + q2EtcText + "') 관련 우대조건 확인 추천", pri: 2 });
                consultTop = true;
            }
        } else if (has2('pref_etc')) {
            add('pref-cond', 2, "우대 조건('기타')을 골라서");
            consultTop = true;
        }
        var procSel = has2('proc_cert') ? arr(a.q2proc) : [];
        var procInnov = (has2('proc_cert') && (!procSel.length || procSel.indexOf('innov') >= 0)) || !!q2Flags.procInnov;
        var procGreen = (has2('proc_cert') && (!procSel.length || procSel.indexOf('green') >= 0)) || !!q2Flags.procGreen;
        var procExcl  = (has2('proc_cert') && (!procSel.length || procSel.indexOf('excellent') >= 0)) || !!q2Flags.procExcl;
        var procCert  = procInnov || procGreen || procExcl;
        var pickedItems = items();
        var w3 = "품목으로 '" + listLabels('q3', pickedItems) + "'을 골라서";
        if (hasItem('cosmetic')) { add('cosmetic', 2, w3); add('cert', 1, w3); }
        if (hasItem('agri')) { add('agri', 2, w3); add('ksure-agri', 2, w3); add('at', 2, w3); }
        if (hasItem('consumer')) { if (forms.indexOf('b2c') >= 0) add('b2c', 2, w3); add('ip-help', 2, w3); }
        if (hasItem('medical')) { add('cert-medical', 3, w3); add('cert', 2, w3); consultTop = true; }
        if (hasItem('electronics')) { add('cert-elec', 2, w3); add('customs', 2, w3); }
        if (hasItem('industrial')) { add('buyer', 1, w3); add('customs', 1, w3); add('guarantee', 1, w3); }
        if (hasItem('service')) { add('ksure-service', 3, w3); if (!has2('mid') && !has2('large')) add('kibo-content', 2, w3); }
        if (hasItem('etc')) consultTop = true;

        // 5) 시장(Q5)
        if (mk.indexOf('undecided') >= 0) { add('trade-stats', 1, '목표 시장이 아직 미정이라서'); add('k-market', 1, '목표 시장이 아직 미정이라서'); }

        // 6) 결제 방식(Q7)
        pays.forEach(function (p) {
            var w = "결제 방식으로 '" + label('q7', p) + "'를 골라서";
            if (p === 'prepay') { add('fraud', 1, w); add('doc-builder', 1, w); }
            if (p === 'lc') {
                add('export-docs', 1, w); add('doc-builder', 1, w);
                if (buyerExport) { add(ins, 2, w + '(신용장 개설은행 위험·대금 미회수 대비)'); add('credit', 1, w); }
            }
            if ((p === 'collection' || p === 'deferred') && buyerExport) { add(ins, 2, w); if (hasItem('service')) add('ksure-service', 2, w); add('credit', 2, w); add('claim', 2, w); }
            if (p === 'unknown' && buyerExport) { add(ins, 2, w + '(외상·분할결제 요구 시 대금 미회수 대비)'); add('credit', 2, w + '(거래 전 바이어 신용 사전 확인)'); }
            if (p === 'other') consultTop = true;
        });

        // 7) 필요(Q8)
        var needs = needList(a);
        if (needs.indexOf('info') >= 0) { var wi = '수출 자료·도구가 필요하다고 해서'; add('doc-builder', 1, wi); add('trade-stats', 1, wi); add('export-docs', 1, wi); }
        if (needs.indexOf('market') >= 0) { var wm = '시장개척·바이어 발굴이 필요하다고 해서'; add('buyer', 1, wm); add('k-market', 1, wm); add('trade-stats', 1, wm); }
        if (needs.indexOf('fund') >= 0) { var wf = '자금·무역보험·지원사업이 필요하다고 해서'; add('policy-fund', 1, wf); add(ins, 1, wf); add('voucher', 1, wf); }
        if (needs.indexOf('consult') >= 0) consultTop = true;

        // 7-2) 최근 1년(또는 전년도) 매출실적 구간(2026-11-23 작가님)
        var rev = revIdx(a.q1r);
        var noRev = a.q1r === 'r0';
        if (rev === 1) {
            var wr1 = noRev ? '매출 없음 초기 기업이라서' : '매출 1억 원 미만 초기 기업이라서';
            add('rnd', 2, wr1); add('k-aitc', 2, wr1);
            if (kDomOk) add('k-domestic', 2, wr1);
        } else if (rev === 2) {
            var wr2 = '매출 1억~5억 원 미만 소상공인·소기업이라서';
            add('voucher', 2, wr2); add('policy-fund', 1, wr2);
        } else if (rev === 3) {
            var wr3 = '매출 5억~20억 원 미만 성장 초입 소기업이라서';
            add('buyer', 2, wr3); add('rnd', 1, wr3);
        } else if (rev === 4) {
            var wr4 = '매출 20억~100억 원 미만 본격 성장 중소기업이라서';
            add('ksure-plus', 2, wr4); add('guarantee', 2, wr4); add('k-branch', 2, wr4);
        } else if (rev === 5) {
            var wr5 = '매출 100억 원 이상 중기업·강소기업이라서';
            add('fx', 2, wr5); add('ksure-postship', 2, wr5);
        }

        // 8) 조건별 정책금융·지원사업 전체 평가(2026-11-23: 어느 한 조건이라도 해당하면 모두 매칭, pri=1은 최우선 추천)
        var tags = issues.slice();
        needs.forEach(function (n) { tags.push('need:' + n); });
        forms.forEach(function (f) { tags.push('form:' + f); });
        var reg = regionObj();
        var ctx = {
            st: st, rev: rev, noRev: noRev, dealFund: dealFundOn(), region: reg, a: a, has2: has2, hasItem: hasItem,
            forms: forms, issues: issues, pays: pays, needs: needs, tags: tags,
            pref: prefPicked, prefLabels: prefPicked.length ? listLabels('q2', prefPicked) : '',
            mkRegion: mk.some(function (v) { return v !== 'undecided'; }),
            mkAny: mk.length > 0,
            mkEu: mk.indexOf('eu') >= 0,
            smallbiz: has2('smallbiz'),
            nonSmallSize: nonSmallSize,
            sme: !has2('mid') && !has2('large'),
            smeOrMid: !has2('large'),
            pre: has2('pre'),
            under3: has2('pre') || has2('startup'),
            under7: has2('pre') || has2('startup') || has2('y7'),
            over7: has2('y7p'),
            // 「중소기업창업 지원법」 창업기업(창업 7년 이내, 예비창업자 제외) — 2027 중기부 통합공고 창업기업 사업용(2026-12-16)
            startupCo: has2('startup') || has2('y7'),
            youth: has2('youth'),
            women: has2('women'),
            // 2026-11-30 작가님: '장애인·사회적기업'(dis_social) 하나로 묶음 → 예전 두 보기의 추천을 모두 건다(옛 결과의 disabled·social도 읽음)
            disabled: has2('disabled') || has2('dis_social'),
            social: has2('social') || has2('dis_social'),
            disLabel: has2('disabled') ? '장애인기업' : '장애인·사회적기업',
            socLabel: has2('social') ? '사회적기업' : '장애인·사회적기업',
            venture: has2('venture'),
            innobiz: has2('innobiz'),
            mainbiz: has2('mainbiz'),
            lab: has2('lab'),
            mfg: has2('mfg'),
            // 2026-11-30 작가님: '재창업기업'(restart)·'중장년기업'(senior)으로 나눔. 재창업기업은 예전 추천 그대로,
            // 중장년기업은 신보 신중년행복드림보증만(재창업자금·재기지원보증 등 재창업 쪽 추천은 걸지 않음)
            restart: has2('restart'),
            smart: has2('smart'),
            senior: has2('senior'),
            fundUse: a.q6fund || '',
            esg: has2('esg_local') || procGreen || !!q2Flags.esg,
            esgNeed: has2('esg_local') || procGreen || !!q2Flags.esg || issues.indexOf('esg') >= 0,
            localBiz: !!q2Flags.localBiz || !!(reg && reg.nonCapital),
            procCert: procCert,
            procInnov: procInnov,
            procGreen: procGreen,
            procExcl: procExcl,
            agri: hasItem('agri'),
            service: hasItem('service'),
            industrial: hasItem('industrial'),
            electronics: hasItem('electronics'),
            medical: hasItem('medical'),
            b2b: forms.indexOf('b2b') >= 0,
            b2c: forms.indexOf('b2c') >= 0,
            pureB2b: pureB2b,
            directExport: directExport,
            buyerExport: buyerExport,
            // 2026-11-26 작가님: 거래 형태가 로컬 수출(·수입)뿐이거나 결제가 선수금·신용장뿐인 경우 외에는
            // 대금 미회수 위험을 담보하는 무보 보험(중소중견Plus+ 등)을 추천한다. 값은 이유 문구용 결제 방식 이름
            unpaidRisk: (buyerExport
                ? pays.filter(function (p) { return p !== 'prepay' && p !== 'lc'; }).map(function (p) { return "'" + label('q7', p) + "'"; }).join('·')
                : ''),
            wantsFund: issues.indexOf('fund') >= 0 || issues.indexOf('factoring') >= 0 || needs.indexOf('fund') >= 0,
            hasAny: function (list) { return list.some(function (t) { return tags.indexOf(t) >= 0; }); },
            whyTags: function (list) { return tagWhy(list.filter(function (t) { return tags.indexOf(t) >= 0; })); }
        };
        ctx.regionMatch = (reg && M.matchRegionalShinbo) ? M.matchRegionalShinbo(reg, ctx) : null;
        curCtx = ctx;
        var matchedProgs = [];
        var matchedIds = {};
        var priMap = {};
        (M.programs || []).forEach(function (pg, idx) {
            if (!M.links[pg.id]) return;
            var w = '';
            if (typeof pg.match === 'function') {
                w = pg.match(ctx) || '';
            } else {
                if (pg.st && pg.st.indexOf(st) < 0) return;
                if (pg.size && !has2(pg.size)) return;
                if (pg.item && !hasItem(pg.item)) return;
                if (pg.age && !pg.age.some(has2)) return;
                var hit = (pg.on || []).filter(function (t) { return tags.indexOf(t) >= 0; });
                if (hit.length) w = tagWhy(hit);
            }
            if (!w) return;
            var pri = pg.pri || 2;
            priMap[pg.id] = pri;
            if (pri === 1) add(pg.id, 7, w);
            matchedProgs.push({ id: pg.id, why: w, pri: pri, ord: idx });
            matchedIds[pg.id] = true;
        });
        q2EtcProgs.forEach(function (qp, j) {
            if (!M.links[qp.id] || matchedIds[qp.id]) return;
            matchedProgs.push({ id: qp.id, why: qp.why, pri: qp.pri, ord: 1000 + j });
            matchedIds[qp.id] = true;
        });
        matchedProgs.sort(function (x, y) { return (x.pri - y.pri) || (x.ord - y.ord); });

        // 8-2) 무조건 추천(고정 최상단, 2026-11-25):
        // - 연체된 수출대금(미수금) 회수 선택: 한국무역보험공사(K-SURE) 해외채권 회수지원 서비스를 최우선 강조 카드로 맨 앞 고정
        // - 소상공인·소기업: 소상공인 첫수출 전략을 비중있게(#1 강조 카드) 무조건 추천
        // - 지역신보 우대조건(장애인기업·사회적기업·청년·창업·재창업·ESG·혁신 등) 매칭 또는 소상공인·소기업: 관할 지역신보 우선 추천
        // - B2C 선택 기업: 아마존 입점전략·글로벌 쇼핑몰 판매지원(중진공)·해외 온라인 플랫폼 판로지원(소진공)을 무조건 추천
        var pinned = [];
        var featuredMap = {};
        if (issues.indexOf('overdue') >= 0) {
            var wOverdue = "'" + M.issues.overdue + "'를 골라서(최우선 추천 · 무역보험 미가입 미수채권 무료 컨설팅·성공불 추심대행)";
            add('debt-collect', 14, wOverdue);
            priMap['debt-collect'] = 1;
            featuredMap['debt-collect'] = true;
            pinned.push('debt-collect');
        }
        if (issues.indexOf('esg') >= 0) {
            var wEsg = "'" + M.issues.esg + "'을 골라서(EU CSDDD·CBAM·Scope 3, 주요 수출국별 ESG 항목, 지속가능경영보고서·정부 지원사업·액션 플랜)";
            add('esg-guide', 12, wEsg);
            priMap['esg-guide'] = 1;
            featuredMap['esg-guide'] = true;
            pinned.push('esg-guide');
        }
        var rmPin = ctx.regionMatch;
        if (has2('smallbiz') || has2('small')) {
            var wSmb = has2('smallbiz')
                ? '소상공인을 위한 첫수출 전략과 기관별 지원사업(6가지)을 먼저 보도록(필수 추천)'
                : '소기업의 첫 수출에 맞는 전략과 기관별 지원사업(6가지)을 먼저 보도록(필수 추천)';
            // 2026-12-15 평가서: '지금 필수' 고정은 소상공인, 또는 B2C 온라인 판매를 하는 소기업만. 그 밖의 소기업은 일반 추천으로 둔다
            if (has2('smallbiz') || ctx.b2c) {
                add('smb-strategy', 12, wSmb);
                priMap['smb-strategy'] = 1;
                featuredMap['smb-strategy'] = true;
                pinned.push('smb-strategy');
            } else {
                add('smb-strategy', 3, '소기업이라서(첫수출 전략·기관별 지원사업 참고)');
            }
            // 2026-12-07 작가님: 소상공인·소기업은 관할 지역신용보증재단(해당 지역 우대·특례보증 포함)을 앞쪽에서 우선 추천
            var rgPin = regionObj();
            var sizePin = has2('smallbiz') ? '소상공인' : '소기업';
            var wShinbo = (rmPin && rmPin.hasQ2Pref)
                ? (rgPin.label + ' 소재 ' + rmPin.q2Tags.slice(0, 2).join('·') + '·' + sizePin + '이라서(' + rgPin.shinbo + ' ' + rmPin.q2Names.slice(0, 2).join(', ') + ' 우선 확인)')
                : (rmPin && rmPin.names.length)
                    ? (rgPin.label + ' 소재 ' + sizePin + '이라서(' + rgPin.shinbo + ' ' + rmPin.names.slice(0, 2).join(', ') + ' 우선 확인)')
                    : rgPin
                        ? (rgPin.label + ' 소재 ' + sizePin + '이라서(' + rgPin.shinbo + ' 일반보증·협약보증·특례보증 우선 확인)')
                        : (sizePin + '이 가장 먼저 활용할 수 있는 관할 지역신용보증재단(전국 17개 재단) 보증이라서');
            add('seoul-shinbo', 11, wShinbo);
            priMap['seoul-shinbo'] = 1;
            pinned.push('seoul-shinbo');
        } else if (ctx.sme && rmPin && rmPin.hasQ2Pref) {
            // 2026-12-07 작가님: 지역신보에 장애인기업·사회적기업·청년·창업·재창업·ESG 등 해당 지역 우대보증이 있으면 바로 추천
            var wShinboPref = rmPin.rg.label + ' 소재 ' + rmPin.q2Tags.slice(0, 2).join('·') + ' 우대 해당이라서(' +
                rmPin.rg.shinbo + ' ' + rmPin.q2Names.slice(0, 2).join(', ') + ' 우선 확인)';
            add('seoul-shinbo', 11, wShinboPref);
            priMap['seoul-shinbo'] = 1;
            pinned.push('seoul-shinbo');
        }
        // 2026-12-14 작가님: 지역별 지역신보(사업장 소재지 시·도) 선택 시 해당 지역 경제진흥원도 함께 추천
        if (reg && reg.agency && M.links['regional-agency']) {
            var wAgency = "사업장 소재지로 '" + reg.label + " (" + reg.shinbo + ")'를 골라서(" +
                reg.agency.name + ' — ' + reg.agency.exportSupport + ')';
            var sbaPinned = (reg.v === 'seoul' && forms.indexOf('b2c') >= 0 && ctx.sme);
            if (!sbaPinned) {
                add('regional-agency', 10, wAgency);
                priMap['regional-agency'] = 1;
                pinned.push('regional-agency');
            }
        }
        if (forms.indexOf('b2c') >= 0) {
            var wAmz = "거래 형태로 'B2C 온라인 판매'를 골라서(필수 추천)";
            add('c-amazon', 10, wAmz);
            priMap['c-amazon'] = 1;
            pinned.push('c-amazon');
            // 2026-11-25 작가님: B2C 선택 시 중진공·소진공 온라인 판로 사업도 함께 무조건 추천
            // 2026-12-16: 중진공은 중소기업(sme) 대상, 소진공은 소상공인(또는 규모 미선택)만 추천
            if (ctx.sme) {
                add('gm-kosmes', 9, "거래 형태로 'B2C 온라인 판매'를 골라서(중소기업 대상, 모집 시기 공고 확인)");
                priMap['gm-kosmes'] = 1;
                pinned.push('gm-kosmes');
            }
            if (!nonSmallSize) {
                add('op-semas', 9, "거래 형태로 'B2C 온라인 판매'를 골라서(소상공인 대상, 모집 시기 공고 확인)");
                priMap['op-semas'] = 1;
                pinned.push('op-semas');
            }
            if (reg && reg.v === 'seoul' && ctx.sme) {
                add('sba-ecommerce', 9, "서울 소재 중소기업 + 'B2C 온라인 판매'를 골라서(SBA 9개 글로벌 채널 입점·마케팅 지원, 통상 3~4월 공고)");
                priMap['sba-ecommerce'] = 1;
                pinned.push('sba-ecommerce');
            }
            // 2026-11-30 작가님: B2C 선택 시 B2C 수출실적 인정받기 안내도 함께(기존 3곳 뒤)
            add('c-perf', 8, "거래 형태로 'B2C 온라인 판매'를 골라서(B2C 해외 배송을 수출실적으로 인정받는 방법 · 일부 공고 확인)");
            pinned.push('c-perf');
        } else if (reg && reg.v === 'seoul' && ctx.sme) {
            var sbaPts = (issues.indexOf('mall') >= 0 || issues.indexOf('promo') >= 0) ? 6 : 3;
            add('sba-ecommerce', sbaPts, "사업장 소재지로 '서울특별시'를 골라서(서울 소재 중소기업 전용 SBA 해외 온라인 시장 진출 지원사업 · 9개 글로벌 채널, 통상 3~4월 공고)");
        }

        // 2026-12-09 작가님: 수출 6단계 로드맵(단계별 꼭 챙길 것)을 모든 응답자에게 '먼저 볼 곳' 우선 추천(글로벌 진출 분야).
        // '지금 필수' 고정 카드(연체·ESG·소상공인 첫수출 전략) 바로 뒤, 다른 고정 추천 앞에 둔다.
        if (M.links['roadmap-must'] && M.roadmap) {
            var rmStage = M.roadmap.stage[a.q1] || 1;
            if (a.q1 === 's0' && M.roadmap.s0Deal[a.q1b]) rmStage = M.roadmap.s0Deal[a.q1b];
            add('roadmap-must', 12, '역량 진단부터 대금 회수까지 업무 순서를 6단계로 보고 단계마다 꼭 챙길 것을 점검하도록(우선 추천 · 지금은 ' +
                rmStage + '단계 ' + M.roadmap.names[rmStage] + '부터' +
                (featuredMap['smb-strategy'] ? ' · 첫수출 전략은 전략·지원사업, 이 로드맵은 업무 순서 점검용' : '') + ')');
            priMap['roadmap-must'] = 1;
            var rmAt = 0;
            pinned.forEach(function (id, i) { if (featuredMap[id]) rmAt = i + 1; });
            pinned.splice(rmAt, 0, 'roadmap-must');
        }

        // 수출실적 0 + 수출계약 보유 기업(DEAL_FUND): 전용 안내에 정리한 곳과 무보 금융·보험 상품은 다른 목록에서 뺀다
        var dfSkip = function (id) {
            if (!dealFundOn()) return false;
            var D = M.dealFund;
            if (D.coveredIds.indexOf(id) >= 0 || D.excludeIds.indexOf(id) >= 0) return true;
            var u = (M.links[id] && M.links[id].u) || '';
            return D.excludeUrl.some(function (x) { return u.indexOf(x) >= 0; });
        };
        // 회사 규모별 기관 자금·사업 거르기(2026-12-09, 2026-12-16 보강):
        // ① 소상공인은 중진공 자금 중 수출기업융자(구 신시장진출지원자금, kosmes-dom·glb, 전체 소상공인 가능)만 추천하고, 그 밖의 중진공 자금은
        //    가이드 응답으로 확인되는 적용 예외 요건(제조업 `mfg`, 사회적경제기업 `social`·`dis_social`)이 있을 때만 추천한다
        //    (정책자금 #kosmes-smallbiz). 혁신성장·초격차·신산업 분야, 소상공인 유예기업, 마일스톤자금 대상은 응답으로 확인할 수 없어 추천하지 않는다.
        // ② 소기업(소상공인 제외)·중기업·중견·대기업에게는 소상공인 전용 사업(semas-*·op-semas·op-semas-logi·hope·ibk-smallbiz)을 추천하지 않는다.
        //    소기업(소상공인 제외)의 소상공인 유예기업·성장 연계 예외는 추천 목록·건수에 넣지 않고 결과 화면 참고 안내 문구(M.smallSemasNote)로만 표시한다.
        // ③ 중견·대기업에게는 중소기업 전용(gm-kosmes)도 제외한다.
        var KOSMES_SMALL_OK = ['kosmes-dom', 'kosmes-glb'];
        var smallKosmesExc = has2('mfg') || has2('social') || has2('dis_social');
        var sizeSkip = function (id) {
            if (noExportBlocked(id)) return true;
            if (has2('smallbiz') && id.indexOf('kosmes-') === 0 && KOSMES_SMALL_OK.indexOf(id) < 0 && !smallKosmesExc) return true;
            if (sizeBlocked(id)) return true;
            return false;
        };
        matchedProgs = matchedProgs.filter(function (r) { return !dfSkip(r.id) && !sizeSkip(r.id); });

        // 자격 기준 거르기
        var list = order.filter(function (id) {
            if (dfSkip(id) || sizeSkip(id)) return false;
            if (id === 'k-domestic' && !kDomOk) return false;
            var sm = M.stageMap[id];
            if (sm && sm.hard && sm.s[st] === 0) return false;
            if (sm && sm.size && !has2(sm.size)) return false;
            return S[id] > 0;
        });
        list.sort(function (x, y) { return (S[y] - S[x]) || (order.indexOf(x) - order.indexOf(y)); });
        var why = function (id) {
            var best = R[id][0];
            R[id].forEach(function (r) { if (r[0] > best[0]) best = r; });
            return best[1];
        };
        // 로드맵 우선 추천(2026-12-09)은 한 칸을 더 늘려 기존 '먼저 볼 곳' 추천을 밀어내지 않는다
        var validPinned = pinned.filter(function (id) { return !!M.links[id] && !dfSkip(id) && !sizeSkip(id); });
        var topLimit = Math.max(3 + (validPinned.indexOf('roadmap-must') >= 0 ? 1 : 0), validPinned.length + 2);
        var unpinned = list.filter(function (id) { return validPinned.indexOf(id) < 0; });
        var topIds = validPinned.concat(unpinned).slice(0, topLimit);
        var progs = matchedProgs.filter(function (r) { return topIds.indexOf(r.id) < 0; });
        var progIds = progs.map(function (r) { return r.id; });
        var rest = list.filter(function (id) {
            if (topIds.indexOf(id) >= 0) return false;
            if (progIds.indexOf(id) >= 0) return false;
            if (id === 'at' && (progIds.indexOf('at-ops') >= 0 || progIds.indexOf('at-facility') >= 0)) return false;
            if (id === 'exim' && (progIds.indexOf('exim-growth') >= 0 || progIds.indexOf('exim-perform') >= 0 || progIds.indexOf('exim-promo') >= 0)) return false;
            return true;
        });
        var moreIds = rest.slice(0, 4);
        // 후순위 '더 찾아볼 곳': 고른 항목과 겹치는 묶음의 기관을 모두(위에서 나온 곳은 빼고)
        pays.forEach(function (p) { tags.push('pay:' + p); });
        if (has2('smallbiz')) tags.push('size:smallbiz');
        if (has2('small')) tags.push('size:small');
        if (has2('medium')) tags.push('size:medium');
        if (ctx.sme) tags.push('size:sme');
        var shown = topIds.concat(progIds, moreIds);
        var extra = [];
        (M.extra || []).forEach(function (g) {
            if (!g.on.some(function (t) { return tags.indexOf(t) >= 0; })) return;
            var ids = [];
            g.items.forEach(function (it) {
                if (!M.links[it.id] || shown.indexOf(it.id) >= 0 || dfSkip(it.id) || sizeSkip(it.id) || (it.id === 'k-domestic' && !kDomOk)) return;
                if (it.skipIf && it.skipIf.some(function (sid) { return shown.indexOf(sid) >= 0; })) return;
                if (it.st && it.st.indexOf(st) < 0) return;
                if (it.on && !it.on.some(function (t) { return tags.indexOf(t) >= 0; })) return;
                if (it.when && !it.when(ctx)) return;
                var sm = M.stageMap[it.id];
                if (sm && sm.hard && sm.s[st] === 0) return;
                ids.push(it.id); shown.push(it.id);
            });
            var gt = typeof g.t === 'function' ? g.t(ctx) : g.t;
            if (ids.length) extra.push({ t: gt, ids: ids });
        });
        // 정책금융·지원사업 3단계 강약 분류(2026-11-30):
        // core(핵심 추천, 기본 펼침 · 최대 6건) / sub(추가 검토, 기본 접힘) / ref(특수 조건·향후 참고, 기본 접힘)
        function isRefTier(r) {
            var id = r.id;
            if (r.sizeRef) return true;
            if (id === 'kosmes-urgent' || id === 'kosmes-trade' || id === 'semas-temp' || id === 'kodit-revive') return true;
            if (id === 'kibo-custom' || id === 'kibo-star' || id === 'kibo-invest' || id === 'kibo-oneclick') return true;
            if (id === 'hope') return !ctx.restart;
            if (id === 'biz-cert-mainbiz') return ctx.under3 && !ctx.mainbiz;
            if (id === 'pp-small' || id === 'pp-sme-mfg') return true;
            // 2027 중기부 통합공고: 공모·주관단체 참여 또는 대상 판별이 어려운 사업은 참고 칸(2026-12-16 작가님)
            if (id === 'mss-consortium' || id === 'mss-winwin' || id === 'mss-gbc' || id === 'mss-aroundx' || id === 'mss-ksc') return true;
            if (id === 'exim-growth' || id === 'exim-perform' || id === 'exim-promo') return ctx.sme && ctx.st <= 3 && ctx.rev <= 3;
            if (id === 'kodit-mature') return !(ctx.rev === 5 || ctx.st >= 5 || ctx.has2('mid'));
            if (id === 'k-branch') return ctx.st <= 2 && ctx.rev <= 2;
            if (ctx.st === 0 && (id === 'ksure-postship' || id === 'guarantee')) return true;
            return false;
        }
        function coreScore(r) {
            var id = r.id;
            if (id === 'debt-collect') return 100;
            if (id === 'claim') return 93;
            if (id === 'debt-writeoff') return 90;
            if (r.pri === 1) return 96;
            if (id === 'kita-fund') return ctx.st === 0 ? 72 : 82;
            var hasLc = ctx.pays && ctx.pays.indexOf('lc') >= 0;
            var wantsIns = !!(ctx.unpaidRisk || ctx.issues.indexOf('collect') >= 0 || ctx.issues.indexOf('importer') >= 0 || (ctx.buyerExport && (ctx.st === 0 || hasLc)));
            if (id === 'ksure-dplus') return (wantsIns && ctx.sme && (ctx.st <= 3 || ctx.rev <= 2)) ? 92 : (wantsIns && ctx.sme ? 86 : 70);
            if (id === 'ksure-group') return (wantsIns && ctx.sme && ctx.st <= 3) ? 90 : 72;
            if (id === 'ksure-agri') return (ctx.agri && wantsIns) ? 91 : 86;
            if (id === 'ksure-plus') return (wantsIns && (ctx.st >= 4 || ctx.rev >= 3 || !ctx.sme)) ? 90 : (wantsIns ? 85 : 71);
            var fixed = {
                'semas-innov': 91, 'semas-maker': 89, 'kosmes-dom': 89, 'kosmes-glb': 89,
                'women-accel': 88, 'at-ins': 88, 'at-pkg': 87, 'kfta-ins': 86, 'fx-option': 85, 'ksure-service': 90,
                'semas-retry': 87, 'kosmes-restart': 87, 'kodit-retry': 87, 'kibo-retry': 87, 'voucher': 87,
                'ksure-direct': 86, 'gm-kosmes': 86, 'op-semas': 86, 'c-amazon': 86,
                'semas-youth': 85, 'kodit-youth': 85, 'kibo-youth': 85, 'kibo-pre': 85, 'kibo-social': 85,
                'rnd-early': 84, 'rnd-leap': 85,
                'kibo-green': 84, 'kibo-content': 83, 'kibo-ip': 82, 'kibo-smart': 81,
                'ip-help': 85, 'ip-desk': 85, 'logi-support': 85, 'op-semas-logi': 85,
                'utradehub': 85, 'bok-local': 85, 'kita-perf': 85, 'customs': 85, 'fta-portal': 85,
                'at-ops': 83, 'innovation-voucher': 83, 'kosmes-devtech': 83, 'gobizkorea': 83,
                'pp-innov': 82, 'pp-green': 82, 'pp-excellent': 82,
                'bok-tf': 58
            };
            if (fixed[id]) return fixed[id];
            if (id === 'kodit-senior') return (ctx.senior || ctx.restart) ? 85 : 62;
            if (id === 'k-domestic') {
                if (ctx.st > 3) return 70;
                if (ctx.hasAny(['buyer', 'mall']) || ctx.b2c || (ctx.a && ctx.a.q1b === 'prep')) return 93;
                return 92;
            }
            if (id === 'sba-ecommerce') return (ctx.b2c || ctx.hasAny(['mall', 'promo'])) ? 93 : 91;
            if (id === 'regional-agency') return 92;
            if (id === 'seoul-shinbo') return (ctx.smallbiz || ctx.has2('small') || (ctx.regionMatch && ctx.regionMatch.hasQ2Pref)) ? 94 : (ctx.region && ctx.region.nonCapital ? 84 : 74);
            if (id === 'esg-guide') return ctx.issues.indexOf('esg') >= 0 ? 95 : 81;
            if (id === 'semas-general') return ctx.smallbiz ? 84 : 62;
            if (id === 'semas-online') return (ctx.smallbiz && ctx.b2c) ? 84 : 65;
            if (id === 'fx') return (ctx.issues.indexOf('fx') >= 0 || ctx.rev === 5) ? 85 : 68;
            if (id === 'ksure-postship') return (ctx.issues.indexOf('factoring') >= 0 || ctx.rev === 5) ? 85 : 66;
            if (id === 'trade-sure') return (ctx.st <= 3 && ctx.sme) ? 84 : 68;
            if (id === 'k-aitc') return ctx.hasAny(['promo']) ? 89 : (ctx.rev === 1 ? 81 : 65);
            if (id === 'kosmes-startup') return (ctx.pre || (!ctx.smallbiz && ctx.under3)) ? 82 : 68;
            if (id === 'kibo-rnd') return (ctx.lab || ctx.venture || ctx.innobiz) ? 81 : 68;
            if (id === 'rnd') return (ctx.venture || ctx.lab || ctx.rev === 3) ? 78 : 66;
            if (id === 'guarantee') return (ctx.rev === 4 && ctx.wantsFund) ? 81 : 69;
            if (id === 'credit') return (ctx.issues.indexOf('importer') >= 0 || ctx.dealFund || (ctx.st === 0 && ctx.buyerExport) || wantsIns) ? 91 : 80;
            if (id === 'ksight') return (ctx.dealFund || (ctx.st === 0 && ctx.directExport)) ? 82 : 65;
            if (id === 'pref-local') return ctx.wantsFund ? 78 : 74;
            if (id === 'pref-youth') return ctx.wantsFund ? 80 : 74;
            if (id === 'voucher-base-youth') return ctx.st <= 3 ? 91 : 76; // 2026-12-26 작가님: 청년기업 기반바우처 추천(수출 10만 달러 미만이면 핵심 추천 후보)
            if (id === 'pref-lab' || id === 'pref-mfg' || id === 'pref-cond') return ctx.wantsFund ? 74 : 68;
            if (id === 'hope') return ctx.restart ? 82 : 50;
            if (id.indexOf('ibk-') === 0) return 56;
            if (id.indexOf('exim-') === 0) return 52;
            return r.pri === 2 ? 68 : (r.pri === 3 ? 60 : 55);
        }
        var activeProgs = [], refProgs = [];
        progs.forEach(function (r) {
            if (isRefTier(r)) refProgs.push(r);
            else activeProgs.push(r);
        });
        var coreProgs = [], subProgs = [];
        if (activeProgs.length <= 6) {
            coreProgs = activeProgs.slice();
        } else {
            var ranked = activeProgs.map(function (r) { return { r: r, sc: coreScore(r) }; });
            ranked.sort(function (x, y) { return (y.sc - x.sc) || (x.r.pri - y.r.pri) || (x.r.ord - y.r.ord); });
            var pri1Cnt = activeProgs.filter(function (r) { return r.pri === 1; }).length;
            var coreCap = Math.max(6, pri1Cnt);
            var coreIds = {};
            ranked.forEach(function (item) {
                if (coreProgs.length < coreCap && (item.r.pri === 1 || item.sc >= 80)) {
                    coreProgs.push(item.r);
                    coreIds[item.r.id] = true;
                }
            });
            if (!coreProgs.length) {
                ranked.slice(0, Math.min(4, ranked.length)).forEach(function (item) {
                    coreProgs.push(item.r);
                    coreIds[item.r.id] = true;
                });
            }
            // 추가 검토(sub)는 기존 기관별 정렬 순서를 유지해 비교하기 쉽게 보여 준다
            subProgs = activeProgs.filter(function (r) { return !coreIds[r.id]; });
        }

        return {
            extra: extra,
            top: topIds.map(function (id) { return { id: id, why: why(id), pri: priMap[id] || 0, featured: !!featuredMap[id] }; }),
            progs: progs,
            progTiers: { core: coreProgs, sub: subProgs, ref: refProgs },
            more: moreIds.map(function (id) { return { id: id, why: why(id) }; }),
            localBiz: !!ctx.localBiz,
            consultTop: consultTop,
            urgentConsult: urgentConsult,
            etcNoMatch: etcNoMatch
        };
    }

    function curRegionMatch() {
        var rg = regionObj();
        if (!rg) return null;
        if (curCtx && curCtx.regionMatch && curCtx.regionMatch.rg && curCtx.regionMatch.rg.v === rg.v) {
            return curCtx.regionMatch;
        }
        return M.matchRegionalShinbo ? M.matchRegionalShinbo(rg, curCtx) : null;
    }
    function linkUrl(id) {
        if (id === 'policy-fund') {
            if (has2('smallbiz')) return 'policy-finance.html?org=semas';
            if (has2('mid') || has2('large')) return 'policy-finance.html';
            return 'policy-finance.html?org=kosmes';
        }
        if (id === 'seoul-shinbo') {
            var rm = curRegionMatch();
            if (rm) return rm.pageUrl;
        }
        if (id === 'regional-agency') {
            var rgAgU = regionObj();
            if (rgAgU && rgAgU.agency) return 'regional-agency.html#' + rgAgU.agency.anchor;
        }
        return M.links[id].u;
    }
    function linkTitle(id) {
        if (id === 'seoul-shinbo') {
            var rm = curRegionMatch();
            if (rm && rm.hasQ2Pref) return rm.rg.shinbo + ' (' + rm.q2Tags.slice(0, 2).join('·') + ' 우대)';
            if (rm) return rm.rg.shinbo + ' (' + rm.rg.short + ' 지역신보)';
        }
        if (id === 'regional-agency') {
            var rgAgT = regionObj();
            if (rgAgT && rgAgT.agency) return rgAgT.agency.name + ' (' + rgAgT.short + ' 경제진흥원)';
        }
        return M.links[id].t;
    }
    function linkDesc(id) {
        if (id === 'seoul-shinbo') {
            var rm = curRegionMatch();
            if (rm && rm.desc) return rm.desc;
        }
        if (id === 'regional-agency') {
            var rgAgD = regionObj();
            if (rgAgD && rgAgD.agency) {
                return rgAgD.label + ' 대표 기업·수출지원 기관 — 주요 사업: ' + rgAgD.agency.mainBiz + ' / 수출지원: ' + rgAgD.agency.exportSupport + '. 소재지 기준·세부 공고는 공식 누리집에서 확인하세요.';
            }
        }
        return (M.links[id] && M.links[id].d) || '';
    }
    function isExtLink(id) {
        return !!(M.links[id] && M.links[id].ext);
    }
    // 홈 서비스 분류 4개(2026-12-09 작가님 대안 1): 추천 순서는 그대로, 배지·개수만
    var SVC_CATS = [
        { k: 'fin', t: '정책자금·수출금융' },
        { k: 'ins', t: '무역보험·수출안전망' },
        { k: 'glb', t: '글로벌 진출' },
        { k: 'gov', t: '정부사업 매칭' }
    ];
    function svcCat(id) {
        var u = String(linkUrl(id) || '');
        if (/^policy-finance\.html/.test(u)) return 'fin';
        if (/^trade-insurance\.html/.test(u) || /ksure\.or\.kr/.test(u)) return 'ins';
        if (/^(government-support|biz-cert|regional-agency)\.html/.test(u) || /exportvoucher\.com/.test(u)) return 'gov';
        return 'glb';
    }
    function svcBadgeEl(id) {
        var k = svcCat(id);
        var c = SVC_CATS.filter(function (x) { return x.k === k; })[0];
        var b = el('span', 'eg-svc-badge is-' + k, c.t);
        return b;
    }
    // 분야별 보기(2026-12-09 작가님): 분야 버튼 → 그 분야 추천 목록(중요도 순), 항목은 그 자리에서 펼침
    var catData = null, catOpen = '', catReturnY = 0;
    function svcName(k) { var c = SVC_CATS.filter(function (x) { return x.k === k; })[0]; return c ? c.t : ''; }
    function buildCatData(rec) {
        var d = {}, seen = {};
        SVC_CATS.forEach(function (c) { d[c.k] = { items: [], extra: [] }; });
        function push(r, grp) {
            if (!r || seen[r.id] || !M.links[r.id]) return;
            seen[r.id] = 1;
            var badge = (r.featured || r.id === 'debt-collect') ? '지금 필수' : (r.pri === 1 ? '우선 검토' : '');
            d[svcCat(r.id)].items.push({ id: r.id, why: r.why || '', grp: grp, badge: badge });
        }
        var tiers = rec.progTiers || { core: rec.progs || [], sub: [], ref: [] };
        (rec.top || []).forEach(function (r) { push(r, '먼저 볼 곳'); });
        (tiers.core || []).forEach(function (r) { push(r, '핵심 추천'); });
        (tiers.sub || []).forEach(function (r) { push(r, '추가 검토'); });
        (tiers.ref || []).forEach(function (r) { push(r, '참고'); });
        (rec.more || []).forEach(function (r) { push(r, '함께 보면 좋은 곳'); });
        (rec.extra || []).forEach(function (g) {
            g.ids.forEach(function (id) {
                if (seen[id] || !M.links[id]) return;
                seen[id] = 1;
                d[svcCat(id)].extra.push({ id: id, grp: g.t });
            });
        });
        return d;
    }
    function catBtn(k, n, cls) {
        var b = el('button', cls + (n ? '' : ' is-zero'));
        b.type = 'button';
        b.dataset.egCat = k;
        b.disabled = !n;
        b.appendChild(el('span', 'eg-svc-badge is-' + k, svcName(k)));
        b.appendChild(el('strong', 'eg-svc-count-n', n + '건'));
        if (n) {
            var ic = el('i', 'fa-solid fa-chevron-right eg-svc-go');
            ic.setAttribute('aria-hidden', 'true');
            b.appendChild(ic);
        }
        b.setAttribute('aria-label', svcName(k) + ' 추천 ' + n + '건 보기');
        return b;
    }
    function renderSvcCount(rec) {
        var box = $('egSvcCount'), hub = $('egCatHub'), hubBtns = $('egCatHubBtns');
        catData = buildCatData(rec);
        var total = 0, extraTotal = 0;
        SVC_CATS.forEach(function (c) {
            total += catData[c.k].items.length;
            extraTotal += catData[c.k].extra.length;
        });
        if (box) {
            box.textContent = '';
            box.hidden = !total;
            if (total) {
                box.appendChild(el('span', 'eg-svc-count-t', '분야별 전체 추천 (' + total + '건)'));
                box.appendChild(el('span', 'eg-svc-count-hint', '‘먼저 볼 곳’·정책금융·지원사업·실무 안내 합계(중복 제외' + (extraTotal ? ', 관련 기관·포털 ' + extraTotal + '곳 별도' : '') + ') — 누르면 그 분야 추천만 모아 봅니다'));
                SVC_CATS.forEach(function (c) { box.appendChild(catBtn(c.k, catData[c.k].items.length, 'eg-svc-count-i')); });
            }
        }
        if (hub && hubBtns) {
            hubBtns.textContent = '';
            hub.hidden = !total;
            var hubTitle = $('egCatHubTitle');
            if (hubTitle) {
                hubTitle.textContent = '전체 추천 ' + total + '건' + (extraTotal ? '과 관련 기관·포털 ' + extraTotal + '곳' : '') + '을 분야별로 모아 두었습니다';
            }
            SVC_CATS.forEach(function (c) {
                hubBtns.appendChild(catBtn(c.k, catData[c.k].items.length, 'eg-svc-count-i'));
            });
        }
        vRes.classList.toggle('has-cat', !!total);
    }
    function renderCatView(k) {
        var v = $('egCatView');
        if (!v || !catData || !catData[k]) return;
        var d = catData[k];
        v.textContent = '';
        var back1 = el('button', 'eg-cat-back');
        back1.type = 'button';
        back1.dataset.egCatBack = '1';
        var bi = el('i', 'fa-solid fa-arrow-left'); bi.setAttribute('aria-hidden', 'true');
        back1.appendChild(bi);
        back1.appendChild(document.createTextNode(' 결과로 돌아가기'));
        v.appendChild(back1);
        var h = el('h3', 'eg-cat-h');
        h.tabIndex = -1;
        h.appendChild(el('span', 'eg-svc-badge is-' + k, svcName(k)));
        h.appendChild(document.createTextNode(' 추천 ' + d.items.length + '건'));
        v.appendChild(h);
        if (k === 'fin' && urlPreset === 'fund') v.appendChild(el('p', 'eg-note eg-cat-note', '정책자금 페이지에서 오셔서 정책자금·수출금융 추천을 먼저 보여 드립니다. 무역보험·글로벌 진출·정부사업 추천은 ‘결과로 돌아가기’에서 함께 보실 수 있습니다.'));
        v.appendChild(el('p', 'eg-note eg-cat-note', '먼저 볼 곳 → 핵심 → 추가 검토 → 참고 순(중요도 순)입니다. 항목을 누르면 추천 사유와 설명이 펼쳐집니다. 신청 자격·한도·일정은 각 기관 공고를 꼭 확인하세요.'));
        var ol = el('ol', 'eg-cat-list');
        d.items.forEach(function (it, i) {
            var li = el('li', 'eg-cat-li');
            var det = el('details', 'eg-cat-item');
            var sm = el('summary');
            sm.appendChild(el('span', 'eg-cat-n', String(i + 1)));
            var st = el('span', 'eg-cat-st');
            var top = el('span', 'eg-cat-tags');
            if (it.badge) top.appendChild(el('span', 'eg-pri-badge' + (it.badge === '지금 필수' ? ' is-featured' : ''), it.badge));
            top.appendChild(el('span', 'eg-cat-grp', it.grp));
            st.appendChild(top);
            st.appendChild(el('span', 'eg-cat-t', linkTitle(it.id)));
            sm.appendChild(st);
            var ch = el('i', 'fa-solid fa-chevron-down eg-cat-chev'); ch.setAttribute('aria-hidden', 'true');
            sm.appendChild(ch);
            det.appendChild(sm);
            var body = el('div', 'eg-cat-body');
            if (it.why) body.appendChild(el('p', 'eg-card-why', '추천 사유: ' + it.why));
            var ds = linkDesc(it.id);
            if (ds) body.appendChild(el('p', 'eg-card-d', ds));
            var cb = calBadgeEl(it.id);
            if (cb) body.appendChild(cb);
            var mbC = mssBadgeEl(it.id);
            if (mbC) body.appendChild(mbC);
            var go = linkEl(it.id, 'eg-card-go', '바로 가기');
            var gi = el('i', isExtLink(it.id) ? 'fa-solid fa-arrow-up-right-from-square' : 'fa-solid fa-arrow-right');
            gi.setAttribute('aria-hidden', 'true');
            go.appendChild(document.createTextNode(' '));
            go.appendChild(gi);
            body.appendChild(go);
            det.appendChild(body);
            li.appendChild(det);
            ol.appendChild(li);
        });
        v.appendChild(ol);
        if (d.extra.length) {
            var fx = el('details', 'eg-fold eg-cat-extra');
            var fs = el('summary');
            fs.appendChild(el('strong', 'eg-fold-title', '이 분야 관련 기관·포털 ' + d.extra.length + '곳 더 보기'));
            fx.appendChild(fs);
            var ul = el('ul', 'eg-more-list');
            d.extra.forEach(function (it) {
                var x = el('li');
                var aEl = linkEl(it.id, 'eg-more-link');
                if (isExtLink(it.id)) {
                    var ic = el('i', 'fa-solid fa-arrow-up-right-from-square pf-ext');
                    ic.setAttribute('aria-hidden', 'true');
                    aEl.appendChild(document.createTextNode(' '));
                    aEl.appendChild(ic);
                }
                x.appendChild(aEl);
                var dt = linkDesc(it.id);
                if (dt) x.appendChild(el('span', 'eg-prog-d', dt));
                ul.appendChild(x);
            });
            var fb = el('div', 'eg-fold-body');
            fb.appendChild(ul);
            fx.appendChild(fb);
            v.appendChild(fx);
        }
        var foot = el('div', 'eg-cat-foot');
        var cs = el('a', 'btn btn-primary eg-cat-consult', '이 분야 상담받기');
        cs.href = 'index.html#contact';
        cs.dataset.egCatConsult = k;
        foot.appendChild(cs);
        var back2 = el('button', 'btn btn-outline eg-cat-back2', '결과로 돌아가기');
        back2.type = 'button';
        back2.dataset.egCatBack = '1';
        foot.appendChild(back2);
        v.appendChild(foot);
    }
    function openCat(k, push) {
        if (!catData || !catData[k] || vRes.hidden) return;
        if (!catOpen) catReturnY = window.pageYOffset;
        renderCatView(k);
        catOpen = k;
        $('egCatView').hidden = false;
        vRes.classList.add('is-cat');
        if (push) hPush('cat', { cat: k });
        scrollToApp(true);
        var h = $('egCatView').querySelector('.eg-cat-h');
        if (h) try { h.focus({ preventScroll: true }); } catch (e) {}
        ga('guide_link_click', { target: 'cat:' + k });
    }
    function closeCat(noScroll) {
        if (!catOpen) return;
        catOpen = '';
        var v = $('egCatView');
        if (v) { v.hidden = true; v.textContent = ''; }
        vRes.classList.remove('is-cat');
        if (!noScroll) window.scrollTo(0, catReturnY);
    }
    function catBack() {
        var s = hs();
        if (s && s.eg === 'cat' && s.rid === rid) { history.back(); return; }
        closeCat();
    }
    function linkEl(id, cls, text) {
        var x = el('a', cls, text || linkTitle(id));
        x.href = linkUrl(id);
        x.dataset.egLink = id;
        if (isExtLink(id)) { x.target = '_blank'; x.rel = 'noopener noreferrer'; }
        return x;
    }
    // 2027 중기부 통합공고 상세 배지(기존 카드와 같은 사업, 2026-12-16 작가님) — 배지 여러 개를 담은 span 하나를 돌려준다
    function mssBadgeEl(id) {
        var list = M.mssLinks && M.mssLinks[id];
        if (!list || !list.length) return null;
        if (curCtx && !curCtx.sme) return null; // 통합공고는 중소기업·소상공인 대상(중견·대기업 결과에는 붙이지 않음)
        var wrap = el('span', 'eg-mss-tags');
        list.forEach(function (m) {
            var aM = el('a', 'eg-cal-tag eg-mss-tag');
            aM.href = 'government-support.html#' + m[0];
            aM.dataset.egLink = 'mss:' + m[0];
            aM.title = '2027 중소기업 수출지원사업 통합공고 상세 보기';
            aM.textContent = '2027 통합공고 ' + m[1];
            wrap.appendChild(aM);
        });
        return wrap;
    }
    function calBadgeEl(id) {
        var hint = M.calendarHints && M.calendarHints[id];
        if (!hint) return null;
        var aCal = el('a', 'eg-cal-tag');
        aCal.href = 'support-calendar.html#now';
        aCal.dataset.egLink = 'cal-hint:' + id;
        aCal.title = '수출캘린더에서 공고 일정 확인';
        var ic = el('i', 'fa-regular fa-calendar');
        ic.setAttribute('aria-hidden', 'true');
        aCal.appendChild(ic);
        aCal.appendChild(document.createTextNode(' ' + hint));
        return aCal;
    }

    /* ---------- 요약 문장 ---------- */
    function listLabels(qid, vals) { return arr(vals).map(function (v) { return label(qid, v); }).join(', '); }
    function q2Short() {
        var q2v = Array.isArray(a.q2) ? a.q2 : (a.q2 ? [a.q2] : []);
        var p = q2v.map(function (v) { return M.short.q2[v]; }).filter(Boolean);
        var hasSize = ['smallbiz', 'small', 'medium', 'mid', 'large'].some(function (v) { return q2v.indexOf(v) >= 0; });
        if (p.length && !hasSize) p.push('기업');
        return p.join(' ');
    }
    function oneLine() {
        var st = M.stages[stageIdx(a.q1)];
        var rv = revObj(a.q1r);
        var rg = regionObj();
        var who = (rg ? rg.short + ' 소재 ' : '') + (q2Short() || '기업');
        var bits = [listLabels('q3', items()), listLabels('q4', a.q4), listLabels('q5', a.q5)].filter(Boolean).join(' · ');
        var rvTxt = rv ? (rv.v === 'r0' ? '매출 없음' : '매출 ' + rv.short) : '';
        var s = isNoExport()
            ? ('수출실적(로컬수출 포함)·향후 수출계획 없음(내수기업' + (rvTxt ? ' · ' + rvTxt : '') + ')')
            : ('최근 1년(또는 전년도) 수출실적 ' + st.short + (rvTxt ? ' · ' + rvTxt : '') + ' 단계');
        var dl = dealObj();
        var paren = [dl ? '이번 건 계약금액 ' + dl.short : '', rvTxt].filter(Boolean).join(', ');
        if (!isNoExport() && a.q1 !== 's0' && a.q1b && a.q1b !== 'prep') s += '(진행 거래: ' + q1bShort() + (dl ? ', 이번 건 계약금액 ' + dl.short : '') + ')';
        if (!isNoExport() && a.q1 === 's0' && a.q1b) s = '수출실적이 아직 없고 ' + M.short.q1b[a.q1b] + (paren ? '(' + paren + ')' : '') + '인 단계';
        s += '의 ' + who + (bits ? '(' + bits + ')' : '') + '이고, ';
        var iss = arr(a.q6).map(function (k) { return k === 'etc' ? '기타' : M.issues[k]; });
        s += iss.length ? '가장 큰 어려움은 ' + iss.join(' / ') + '입니다.' : '어려운 점은 고르지 않았습니다.';
        return s;
    }
    function summaryText(withId) {
        var st = M.stages[stageIdx(a.q1)];
        var rg = regionObj();
        var L = [];
        L.push('[수출 가이드 결과]' + (withId && saved && saved.id ? ' 접수번호 ' + saved.id : ''));
        var s1 = isNoExport()
            ? '수출 여부: 수출실적(로컬수출 포함)·향후 수출계획 없음(내수기업)'
            : '수출실적(최근 1년 또는 전년도): ' + st.label;
        if (!isNoExport() && a.q1b) s1 += ' / 진행 거래: ' + q1bShort();
        if (!isNoExport() && dealObj()) s1 += ' / 이번 건 계약금액: ' + dealObj().label;
        L.push(s1);
        if (a.q1r) L.push('매출실적(최근 1년 또는 전년도): ' + label('q1r', a.q1r));
        if (rg) L.push('사업장 소재지: ' + rg.label + ' (' + rg.shinbo + (rg.nonCapital ? ' · 비수도권 지역우대 대상' : '') + ')');
        if (dealFundOn()) L.push('안내: 수출실적 0 + 수출계약 보유 기업 자금 안내 대상(무보 보증 제외·단기수출보험 포함, ' + (has2('smallbiz') ? '소상공인 경로' : '일반 중소기업 경로') + ')');
        if (!isNoExport()) L.push('거래 형태(희망 포함): ' + (listLabels('q4', a.q4) || '-'));
        L.push('창업 연차·우대 조건·규모: ' + (listLabels('q2', Array.isArray(a.q2) ? a.q2 : (a.q2 ? [a.q2] : [])) || '-') + ' / 품목: ' + (listLabels('q3', items()) || '-') + (isNoExport() ? '' : (' / 시장: ' + (listLabels('q5', a.q5) || '-'))));
        if (has2('proc_cert') && arr(a.q2proc).length) {
            var pNames = (M.q2ProcOpts || []).filter(function (o) { return arr(a.q2proc).indexOf(o.v) >= 0; }).map(function (o) { return o.label; });
            if (pNames.length) L.push('공공조달 제품 세부: ' + pNames.join(', '));
        }
        if (has2('pref_etc') && q2EtcValue()) L.push('기타(우대 조건): ' + q2EtcValue());
        L.push('어려운 점: ' + (arr(a.q6).filter(function (k) { return k !== 'etc'; }).map(function (k) { return M.issues[k]; }).concat(arr(a.q6).indexOf('etc') >= 0 ? ['기타'] : []).join(', ') || '-'));
        if (arr(a.q6).indexOf('etc') >= 0 && etcValue()) L.push('기타(찾는 서비스): ' + etcValue());
        var nd = needList(a).map(function (c) { return label('q8', c); }).filter(Boolean).join(', ');   // 옛 결과만(9번 질문은 2026-11-24 삭제)
        L.push('결제 방식: ' + (listLabels('q7', a.q7) || '-') + (nd ? ' / 필요: ' + nd : ''));
        if (scLine()) L.push(scLine());
        return L.join('\n');
    }

    /* ---------- 수출실적 0 + 수출계약 보유 기업 전용 자금 안내 (2026-11-24) ---------- */
    function renderDealFund() {
        var box = $('egDealFund'), D = M.dealFund;
        if (!box) return null;
        box.textContent = '';
        box.hidden = !dealFundOn();
        if (box.hidden) return null;
        var small = has2('smallbiz');
        var nonSmallBiz = !small && (has2('small') || has2('medium') || has2('mid') || has2('large'));
        var rg = regionObj();
        var tech = has2('venture') || has2('innobiz') || has2('lab');
        var youth = has2('youth');
        var under7 = has2('pre') || has2('startup') || has2('y7');
        var over7 = has2('y7p');
        var nego = a.q1b === 'nego';
        var dl = dealObj();
        var dfForms = arr(a.q4), dfIss = arr(a.q6), dfPays = arr(a.q7);
        var dfDirect = !dfForms.length || dfForms.some(function (f) { return f !== 'local' && f !== 'import'; });
        var dfInsFit = dfIss.indexOf('collect') >= 0 || dfIss.indexOf('importer') >= 0 || dfPays.some(function (p) { return p !== 'prepay' && p !== 'lc'; });
        function chkTag() { return el('span', 'eg-df-chk', '공고 확인'); }
        function ic(cls) { var i = el('i', cls); i.setAttribute('aria-hidden', 'true'); return i; }

        var head = el('div', 'eg-df-head');
        head.appendChild(el('span', 'eg-df-badge', '우리 회사 맞춤 안내'));
        head.appendChild(el('h4', 'eg-df-title', D.title));
        box.appendChild(head);
        var intro = '수출실적은 아직 없지만 ' + (nego ? '바이어와 협상·샘플을 진행 중인' : '수출 주문(계약)을 받은') + ' 회사' +
            (dl ? '(이번 건 계약금액 ' + dl.short + ')' : '') + '를 위한 자금·무역보험 안내입니다. ' +
            '실적이 없어도 열려 있는 자금·보증과 단기수출보험·국외신용조사를 기관별로 정리하고, 어떤 순서로 가면 좋은지 차례로 설명해 드립니다.';
        box.appendChild(el('p', 'eg-df-intro', intro));
        var notes = el('ul', 'eg-df-notes');
        var noteTexts = [];
        if (dl && D.bigDeal.indexOf(a.q1c) >= 0) { notes.appendChild(el('li', 'is-strong', D.bigNote)); noteTexts.push(D.bigNote); }
        if (nego) { notes.appendChild(el('li', null, D.negoNote)); noteTexts.push(D.negoNote); }
        notes.appendChild(el('li', null, D.ksureNote));
        noteTexts.push(D.ksureNote);
        box.appendChild(notes);

        // 1) 기관별 한눈에 보기
        box.appendChild(el('h5', 'eg-df-sub', '① 기관별로 한눈에 보기'));
        var grid = el('div', 'eg-df-grid');
        var rowData = [];
        var rmDf = curRegionMatch();
        var isSmallOrBiz = small || has2('small') || !!(rmDf && rmDf.hasQ2Pref && !nonSmallBiz);
        var orderedRows = D.rows.slice();
        if (isSmallOrBiz || (rmDf && rmDf.hasQ2Pref)) {
            orderedRows.sort(function (x, y) {
                var rx = x.regional ? 0 : (x.ins ? 1 : (x.small ? 2 : 3));
                var ry = y.regional ? 0 : (y.ins ? 1 : (y.small ? 2 : 3));
                return rx - ry;
            });
        }
        orderedRows.forEach(function (r) {
            if (r.small && nonSmallBiz) return;
            if (r.directOnly && !dfDirect) return;
            if (r.link && (sizeBlocked(r.link) || noExportBlocked(r.link))) return; // 중견·대기업에게 중소 전용 기관 카드는 빼기(2026-12-17)
            var card = el('article', 'eg-df-card is-' + r.st);
            if ((r.tech && tech) || (r.small && small) || (r.regional && (rg || isSmallOrBiz)) || (r.ins && dfInsFit)) card.classList.add('is-fit');
            var top = el('div', 'eg-df-card-top');
            var stTxt = r.stText || D.statusLabel[r.st];
            var orgName = (r.regional && rg)
                ? (rmDf && rmDf.hasQ2Pref ? (rg.shinbo + ' (' + rmDf.q2Tags.slice(0, 2).join('·') + ' 우대)') : (rg.shinbo + ' (' + rg.label + ')'))
                : r.org;
            top.appendChild(el('strong', 'eg-df-org', orgName));
            top.appendChild(el('span', 'eg-df-st is-' + r.st, stTxt));
            card.appendChild(top);
            var prodTxt = (r.regional && rmDf && rmDf.names.length)
                ? rmDf.names.slice(0, 3).join(' · ')
                : r.product;
            card.appendChild(el('p', 'eg-df-prod', prodTxt));
            var fits = [];
            if (r.ins && dfInsFit) { var fIns = '대금 미회수·바이어 신용 확인에 대비해 선적 전 단기수출보험과 국외기업 신용조사를 꼭 함께 챙기세요.'; card.appendChild(el('p', 'eg-df-fit', fIns)); fits.push(fIns); }
            if (r.tech && tech) { var f1 = '벤처·이노비즈·연구소를 고르셔서 기보가 잘 맞을 수 있습니다.'; card.appendChild(el('p', 'eg-df-fit', f1)); fits.push(f1); }
            if (r.small && small) { var f2 = '소상공인을 고르셔서 지금 바로 볼 수 있는 자금입니다.'; card.appendChild(el('p', 'eg-df-fit', f2)); fits.push(f2); }
            if (r.regional && (rg || isSmallOrBiz)) {
                var sizeName = small ? '소상공인' : (has2('small') ? '소기업' : '기업');
                var fReg = (rmDf && rmDf.hasQ2Pref)
                    ? (rg.label + ' 소재 ' + rmDf.q2Tags.slice(0, 2).join('·') + ' 우대 해당 — 관할 ' + rg.shinbo + '의 ' + rmDf.q2Names.slice(0, 2).join(', ') + '을 우선 확인하세요.')
                    : rg
                        ? (rg.nonCapital
                            ? (rg.label + ' 소재 비수도권 ' + sizeName + '이라 관할 ' + rg.shinbo + ' 지자체 협약보증·이차보전과 비수도권 지역우대 혜택을 우선 확인하세요.')
                            : (rg.label + ' 소재 ' + sizeName + '이라 관할 ' + rg.shinbo + ' 일반보증·협약보증·특례보증을 우선 확인하세요.'))
                        : (sizeName + '이 가장 먼저 활용할 수 있는 관할 지역신용보증재단 일반보증·협약보증·특례보증을 우선 확인하세요.');
                card.appendChild(el('p', 'eg-df-fit', fReg));
                fits.push(fReg);
            }
            if (r.contract && nego) { var f3 = '계약서에 서명한 뒤 신청할 수 있습니다.'; card.appendChild(el('p', 'eg-df-fit is-wait', f3)); fits.push(f3); }
            var ul = el('ul', 'eg-df-pts');
            var ptTexts = [];
            r.pts.forEach(function (p) {
                if (p.youth && !youth) return;
                if (p.small && !small) return;
                if (p.age && small && !(has2('mfg') || has2('social') || has2('dis_social'))) return; // 소상공인은 예외 요건 확인 시에만 중진공 일반 자금(2026-12-09)
                var li = el('li', null, p.t);
                var ptStr = p.t;
                if (p.age && (under7 || over7)) {
                    var ageNote = under7 ? ' → 고르신 업력이면 혁신창업사업화자금입니다.' : ' → 고르신 업력이면 신성장기반자금입니다.';
                    li.appendChild(el('strong', 'eg-df-me', ageNote));
                    ptStr += ageNote;
                }
                if (p.chk) { li.appendChild(document.createTextNode(' ')); li.appendChild(chkTag()); ptStr += ' [공고 확인]'; }
                ul.appendChild(li);
                ptTexts.push(ptStr);
            });
            card.appendChild(ul);
            var whereTxt = (r.regional && rg) ? (rg.shinbo + ' 관할 지점 또는 비대면 보증드림 앱') : r.where;
            var wh = el('p', 'eg-df-where');
            wh.appendChild(ic('fa-solid fa-location-dot'));
            wh.appendChild(document.createTextNode(' 신청: ' + whereTxt));
            card.appendChild(wh);
            var rUrl = '', rSubUrl = '';
            if (r.link && M.links[r.link]) {
                rUrl = absUrl(linkUrl(r.link));
                var goLabel = r.linkLabel || ((r.regional && rg) ? (rg.shinbo + ' 주요 상품 보기') : (r.regional ? '전국 17개 지역신보 보기' : '자세히 보기'));
                var go = linkEl(r.link, 'eg-df-go', goLabel);
                go.dataset.egLink = 'deal-fund:' + r.link;
                go.appendChild(document.createTextNode(' '));
                go.appendChild(ic(isExtLink(r.link) ? 'fa-solid fa-arrow-up-right-from-square' : 'fa-solid fa-arrow-right'));
                if (r.subLink && M.links[r.subLink]) {
                    rSubUrl = absUrl(linkUrl(r.subLink));
                    var linksWrap = el('div', 'eg-df-links');
                    linksWrap.appendChild(go);
                    var go2 = linkEl(r.subLink, 'eg-df-go', r.subLinkLabel || linkTitle(r.subLink));
                    go2.dataset.egLink = 'deal-fund:' + r.subLink;
                    go2.appendChild(document.createTextNode(' '));
                    go2.appendChild(ic(isExtLink(r.subLink) ? 'fa-solid fa-arrow-up-right-from-square' : 'fa-solid fa-arrow-right'));
                    linksWrap.appendChild(go2);
                    card.appendChild(linksWrap);
                } else {
                    card.appendChild(go);
                }
            }
            grid.appendChild(card);
            rowData.push({ org: orgName, status: stTxt, product: prodTxt, fits: fits, pts: ptTexts, where: whereTxt, url: rUrl, subUrl: rSubUrl });
        });
        box.appendChild(grid);

        // 2) 추천 순서
        function pathEl(P) {
            var ol = el('ol', 'eg-df-steps');
            P.steps.forEach(function (stp) {
                var li = el('li');
                var h = el('strong', 'eg-df-step-h', stp.h);
                li.appendChild(h);
                if (stp.contract && nego) { li.appendChild(document.createTextNode(' ')); li.appendChild(el('span', 'eg-df-wait', '계약 후')); }
                li.appendChild(el('p', 'eg-df-why', stp.why));
                ol.appendChild(li);
            });
            return ol;
        }
        function pathData(P) {
            return {
                title: P.t,
                steps: P.steps.map(function (stp) {
                    return { h: stp.h, wait: !!(stp.contract && nego), why: stp.why };
                })
            };
        }
        var main = small ? D.paths.small : D.paths.sme;
        var other = small ? D.paths.sme : D.paths.small;
        var showOther = small || (!has2('medium') && !has2('mid') && !has2('large'));
        box.appendChild(el('h5', 'eg-df-sub', '② ' + main.t));
        box.appendChild(pathEl(main));
        if (showOther) {
            var det = el('details', 'eg-df-other');
            det.appendChild(el('summary', null, small ? '일반 중소기업(소상공인이 아닌 경우) 순서 보기' : '상시근로자 5~10인 미만(소상공인)에 해당한다면? 순서 보기'));
            det.appendChild(pathEl(other));
            box.appendChild(det);
        }

        // 3) 준비 서류
        box.appendChild(el('h5', 'eg-df-sub', '③ 미리 준비하면 좋은 서류'));
        var dul = el('ul', 'eg-df-docs');
        var docTexts = [];
        D.docs.forEach(function (d) {
            var dt = nego && d.nego ? d.t + ' — ' + d.nego : d.t;
            dul.appendChild(el('li', null, dt));
            docTexts.push(dt);
        });
        box.appendChild(dul);
        box.appendChild(el('p', 'eg-note', '기관마다 요구하는 서류가 다르니 상담 때 목록을 꼭 받아 두세요.'));

        box.appendChild(el('p', 'eg-df-disc', D.disclaimer));
        return {
            title: D.title,
            intro: intro,
            notes: noteTexts,
            rows: rowData,
            mainPath: pathData(main),
            otherPath: pathData(other),
            docs: docTexts,
            disclaimer: D.disclaimer
        };
    }

    /* ---------- 수출 6단계 로드맵 한 줄 ---------- */
    function renderRoadmap() {
        var box = $('egRoadmap'), R = M.roadmap;
        if (!box || !R) return null;
        box.textContent = '';
        if (isNoExport()) { box.hidden = true; return null; }
        box.hidden = false;
        var main = R.stage[a.q1] || 1;
        if (a.q1 === 's0' && R.s0Deal[a.q1b]) main = R.s0Deal[a.q1b];
        function stepLink(n, cls, text) {
            var x = el('a', cls, text);
            x.href = R.url + '#step' + n;
            x.dataset.egLink = 'roadmap-step' + n;
            return x;
        }
        var ic = el('i', 'fa-solid fa-route');
        ic.setAttribute('aria-hidden', 'true');
        box.appendChild(ic);
        box.appendChild(document.createTextNode(' '));
        var top = el('a', 'eg-more-link', '수출 6단계 로드맵');
        top.href = R.url;
        top.dataset.egLink = 'roadmap-top';
        box.appendChild(top);
        box.appendChild(document.createTextNode('에서는 '));
        box.appendChild(stepLink(main, 'eg-roadmap-main', main + '단계 ' + R.names[main] + '부터 보세요'));
        var rel = [];
        arr(a.q6).forEach(function (k) {
            var n = R.issue[k];
            if (n && n !== main && rel.indexOf(n) < 0) rel.push(n);
        });
        rel.sort();
        if (rel.length) {
            box.appendChild(el('span', 'eg-roadmap-rel', ' · 고른 어려움과 관련된 단계: '));
            rel.forEach(function (n, i) {
                if (i) box.appendChild(document.createTextNode(', '));
                box.appendChild(stepLink(n, 'eg-more-link', n + '단계 ' + R.names[n]));
            });
        }
        var rmText = box.textContent.replace(/\s+/g, ' ').trim();
        // 1단계 역량 진단 체크 결과(2026-12-10): 했으면 '아직' 항목, 안 했으면 권하는 한 줄
        var sc = el('span', 'eg-roadmap-sc');
        if (Array.isArray(a.sc)) {
            var N = M.selfCheck.names;
            sc.appendChild(document.createTextNode('1단계 역량 진단 ‘아직’: ' +
                (a.sc.length ? a.sc.map(function (n) { return N[n]; }).join(', ') : '없음(모두 예)') + ' '));
        } else {
            // 2026-12-15 작가님(이용 순서 ① 셀프체크 → ② 수출 가이드 → ③ 90일 실행계획): 셀프체크는 선택이며 가이드 앞 단계
            sc.appendChild(document.createTextNode('수출역량 셀프체크(선택, 10문항)를 하지 않으셨습니다. 셀프체크는 수출 가이드 앞 단계로, 체크한 뒤 가이드를 다시 하면 추천에 함께 반영됩니다. '));
        }
        var scA = el('a', 'eg-more-link', Array.isArray(a.sc) ? '다시 체크' : '셀프체크 하기');
        scA.href = R.url + '#self-check';
        scA.dataset.egLink = 'roadmap-selfcheck';
        sc.appendChild(scA);
        box.appendChild(sc);
        // 90일 수출 실행계획(export-plan.html, 2026-12-10 작가님): 이 답으로 계획을 만든다.
        // 수출실적 10만 달러 이상(s4~s6)은 원할 때만 만들도록 작게 보여 준다(작가님: '선택').
        // 90일 실행계획 화면에서 '수출 가이드 하고 계획 만들기'로 왔으면(sessionStorage 'xpWant', 2026-12-11) 실적과 상관없이 단추로 강조한다
        var want = false;
        try { want = sessionStorage.getItem('xpWant') === '1'; } catch (e) {}
        var opt = /^s[456]$/.test(a.q1) && !want;
        var pl = el('span', 'eg-roadmap-plan' + (opt ? ' is-optional' : '') + (want ? ' is-want' : ''));
        pl.appendChild(document.createTextNode(want
            ? '90일 실행계획을 만들러 오셨습니다. 이 결과(셀프체크 포함)로 이어서 계획을 만드세요. '
            : opt
            ? '필요하시면 이 답으로 90일 할 일 목록을 만들 수 있습니다(선택). '
            : '이 답으로 1~30일·31~60일·61~90일 할 일을 정리해 체크하고, 오주현 경영지도사와 함께 관리할 수 있습니다. '));
        var plA = el('a', opt ? 'eg-more-link' : 'btn btn-primary eg-plan-btn', want ? '이 결과로 90일 실행계획 만들기 →' : '90일 수출 실행계획 만들기');
        plA.href = 'export-plan.html';
        plA.dataset.egLink = 'export-plan';
        plA.addEventListener('click', function () {
            try {
                var keep = {};
                ['q1', 'q1b', 'q1c', 'q2', 'q3', 'q4', 'q5', 'q6', 'q6fund', 'q7', 'sc'].forEach(function (k) { if (a[k] != null) keep[k] = a[k]; });
                // '기타'에 적은 글은 90일 계획 쪽에서 과제로만 바꾸고 바로 지운다(계획·시트에 글은 남기지 않음, 2026-12-11)
                if (arr(a.q6).indexOf('etc') >= 0 && etcValue()) keep.q6etc = etcValue();
                sessionStorage.setItem('xpFromGuide', JSON.stringify({ a: keep, sum: (lastSummary || '').split('\n')[0].slice(0, 300) }));
                if (lastReport) localStorage.setItem(LAST_REPORT_KEY, JSON.stringify(lastReport));
            } catch (e) {}
        });
        pl.appendChild(plA);
        box.appendChild(pl);
        return { text: rmText, url: absUrl(R.url + '#step' + main) };
    }

    /* ---------- 한눈에 보는 추천 우선순위 + 상단 1줄 이동 바 + 각 단계 끝 이동 줄 (2026-11-30) ---------- */
    var sbarSteps = [];
    var sbarBound = false;
    var sbarRaf = 0;

    function syncSbarTop() {
        var hdr = document.querySelector('header');
        var top = 0;
        if (hdr && window.getComputedStyle && getComputedStyle(hdr).position === 'fixed') {
            top = Math.round(hdr.getBoundingClientRect().height || hdr.offsetHeight || 0);
        }
        if (document.documentElement && document.documentElement.style) {
            document.documentElement.style.setProperty('--eg-sbar-top', top + 'px');
        }
        return top;
    }

    function updateStickyBar() {
        var bar = $('egStickyBar'), plan = $('egActionPlan');
        if (!bar || !plan || vRes.hidden || plan.hidden || !sbarSteps.length) {
            if (bar) { bar.hidden = true; bar.classList.remove('is-show'); }
            return;
        }
        var top = syncSbarTop();
        // 결과 화면을 보는 동안에는 계속 떠 있게 한다(2026-12-03 작가님: 조금만 움직여도 사라져 불편).
        // 예전에는 '한눈에 보는 추천 우선순위' 상자가 화면에서 완전히 지나간 뒤에만 보이고, 다시 조금 올리면 숨었다.
        // 이제는 결과 제목('가이드 결과')이 바 아래로 지나가면 결과가 끝날 때까지 계속 보이고,
        // 결과 맨 위(제목이 보이는 곳)나 그 위 페이지 소개 영역으로 올라갈 때만 숨는다(제목을 가리지 않게).
        var resRect = vRes.getBoundingClientRect();
        var titleEl = $('egResTitle');
        var titleBottom = titleEl ? titleEl.getBoundingClientRect().bottom : resRect.top;
        var showBar = titleBottom < top + 48 && resRect.bottom > top + 60;
        bar.hidden = false;
        bar.classList.toggle('is-show', showBar);
        if (!showBar) return;

        // 현재 보고 있는 단계 강조
        var barH = Math.round(bar.getBoundingClientRect().height || 44);
        var threshold = top + barH + 44;
        var activeHref = sbarSteps[0].href;
        var targets = sbarSteps.map(function (s) { return s.href; }).concat(['#egConsult']);
        targets.forEach(function (href) {
            var targetEl = $(href.slice(1));
            if (targetEl && !targetEl.hidden && targetEl.getBoundingClientRect().top <= threshold) {
                activeHref = href;
            }
        });
        bar.querySelectorAll('.eg-sbar-btn[data-sbar-href]').forEach(function (btn) {
            var on = btn.dataset.sbarHref === activeHref;
            btn.classList.toggle('is-active', on);
            if (on) btn.setAttribute('aria-current', 'location');
            else btn.removeAttribute('aria-current');
        });
    }

    function bindStickyBar() {
        if (sbarBound) return;
        sbarBound = true;
        var onMove = function () {
            if (sbarRaf) return;
            sbarRaf = (window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); })(function () {
                sbarRaf = 0;
                updateStickyBar();
            });
        };
        window.addEventListener('scroll', onMove, { passive: true });
        window.addEventListener('resize', onMove, { passive: true });
    }

    function selectStep(href) {
        var plan = $('egActionPlan');
        if (plan) {
            plan.querySelectorAll('.eg-plan-step[data-step-href]').forEach(function (card) {
                var on = card.dataset.stepHref === href;
                card.classList.toggle('is-selected', on);
                if (on) card.setAttribute('aria-current', 'step');
                else card.removeAttribute('aria-current');
            });
        }
        vRes.querySelectorAll('.eg-step-sec').forEach(function (sec) {
            sec.classList.toggle('is-selected', ('#' + sec.id) === href);
        });
        var bar = $('egStickyBar');
        if (bar) {
            bar.querySelectorAll('.eg-sbar-btn[data-sbar-href]').forEach(function (btn) {
                var on = btn.dataset.sbarHref === href;
                btn.classList.toggle('is-active', on);
                if (on) btn.setAttribute('aria-current', 'location');
                else btn.removeAttribute('aria-current');
            });
        }
    }

    function renderStickyBar(steps) {
        var bar = $('egStickyBar');
        if (!bar) return;
        bar.textContent = '';
        sbarSteps = steps.slice();
        if (!steps.length) { bar.hidden = true; bar.classList.remove('is-show'); return; }

        var inner = el('div', 'eg-sbar-in');
        steps.forEach(function (stItem, idx) {
            var btn = el('a', 'eg-sbar-btn' + (stItem.urgent ? ' is-urgent' : ''));
            btn.href = stItem.href;
            btn.dataset.sbarHref = stItem.href;
            btn.dataset.egLink = 'sbar-step-' + (idx + 1);
            btn.appendChild(el('span', 'eg-sbar-n', String(idx + 1)));
            btn.appendChild(document.createTextNode(' ' + stItem.short));
            btn.addEventListener('click', function () { selectStep(stItem.href); });
            inner.appendChild(btn);
        });

        var cBtn = el('a', 'eg-sbar-btn', '상담');
        cBtn.href = '#egConsult';
        cBtn.dataset.sbarHref = '#egConsult';
        cBtn.dataset.egLink = 'sbar-consult';
        cBtn.addEventListener('click', function () { selectStep(''); });
        inner.appendChild(cBtn);

        var upBtn = el('a', 'eg-sbar-btn is-top');
        upBtn.href = '#egActionPlan';
        upBtn.dataset.egLink = 'sbar-plan-top';
        var upIc = el('i', 'fa-solid fa-arrow-up');
        upIc.setAttribute('aria-hidden', 'true');
        upBtn.appendChild(upIc);
        upBtn.appendChild(document.createTextNode(' 확인 순서'));
        inner.appendChild(upBtn);

        bar.appendChild(inner);
        bindStickyBar();
        syncSbarTop();
        updateStickyBar();
    }

    function renderStepNavs(steps) {
        // 이전에 붙였던 항목 이동 줄·번호 배지·구획 클래스 정리
        vRes.querySelectorAll('.eg-step-nav, .eg-step-tag, .eg-step-picked').forEach(function (n) {
            if (n.parentNode) n.parentNode.removeChild(n);
        });
        vRes.querySelectorAll('.eg-step-sec').forEach(function (sec) {
            sec.classList.remove('eg-step-sec', 'is-selected');
        });
        steps.forEach(function (stItem, idx) {
            var sec = $(stItem.href.slice(1));
            if (!sec || sec.hidden) return;
            sec.classList.add('eg-step-sec');

            // 섹션 제목에 '01'·'02'·'03' 번호 배지와 '선택한 항목' 표시 추가
            var h = sec.querySelector ? sec.querySelector('.eg-sub, .eg-df-title') : null;
            if (h) {
                var tag = el('span', 'eg-step-tag' + (stItem.urgent ? ' is-urgent' : ''), stItem.n);
                h.insertBefore ? h.insertBefore(tag, h.firstChild || null) : h.appendChild(tag);
                h.appendChild(el('span', 'eg-step-picked', '선택한 항목'));
            }

            var nav = el('div', 'eg-step-nav');
            var next = steps[idx + 1] || null;
            var nextLink = el('a', 'eg-step-next');
            if (next) {
                nextLink.href = next.href;
                nextLink.dataset.egLink = 'step-nav-next-' + (idx + 2);
                nextLink.appendChild(document.createTextNode('다음: ' + next.n + ' ' + next.title + ' '));
                nextLink.addEventListener('click', function () { selectStep(next.href); });
            } else {
                nextLink.href = '#egConsult';
                nextLink.dataset.egLink = 'step-nav-consult';
                nextLink.appendChild(document.createTextNode('이 내용으로 1:1 상담받기 '));
                nextLink.addEventListener('click', function () { selectStep(''); });
            }
            var dIc = el('i', 'fa-solid fa-arrow-down');
            dIc.setAttribute('aria-hidden', 'true');
            nextLink.appendChild(dIc);
            nav.appendChild(nextLink);

            var topLink = el('a', 'eg-step-up');
            topLink.href = '#egActionPlan';
            topLink.dataset.egLink = 'step-nav-top-' + (idx + 1);
            var uIc = el('i', 'fa-solid fa-arrow-up');
            uIc.setAttribute('aria-hidden', 'true');
            topLink.appendChild(uIc);
            topLink.appendChild(document.createTextNode(' 확인 순서 목차'));
            nav.appendChild(topLink);

            sec.appendChild(nav);
        });
    }

    function renderActionPlan(rec) {
        var box = $('egActionPlan');
        if (!box) return;
        box.textContent = '';
        var steps = [];
        var tiers = rec.progTiers || { core: [], sub: [], ref: [] };
        var itemBox = $('egItemGuide');
        var itemLabels = listLabels('q3', items());

        // 본문 위→아래 실제 순서대로 01~04 항목을 구성해 스크롤 흐름과 번호를 일치시킨다
        if (dealFundOn()) {
            steps.push({
                title: '수출계약 맞춤 자금·무역보험',
                short: '자금·보험',
                desc: '수출실적 0 + 협상·계약 단계의 기관별 자금 순서와 단기수출보험·국외신용조사',
                href: '#egDealFund',
                go: '자금·보험 보기'
            });
        }
        if (rec.top.length) {
            var topNames = rec.top.slice(0, 2).map(function (r) { return linkTitle(r.id); });
            var topDesc = topNames.join(' · ') + (rec.top.length > 2 ? ' 외 ' + (rec.top.length - 2) + '건' : '');
            steps.push({
                title: rec.urgentConsult ? '긴급 대응 먼저 확인' : '먼저 볼 핵심 가이드',
                short: rec.urgentConsult ? '긴급 대응' : '핵심 가이드',
                desc: topDesc,
                href: '#egTopWrap',
                go: rec.urgentConsult ? '긴급 대응 보기' : '가이드 보기',
                urgent: !!rec.urgentConsult
            });
        }
        if (itemBox && !itemBox.hidden && itemLabels) {
            var moreHint = rec.more.length ? ' · ' + linkTitle(rec.more[0].id) : '';
            steps.push({
                title: '품목 규제·실무 체크',
                short: '품목·실무',
                desc: itemLabels + ' 필수 규제·추천 기관' + moreHint,
                href: '#egItemGuide',
                go: '품목·실무 보기'
            });
        }
        if (!dealFundOn() && tiers.core.length) {
            var coreNames = tiers.core.slice(0, 2).map(function (r) { return linkTitle(r.id); });
            var coreDesc = coreNames.join(' · ') + (tiers.core.length > 2 ? ' 등 핵심 ' + tiers.core.length + '건' : '') +
                (rec.progs.length > tiers.core.length ? ' (이 섹션 ' + rec.progs.length + '건 중)' : '');
            steps.push({
                title: '정책금융·무역보험·지원사업',
                short: '금융·무역보험',
                desc: coreDesc,
                href: '#egProgBox',
                go: '핵심 ' + tiers.core.length + '건 보기'
            });
        } else if (dealFundOn() && tiers.core.length) {
            var dfCoreNames = tiers.core.slice(0, 2).map(function (r) { return linkTitle(r.id); });
            steps.push({
                title: '무역보험·추가 지원사업',
                short: '보험·지원',
                desc: dfCoreNames.join(' · ') + (tiers.core.length > 2 ? ' 등 핵심 ' + tiers.core.length + '건' : ''),
                href: '#egProgBox',
                go: '핵심 ' + tiers.core.length + '건 보기'
            });
        }
        if (rec.more.length && steps.length < 3) {
            var moreNames = rec.more.slice(0, 2).map(function (r) { return linkTitle(r.id); }).join(' · ');
            steps.push({
                title: '함께 챙길 실무 도구',
                short: '실무 도구',
                desc: moreNames,
                href: '#egMoreBox',
                go: '실무 보기'
            });
        }

        if (!steps.length) {
            box.hidden = true;
            renderStickyBar([]);
            renderStepNavs([]);
            return;
        }
        box.hidden = false;
        steps.forEach(function (s, i) { s.n = '0' + (i + 1); });

        var head = el('p', 'eg-plan-h');
        var ic = el('i', 'fa-solid fa-list-check');
        ic.setAttribute('aria-hidden', 'true');
        head.appendChild(ic);
        head.appendChild(document.createTextNode(' 한눈에 보는 확인 순서'));
        box.appendChild(head);

        var grid = el('div', 'eg-plan-grid' + (steps.length >= 4 ? ' is-four' : ''));
        steps.forEach(function (stItem, idx) {
            var aEl = el('a', 'eg-plan-step' + (stItem.urgent ? ' is-urgent' : ''));
            aEl.href = stItem.href;
            aEl.dataset.stepHref = stItem.href;
            aEl.dataset.egLink = 'plan-step-' + (idx + 1);
            var topRow = el('span', 'eg-plan-top');
            topRow.appendChild(el('span', 'eg-plan-n', stItem.n));
            topRow.appendChild(el('strong', 'eg-plan-t', stItem.title));
            aEl.appendChild(topRow);
            aEl.appendChild(el('span', 'eg-plan-d', stItem.desc));
            var go = el('span', 'eg-plan-go', stItem.go + ' ');
            var arrIc = el('i', 'fa-solid fa-arrow-down');
            arrIc.setAttribute('aria-hidden', 'true');
            go.appendChild(arrIc);
            aEl.appendChild(go);
            aEl.addEventListener('click', function () { selectStep(stItem.href); });
            grid.appendChild(aEl);
        });
        box.appendChild(grid);

        renderStickyBar(steps);
        renderStepNavs(steps);
    }

    /* ---------- 먼저 찾아볼 정보 사이트(컴팩트 2열 + KOTRA 시장정보 3종 묶음, 2026-11-30) ---------- */
    function renderAiPicks() {
        var box = $('egAiBox'), grid = $('egAiList');
        if (!box || !grid) return [];
        grid.textContent = '';
        var mkReg = arr(a.q5).filter(function (v) { return v !== 'undecided'; });
        var c = { st: stageIdx(a.q1), item: hasItem, mkRegion: mkReg.length > 0, mkAny: arr(a.q5).length > 0, mkLabels: listLabels('q5', mkReg) };
        var MK_IDS = { 'tribig-mkt': '트라이빅 유망시장 찾기', 'dream-nation': '드림 국가별 정보', 'tribig-nation': '트라이빅 국가별 시장정보' };
        var singles = [], markets = [];
        (M.aiPicks || []).forEach(function (p) {
            if (!M.links[p.id] || !p.when(c)) return;
            if (MK_IDS[p.id]) markets.push(p);
            else singles.push(p);
        });
        if (!singles.length && !markets.length) { box.hidden = true; return []; }
        box.hidden = false;

        var out = [];
        singles.forEach(function (p) {
            var card = el('div', 'eg-ai-card');
            var x = linkEl(p.id, 'eg-ai-link');
            var ic = el('i', 'fa-solid fa-arrow-up-right-from-square pf-ext');
            ic.setAttribute('aria-hidden', 'true');
            x.appendChild(document.createTextNode(' '));
            x.appendChild(ic);
            card.appendChild(x);
            var whyTxt = p.why(c);
            card.appendChild(el('p', 'eg-ai-why', whyTxt));
            card.appendChild(el('p', 'eg-ai-d', M.links[p.id].d));
            grid.appendChild(card);
            out.push({ title: M.links[p.id].t, why: whyTxt, desc: M.links[p.id].d || '', url: absUrl(linkUrl(p.id)) });
        });

        if (markets.length) {
            var mCard = el('div', 'eg-ai-card is-wide');
            var mHead = el('div', 'eg-ai-mhead');
            var mWhy = markets[0].why(c);
            mHead.appendChild(el('strong', 'eg-ai-mtitle', '목표 시장 조사 (KOTRA 3종)'));
            mHead.appendChild(el('span', 'eg-ai-why', mWhy));
            mCard.appendChild(mHead);
            var chips = el('div', 'eg-ai-chips');
            var chipData = [];
            markets.forEach(function (p) {
                var lbl = MK_IDS[p.id] || M.links[p.id].t;
                var chip = linkEl(p.id, 'eg-ai-chip', lbl);
                var ic = el('i', 'fa-solid fa-arrow-up-right-from-square pf-ext');
                ic.setAttribute('aria-hidden', 'true');
                chip.appendChild(document.createTextNode(' '));
                chip.appendChild(ic);
                chips.appendChild(chip);
                chipData.push({ title: lbl, url: absUrl(linkUrl(p.id)) });
            });
            mCard.appendChild(chips);
            grid.appendChild(mCard);
            out.push({ title: '목표 시장 조사 (KOTRA 3종)', why: mWhy, desc: '', chips: chipData });
        }
        return out;
    }

    /* ---------- 품목별 핵심 체크·추천 기관(URL 중복 제거 + 교차 조건, 2026-11-24) ---------- */
    function normUrl(u) {
        return String(u || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
    }
    function renderItemGuide() {
        var box = $('egItemGuide');
        if (!box) return null;
        box.textContent = '';
        var IG = M.itemGuides || {};
        var picked = items().filter(function (v) { return !!IG[v]; });
        if (!picked.length) { box.hidden = true; return null; }
        box.hidden = false;

        var st = stageIdx(a.q1);
        var iss = arr(a.q6);
        var forms4 = arr(a.q4);
        var pureB2b4 = forms4.indexOf('b2b') >= 0 && forms4.indexOf('b2c') < 0;
        var hasB2c = forms4.indexOf('b2c') >= 0 || (!pureB2b4 && iss.indexOf('mall') >= 0);
        var alerts = [], tips = [], priTips = [];
        var byUrl = {}, progs = [];

        function addProg(p, pinned) {
            if (p.b2cOnly && !hasB2c) return;
            if (p.nonB2cOnly && hasB2c) return;
            var key = normUrl(p.url);
            if (!key) return;
            if (dealFundOn() && M.dealFund && (M.dealFund.excludeUrl || []).some(function (x) { return String(p.url || '').indexOf(x) >= 0; })) return;
            if (byUrl[key]) {
                if (pinned) byUrl[key].pinned = true;
                return;
            }
            var item = { name: p.name, url: p.url, desc: p.desc, ext: !!p.ext, pinned: !!pinned };
            byUrl[key] = item;
            progs.push(item);
        }

        picked.forEach(function (v) {
            var g = IG[v];
            var lbl = label('q3', v) || v;
            var pTip = (!hasB2c && g.priorityTipNonB2c) ? g.priorityTipNonB2c : g.priorityTip;
            if (pTip) {
                // 같은 안내를 쓰는 품목(패션·생활, 기계·소재)을 함께 고르면 한 줄로 합친다
                var same = priTips.filter(function (t) { return t.text === pTip; })[0];
                if (same) same.label += ' · ' + lbl; else priTips.push({ label: lbl, text: pTip });
            }
            if (g.subTip && !priTips.some(function (t) { return t.text === g.subTip; })) priTips.push({ label: lbl, text: g.subTip, chk: g.subChk || '' });
            var cr = g.crossRule || null;
            var hit = false;
            if (cr) {
                if (cr.stageZero && st === 0) hit = true;
                if (cr.issues && cr.issues.some(function (k) { return iss.indexOf(k) >= 0; })) hit = true;
            }
            if (hit && cr.alert && alerts.indexOf(cr.alert) < 0) alerts.push(cr.alert);
            var crTip = cr ? ((dealFundOn() && cr.tipDeal) ? cr.tipDeal : cr.tip) : '';
            if (hit && crTip && tips.indexOf(crTip) < 0) tips.push(crTip);
            var pinNames = (hit && cr.pinTop) ? cr.pinTop : [];
            if (hit && cr.extraPrograms) {
                cr.extraPrograms.forEach(function (ep) { addProg(ep, pinNames.indexOf(ep.name) >= 0); });
            }
            (g.programs || []).forEach(function (p) {
                addProg(p, pinNames.indexOf(p.name) >= 0);
            });
        });

        // 품목·목표 시장이 함께 맞는 협력사는 맨 위에 '협력사' 표시로 붙인다(2026-12-02 추가, 같은 날 비엔알무역은 추천에서 뺌 — 지금은 비어 있음)
        var mk5 = arr(a.q5);
        (M.partnerPicks || []).forEach(function (pp) {
            if (!(pp.items || []).some(hasItem)) return;
            if (!(pp.markets || []).some(function (m) { return mk5.indexOf(m) >= 0; })) return;
            addProg(pp, true);
            var key = normUrl(pp.url);
            if (byUrl[key]) byUrl[key].badge = pp.badge || '';
        });

        // 교차 조건에 걸린 우선 검토 기관은 목록 상단으로 올린다(원래 순서는 유지)
        var sorted = progs.filter(function (p) { return p.pinned; }).concat(progs.filter(function (p) { return !p.pinned; }));

        box.appendChild(el('h4', 'eg-sub', '품목별 핵심 체크·추천 기관'));

        alerts.forEach(function (t) {
            var p = el('p', 'eg-ig-alert');
            var ic = el('i', 'fa-solid fa-triangle-exclamation');
            ic.setAttribute('aria-hidden', 'true');
            p.appendChild(ic);
            p.appendChild(document.createTextNode(' ' + t));
            box.appendChild(p);
        });
        tips.forEach(function (t) {
            var p = el('p', 'eg-ig-tip');
            var ic = el('i', 'fa-solid fa-lightbulb');
            ic.setAttribute('aria-hidden', 'true');
            p.appendChild(ic);
            p.appendChild(document.createTextNode(' ' + t));
            box.appendChild(p);
        });
        if (priTips.length) {
            var ulT = el('ul', 'eg-ig-tips');
            priTips.forEach(function (pt) {
                var li = el('li');
                li.appendChild(el('span', 'eg-ig-badge', pt.label));
                li.appendChild(document.createTextNode(pt.text));
                if (pt.chk) { li.appendChild(document.createTextNode(' ')); li.appendChild(el('span', 'eg-df-chk', pt.chk)); }
                ulT.appendChild(li);
            });
            box.appendChild(ulT);
        }
        if (sorted.length) {
            var ulP = el('ul', 'eg-more-list');
            sorted.forEach(function (p) {
                var li = el('li');
                if (p.pinned) li.appendChild(el('span', 'eg-ig-pin', p.badge || '우선 검토'));
                var x = el('a', 'eg-more-link', p.name);
                x.href = p.url;
                x.dataset.egLink = 'item-guide:' + p.name;
                if (p.ext) {
                    x.target = '_blank';
                    x.rel = 'noopener noreferrer';
                    var ic = el('i', 'fa-solid fa-arrow-up-right-from-square pf-ext');
                    ic.setAttribute('aria-hidden', 'true');
                    x.appendChild(document.createTextNode(' '));
                    x.appendChild(ic);
                }
                li.appendChild(x);
                if (p.desc) li.appendChild(el('span', 'eg-prog-d', p.desc));
                ulP.appendChild(li);
            });
            box.appendChild(ulP);
        }
        return {
            alerts: alerts,
            tips: tips,
            priTips: priTips.map(function (pt) { return { label: pt.label, text: pt.text, chk: pt.chk || '' }; }),
            progs: sorted.map(function (p) {
                return { badge: p.pinned ? (p.badge || '우선 검토') : '', name: p.name, desc: p.desc || '', url: absUrl(p.url) };
            })
        };
    }

    /* ---------- 실무 체크 포인트(어려운 점·결제 방식별 안내 문구, 2026-12-02) ---------- */
    function renderPractice() {
        // 품목별 핵심 체크(2단계) 상자 끝에 붙인다(품목 질문은 필수라 늘 보인다). 단계 이동 줄은 이 뒤에 붙는다.
        var host = $('egItemGuide');
        if (!host || host.hidden) return [];
        var iss = arr(a.q6), pays = arr(a.q7);
        var list = (M.practiceTips || []).filter(function (t) {
            return (t.issues || []).some(function (k) { return iss.indexOf(k) >= 0; }) ||
                (t.pays || []).some(function (k) { return pays.indexOf(k) >= 0; });
        });
        if (!list.length) return [];
        var box = el('div', 'eg-practice');
        box.id = 'egPractice';
        host.appendChild(box);
        box.appendChild(el('h4', 'eg-sub', '실무 체크 포인트'));
        var ul = el('ul', 'eg-ig-tips');
        var out = [];
        list.forEach(function (t) {
            var li = el('li');
            li.appendChild(el('span', 'eg-ig-badge', t.label));
            li.appendChild(document.createTextNode(t.text));
            var ins = null;
            if (t.insure) {
                var insNote = dealFundOn() ? '첫 계약 확정·선적 전 무역보험 가입도 함께 검토하세요.' : t.insure.text;
                li.appendChild(document.createTextNode(' ' + insNote + ' '));
                var x = el('a', 'eg-practice-link', t.insure.t);
                x.href = t.insure.u;
                x.dataset.egLink = 'practice:' + t.label;
                li.appendChild(x);
                ins = { text: insNote, title: t.insure.t, url: absUrl(t.insure.u) };
            }
            ul.appendChild(li);
            out.push({ label: t.label, text: t.text, insure: ins });
        });
        box.appendChild(ul);
        return out;
    }

    /* ---------- 결과 화면 ---------- */
    function finish() {
        var rec = renderResult(false);
        // 2026-12-15 작가님: 정책자금 페이지 '우리 회사 맞춤 자금 찾기'(preset=fund)로 왔으면 '정책자금' 분야를 먼저 연다.
        // 분야 화면은 history 항목을 하나 쌓으므로 '결과로 돌아가기'·뒤로가기로 전체 결과를 본다.
        if (urlPreset === 'fund' && catData && catData.fin && catData.fin.items.length) openCat('fin', true);
        ga('guide_complete', {
            stage: a.q1, revenue: a.q1r || '', deal: dealObj() ? a.q1c : '', size: arr(a.q2).join(','), item: items().join(','),
            forms: arr(a.q4).join(','), issues: arr(a.q6).join(','), pays: arr(a.q7).join(','), need: needList(a).join(',')
        });
        maybeSave(rec);
    }

    /* ---------- 전체 추천 결과 리포트 텍스트 생성(방문자 .txt 저장용) ---------- */
    function formatReportTxt(rep) {
        if (!rep) return lastSummary || '';
        var L = [];
        var hr = '============================================================';
        var sub = '------------------------------------------------------------';
        L.push(hr);
        L.push('리틀스타 초보수출기업 수출 가이드 — 전체 추천 결과');
        L.push(hr);
        L.push('작성일: ' + (rep.date || today()) + (rep.id ? '  |  접수번호: ' + rep.id : ''));
        L.push('사이트: ' + SITE_ORIGIN + 'export-guide.html');
        L.push('');
        L.push('[한 줄 요약]');
        L.push(rep.oneLine || '');
        L.push('');
        L.push('[입력 현황]');
        L.push(rep.summary || '');
        if (rep.roadmap && rep.roadmap.text) {
            L.push('');
            L.push('[수출 6단계 로드맵 안내]');
            L.push(rep.roadmap.text);
            if (rep.roadmap.url) L.push('바로가기: ' + rep.roadmap.url);
        }
        if (rep.urgent && rep.urgentMsg) {
            L.push('');
            L.push('[! 긴급 안내 — 연체·미수금 사후 대응]');
            L.push(rep.urgentMsg);
        }
        if (rep.etcNoMatch) {
            L.push('');
            L.push('[안내] "기타"에 적어 주신 내용에 꼭 맞는 안내를 사이트에서 찾지 못했습니다. 상담을 통해 직접 안내해 드립니다.');
        }

        if (rep.dealFund) {
            var df = rep.dealFund;
            L.push('');
            L.push(sub);
            L.push('■ ' + df.title);
            L.push(sub);
            if (df.intro) L.push(df.intro);
            (df.notes || []).forEach(function (n) { L.push('  * ' + n); });
            if ((df.rows || []).length) {
                L.push('');
                L.push('① 기관별로 한눈에 보기');
                df.rows.forEach(function (r, idx) {
                    L.push('  ' + (idx + 1) + '. ' + r.org + ' [' + r.status + '] — ' + r.product);
                    (r.fits || []).forEach(function (f) { L.push('     - 맞춤: ' + f); });
                    (r.pts || []).forEach(function (p) { L.push('     - ' + p); });
                    if (r.where) L.push('     - 신청: ' + r.where);
                    if (r.url) L.push('     - URL: ' + r.url);
                    if (r.subUrl) L.push('     - 추가 URL: ' + r.subUrl);
                });
            }
            if (df.mainPath && (df.mainPath.steps || []).length) {
                L.push('');
                L.push('② ' + df.mainPath.title);
                df.mainPath.steps.forEach(function (s, idx) {
                    L.push('  ' + (idx + 1) + ') ' + s.h + (s.wait ? ' [계약 후]' : ''));
                    if (s.why) L.push('     ' + s.why);
                });
            }
            if (df.otherPath && (df.otherPath.steps || []).length) {
                L.push('');
                L.push('②-참고 ' + df.otherPath.title);
                df.otherPath.steps.forEach(function (s, idx) {
                    L.push('  ' + (idx + 1) + ') ' + s.h + (s.wait ? ' [계약 후]' : ''));
                    if (s.why) L.push('     ' + s.why);
                });
            }
            if ((df.docs || []).length) {
                L.push('');
                L.push('③ 미리 준비하면 좋은 서류');
                df.docs.forEach(function (d) { L.push('  - ' + d); });
            }
            if (df.disclaimer) { L.push(''); L.push('※ ' + df.disclaimer); }
        }

        if ((rep.top || []).length) {
            L.push('');
            L.push(sub);
            L.push('■ 먼저 볼 곳 (' + rep.top.length + '건)');
            L.push(sub);
            rep.top.forEach(function (item, idx) {
                L.push((idx + 1) + '. ' + (item.badge ? '[' + item.badge + '] ' : '') + item.title);
                if (item.why) L.push('   추천 이유: ' + item.why);
                if (item.desc) L.push('   설명: ' + item.desc);
                if (item.url) L.push('   URL: ' + item.url);
            });
        }

        if ((rep.aiPicks || []).length) {
            L.push('');
            L.push(sub);
            L.push('■ 먼저 찾아볼 정보 사이트');
            L.push(sub);
            rep.aiPicks.forEach(function (p) {
                L.push('- ' + p.title + (p.why ? ' — ' + p.why : ''));
                if (p.desc) L.push('  설명: ' + p.desc);
                if (p.url) L.push('  URL: ' + p.url);
                (p.chips || []).forEach(function (c) {
                    L.push('  · ' + c.title + ': ' + c.url);
                });
            });
        }

        if (rep.itemGuide) {
            var ig = rep.itemGuide;
            L.push('');
            L.push(sub);
            L.push('■ 품목별 핵심 체크·추천 기관');
            L.push(sub);
            (ig.alerts || []).forEach(function (t) { L.push('[주의] ' + t); });
            (ig.tips || []).forEach(function (t) { L.push('[팁] ' + t); });
            (ig.priTips || []).forEach(function (pt) {
                L.push('- [' + pt.label + '] ' + pt.text + (pt.chk ? ' (' + pt.chk + ')' : ''));
            });
            if ((ig.progs || []).length) {
                L.push('');
                L.push('추천 기관·사업:');
                ig.progs.forEach(function (p) {
                    L.push('- ' + (p.badge ? '[' + p.badge + '] ' : '') + p.name);
                    if (p.desc) L.push('  설명: ' + p.desc);
                    if (p.url) L.push('  URL: ' + p.url);
                });
            }
        }

        if ((rep.practice || []).length) {
            L.push('');
            L.push(sub);
            L.push('■ 실무 체크 포인트');
            L.push(sub);
            rep.practice.forEach(function (t) {
                var line = '- [' + t.label + '] ' + t.text;
                if (t.insure) line += ' ' + t.insure.text + ' (' + t.insure.title + ': ' + t.insure.url + ')';
                L.push(line);
            });
        }

        if (rep.localBenefit && (rep.localBenefit.items || []).length) {
            var lb = rep.localBenefit;
            L.push('');
            L.push(sub);
            L.push('■ ' + lb.title);
            L.push(sub);
            if (lb.intro) L.push(lb.intro);
            lb.items.forEach(function (it, idx) {
                L.push((idx + 1) + '. ' + it.name);
                if (it.desc) L.push('   내용: ' + it.desc);
                if (it.url) L.push('   URL: ' + it.url);
            });
        }

        if (rep.progs) {
            var cList = rep.progs.core || [], sList = rep.progs.sub || [], rList = rep.progs.ref || [];
            var totalP = cList.length + sList.length + rList.length;
            if (totalP) {
                L.push('');
                L.push(sub);
                L.push('■ 조건에 맞는 정책금융·무역보험·지원사업 (' + totalP + '건 · 먼저 볼 곳 제외)');
                L.push(sub);
                function pushProgGroup(title, list) {
                    if (!list.length) return;
                    L.push('');
                    L.push('[' + title + ' (' + list.length + '건)]');
                    list.forEach(function (p, idx) {
                        L.push((idx + 1) + '. ' + (p.badge ? '[' + p.badge + '] ' : '') + p.title);
                        if (p.why) L.push('   추천 이유: ' + p.why);
                        if (p.desc) L.push('   설명: ' + p.desc);
                        if (p.url) L.push('   URL: ' + p.url);
                    });
                }
                pushProgGroup('핵심 추천 — 지금 바로 검토할 주요 제도', cList);
                pushProgGroup('추가 검토 — 함께 검토할 보증·금융·지원사업', sList);
                pushProgGroup('참고 — 특수 조건·향후 성장 시 참고할 제도', rList);
            }
        }

        if ((rep.more || []).length) {
            L.push('');
            L.push(sub);
            L.push('■ 함께 보면 좋은 곳 (' + rep.more.length + '건)');
            L.push(sub);
            rep.more.forEach(function (m, idx) {
                L.push((idx + 1) + '. ' + m.title + (m.why ? ' — ' + m.why : ''));
                if (m.desc) L.push('   설명: ' + m.desc);
                if (m.url) L.push('   URL: ' + m.url);
            });
        }

        if ((rep.extra || []).length) {
            var exCnt = 0;
            rep.extra.forEach(function (g) { exCnt += (g.items || []).length; });
            if (exCnt) {
                L.push('');
                L.push(sub);
                L.push('■ 더 찾아볼 곳 — 관련 기관·포털 전체 (' + exCnt + '건)');
                L.push(sub);
                rep.extra.forEach(function (g) {
                    L.push('');
                    L.push('[' + g.group + ']');
                    (g.items || []).forEach(function (x) {
                        L.push('- ' + x.title + (x.desc ? ' — ' + x.desc : ''));
                        if (x.url) L.push('  URL: ' + x.url);
                    });
                });
            }
        }

        if ((rep.forms || []).length) {
            L.push('');
            L.push(sub);
            L.push('■ 거래 형태별 참고');
            L.push(sub);
            rep.forms.forEach(function (f) {
                L.push('- ' + f.form + ':');
                (f.items || []).forEach(function (x) {
                    L.push('  · ' + x.title + ' (' + x.url + ')');
                });
            });
            if (rep.localNote) L.push('※ ' + rep.localNote);
        }

        L.push('');
        L.push(hr);
        L.push('[면책 안내]');
        L.push('이 결과는 고르신 답을 미리 정한 규칙에 맞춰 연결한 일반 안내이며, 기업별 진단이나 법률·세무·금융 자문이 아닙니다.');
        L.push('지원 대상·한도·보험료·일정은 기관 사정에 따라 수시로 바뀌므로 신청 전 반드시 해당 기관 최신 공고를 확인하세요.');
        L.push('문의: 오주현 경영지도사 / 리틀스타 (' + SITE_ORIGIN + ')');
        L.push(hr);
        return L.join('\n');
    }

    /* ---------- 비수도권(서울·경기·인천 외) 지역우대 혜택 안내 (2026-12-06) ---------- */
    function renderLocalBenefit(rec) {
        var box = $('egLocalBenefit');
        if (!box) return null;
        box.textContent = '';
        var rg = regionObj();
        var isNonCap = !!(rg && rg.nonCapital);
        if (!isNonCap && !(rec && rec.localBiz)) {
            box.hidden = true;
            return null;
        }
        var sme = !has2('mid') && !has2('large');
        var under3 = has2('pre') || has2('startup');
        var under7 = under3 || has2('y7');
        var mfg = has2('mfg');
        var regName = isNonCap ? rg.label : '비수도권·지방';

        var itemsData = [];
        if (isNonCap) {
            var rmLoc = curRegionMatch();
            var locName = (rmLoc && rmLoc.hasQ2Pref)
                ? (rg.shinbo + ' — ' + rmLoc.q2Names.slice(0, 2).join(' · '))
                : (rg.shinbo + ' 지자체 협약보증·이차보전 및 ' + rg.short + ' 단체보험');
            var locDesc = (rmLoc && rmLoc.hasQ2Pref)
                ? (rg.label + ' 소재 ' + rmLoc.q2Tags.slice(0, 2).join('·') + ' 우대 해당 기업은 관할 ' + rg.shinbo + '의 ' + rmLoc.names.slice(0, 3).join(', ') + '과 지자체 무역보험료(단체보험) 지원을 함께 활용할 수 있습니다(연초 예산 조기 소진 주의).')
                : (rmLoc && rmLoc.names.length)
                    ? (rg.label + ' 소재 기업은 관할 ' + rg.shinbo + '의 ' + rmLoc.names.slice(0, 3).join(', ') + '과 지자체 무역보험료(단체보험) 지원을 함께 활용할 수 있습니다(연초 예산 조기 소진 주의).')
                    : (rg.label + ' 소재 기업은 관할 ' + rg.shinbo + '의 지자체 이차보전(이자 지원)·수출유망 특례보증과 지자체 무역보험료(단체보험) 지원을 함께 활용할 수 있습니다(연초 예산 조기 소진 주의).');
            itemsData.push({
                tag: (rmLoc && rmLoc.hasQ2Pref) ? ('지역신보 우대 · ' + rmLoc.q2Tags[0]) : '지역신보·지자체',
                name: locName,
                desc: locDesc,
                href: rmLoc ? rmLoc.pageUrl : rg.url,
                label: rg.shinbo + ' 주요 상품 보기',
                ext: !rmLoc
            });
            if (rg.agency) {
                itemsData.push({
                    tag: '지역 경제진흥원',
                    name: rg.agency.name + ' (' + rg.short + ' 기업·수출지원)',
                    desc: rg.label + ' 소재 기업 대상 주요 사업(' + rg.agency.mainBiz + ') 및 수출지원(' + rg.agency.exportSupport + ') 공고를 함께 확인하세요.',
                    href: 'regional-agency.html#' + rg.agency.anchor,
                    label: rg.agency.name + ' 안내 보기',
                    ext: false
                });
            }
        }
        if (sme) {
            itemsData.push({
                tag: '중진공 정책자금',
                name: '비수도권 중소기업 일반 대출한도 확대 (60억 → 70억 원)',
                desc: '중소벤처기업진흥공단 정책자금에서 비수도권(지방) 소재 기업은 일반 대출한도가 60억 원에서 70억 원으로 확대되고 비수도권 중점 지원 대상에 포함됩니다.',
                href: 'policy-finance.html#pref-local',
                label: '비수도권 금융우대 보기',
                ext: false
            });
            itemsData.push({
                tag: '신보·기보 보증',
                name: under7 ? '신보 지역성장형 창업보증 및 신보·기보 비수도권 우대' : '신보·기보 비수도권·인구감소지역 보증 및 이차보전 연계',
                desc: under7
                    ? '창업 7년 이내 비수도권 기업은 신보 지역성장형 창업보증(지역정착·지역확장·지역활력: 보증비율 90~95%, 보증료 0.2~0.3%p 인하)과 지자체 이차보전 연계를 검토하세요.'
                    : '비수도권 및 89개 인구감소지역 소재 기업은 신보·기보 보증비율·보증료 우대 및 지자체 이차보전 연계 혜택을 받을 수 있습니다(세부 기준 공고 확인).',
                href: under7 ? 'policy-finance.html?org=kodit#kodit-start' : 'policy-finance.html#pref-local',
                label: under7 ? '신보 창업보증 보기' : '지역우대 상세 보기',
                ext: false
            });
        }
        if (mfg && sme) {
            itemsData.push({
                tag: '혁신바우처 우대',
                name: '중소기업 혁신바우처 비수도권·인구감소지역 보조율 추가 우대',
                desc: '제조 중소기업(최대 5,000만 원)이 컨설팅·기술지원·마케팅 바우처를 신청할 때 비수도권 및 인구감소지역은 정부지원 보조율이 추가로 우대됩니다(지역별 보조율은 최신 공고 확인).',
                href: 'government-support.html#innovation-voucher',
                label: '중소기업 혁신바우처 보기',
                ext: false
            });
        }
        if (under7 && sme) {
            itemsData.push({
                tag: '창업·R&D 우대',
                name: 'TIPS 비수도권 선투자 요건 완화(2억 → 1억) · R&D/인력 가점',
                desc: 'TIPS 일반트랙 운영사 선투자 요건이 수도권 2억 원에서 비수도권 1억 원 이상으로 완화되며, 비수도권·인구감소지역 기업은 R&D·연구인력 채용·수출지원사업 가점이 부여됩니다.',
                href: 'government-support.html#rnd',
                label: '창업·R&D 지원사업 보기',
                ext: false
            });
        } else if (sme) {
            itemsData.push({
                tag: '지역특화·수출 가점',
                name: '지역특화 프로젝트(레전드 50+) · 비수도권 수출·R&D 우대 가점',
                desc: '중기부·광역자치단체 지역특화 프로젝트(레전드 50+) 선정 시 수출바우처·혁신바우처 별도 트랙 우대가 있으며, 비수도권·89개 인구감소지역은 수출·R&D·연구인력 채용 가점을 받을 수 있습니다.',
                href: 'policy-finance.html#pref-local',
                label: '지역우대 상세 보기',
                ext: false
            });
        }
        if (sme && (has2('innobiz') || has2('mainbiz') || !under3)) {
            itemsData.push({
                tag: '세제·인증 우대',
                name: '이노비즈·메인비즈 지방 기업 정기 세무조사 3년 유예',
                desc: '이노비즈·메인비즈 인증을 보유(또는 취득)한 지방 소재 중소기업은 국세청 정기 세무조사 유예 기간이 수도권 2년보다 긴 3년으로 우대됩니다.',
                href: 'biz-cert.html',
                label: '기업인증 가이드 보기',
                ext: false
            });
        }

        if (!itemsData.length) {
            box.hidden = true;
            return null;
        }
        box.hidden = false;

        var titleTxt = '비수도권 지역우대 혜택 (' + regName + ' 소재)';
        var introTxt = '서울·경기·인천 외 비수도권(' + regName + ') 소재 기업이 추가로 챙길 수 있는 지역우대 제도를 추렸습니다. 세부 요건·보조율·모집 일정은 각 기관 최신 공고를 확인하세요.';

        var head = el('div', 'eg-local-head');
        var h4 = el('h4', 'eg-local-title');
        var ic = el('i', 'fa-solid fa-map-location-dot');
        ic.setAttribute('aria-hidden', 'true');
        h4.appendChild(ic);
        h4.appendChild(document.createTextNode(titleTxt));
        head.appendChild(h4);
        head.appendChild(el('span', 'eg-local-badge', '비수도권 우대'));
        box.appendChild(head);
        box.appendChild(el('p', 'eg-local-intro', introTxt));

        var ul = el('ul', 'eg-local-list');
        var repItems = [];
        itemsData.forEach(function (it) {
            var li = el('li', 'eg-local-item');
            var topRow = el('div', 'eg-local-top');
            topRow.appendChild(el('span', 'eg-local-tag', it.tag));
            topRow.appendChild(el('strong', 'eg-local-name', it.name));
            li.appendChild(topRow);
            li.appendChild(el('p', 'eg-local-desc', it.desc));
            var go = el('a', 'eg-local-go', it.label + ' ');
            go.href = it.href;
            go.dataset.egLink = 'local:' + it.tag;
            if (it.ext) {
                go.target = '_blank';
                go.rel = 'noopener noreferrer';
                var eic = el('i', 'fa-solid fa-arrow-up-right-from-square');
                eic.setAttribute('aria-hidden', 'true');
                go.appendChild(eic);
            } else {
                var aic = el('i', 'fa-solid fa-arrow-right');
                aic.setAttribute('aria-hidden', 'true');
                go.appendChild(aic);
            }
            li.appendChild(go);
            ul.appendChild(li);
            repItems.push({ name: '[' + it.tag + '] ' + it.name, desc: it.desc, url: absUrl(it.href) });
        });
        box.appendChild(ul);

        var foot = el('div', 'eg-local-foot');
        var allLink = el('a', 'eg-local-all', '지방·비수도권 금융·수출 우대조건 카드 바로 보기 ');
        allLink.href = 'policy-finance.html#pref-local';
        allLink.dataset.egLink = 'local:pref-local';
        var fic = el('i', 'fa-solid fa-arrow-right');
        fic.setAttribute('aria-hidden', 'true');
        allLink.appendChild(fic);
        foot.appendChild(allLink);
        box.appendChild(foot);

        return { title: titleTxt, intro: introTxt, items: repItems };
    }

    /* ---------- 이번 주 먼저 할 일 3가지 + 요약/상세 보기 전환 + PDF 머리말 (2026-12-05) ---------- */
    function renderQuickTodo(rec) {
        var box = $('egQuickTodo');
        if (!box) return;
        box.textContent = '';
        var todos = [];
        var usedIds = {};
        var rg = regionObj();
        var iss = arr(a.q6), pays = arr(a.q7), formsQ = arr(a.q4);
        var directQ = formsQ.some(function (f) { return f !== 'local' && f !== 'import'; });
        var wantsIns = pays.some(function (p) { return p !== 'prepay' && p !== 'lc'; }) || iss.indexOf('collect') >= 0 || iss.indexOf('importer') >= 0 || (directQ && (stageIdx(a.q1) === 0 || pays.indexOf('lc') >= 0));

        function pushTodo(title, desc, id, customHref, customLabel, isExt) {
            if (todos.length >= 3) return;
            if (id && usedIds[id]) return;
            if (id && (sizeBlocked(id) || noExportBlocked(id))) return; // 규모상 대상이 아닌 상품·내수 제외 상품은 할 일에도 넣지 않는다
            if (id) usedIds[id] = true;
            todos.push({ title: title, desc: desc, id: id || '', href: customHref || '', label: customLabel || '', ext: !!isExt });
        }

        // 1) 가장 시급한 첫 액션: 연체 회수 > 첫 계약 자금(보증) > 최상단 핵심 추천
        if (iss.indexOf('overdue') >= 0 && stageIdx(a.q1) > 0 && M.links['debt-collect']) { // 2026-12-27 작가님: 수출실적 없음이면 연체 회수를 첫 할 일로 올리지 않는다
            pushTodo(
                '미수채권 추심·사고 통지 즉시 착수',
                '계약서·B/L·인보이스·독촉 메일을 확보하고 무보 해외채권 회수지원(무료 컨설팅·성공불 추심)부터 접수하세요.',
                'debt-collect', '', '해외채권 회수지원 바로 보기'
            );
        } else if (dealFundOn()) {
            var fundTitle = has2('smallbiz')
                ? ((rg ? rg.shinbo : '지역신보') + ' 일반보증·소진공 자금 상담 예약')
                : ((has2('venture') || has2('innobiz') || has2('lab')) ? '기보(수출예상)·신보(수출희망) 보증 상담 예약' : '신보(수출희망)·기보(수출예상) 보증 상담 예약');
            var fundDesc = has2('smallbiz')
                ? '수출실적이 아직 없어도 소상공인 일반보증·정책자금으로 초기 운전자금을 먼저 마련할 수 있습니다.'
                : '수출실적 0인 협상·첫 계약 단계에서도 열려 있는 수출 전용 보증부터 상담해 두세요.';
            pushTodo(fundTitle, fundDesc, 'kodit-export', '#egDealFund', '기관별 맞춤 자금 순서 보기');
        } else if (rec.top.length) {
            var t0 = rec.top[0];
            pushTodo(linkTitle(t0.id) + ' 먼저 확인', t0.why || linkDesc(t0.id), t0.id);
        }

        // 2) 대금 미회수·외상거래 리스크 > ESG/해외인증/HS/서류/바이어
        if (wantsIns) {
            var smeTd = !has2('mid') && !has2('large');
            var insId = hasItem('agri') ? 'ksure-agri' : ((stageIdx(a.q1) <= 3 && smeTd) ? 'ksure-dplus' : 'ksure-plus');
            if (!M.links[insId]) insId = 'ksure-dplus';
            var insDesc = dealFundOn()
                ? '외상·추심 거래는 첫 계약 확정 후 선적 전에 ' + (smeTd ? (rg ? rg.short + ' 지자체 단체보험·' : '지자체 단체보험·') + '다이렉트-중소Plus+' : '단기수출보험') + ' 가입과 바이어 신용조사를 꼭 챙기세요.'
                : '대금 미회수에 대비해 ' + (rg && smeTd ? rg.short + ' 지자체 단체보험·' : '') + '단기수출보험 가입과 바이어 신용조사를 우선 확인하세요.';
            pushTodo(
                '외상거래 안전망: 무역보험·바이어 신용조사 확인',
                insDesc,
                insId, '', M.links[insId].t + ' 보기'
            );
        } else if (iss.indexOf('esg') >= 0 && M.links['esg-guide']) {
            pushTodo('수출 공급망 ESG 규제·대응 전략 확인', 'EU CSDDD·CBAM·Scope 3, 수출국별 ESG 항목과 정부 지원사업·3가지 액션 플랜을 먼저 점검하세요.', 'esg-guide');
        } else if (iss.indexOf('cert') >= 0 && M.links.cert) {
            pushTodo('수출국 필수 해외인증·규제 사전 조회', '견적·선적 전에 목표국 강제인증과 해외규격인증획득지원사업 공고를 먼저 확인하세요.', 'cert');
        } else if (iss.indexOf('hs') >= 0 && M.links.customs) {
            pushTodo('HS코드 확정 및 FTA 관세율 조회', '품목 HS코드를 확정해 상대국 관세율·원산지증명(C/O) 요건을 확인하세요.', 'customs');
        } else if (iss.indexOf('buyer') >= 0 && M.links.buyer) {
            pushTodo('K-SIGHT·트라이빅으로 타깃 바이어 발굴', '무료 공공 무역데이터와 B2B 플랫폼으로 유망 바이어 리스트부터 확보하세요.', 'buyer');
        }

        // 3) 품목·지역(우대보증·비수도권 우대 포함)·지원사업 1건
        if (todos.length < 3 && hasItem('agri') && M.links['at-ops']) {
            pushTodo('aT 농식품 지원사업 vs 수출바우처 비교', '농식품 기업은 aT 농식품글로벌성장패키지(국고 90%)와 수출바우처가 중복 불가하므로 유리한 쪽을 고르세요.', 'at-ops', '', 'aT 농식품 자금·지원 보기');
        }
        if (todos.length < 3 && rg) {
            var rmTd = curRegionMatch();
            var tdHref = rmTd ? rmTd.pageUrl : rg.url;
            var tdLabel = rg.shinbo + ' 주요 상품 보기';
            var agTodoTxt = rg.agency ? (' · ' + rg.agency.name + ' 수출지원') : '';
            if (rmTd && rmTd.hasQ2Pref) {
                pushTodo(
                    rg.shinbo + ' ' + rmTd.q2Tags.slice(0, 2).join('·') + ' 우대보증 및 ' + (rg.agency ? rg.agency.name : rg.short + ' 지자체 지원') + ' 확인',
                    rg.label + ' 소재 기업 맞춤 보증(' + rmTd.q2Names.slice(0, 2).join(', ') + ')과 지자체 무역보험료' + agTodoTxt + ' 공고를 확인하세요.',
                    'seoul-shinbo', tdHref, tdLabel, !rmTd
                );
            } else if (rg.nonCapital) {
                var nonCapList = (rmTd && rmTd.names.length) ? rmTd.names.slice(0, 2).join(', ') : '지자체 협약보증·이차보전';
                pushTodo(
                    rg.shinbo + ' 및 ' + (rg.agency ? rg.agency.name : rg.short + ' 비수도권 지역우대') + ' 확인',
                    rg.label + ' 소재 비수도권 기업은 관할 지역신보(' + nonCapList + ')' + agTodoTxt + ', 지자체 단체보험과 함께 중진공 한도 확대(70억)·신보 지역우대·혁신바우처 보조율 우대 등을 확인하세요.',
                    'seoul-shinbo', tdHref, tdLabel, !rmTd
                );
            } else {
                pushTodo(rg.shinbo + ' 및 ' + (rg.agency ? rg.agency.name : rg.short + ' 지자체 지원') + ' 확인', rg.label + ' 소재 기업 관할 지역신보 보증' + agTodoTxt + '과 연초 지자체 무역보험료 공고를 확인하세요.', 'seoul-shinbo', tdHref, tdLabel, !rmTd);
            }
        }
        if (todos.length < 3 && M.links.voucher) {
            var stTodo = stageIdx(a.q1);
            var kDomTodo = stTodo <= 3 && !has2('large') && M.links['k-domestic'];
            pushTodo(
                kDomTodo ? '수출바우처·KOTRA 내수기업 수출기업화 공고 확인' : '수출바우처 공고 확인',
                kDomTodo ? '수출전문위원 1:1 멘토링·바이어 매칭과 마케팅·인증·물류 비용 지원사업의 신청 시기를 챙기세요.' : '마케팅·인증·물류·통번역 비용을 줄여 주는 핵심 지원사업의 신청 시기를 챙기세요.',
                kDomTodo && (stTodo === 0 || iss.indexOf('buyer') >= 0 || arr(a.q4).indexOf('b2c') >= 0) ? 'k-domestic' : 'voucher'
            );
        }
        // 남은 칸은 core/top에서 채움
        rec.top.concat((rec.progTiers && rec.progTiers.core) || []).forEach(function (r) {
            if (todos.length < 3 && M.links[r.id]) {
                pushTodo(linkTitle(r.id) + ' 검토', r.why || linkDesc(r.id), r.id);
            }
        });

        if (!todos.length) { box.hidden = true; return; }
        box.hidden = false;
        var hd = el('div', 'eg-todo-head');
        var h4 = el('h4', 'eg-todo-title');
        var ic = el('i', 'fa-solid fa-bolt');
        ic.setAttribute('aria-hidden', 'true');
        h4.appendChild(ic);
        h4.appendChild(document.createTextNode('이번 주 먼저 할 일 ' + todos.length + '가지'));
        hd.appendChild(h4);
        hd.appendChild(el('span', 'eg-todo-sub', '복잡한 목록 대신 지금 바로 움직일 핵심만 추렸습니다'));
        box.appendChild(hd);

        var ul = el('ul', 'eg-todo-list');
        todos.forEach(function (td, i) {
            var li = el('li', 'eg-todo-item');
            var chk = el('input', 'eg-todo-chk');
            chk.type = 'checkbox';
            chk.id = 'egTodoChk' + i;
            chk.setAttribute('aria-label', td.title + ' 완료 표시');
            chk.addEventListener('change', function () { li.classList.toggle('is-done', chk.checked); });
            li.appendChild(chk);

            var bd = el('div', 'eg-todo-body');
            var topRow = el('div', 'eg-todo-top');
            topRow.appendChild(el('span', 'eg-todo-num', 'STEP ' + (i + 1)));
            var lbl = el('label', 'eg-todo-h', td.title);
            lbl.setAttribute('for', chk.id);
            topRow.appendChild(lbl);
            bd.appendChild(topRow);
            if (td.desc) bd.appendChild(el('p', 'eg-todo-d', td.desc));

            var goHref = td.href || (td.id ? linkUrl(td.id) : '');
            var goLabel = td.label || (td.id ? linkTitle(td.id) + ' 보기' : '바로 가기');
            if (goHref) {
                var go = el('a', 'eg-todo-go', goLabel + ' ');
                go.href = goHref;
                go.dataset.egLink = 'todo:' + (td.id || i);
                if (td.ext || (td.id && !td.href && isExtLink(td.id))) {
                    go.target = '_blank';
                    go.rel = 'noopener noreferrer';
                    var eic = el('i', 'fa-solid fa-arrow-up-right-from-square');
                    eic.setAttribute('aria-hidden', 'true');
                    go.appendChild(eic);
                } else {
                    var aic = el('i', 'fa-solid fa-arrow-right');
                    aic.setAttribute('aria-hidden', 'true');
                    go.appendChild(aic);
                }
                // #egDealFund 같은 내부 섹션 링크 클릭 시 전체 상세 보기로 자동 전환
                if (goHref.charAt(0) === '#') {
                    go.addEventListener('click', function () {
                        if (viewMode === 'summary') setViewMode('full');
                    });
                }
                bd.appendChild(go);
            }
            li.appendChild(bd);
            ul.appendChild(li);
        });
        box.appendChild(ul);
    }

    function setViewMode(mode) {
        viewMode = (mode === 'full') ? 'full' : 'summary';
        var isSum = viewMode === 'summary';
        vRes.classList.toggle('is-summary', isSum);
        var bSum = $('egViewSummary'), bFull = $('egViewFull');
        if (bSum) { bSum.classList.toggle('is-on', isSum); bSum.setAttribute('aria-selected', isSum ? 'true' : 'false'); }
        if (bFull) { bFull.classList.toggle('is-on', !isSum); bFull.setAttribute('aria-selected', !isSum ? 'true' : 'false'); }
        var eb = $('egExpandBanner');
        if (eb) eb.hidden = !isSum;
        var sbar = $('egStickyBar');
        if (sbar && isSum) { sbar.hidden = true; sbar.classList.remove('is-show'); }
        else if (!isSum) updateStickyBar();
    }

    function syncPrintHeader() {
        var ph = $('egPrintHeader');
        if (!ph) return;
        var cName = $('egClientName') ? String($('egClientName').value || '').trim() : '';
        var cMemo = $('egClientMemo') ? String($('egClientMemo').value || '').trim() : '';
        var rg = regionObj();
        if ($('egPhDate')) $('egPhDate').textContent = '작성일: ' + today() + (saved && saved.id ? ' · 접수번호: ' + saved.id : '');
        if ($('egPhTitle')) $('egPhTitle').textContent = cName ? (cName + ' — 맞춤 수출 가이드 진단 보고서') : '초보수출기업 맞춤 수출 가이드 진단 보고서';
        var metaBits = ['수출실적: ' + M.stages[stageIdx(a.q1)].short];
        var rv = revObj(a.q1r);
        if (rv) metaBits.push('매출: ' + rv.short);
        if (rg) metaBits.push('소재지: ' + rg.label);
        metaBits.push('기준: 리틀스타(littlestar.co.kr)');
        if ($('egPhMeta')) $('egPhMeta').textContent = metaBits.join('  |  ');
        var memoEl = $('egPhMemo');
        if (memoEl) {
            memoEl.hidden = !cMemo;
            memoEl.textContent = cMemo ? ('[컨설턴트 메모] ' + cMemo) : '';
        }
    }

    // 결과 맨 위 '임박한 수출지원사업'(2026-12-16 작가님): 답과 상관없이 모든 사용자에게
    // 이번 달+다음 달(한국 시간) 수출캘린더 공유 보기(support-calendar.html?view=M-N)로 연결한다.
    // 건수·사업명은 수출캘린더와 같은 JSON에서 읽고, 못 읽으면 링크만 보여 준다.
    var CAL_SOON_URL = 'data/support-calendar.json?v=18';
    var calSoonData = null, calSoonLoading = false;
    function kstMonthNow() {
        try {
            var n = parseInt(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', month: 'numeric' }).format(new Date()), 10);
            if (n >= 1 && n <= 12) return n;
        } catch (e) {}
        return new Date().getMonth() + 1;
    }
    function renderCalSoon() {
        var a = $('egCalBanner');
        if (!a) return;
        var m1 = kstMonthNow(), m2 = m1 === 12 ? 1 : m1 + 1;
        a.href = 'support-calendar.html?view=' + m1 + '-' + m2;
        $('egCalSoonTitle').textContent = '임박한 수출지원사업 · ' + m1 + '월·' + m2 + '월 일정';
        var names = $('egCalSoonNames');
        if (!calSoonData) {
            if (!calSoonLoading && window.fetch) {
                calSoonLoading = true;
                fetch(CAL_SOON_URL).then(function (r) { if (!r.ok) throw 0; return r.json(); })
                    .then(function (d) { calSoonData = d; renderCalSoon(); })
                    .catch(function () {});
            }
            return;
        }
        var list = (calSoonData && calSoonData.programs) || [];
        var picked = [], seen = {};
        [m1, m2].forEach(function (m) {
            list.forEach(function (p) {
                if (!p || p.isActive === false || seen[p.id]) return;
                var ms = (p.months || []).map(function (x) { return parseInt(x, 10); });
                if (ms.indexOf(m) < 0) return;
                seen[p.id] = true;
                picked.push(String(p.title || ''));
            });
        });
        if (!picked.length) { names.hidden = true; return; }
        $('egCalSoonText').textContent = m1 + '월·' + m2 + '월에 공고·접수 예정인 지원사업 ' + picked.length + '건을 모았습니다. 상시·수시 사업도 함께 볼 수 있습니다.';
        names.textContent = picked.slice(0, 3).join(' · ') + (picked.length > 3 ? ' 외 ' + (picked.length - 3) + '건' : '');
        names.hidden = false;
    }

    function renderResult(fromHistory, restoring) {
        closeCat(true);
        show(vRes);
        nowSet({ a: a, saved: saved, fromHistory: !!fromHistory });
        var rec = recommend();
        var oneLineTxt = oneLine();
        $('egSummary').textContent = oneLineTxt;
        renderCalSoon();

        var rRoadmap = renderRoadmap();
        renderSvcCount(rec);
        var rDealFund = renderDealFund();

        var rAiPicks = renderAiPicks();
        var rItemGuide = renderItemGuide();
        var rLocalBenefit = renderLocalBenefit(rec);
        var rPractice = renderPractice();

        var top = $('egTop');
        top.textContent = '';
        var topData = [];
        rec.top.forEach(function (r, i) {
            var tName = linkTitle(r.id);
            var tDesc = linkDesc(r.id);
            var card = el('article', 'eg-card' + (r.featured ? ' is-featured' : '') + (i >= TOP_SUM_MAX ? ' eg-sum-hide' : ''));
            card.appendChild(el('span', 'eg-card-n', String(i + 1)));
            var body = el('div', 'eg-card-body');
            var h = el('h4', 'eg-card-t');
            var badge = r.featured ? '지금 필수' : (r.pri === 1 ? '우선 검토' : '');
            if (r.featured) h.appendChild(el('span', 'eg-pri-badge is-featured', '지금 필수'));
            else if (r.pri === 1) h.appendChild(el('span', 'eg-pri-badge', '우선 검토'));
            h.appendChild(svcBadgeEl(r.id));
            h.appendChild(document.createTextNode(tName));
            var cBadge = calBadgeEl(r.id);
            if (cBadge) h.appendChild(cBadge);
            var mBadge = mssBadgeEl(r.id);
            if (mBadge) h.appendChild(mBadge);
            body.appendChild(h);
            body.appendChild(el('p', 'eg-card-why', r.why));
            body.appendChild(el('p', 'eg-card-d', tDesc));
            var go = linkEl(r.id, 'eg-card-go', '바로 가기');
            var ic = el('i', isExtLink(r.id) ? 'fa-solid fa-arrow-up-right-from-square' : 'fa-solid fa-arrow-right');
            ic.setAttribute('aria-hidden', 'true');
            go.appendChild(document.createTextNode(' '));
            go.appendChild(ic);
            body.appendChild(go);
            card.appendChild(body);
            top.appendChild(card);
            topData.push({ id: r.id, cat: svcCat(r.id), badge: badge, title: tName, why: r.why || '', desc: tDesc, url: absUrl(linkUrl(r.id)) });
        });
        // 핵심 요약 보기: 먼저 볼 곳은 앞의 TOP_SUM_MAX곳만, 나머지는 분야별 추천·전체 상세 보기에서(2026-12-15 작가님)
        if (rec.top.length > TOP_SUM_MAX) {
            var topMore = el('p', 'eg-top-more', '먼저 볼 곳 ' + (rec.top.length - TOP_SUM_MAX) + '곳이 더 있습니다. 위 ‘분야별 추천’이나 ‘전체 상세 보기’에서 볼 수 있습니다.');
            top.appendChild(topMore);
        }

        // 정책금융·지원사업: 3단계 강약(핵심 펼침 / 추가 검토 접힘 / 특수·향후 참고 접힘)
        var tiers = rec.progTiers || { core: rec.progs, sub: [], ref: [] };
        var pl = $('egProgList'), sl = $('egProgSubList'), rl = $('egProgRefList');
        pl.textContent = '';
        if (sl) sl.textContent = '';
        if (rl) rl.textContent = '';
        $('egProgBox').hidden = !rec.progs.length;
        var cnt = $('egProgCnt');
        if (cnt) {
            var topExclTxt = rec.top.length ? " · 상단 '먼저 볼 곳' 제외" : '';
            cnt.textContent = !rec.progs.length ? '' : (tiers.sub.length || tiers.ref.length)
                ? '(' + rec.progs.length + '건 · 핵심 ' + tiers.core.length + '건' + topExclTxt + ')'
                : '(' + rec.progs.length + '건' + topExclTxt + ')';
        }
        function makeProgLi(r, isCore) {
            var li = el('li', isCore ? 'eg-tier-item' : null);
            if (r.id === 'debt-collect') li.appendChild(el('span', 'eg-pri-badge is-featured', '지금 필수'));
            else if (r.pri === 1) li.appendChild(el('span', 'eg-pri-badge', '우선 검토'));
            li.appendChild(svcBadgeEl(r.id));
            var aEl = linkEl(r.id, 'eg-more-link');
            if (isExtLink(r.id)) {
                var ic = el('i', 'fa-solid fa-arrow-up-right-from-square pf-ext');
                ic.setAttribute('aria-hidden', 'true');
                aEl.appendChild(document.createTextNode(' '));
                aEl.appendChild(ic);
            }
            li.appendChild(aEl);
            var cb = calBadgeEl(r.id);
            if (cb) li.appendChild(cb);
            var mb = mssBadgeEl(r.id);
            if (mb) li.appendChild(mb);
            li.appendChild(el('span', 'eg-more-why', ' — ' + r.why));
            li.appendChild(el('span', 'eg-prog-d', linkDesc(r.id)));
            return li;
        }
        function mapProgData(list) {
            return (list || []).map(function (r) {
                var badge = r.id === 'debt-collect' ? '지금 필수' : (r.pri === 1 ? '우선 검토' : '');
                return { id: r.id, cat: svcCat(r.id), badge: badge, title: linkTitle(r.id), why: r.why || '', desc: linkDesc(r.id), url: absUrl(linkUrl(r.id)) };
            });
        }
        function previewNames(list) {
            var names = list.slice(0, 3).map(function (r) { return linkTitle(r.id); });
            return names.join(' · ') + (list.length > 3 ? ' 외 ' + (list.length - 3) + '건' : '');
        }
        var coreWrap = $('egProgCoreWrap'), coreCnt = $('egProgCoreCnt');
        if (coreWrap) coreWrap.hidden = !tiers.core.length;
        if (coreCnt) coreCnt.textContent = tiers.core.length ? ' (' + tiers.core.length + '건)' : '';
        tiers.core.forEach(function (r) { pl.appendChild(makeProgLi(r, true)); });

        renderQuickTodo(rec);
        var hiddenProgsCnt = tiers.sub.length + tiers.ref.length;
        var extraCntSum = 0;
        rec.extra.forEach(function (g) { extraCntSum += g.ids.length; });
        var expTxt = $('egExpandTxt');
        if (expTxt) {
            var parts = [];
            if (dealFundOn()) parts.push('기관별 맞춤 자금 순서');
            if (rItemGuide) parts.push('품목별 규제·실무 체크');
            if (rLocalBenefit) parts.push('비수도권 지역우대 혜택');
            if (hiddenProgsCnt) parts.push('추가·참고 제도 ' + hiddenProgsCnt + '건');
            if (extraCntSum) parts.push('관련 기관·포털 ' + extraCntSum + '건');
            expTxt.textContent = parts.length
                ? ('지금은 핵심만 요약해 보여 드리고 있습니다. 아래에는 ' + parts.join(', ') + '이 더 정리되어 있습니다.')
                : '세부 안내와 관련 기관·포털 전체를 펼쳐 보실 수 있습니다.';
        }
        setViewMode(viewMode);
        syncPrintHeader();

        var subFold = $('egProgSubFold');
        if (subFold && sl) {
            subFold.hidden = !tiers.sub.length;
            subFold.open = false;
            if (tiers.sub.length) {
                if ($('egProgSubCnt')) $('egProgSubCnt').textContent = '추가 ' + tiers.sub.length + '건';
                if ($('egProgSubPreview')) $('egProgSubPreview').textContent = previewNames(tiers.sub);
                tiers.sub.forEach(function (r) { sl.appendChild(makeProgLi(r, false)); });
            }
        }

        var refFold = $('egProgRefFold');
        if (refFold && rl) {
            refFold.hidden = !tiers.ref.length;
            refFold.open = false;
            if (tiers.ref.length) {
                if ($('egProgRefCnt')) $('egProgRefCnt').textContent = '참고 ' + tiers.ref.length + '건';
                if ($('egProgRefPreview')) $('egProgRefPreview').textContent = previewNames(tiers.ref);
                tiers.ref.forEach(function (r) { rl.appendChild(makeProgLi(r, false)); });
            }
        }

        var sNote = $('egSmallSemasNote');
        if (sNote) {
            var showSmallNote = has2('small') && !has2('smallbiz') && !!M.smallSemasNote;
            sNote.hidden = !showSmallNote;
            sNote.textContent = '';
            if (showSmallNote) {
                sNote.appendChild(el('strong', null, '소기업(소상공인 제외) 참고: '));
                sNote.appendChild(document.createTextNode('소진공 정책자금·온라인 판로사업은 소상공인 전용이라 추천 목록에서 제외했습니다. ' + M.smallSemasNote + ' '));
                var sLink = el('a', null, '소진공 정책자금 안내 보기');
                sLink.href = 'policy-finance.html?org=semas';
                sLink.dataset.egLink = 'small-semas-note';
                sNote.appendChild(sLink);
            }
        }

        var more = $('egMoreList');
        more.textContent = '';
        $('egMoreBox').hidden = !rec.more.length;
        var moreData = [];
        rec.more.forEach(function (r) {
            var li = el('li');
            li.appendChild(svcBadgeEl(r.id));
            li.appendChild(linkEl(r.id, 'eg-more-link'));
            li.appendChild(el('span', 'eg-more-why', ' — ' + r.why));
            more.appendChild(li);
            moreData.push({ title: linkTitle(r.id), why: r.why || '', desc: linkDesc(r.id), url: absUrl(linkUrl(r.id)) });
        });

        renderActionPlan(rec);

        // 후순위 '더 찾아볼 곳' (기본 접힘 아코디언)
        var xl = $('egExtraList');
        xl.textContent = '';
        var extraTotal = 0;
        rec.extra.forEach(function (g) { extraTotal += g.ids.length; });
        $('egExtraBox').hidden = !extraTotal;
        var extraFold = $('egExtraFold');
        if (extraFold) extraFold.open = false;
        if ($('egExtraCnt')) $('egExtraCnt').textContent = extraTotal ? '(' + extraTotal + '건)' : '';
        if ($('egExtraBadge')) $('egExtraBadge').textContent = '총 ' + extraTotal + '건';
        if ($('egExtraPreview')) $('egExtraPreview').textContent = rec.extra.map(function (g) { return g.t; }).join(' · ');
        var extraData = [];
        rec.extra.forEach(function (g) {
            var li = el('li', 'eg-extra-g');
            li.appendChild(el('strong', 'eg-extra-t', g.t));
            var ul = el('ul', 'eg-more-list');
            var gItems = [];
            g.ids.forEach(function (id) {
                var x = el('li');
                x.appendChild(svcBadgeEl(id));
                var aEl = linkEl(id, 'eg-more-link');
                if (isExtLink(id)) {
                    var ic = el('i', 'fa-solid fa-arrow-up-right-from-square pf-ext');
                    ic.setAttribute('aria-hidden', 'true');
                    aEl.appendChild(document.createTextNode(' '));
                    aEl.appendChild(ic);
                }
                x.appendChild(aEl);
                var dTxt = linkDesc(id);
                if (dTxt) x.appendChild(el('span', 'eg-prog-d', dTxt));
                ul.appendChild(x);
                gItems.push({ title: linkTitle(id), desc: dTxt, url: absUrl(linkUrl(id)) });
            });
            li.appendChild(ul);
            xl.appendChild(li);
            if (gItems.length) extraData.push({ group: g.t, items: gItems });
        });

        // 맨 아래 고정 줄(최신 공고·사례)
        var fl = $('egFootLinks');
        fl.textContent = '';
        (M.footLinks || []).forEach(function (id, i) {
            if (!M.links[id]) return;
            if (i) fl.appendChild(document.createTextNode(' · '));
            fl.appendChild(linkEl(id, 'eg-more-link'));
        });

        // 수출 형태별 참고
        var forms = arr(a.q4);
        var fBox = $('egForms'), fList = $('egFormList');
        fList.textContent = '';
        var anyForm = false;
        var formsData = [];
        var stForm = stageIdx(a.q1);
        var nonSmallForm = isNonSmallSize();
        forms.forEach(function (f) {
            var ids = (M.formLinks[f] || []).filter(function (id) {
                if (!M.links[id]) return false;
                if (id === 'k-domestic' && (has2('large') || stForm > 3)) return false;
                if (nonSmallForm && isSmallbizOnlyId(id)) return false;
                if (sizeBlocked(id) || noExportBlocked(id)) return false;
                return true;
            });
            if (!ids.length) return;
            anyForm = true;
            var li = el('li');
            var fLbl = label('q4', f);
            li.appendChild(el('strong', null, fLbl + ': '));
            var fItems = [];
            ids.forEach(function (id, k) {
                if (k) li.appendChild(document.createTextNode(' · '));
                li.appendChild(linkEl(id, 'eg-more-link'));
                fItems.push({ title: M.links[id].t, url: absUrl(linkUrl(id)) });
            });
            fList.appendChild(li);
            formsData.push({ form: fLbl, items: fItems });
        });
        fBox.hidden = !anyForm;
        var isLocalOnly = (forms.length === 1 && forms[0] === 'local');
        $('egLocalNote').hidden = !isLocalOnly;

        // 상담 상자는 항상 결과 맨 아래(수출캘린더 배너 다음)에 둔다 — 가이드 내용을 다 본 뒤 그 내용으로 상담(2026-11-30 작가님).
        // rec.consultTop(긴급·클레임·기타 등)은 이제 위치를 바꾸지 않는다. 긴급 안내 문구·제목만 바뀐다.
        $('egEtcNoMatch').hidden = !rec.etcNoMatch;
        var urgEl = $('egUrgentMsg');
        if (urgEl) urgEl.hidden = !rec.urgentConsult;
        var consult = $('egConsult');
        consult.classList.toggle('is-urgent', !!rec.urgentConsult);
        var cTitle = $('egConsultTitle');
        if (cTitle) cTitle.textContent = rec.urgentConsult ? '긴급 1:1 상담받기 (연체·미수금 사후 대응)' : '이 내용으로 상담받기';

        $('egSaveMsg').textContent = '';
        if (fromHistory && saved && saved.id) {
            $('egSaveMsg').textContent = '이 기기에 저장해 둔 결과입니다(접수번호 ' + saved.id + ').';
        } else if (restoring && saved && saved.id) {
            // 뒤로가기·상담 신청 뒤 '결과로 돌아가기'로 되살린 결과: 저장했던 접수번호를 그대로 보여 준다(2026-11-30)
            $('egSaveMsg').textContent = '접수번호 ' + saved.id + '로 익명 저장했습니다. 이 결과는 이 기기에서만 다시 볼 수 있습니다.';
        }
        function buildResultUrl(idOpt) {
            try {
                var qs = new URLSearchParams();
                if (a.q1) qs.set('q1', a.q1);
                if (a.q1b) qs.set('q1b', a.q1b);
                if (a.q1r) qs.set('q1r', a.q1r);
                if (dealObj() && a.q1c) qs.set('q1c', a.q1c);
                var q2v = Array.isArray(a.q2) ? a.q2 : (a.q2 ? [a.q2] : []);
                if (q2v.length) qs.set('q2', q2v.join(','));
                if (a.q2reg) qs.set('q2reg', a.q2reg);
                if (has2('proc_cert') && arr(a.q2proc).length) qs.set('q2proc', arr(a.q2proc).join(','));
                var q3v = items();
                if (q3v.length) qs.set('q3', q3v.join(','));
                if (arr(a.q4).length) qs.set('q4', arr(a.q4).join(','));
                if (arr(a.q5).length) qs.set('q5', arr(a.q5).join(','));
                if (arr(a.q6).length) qs.set('q6', arr(a.q6).join(','));
                if (arr(a.q7).length) qs.set('q7', arr(a.q7).join(','));
                if (Array.isArray(a.sc)) qs.set('sc', a.sc.length ? a.sc.join(',') : 'none');
                var ridStr = idOpt || (saved && saved.id ? saved.id : '');
                if (/^EG-\d{6}-[A-Z0-9]{4}$/.test(ridStr)) qs.set('id', ridStr);
                var qStr = qs.toString();
                return qStr ? (SITE_ORIGIN + 'export-guide.html?' + qStr) : (SITE_ORIGIN + 'export-guide.html');
            } catch (e) {
                return SITE_ORIGIN + 'export-guide.html';
            }
        }
        function buildProfileData() {
            var stObj = M.stages[stageIdx(a.q1)];
            var rgObj = regionObj();
            var q2Arr = Array.isArray(a.q2) ? a.q2.slice() : (a.q2 ? [a.q2] : []);
            var issArr = arr(a.q6).filter(function (k) { return k !== 'etc'; }).map(function (k) { return M.issues[k]; });
            if (arr(a.q6).indexOf('etc') >= 0) issArr.push('기타');
            return {
                exportPerf: stObj ? stObj.label : '',
                stageCode: a.q1 || '',
                dealState: q1bShort(),
                dealCode: a.q1b || '',
                revenue: a.q1r ? label('q1r', a.q1r) : '',
                dealAmount: dealObj() ? dealObj().label : '',
                region: rgObj ? rgObj.label : '',
                regionShort: rgObj ? rgObj.short : '',
                shinbo: rgObj ? rgObj.shinbo : '',
                nonCapital: !!(rgObj && rgObj.nonCapital),
                companyAttr: listLabels('q2', q2Arr),
                q2Codes: q2Arr,
                items: listLabels('q3', items()),
                itemCodes: items(),
                markets: listLabels('q5', a.q5),
                marketCodes: arr(a.q5),
                channels: listLabels('q4', a.q4),
                channelCodes: arr(a.q4),
                payments: listLabels('q7', a.q7),
                paymentCodes: arr(a.q7),
                issues: issArr.join(', '),
                issueCodes: arr(a.q6),
                issueEtc: arr(a.q6).indexOf('etc') >= 0 ? etcValue() : ''
            };
        }
        lastSummary = summaryText(true);
        if (window.AiFacts) window.AiFacts.load().catch(function () {});   // AI 상담용 '사이트 핵심' 미리 불러오기
        lastReport = {
            v: '2',
            mapV: String(M.version || ''),
            id: (saved && saved.id) ? saved.id : '',
            date: today(),
            resultUrl: buildResultUrl(),
            profile: buildProfileData(),
            oneLine: oneLineTxt,
            summary: lastSummary,
            roadmap: rRoadmap,
            urgent: !!rec.urgentConsult,
            urgentMsg: rec.urgentConsult && urgEl ? urgEl.textContent.replace(/\s+/g, ' ').trim() : '',
            etcNoMatch: !!rec.etcNoMatch,
            dealFund: rDealFund,
            top: topData,
            aiPicks: rAiPicks,
            itemGuide: rItemGuide,
            localBenefit: rLocalBenefit,
            practice: rPractice,
            progs: {
                core: mapProgData(tiers.core),
                sub: mapProgData(tiers.sub),
                ref: mapProgData(tiers.ref)
            },
            more: moreData,
            extra: extraData,
            forms: formsData,
            localNote: isLocalOnly ? ($('egLocalNote').textContent || '').trim() : ''
        };
        try { localStorage.setItem(LAST_REPORT_KEY, JSON.stringify(lastReport)); } catch (e) {}
        if (restoring) return rec;
        $('egResTitle').focus({ preventScroll: true });
        scrollToApp();
        return rec;
    }

    /* ---------- 시트 저장(동의 시에만) ---------- */
    function newId() {
        var d = new Date();
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        var ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        var r = '';
        for (var i = 0; i < 4; i++) r += ch.charAt(Math.floor(Math.random() * ch.length));
        return 'EG-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + r;
    }
    function today() {
        var d = new Date();
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }
    function maybeSave(rec) {
        var msg = $('egSaveMsg');
        if (!GUIDE_URL || !$('egConsent').checked) return;
        var last = lsGet(LAST_KEY);
        if (last && Date.now() - last < 60000) {
            msg.textContent = '방금 저장한 결과가 있어 이번 결과는 저장하지 않았습니다.';
            return;
        }
        var id = newId();
        var body = new URLSearchParams();
        body.set('action', 'save');
        body.set('id', id);
        body.set('website', $('egHp').value || '');
        body.set('q1', a.q1 || ''); body.set('q1b', a.q1b || ''); body.set('q1r', a.q1r || '');
        body.set('q1c', dealObj() ? a.q1c : '');   // 진행 거래 계약금액(2026-11-24, 시트 18열 R)
        body.set('q2', arr(a.q2).join(',')); body.set('q3', items().join(','));
        if (a.q2reg) body.set('q2reg', a.q2reg);
        if (has2('pref_etc') && q2EtcValue()) body.set('q2etc', q2EtcValue());
        body.set('q4', arr(a.q4).join(',')); body.set('q5', arr(a.q5).join(','));
        body.set('q6', arr(a.q6).join(','));
        if (arr(a.q6).indexOf('etc') >= 0) body.set('q6etc', etcValue());   // '기타'에 적은 글(100자, 2026-11-22 작가님: 시트에 저장)
        body.set('q7', arr(a.q7).join(','));
        body.set('q8', needList(a).join(','));
        body.set('rec', rec.top.map(function (r) { return r.id; }).join(','));
        if (Array.isArray(a.sc)) body.set('sc', a.sc.length ? a.sc.join(',') : 'none');   // 1단계 역량 진단 '아직' 번호(시트 22열 V)
        body.set('v', String(M.version));
        msg.textContent = '저장하는 중입니다…';
        fetch(GUIDE_URL, { method: 'POST', body: body })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (!res || res.result !== 'success') throw new Error('fail');
                saved = { id: id };
                // 되살리기용(egNow)에도 접수번호를 남긴다. 예전에는 결과를 그린 순간 값(저장 전)만 남아
                // 뒤로가기로 돌아오면 접수번호가 빠졌다(2026-11-30).
                try { var nv = JSON.parse(sessionStorage.getItem(NOW_KEY) || 'null'); if (nv) { nv.saved = saved; nowSet(nv); } } catch (e) {}
                lsSet(LAST_KEY, Date.now());
                var hist = arr(lsGet(HIST_KEY));
                hist.unshift({ id: id, t: today(), a: a, v: M.version });
                lsSet(HIST_KEY, hist.slice(0, HIST_MAX));
                lastSummary = summaryText(true);
                if (lastReport) {
                    lastReport.id = id;
                    lastReport.summary = lastSummary;
                    if (lastReport.resultUrl && lastReport.resultUrl.indexOf('id=') < 0) {
                        lastReport.resultUrl += (lastReport.resultUrl.indexOf('?') >= 0 ? '&' : '?') + 'id=' + encodeURIComponent(id);
                    }
                    try { localStorage.setItem(LAST_REPORT_KEY, JSON.stringify(lastReport)); } catch (e) {}
                }
                syncPrintHeader();
                msg.textContent = '접수번호 ' + id + '로 익명 저장했습니다. 이 결과는 이 기기에서만 다시 볼 수 있습니다.';
            })
            .catch(function () {
                msg.textContent = '저장하지 못했습니다. 결과는 그대로 보실 수 있습니다.';
            });
    }
    function pingContact(via) {
        if (!GUIDE_URL || !saved || !saved.id) return;
        try {
            var b = new URLSearchParams();
            b.set('action', 'contact'); b.set('id', saved.id); b.set('via', via);
            if (navigator.sendBeacon) navigator.sendBeacon(GUIDE_URL, b);
            else fetch(GUIDE_URL, { method: 'POST', body: b, keepalive: true });
        } catch (e) {}
    }

    /* ---------- 결과 화면 단추 ---------- */
    function copyText(t, done) {
        function fallback() {
            var ta = el('textarea', 'eg-copy-ta');
            ta.value = t;
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); done(true); } catch (e) { done(false); }
            document.body.removeChild(ta);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(t).then(function () { done(true); }, fallback);
        } else fallback();
    }
    if ($('egViewSummary')) $('egViewSummary').addEventListener('click', function () { setViewMode('summary'); });
    if ($('egViewFull')) $('egViewFull').addEventListener('click', function () { setViewMode('full'); });
    // 요약 모드에서 .eg-detail-only 대상 내부 섹션 링크(#egDealFund·#egItemGuide·#egActionPlan 등)를 누르면
    // back-nav.js의 scrollIntoView보다 먼저 전체 상세 보기로 전환해 이동이 먹통이 되지 않게 한다(2026-12-16).
    vRes.addEventListener('click', function (e) {
        var aEl = e.target.closest && e.target.closest('a[href^="#"]');
        if (!aEl || viewMode !== 'summary') return;
        var href = aEl.getAttribute('href') || '';
        if (href.length < 2) return;
        var target = null;
        try { target = document.getElementById(decodeURIComponent(href.slice(1))); } catch (err) {}
        if (!target || target.hidden) return;
        if (target.classList.contains('eg-detail-only') || (target.closest && target.closest('.eg-detail-only'))) {
            setViewMode('full');
        }
    }, true);
    if ($('egExpandBtn')) {
        $('egExpandBtn').addEventListener('click', function () {
            setViewMode('full');
            var target = dealFundOn() ? $('egDealFund') : ($('egItemGuide') && !$('egItemGuide').hidden ? $('egItemGuide') : $('egProgBox'));
            if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }
    if ($('egClientName')) $('egClientName').addEventListener('input', syncPrintHeader);
    if ($('egClientMemo')) $('egClientMemo').addEventListener('input', syncPrintHeader);
    if ($('egSaveLocal')) {
        $('egSaveLocal').addEventListener('click', function () {
            var cName = $('egClientName') ? String($('egClientName').value || '').trim().slice(0, 50) : '';
            var cMemo = $('egClientMemo') ? String($('egClientMemo').value || '').trim().slice(0, 300) : '';
            var hist = arr(lsGet(HIST_KEY));
            var lid = (saved && saved.id) ? saved.id : ('LOCAL-' + today().replace(/-/g, '').slice(2) + '-' + Math.random().toString(36).slice(2, 5).toUpperCase());
            if (!saved) saved = { id: lid };
            var entry = { id: lid, t: today(), a: JSON.parse(JSON.stringify(a)), v: M.version, client: cName, memo: cMemo };
            hist = hist.filter(function (x) { return x.id !== lid; });
            hist.unshift(entry);
            lsSet(HIST_KEY, hist.slice(0, HIST_MAX));
            syncPrintHeader();
            $('egCopyMsg').textContent = (cName ? '[' + cName + '] ' : '') + '결과를 이 기기에 저장했습니다(시작 화면의 이전 결과에서 다시 열 수 있습니다).';
            ga('guide_to_contact', { method: 'save_local_client' });
        });
    }
    $('egToForm').addEventListener('click', function () {
        pingContact('form');
        ga('guide_to_contact', { method: 'form' });
    });
    // 결과 화면이 떠 있으면 이 페이지의 모든 '상담 신청'(결과 상자 단추·상단 메뉴·하단 상담 안내) 링크가
    // 결과 요약과 전체 추천 결과(egReport)를 상담 신청서로 넘긴다. 예전에는 결과 상자 단추만 넘겨서, 하단 '상담 신청'으로 가면 칸이 비었다(2026-11-24).
    document.addEventListener('click', function (e) {
        var link = e.target.closest && e.target.closest('a[href$="index.html#contact"]');
        if (!link || vRes.hidden || !lastSummary) return;
        try {
            sessionStorage.setItem(HAND_KEY, lastSummary);
            if (lastReport) sessionStorage.setItem(REPORT_KEY, JSON.stringify(lastReport));
        } catch (err) {}
        if (link.id !== 'egToForm' && !link.dataset.egCatConsult) ga('guide_to_contact', { method: 'form', link_area: link.closest('nav') ? 'menu' : 'page_cta' });
    }, true);
    $('egToKakao').addEventListener('click', function () {
        copyText(lastSummary, function (ok) {
            $('egCopyMsg').textContent = ok ? '결과 요약을 복사했습니다. 카카오톡 대화창에 붙여 넣어 주세요.' : '';
        });
        pingContact('kakao');
        ga('guide_to_contact', { method: 'kakao' });
    });
    $('egCopy').addEventListener('click', function () {
        copyText(lastSummary, function (ok) {
            $('egCopyMsg').textContent = ok ? '결과 요약을 복사했습니다.' : '복사하지 못했습니다. 화면을 직접 선택해 복사해 주세요.';
        });
        ga('guide_to_contact', { method: 'copy' });
    });
    /* ---------- AI로 이어서 선택지 좁히기(2026-12-18 작가님, 프롬프트 복사형 · API·서버 없음) ----------
       결과 화면에 실제로 보인 추천(lastReport: 규모 제외 규칙 등을 거친 최종 목록)과 회사 현황(접수번호 없는 요약)을
       대화 지침과 함께 묶어 사용자가 쓰는 AI에 붙여 넣게 한다. 기업명·컨설턴트 메모는 넣지 않는다. */
    var AI_ORGS = [   // 2순위 '기관 공식 사이트'. 제목·주소에 낱말이 있으면 그 기관으로 본다(사이트에 이미 쓰는 주소)
        { re: /지역신보|신용보증재단|koreg\.or\.kr/i, n: '지역신용보증재단(신용보증재단중앙회)', u: 'https://www.koreg.or.kr' },
        { re: /중진공|중소벤처기업진흥공단|kosmes|고비즈/i, n: '중소벤처기업진흥공단(중진공)', u: 'https://www.kosmes.or.kr' },
        { re: /소진공|소상공인시장진흥공단|semas|sbiz24/i, n: '소상공인시장진흥공단(소진공)', u: 'https://www.semas.or.kr' },
        { re: /신용보증기금|(^|[^역])신보|kodit/i, n: '신용보증기금(신보)', u: 'https://www.kodit.or.kr' },
        { re: /기술보증기금|기보|kibo/i, n: '기술보증기금(기보)', u: 'https://www.kibo.or.kr' },
        { re: /무보|무역보험|K-?SURE|단기수출보험|환변동보험|수출신용보증|trade-insurance\.html/i, n: '한국무역보험공사(K-SURE)', u: 'https://www.ksure.or.kr' },
        { re: /KOTRA|코트라|트라이빅|바이코리아|kotra\.or\.kr/i, n: 'KOTRA', u: 'https://www.kotra.or.kr' },
        { re: /무역협회|kita\.net/i, n: '한국무역협회', u: 'https://www.kita.net' },
        { re: /\baT\b|농식품|농수산|at\.or\.kr/, n: 'aT 수출종합지원시스템', u: 'https://global.at.or.kr' },
        { re: /수출입은행|koreaexim/i, n: '한국수출입은행', u: 'https://www.koreaexim.go.kr' },
        { re: /창업진흥원|창업패키지|TIPS|k-startup/i, n: 'K-Startup(창업진흥원)', u: 'https://www.k-startup.go.kr' },
        { re: /한국은행|org=bok/i, n: '한국은행', u: 'https://www.bok.or.kr' },
        { re: /IBK|기업은행/i, n: 'IBK기업은행', u: 'https://www.ibk.co.kr' },
        { re: /수출바우처|exportvoucher/i, n: '수출바우처 포털', u: 'https://www.exportvoucher.com' },
        { re: /혁신바우처|mssmiv/i, n: '중소기업 혁신바우처 플랫폼', u: 'https://www.mssmiv.com' }
    ];
    var AI_BIZINFO = { n: '기업마당(정부 지원사업 공고 통합 검색)', u: 'https://www.bizinfo.go.kr' };
    // 원문 대조 전이라 사이트·보고서에서 '공고 확인'으로 두는 것(js/export-report.js의 UNVERIFIED와 같은 목록)
    var AI_UNVERIFIED = [/60억\s*(?:→|->)\s*70억/, /한도\s*(?:확대\s*)?70억/, /TIPS\s*선투자[^.]{0,12}1억/, /선투자\s*완화\s*\(?\s*1억/];
    function aiChk(it, extra) {
        var t = [it.title, it.why, it.desc].concat(extra || []).join(' ');
        return /공고\s*확인/.test(t) || AI_UNVERIFIED.some(function (r) { return r.test(t); });
    }
    function aiShort(s, n) {
        s = String(s || '').replace(/\s+/g, ' ').trim();
        return s.length > n ? s.slice(0, n - 1) + '…' : s;
    }
    function aiOrgs(it) {
        var key = (it.title || '') + ' ' + (it.url || '');
        return AI_ORGS.filter(function (o) { return o.re.test(key); });
    }
    // 'AI 문의'(js/ai-ask.js, 2026-12-30)가 쓰는 가이드 결과 요약: 접수번호·기업명·메모 없이 회사 현황과 먼저 볼 곳·핵심 추천 제목/주소만
    window.EgAiContext = function () {
        var R = lastReport;
        if (!R) return null;
        // AI 문의 1차 근거: 추천 제목·주소 + 추천 이유·내용(짧게)
        var pick = function (list, n) {
            return (list || []).slice(0, n).map(function (it) {
                return { t: aiShort(it.title, 60), u: it.url || '', chk: aiChk(it),
                    why: aiShort(it.why, 120), d: aiShort(it.desc, 160) };
            });
        };
        return {
            summary: aiShort(summaryText(false), 900),
            top: pick(R.top, 6),
            core: pick(R.progs && R.progs.core, 6)
        };
    };
    function buildAiPrompt() {
        var R = lastReport;
        if (!R) return '';
        var L = [], seen = {}, used = {}, n = 0;
        function srcLine(url) {
            return (url.indexOf(SITE_ORIGIN) === 0 ? '리틀스타: ' : '공식 사이트: ') + url;
        }
        // 사이트 핵심: 리틀스타 페이지(검색 색인)에 이미 있는 내용만, 설명과 같은 줄은 뺀다
        function factsOf(it, n, len) {
            if (!window.AiFacts || it.url.indexOf(SITE_ORIGIN) !== 0 && /^https?:/i.test(it.url)) return [];
            var d = String(it.desc || '').replace(/\s+/g, ' ');
            return window.AiFacts.facts(it.url, n, len).filter(function (f) {
                var h = f.replace(/…$/, '').slice(0, 40);
                return !(d && d.indexOf(h) >= 0);
            });
        }
        function note(it, fx) {
            var orgs = aiOrgs(it);
            orgs.forEach(function (o) { used[o.u] = o; });
            return { orgs: orgs.map(function (o) { return o.n; }).slice(0, 3).join(', '), chk: aiChk(it, fx) };
        }
        // 자세히(먼저 볼 곳·핵심 추천): 이유·내용·주소·기관
        function full(list) {
            list.forEach(function (it) {
                if (!it || !it.url || seen[it.url]) return;
                seen[it.url] = 1;
                n++;
                var fx = factsOf(it, 3, 160);
                var x = note(it, fx);
                L.push(n + '. ' + it.title + (it.badge ? ' [' + it.badge + ']' : '') + (x.chk ? ' [공고 확인]' : ''));
                if (it.why) L.push('   - 추천 이유: ' + aiShort(it.why, 160));
                if (it.desc) L.push('   - 내용: ' + aiShort(it.desc, 300));
                fx.forEach(function (f) { L.push('   - 사이트 핵심: ' + f); });
                L.push('   - ' + srcLine(it.url));
                if (x.orgs) L.push('   - 관련 기관: ' + x.orgs);
            });
        }
        // 짧게(추가 검토·참고·함께 보면 좋은 곳·관련 기관): 제목·주소만
        function brief(list) {
            list.forEach(function (it) {
                if (!it || !it.url || seen[it.url]) return;
                seen[it.url] = 1;
                n++;
                var x = note(it);
                L.push(n + '. ' + it.title + (x.chk ? ' [공고 확인]' : '') + ' — ' + srcLine(it.url));
            });
        }
        // 추가 검토: 제목·주소에 한 줄 설명을 붙인다(글이 너무 길어지지 않게 100자)
        function mid(list) {
            list.forEach(function (it) {
                if (!it || !it.url || seen[it.url]) return;
                seen[it.url] = 1;
                n++;
                var fx = it.desc ? [] : factsOf(it, 1, 100);
                var x = note(it, fx);
                L.push(n + '. ' + it.title + (x.chk ? ' [공고 확인]' : '') + ' — ' + srcLine(it.url));
                var d = it.desc ? aiShort(it.desc, 100) : (fx[0] || '');
                if (d) L.push('   - ' + d);
            });
        }
        function sec(t, list, fn) {
            var before = L.length;
            L.push('');
            L.push('[' + t + ']');
            var mark = L.length;
            fn(list || []);
            if (L.length === mark) L.length = before;   // 새 항목이 없으면 제목도 뺀다
        }
        var P = R.progs || {};
        var body = [];
        var keep = L;
        L = body;
        sec('먼저 볼 곳', R.top, full);
        sec('조건에 맞는 정책금융·지원사업 — 핵심 추천', P.core, full);
        sec('추가 검토', P.sub, mid);
        sec('특수 조건·향후 참고', P.ref, brief);
        sec('함께 보면 좋은 곳', R.more, brief);
        var ex = [];
        (R.extra || []).forEach(function (g) { (g.items || []).forEach(function (it) { ex.push(it); }); });
        sec('더 찾아볼 곳(관련 기관·포털)', ex, brief);
        L = keep;

        var prof = String(summaryText(false) || '').split('\n').slice(1);   // 첫 줄 '[수출 가이드 결과]' 제외, 접수번호 없음
        L.push('[리틀스타 수출 가이드 결과로 이어서 상담하기]');
        L.push('');
        L.push('당신은 한국 수출기업이 수출 지원사업·정책자금·무역보험 가운데 자기 회사에 맞는 것을 고르도록 돕는 보조 상담자입니다. 아래는 제가 리틀스타(https://www.littlestar.co.kr) 「수출 가이드」에 답한 회사 현황과, 그 답에 따라 리틀스타가 미리 정한 규칙으로 연결한 추천 목록(' + n + '건)입니다. 추천이 많아 우리 회사에 맞는 선택지를 좁히고 구체화하고 싶습니다.');
        L.push('');
        L.push('■ 대화 방식');
        L.push('1. 정답이나 최적안을 판정·단정하지 마세요. 리틀스타는 정답을 찍어 주는 곳이 아니라 선택지를 제시하는 곳이고, 최종 선택은 회사가(필요하면 전문가 상담을 거쳐) 합니다. 당신의 역할은 질문으로 선택지를 좁히고 구체화하는 보조입니다.');
        L.push('2. 먼저 우리 회사 상황을 더 알기 위한 질문을 한 번에 3개 이내로 해 주세요. 답을 들으면 후보를 좁히고, 남긴 이유와 뺀 이유를 짧게 적어 주세요.');
        L.push('3. 아래 목록에 없는 사업을 말할 때는 「목록 밖 제안」이라고 구분해 주세요.');
        L.push('4. 회사명·대표자·연락처·사업자등록번호 같은 개인정보는 묻지 마세요.');
        L.push('');
        L.push('■ 참고 순서');
        L.push('1순위: 각 항목의 「리틀스타:」 주소(www.littlestar.co.kr) 페이지를 먼저 읽고 그 내용을 근거로 답하세요.');
        L.push('2순위: 리틀스타에 없는 내용이거나 최신 여부를 확인해야 할 때만, 맨 아래 「기관 공식 사이트」(또는 항목의 「공식 사이트:」 주소)를 조회하세요.');
        L.push('- 답할 때마다 근거로 삼은 페이지 주소를 함께 적어 주세요.');
        L.push('- 사이트를 열지 못했으면 「열지 못했다」고 분명히 말하고, 추측으로 채우지 말고 이 글에 적힌 내용 범위에서만 답하세요.');
        L.push('- 각 항목의 「내용」·「사이트 핵심」은 리틀스타 페이지에 있는 내용을 옮긴 것입니다. 사이트를 열지 못해도 이 내용으로 상담을 이어 갈 수 있습니다(신청 전 최신 공고 확인은 필요).');
        L.push('');
        L.push('■ 확인 원칙');
        L.push('- [공고 확인] 표시 항목은 리틀스타에서도 공고 원문과 대조하지 못한 내용이 있습니다. 단정하지 말고 해당 기관의 공식 공고를 확인하라고 권해 주세요.');
        L.push('- 지원 대상·한도·금리·보증료·보험료·일정은 해마다(때로는 수시로) 바뀝니다. 수치·요건을 말할 때는 「공고 원문 확인 필요」를 붙이고, 선정·승인 가능성을 장담하지 마세요.');
        L.push('- 이 대화는 일반 안내이며 법률·세무·금융 자문이 아닙니다. 구체적인 판단이 필요하면 리틀스타 상담 신청(https://www.littlestar.co.kr/index.html#contact, 오주현 경영지도사 / Happy Oh Consulting)을 안내해 주세요.');
        L.push('');
        L.push('■ 우리 회사 현황(수출 가이드에 답한 내용)');
        prof.forEach(function (s) { if (s) L.push('- ' + s); });
        if (R.oneLine) L.push('- 한 줄 요약: ' + aiShort(R.oneLine, 300));
        if (R.urgent) L.push('- 주의: 연체·미수금 사후 대응이 필요한 상황으로 골랐습니다(사고 통지 기한·채권 증빙·회수 지원을 먼저 다뤄 주세요).');
        L.push('');
        L.push('■ 리틀스타 추천 목록(규칙 기반, 위에 있을수록 먼저 볼 항목)');
        body.forEach(function (s) { L.push(s); });
        L.push('');
        L.push('■ 기관 공식 사이트(2순위)');
        Object.keys(used).forEach(function (u) { L.push('- ' + used[u].n + ': ' + u); });
        L.push('- ' + AI_BIZINFO.n + ': ' + AI_BIZINFO.u);
        L.push('');
        L.push('위 내용을 이해했다면 먼저 한두 줄로 확인한 뒤, 후보를 좁히기 위한 질문부터 시작해 주세요.');
        return L.join('\n');
    }
    if ($('egAiCopy')) {
        $('egAiCopy').addEventListener('click', function () {
            // '사이트 핵심'을 아직 못 불러왔으면 잠깐(최대 3초) 기다린다. 못 불러와도 나머지 내용으로 복사한다
            if (window.AiFacts && !window.AiFacts.isReady()) {
                var btn = this, done = false;
                btn.disabled = true;
                $('egAiMsg').textContent = '내용을 준비하는 중입니다…';
                var go = function () { if (done) return; done = true; btn.disabled = false; aiCopyNow(); };
                window.AiFacts.load().then(go, go);
                setTimeout(go, 3000);
                return;
            }
            aiCopyNow();
        });
        function aiCopyNow() {
            var t = buildAiPrompt();
            if (!t) return;
            $('egAiText').value = t;
            copyText(t, function (ok) {
                $('egAiMsg').textContent = ok
                    ? 'AI 상담용 내용을 복사했습니다(' + t.length.toLocaleString() + '자). 쓰시는 AI 대화창에 붙여 넣어 주세요.'
                    : '복사하지 못했습니다. 아래 미리 보기를 펼쳐 내용을 직접 선택해 복사해 주세요.';
                if (!ok) $('egAiPreview').open = true;
            });
            ga('guide_ai_prompt', { act: 'copy', chars: t.length });
        }
        $('egAiPreview').addEventListener('toggle', function () {
            if (!$('egAiPreview').open) return;
            $('egAiText').value = buildAiPrompt();
            if (window.AiFacts && !window.AiFacts.isReady()) window.AiFacts.load().then(function () {
                if ($('egAiPreview').open) $('egAiText').value = buildAiPrompt();
            }, function () {});
        });
        document.querySelectorAll('[data-eg-ai]').forEach(function (x) {
            x.addEventListener('click', function () { ga('guide_ai_prompt', { act: 'open', target: x.dataset.egAi }); });
        });
    }
    function downloadBlob(blob, filename) {
        var url = URL.createObjectURL(blob);
        var aEl = document.createElement('a');
        aEl.href = url;
        aEl.download = filename;
        document.body.appendChild(aEl);
        aEl.click();
        document.body.removeChild(aEl);
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1000);
    }
    function curReportOpts() {
        return {
            rep: lastReport,
            clientName: $('egClientName') ? String($('egClientName').value || '').trim() : '',
            clientMemo: $('egClientMemo') ? String($('egClientMemo').value || '').trim() : ''
        };
    }
    var dlHtmlBtn = $('egDownloadHtml');
    if (dlHtmlBtn) {
        dlHtmlBtn.addEventListener('click', function () {
            if (!lastReport || !window.LS_REPORT) return;
            try {
                var opts = curReportOpts();
                var html = window.LS_REPORT.buildStandaloneHtml(opts);
                var base = window.LS_REPORT.fileBaseName(lastReport, opts.clientName);
                downloadBlob(new Blob(['\uFEFF' + html], { type: 'text/html;charset=utf-8' }), base + '.html');
                $('egCopyMsg').textContent = '전문가 컨설팅 보고서(.html)를 저장했습니다. 파일을 열면 바로 PDF 인쇄와 추천 사업 링크 이동이 가능합니다.';
                ga('guide_to_contact', { method: 'download_html' });
            } catch (e) {
                $('egCopyMsg').textContent = '파일 저장에 실패했습니다. 인쇄 / PDF 보고서를 이용해 주세요.';
            }
        });
    }
    var dlTxtBtn = $('egDownloadTxt');
    if (dlTxtBtn) {
        dlTxtBtn.addEventListener('click', function () {
            if (!lastReport) return;
            try {
                var opts = curReportOpts();
                var txt, filename;
                if (window.LS_REPORT) {
                    txt = window.LS_REPORT.buildTxt(opts);
                    filename = window.LS_REPORT.fileBaseName(lastReport, opts.clientName) + '.txt';
                } else {
                    var headExtra = '';
                    if (opts.clientName || opts.clientMemo) {
                        headExtra = (opts.clientName ? '기업명: ' + opts.clientName + '\n' : '') + (opts.clientMemo ? '컨설턴트 메모: ' + opts.clientMemo + '\n' : '') + '\n';
                    }
                    txt = headExtra + formatReportTxt(lastReport);
                    var tag = (lastReport.id || today().replace(/-/g, ''));
                    var safeName = opts.clientName ? opts.clientName.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 20) + '_' : '';
                    filename = '수출가이드_' + safeName + tag + '.txt';
                }
                downloadBlob(new Blob(['\uFEFF' + txt], { type: 'text/plain;charset=utf-8' }), filename);
                $('egCopyMsg').textContent = '핵심 요약 보고서(.txt)를 저장했습니다.';
                ga('guide_to_contact', { method: 'download_txt' });
            } catch (e) {
                $('egCopyMsg').textContent = '파일 저장에 실패했습니다. 결과 복사 또는 인쇄 / PDF 보고서를 이용해 주세요.';
            }
        });
    }
    // 인쇄 / PDF 저장 시 전문가 컨설팅 A4 보고서 시트(#egPrintReport)를 그려 출력한다(2026-12-14).
    var printOpened = [];
    function ensurePrintReportStyle() {
        if (!window.LS_REPORT || document.getElementById('egPrintReportStyle')) return;
        var st = document.createElement('style');
        st.id = 'egPrintReportStyle';
        st.textContent = window.LS_REPORT.styles();
        document.head.appendChild(st);
    }
    function openFoldsForPrint() {
        if (vRes.hidden) return;
        syncPrintHeader();
        var sheet = $('egPrintReport');
        if (sheet && window.LS_REPORT && lastReport) {
            ensurePrintReportStyle();
            sheet.innerHTML = window.LS_REPORT.buildBodyHtml(curReportOpts());
            sheet.removeAttribute('aria-hidden');
            document.body.classList.add('eg-print-report-mode');
            return;
        }
        printOpened = [];
        [].forEach.call(vRes.querySelectorAll('details'), function (d) {
            if (d.id === 'egConsultantBox') return;
            if (!d.hidden && !d.open) { d.open = true; printOpened.push(d); }
        });
    }
    function restoreFoldsAfterPrint() {
        document.body.classList.remove('eg-print-report-mode');
        var sheet = $('egPrintReport');
        if (sheet) {
            sheet.textContent = '';
            sheet.setAttribute('aria-hidden', 'true');
        }
        printOpened.forEach(function (d) { d.open = false; });
        printOpened = [];
    }
    window.addEventListener('beforeprint', openFoldsForPrint);
    window.addEventListener('afterprint', restoreFoldsAfterPrint);
    $('egPrint').addEventListener('click', function () {
        openFoldsForPrint();
        window.print();
        ga('guide_to_contact', { method: 'print_pdf' });
    });
    $('egRestart').addEventListener('click', function () {
        if ($('egAiText')) { $('egAiText').value = ''; $('egAiMsg').textContent = ''; $('egAiPreview').open = false; }
        a = {}; step = 0; moreViewed = false; saved = null; lastReport = null; viewMode = 'summary'; urlPreset = ''; nowClear();
        if ($('egClientName')) $('egClientName').value = '';
        if ($('egClientMemo')) $('egClientMemo').value = '';
        try { if (window.location.search) history.replaceState(history.state, '', window.location.pathname + (window.location.hash || '')); } catch (e) {}
        rid = newRid();
        // 시작 화면 항목까지 되돌아가 이번 회차 항목을 지운다(뒤로가기를 눌러도 지난 질문으로 돌아가지 않게)
        var back = curDepth() - baseDepth;
        if (hs() && back > 0) { history.go(-back); return; }   // popstate가 시작 화면을 그린다
        hReplace('start');
        renderStart();
        scrollToApp();
    });
    root.addEventListener('click', function (e) {
        var cbtn = e.target.closest && e.target.closest('button[data-eg-cat]');
        if (cbtn) { openCat(cbtn.dataset.egCat, true); return; }
        if (e.target.closest && e.target.closest('[data-eg-cat-back]')) { catBack(); return; }
        var cc = e.target.closest && e.target.closest('a[data-eg-cat-consult]');
        if (cc) {
            // 문서 캡처 단계에서 넣은 결과 요약 끝에 관심 분야를 덧붙인다
            try {
                if (lastSummary) sessionStorage.setItem(HAND_KEY, lastSummary + '\n관심 분야: ' + svcName(cc.dataset.egCatConsult) + '(분야별 보기에서 상담 신청)');
                if (lastReport) sessionStorage.setItem(REPORT_KEY, JSON.stringify(lastReport));
            } catch (err) {}
            ga('guide_to_contact', { method: 'form', link_area: 'category_' + cc.dataset.egCatConsult });
        }
        var x = e.target.closest && e.target.closest('[data-eg-link]');
        if (x) ga('guide_link_click', { target: x.dataset.egLink });
    });
    $('egToKakao').href = KAKAO;

    /* ---------- 뒤로가기로 돌아왔을 때 결과 화면 되살리기 ----------
       결과의 '바로 가기'로 다른 페이지에 갔다가 뒤로가기로 돌아오면, 브라우저가 페이지를 새로 읽는 경우
       (설치한 앱·메모리 부족 등) 시작 화면이 나와 결과가 사라진다. 그래서 결과를 그 탭의 sessionStorage에만
       잠시 담아 두고, '뒤로/앞으로' 이동으로 열렸을 때만 결과와 스크롤 위치를 되살린다(새로 열면 시작 화면). */
    function nowSet(v) { try { sessionStorage.setItem(NOW_KEY, JSON.stringify(v)); } catch (e) {} }
    function nowClear() { try { sessionStorage.removeItem(NOW_KEY); } catch (e) {} }
    function navType() {
        try {
            var n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
            if (n && n.type) return n.type;
            if (performance.navigation) return performance.navigation.type === 2 ? 'back_forward' : 'other';
        } catch (e) {}
        return 'other';
    }
    // 이메일·PDF 보고서의 '가이드 결과 원문 링크'로 진입 시 익명 코드만 검증해 결과 화면을 바로 연다(개인정보 없음, 2026-12-14)
    function parseResultFromUrl() {
        try {
            if (!window.location.search) return null;
            var qs = new URLSearchParams(window.location.search);
            var q1 = qs.get('q1') || '';
            var validQ1 = (M.stages || []).some(function (s) { return s.v === q1; });
            if (!validQ1) return null;
            function validOpts(qid) {
                var q = qById(qid);
                return q && Array.isArray(q.options) ? q.options.map(function (o) { return o.v; }) : [];
            }
            function pickOne(key, list) {
                var val = qs.get(key) || '';
                return list.indexOf(val) >= 0 ? val : '';
            }
            function pickMany(key, list) {
                var raw = qs.get(key) || '';
                if (!raw) return [];
                var out = [];
                raw.split(',').slice(0, 30).forEach(function (c) {
                    if (list.indexOf(c) >= 0 && out.indexOf(c) < 0) out.push(c);
                });
                return out;
            }
            var parsed = { q1: q1 };
            var q1b = pickOne('q1b', validOpts('q1b'));
            if (q1b) parsed.q1b = q1b;
            var q1r = pickOne('q1r', (M.revenues || []).map(function (o) { return o.v; }));
            if (q1r) parsed.q1r = q1r;
            var q1c = pickOne('q1c', (M.deals || []).map(function (o) { return o.v; }));
            if (q1c && (q1b === 'nego' || q1b === 'order')) parsed.q1c = q1c;
            var q2 = pickMany('q2', validOpts('q2'));
            if (q2.length) parsed.q2 = q2;
            var q2reg = pickOne('q2reg', (M.regions || []).map(function (o) { return o.v; }));
            if (q2reg) parsed.q2reg = q2reg;
            var q2proc = pickMany('q2proc', (M.q2ProcOpts || []).map(function (o) { return o.v; }));
            if (q2proc.length) parsed.q2proc = q2proc;
            var q3 = pickMany('q3', validOpts('q3'));
            if (q3.length) parsed.q3 = q3;
            var q4 = pickMany('q4', validOpts('q4'));
            if (q4.length) parsed.q4 = q4;
            var q5 = pickMany('q5', validOpts('q5'));
            if (q5.length) parsed.q5 = q5;
            var q6Valid = Object.keys(M.issues || {}).concat(['etc']);
            var q6 = pickMany('q6', q6Valid);
            if (q6.length) parsed.q6 = q6;
            var q7 = pickMany('q7', validOpts('q7'));
            if (q7.length) parsed.q7 = q7;
            var scRaw = qs.get('sc');
            if (scRaw === 'none') {
                parsed.sc = [];
            } else if (scRaw) {
                var scArr = [];
                scRaw.split(',').slice(0, 10).forEach(function (n) {
                    var num = Number(n);
                    if (num >= 1 && num <= 10 && scArr.indexOf(num) < 0) scArr.push(num);
                });
                parsed.sc = scArr;
            }
            var idRaw = (qs.get('id') || '').trim();
            var savedObj = /^EG-\d{6}-[A-Z0-9]{4}$/.test(idRaw) ? { id: idRaw } : null;
            return { a: parsed, saved: savedObj, fromLink: true };
        } catch (e) {
            return null;
        }
    }
    window.addEventListener('pagehide', function () {
        if (vRes.hidden) { nowClear(); return; }
        var v = null;
        try { v = JSON.parse(sessionStorage.getItem(NOW_KEY) || 'null'); } catch (e) {}
        if (v) { v.y = window.pageYOffset; nowSet(v); }
    });
    (function boot() {
        var v = parseResultFromUrl();
        // 홈 상담 신청 성공 뒤 '수출 가이드 결과로 돌아가기'(script.js)로 왔으면 egReturn 표시가 있다(읽자마자 지움, 2026-11-30).
        var ret = false;
        try { ret = sessionStorage.getItem('egReturn') === '1'; sessionStorage.removeItem('egReturn'); } catch (e) {}
        if (!v && (ret || navType() === 'back_forward')) {
            try { v = JSON.parse(sessionStorage.getItem(NOW_KEY) || 'null'); } catch (e) {}
        }
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        var hs0 = hs();
        if (!v || !v.a || !v.a.q1) {
            nowClear();
            baseDepth = curDepth(); hReplace('start');
            renderStart(); return;
        }
        a = v.a; a.q3 = items(a); saved = v.saved || null; step = 0;
        // 같은 항목을 다시 연 것이면(새로 고침·뒤로가기) 그 회차를 이어 받아, 뒤로가기로 마지막 질문에 갈 수 있다
        if (hs0 && hs0.eg === 'res') { rid = hs0.rid; baseDepth = hs0.egBase || 0; }
        else { rid = newRid(); baseDepth = curDepth(); hReplace('res', { fh: !!(v.fromHistory || v.fromLink) }); }
        renderResult(!!(v.fromHistory || v.fromLink), true);
        if (v.fromLink) {
            $('egSaveMsg').textContent = '보고서·이메일 링크로 연 맞춤 수출 가이드 결과입니다' + (saved && saved.id ? '(접수번호 ' + saved.id + ')' : '') + '. 아래 추천 사업별 링크를 눌러 상세 안내를 바로 둘러보실 수 있습니다.';
        }
        var y = v.y || 0;
        var go = function () { window.scrollTo(0, y); };
        go();
        window.addEventListener('load', go);
        setTimeout(go, 300);
    })();
})();
