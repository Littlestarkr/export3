// 90일 수출 실행계획 (export-plan.html, 2026-12-10 작가님)
// - 수출 가이드 결과의 '90일 수출 실행계획 만들기'가 sessionStorage 'xpFromGuide'(답·요약)를 넘기면, export-plan-map.js 규칙으로 과제를 만든다.
// - 계획은 이 기기 localStorage 'xpPlan'에 늘 저장한다. 방문자가 동의(선택, 기본 꺼짐)하고 비밀번호를 정하면
//   수출 가이드와 같은 웹 앱(action=plan_save / plan_load)으로 시트 'Plans' 탭에도 저장한다(계획번호 XP-YYMMDD-XXXX).
// - 오주현 경영지도사 메모는 시트 '컨설턴트메모' 칸(계획당 한 칸)을 작가님이 직접 적고, 이 화면에는 읽기 전용으로 보인다.
// - 화면은 textContent 로만 그리고, 링크는 사이트 안 주소와 https 주소만 쓴다.
// GA: plan_create(st·tasks), plan_check(state), plan_sheet_save(kind), plan_to_contact, plan_export(type). 과제 내용·메모는 보내지 않는다.
(function () {
    'use strict';
    var X = window.XP_MAP, M = window.EG_MAP;
    if (!X) return;
    var SAVE_URL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';
    var KEY = 'xpPlan', FROM = 'xpFromGuide';
    var PLAN_REPORT_KEY = 'xpLastReport';
    // 이전 계획 목록(2026-12-10 작가님: 홈 도구함 '90일 수출 실행계획'에서 이전 계획 열기·새로 만들기·계획별 삭제).
    // 지금 보는 계획은 'xpPlan', 나머지는 이 기기 localStorage 'xpPlans'(최신순, 최대 LIST_MAX건). 삭제는 이 기기에서만 지운다.
    var LIST_KEY = 'xpPlans', LIST_MAX = 10;
    var MAX_CUSTOM = 5;
    var plan = null;
    var winOpen = {}; // 구간별 펼침 상태(다시 그려도 유지)
    var pendingDue = {}; // 기한을 골랐으나 아직 '확인'을 누르지 않은 임시 선택값(과제 id → 구간 0~3)
    var lastPlanRef = null; // 다른 계획으로 바뀔 때 pendingDue 초기화용
    var saveTimer = null;
    var savedFor = null; // 시트 저장이 끝난(그 뒤 고치지 않은) 계획 — '지금 저장' 단추를 회색으로 보인다(2026-12-11 작가님)

    function $(id) { return document.getElementById(id); }
    function paintSaved() {
        var b = $('xpSaveNow'); if (!b) return;
        var on = !!plan && savedFor === plan;
        b.classList.toggle('is-saved', on);
        b.setAttribute('aria-label', on ? '지금 저장 (시트에 저장됨)' : '지금 저장');
    }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function arr(v) { return Array.isArray(v) ? v : (v ? [v] : []); }
    function ga(name, params) { if (typeof gtag === 'function') gtag('event', name, params || {}); }
    function pad(n) { return ('0' + n).slice(-2); }
    function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function today() { return ymd(new Date()); }
    function parseDay(s) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
        return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    }
    // 기한 4구간(2026-12-10 작가님: 날짜 대신 고르기). 과제가 놓이는 구간 = 기한
    var DUE = ['30일 이내', '31~60일', '61~90일', '91일 이상'];
    function dueOf(day) { return day <= 30 ? 0 : day <= 60 ? 1 : day <= 90 ? 2 : 3; }
    function dayNo() {
        var s = parseDay(plan.start);
        if (!s) return 1;
        var t = parseDay(today());
        return Math.floor((t - s) / 86400000) + 1;
    }
    function safeHref(u) {
        u = String(u || '');
        if (/^https:\/\//.test(u)) return u;
        if (/^[a-z0-9-]+\.html([?#].*)?$/i.test(u)) return u;
        return '';
    }

    /* ---------- 수출캘린더 연결(2026-12-15 작가님) ----------
       data/support-calendar.json(수출캘린더와 같은 데이터)의 '통상 공고 시기(months)'를 계획 시작일과 맞춰,
       공고가 90일 안에 다가오는 지원사업 관련 과제(support·fund·mall)를 그 구간 이전으로 당기고 과제 아래에 공고 예정 사업을 보여 준다.
       시기는 통상 시기(예정)이므로 화면에 '공고 확인'을 함께 적는다. 데이터를 못 불러오면 예전 그대로 둔다. */
    var CAL = null;
    var CAL_URL = 'data/support-calendar.json?v=12';
    var CAL_TASK = {
        support: function (p) { return !(p.categories.length === 1 && p.categories[0] === '금융·무역보험'); },
        fund: function (p) { return p.categories.indexOf('금융·무역보험') >= 0 && !/보험/.test(p.title); },
        mall: function (p) { return /쇼핑몰|온라인|플랫폼|이커머스/.test(p.title + ' ' + (p.tags || []).join(' ')); }
    };
    function calHits(id, startStr, a) {
        if (!CAL || !CAL_TASK[id]) return [];
        var s = parseDay(startStr) || parseDay(today());
        var agri = arr(a && a.q3).indexOf('agri') >= 0;
        var out = [];
        CAL.forEach(function (p) {
            if (!p || p.isActive === false || p.status === 'closed' || p.scheduleType === 'always') return;
            if (!Array.isArray(p.months) || !p.months.length || !Array.isArray(p.categories)) return;
            if (!agri && p.categories.indexOf('농식품(K-푸드)') >= 0) return;   // 농식품 전용 사업은 농식품 품목일 때만
            if (/서울/.test(p.title + ' ' + (p.agency || '')) && arr(a && a.q2reg).indexOf('seoul') < 0) return;   // 서울 전용(SBA 등)은 서울 소재일 때만
            if (!CAL_TASK[id](p)) return;
            var best = null;
            p.months.forEach(function (m) {
                m = Number(m);
                if (!(m >= 1 && m <= 12)) return;
                var day;
                if (m - 1 === s.getMonth()) day = 1;   // 시작한 달이 공고 달이면 바로 첫 구간
                else {
                    var y = s.getFullYear() + (m - 1 < s.getMonth() ? 1 : 0);
                    day = Math.floor((new Date(y, m - 1, 1) - s) / 86400000) + 1;
                }
                if (day > 90) return;
                if (!best || day < best.day) best = { day: day, m: m };
            });
            if (best) out.push({ w: dueOf(best.day), m: best.m, day: best.day, t: p.title });
        });
        out.sort(function (x, y) { return x.day - y.day; });
        return out;
    }

    // 과제 아래 '수출캘린더 ○월 공고 예정' 한 줄(계획 화면과 보고서가 같은 문구를 쓴다, 2026-12-15)
    function calLine(id) {
        if (!plan) return null;
        var hits = calHits(id, plan.start, plan.a);
        if (!hits.length) return null;
        var m0 = hits[0].m;
        var same = hits.filter(function (x) { return x.m === m0; });
        return {
            text: m0 + '월 공고 예정: ' + same.slice(0, 2).map(function (x) { return x.t; }).join(', ') +
                (same.length > 2 ? ' 외 ' + (same.length - 2) + '건' : '') +
                (hits.length > same.length ? ' · 90일 안 모두 ' + hits.length + '건' : '') + ' (통상 시기, 공고 확인)',
            url: 'support-calendar.html#m-' + m0
        };
    }

    /* ---------- 과제 만들기 ---------- */
    function frameKey(a) {
        if (a.q1 === 's0' && (a.q1b === 'nego' || a.q1b === 'order')) return 's0d';
        return X.frame[a.q1] ? a.q1 : 's0';
    }
    function build(a) {
        var key = frameKey(a), frame = X.frame[key];
        var forms = arr(a.q4), pays = arr(a.q7), sizes = arr(a.q2), iss = arr(a.q6);
        var markets = arr(a.q5).filter(function (m) { return m !== 'undecided'; });
        var stageWin = {};
        frame.forEach(function (ss, w) { ss.forEach(function (s) { if (stageWin[s] == null) stageWin[s] = w; }); });
        var list = {};   // id → { w, f: [사유], top }
        // pull=true일 때만 기존 과제를 더 앞 구간으로 당긴다(무조건 1~30일로 몰리는 편중 방지)
        function add(id, w, why, top, pull) {
            if (!X.tasks[id]) return;
            var cur = list[id];
            if (!cur) cur = list[id] = { w: w, f: [], top: !!top };
            else {
                if (pull) cur.w = Math.min(cur.w, w);
                if (top) cur.top = true;
            }
            if (why && cur.f.indexOf(why) < 0) cur.f.push(why);
        }
        function winOf(id) {
            if (id === 'perf') return 2;
            if (id === 'platform' || id === 'mall') return stageWin[4] != null ? stageWin[4] : 1;
            var s = X.tasks[id].s;
            if (stageWin[s] != null) return stageWin[s];
            if (s === 6) return 2;
            if (s === 5) return 1;
            if (s === 3 && key === 's0d') return 1;
            var best = 0;
            frame.forEach(function (ss, w) { ss.forEach(function (x) { if (x < s) best = Math.max(best, w); }); });
            return best;
        }
        function countsW() {
            var c = [0, 0, 0];
            Object.keys(list).forEach(function (id) { c[list[id].w]++; });
            return c;
        }
        // 1) 실적 구간별 뼈대
        Object.keys(X.tasks).forEach(function (id) {
            if (X.condOnly.indexOf(id) >= 0) return;
            var s = X.tasks[id].s, w = stageWin[s];
            if (w == null) return;
            if (key === 's0d' && s === 3 && X.s0dStage3.indexOf(id) < 0) return;
            if (id === 'insure') return;   // 아래 결제 조건으로 따로 정한다
            add(id, w);
        });
        // 2026-12-15 평가서: 전략물자·수출통제 점검은 기계·소재·전기전자 품목일 때만 기본으로 넣는다(그 밖은 역량 진단 5번 '아직'·'기타' 글로만)
        var ctrlItems = ['machinery', 'materials', 'electronics', 'industrial'];
        if (list.control && !arr(a.q3).some(function (v) { return ctrlItems.indexOf(v) >= 0; })) delete list.control;
        if (key === 's0d') add('account', 1);   // 협상·계약 단계의 외화 계좌·소통 창구는 31~60일 실행 준비에 배치

        // 2) 거래 형태 및 다중 시장·채널 우선순위
        var hasB2c = forms.indexOf('b2c') >= 0;
        var hasB2b = forms.indexOf('b2b') >= 0 || forms.indexOf('relay') >= 0 || forms.indexOf('other') >= 0;
        var exportForms = forms.filter(function (f) { return f !== 'local' && f !== 'import'; });
        var hasExport = exportForms.length > 0 || !forms.length;
        var multiScope = markets.length >= 2 || (hasB2b && hasB2c);
        if (multiScope) {
            add('focus', 0, '다중 시장·채널 우선순위', true, true);
            if (list.market && !list.market.f.length) delete list.market;
        }
        if (hasB2c) {
            var bw = stageWin[4] != null ? stageWin[4] : 1;
            add('platform', bw, '거래 형태: B2C 온라인 판매');
            add('mall', bw, '거래 형태: B2C 온라인 판매');
            add('perf', 2, '거래 형태: B2C 온라인 판매');
            if (!hasB2b) ['target', 'b2b', 'sample', 'exhibit', 'mail', 'verify'].forEach(function (id) { delete list[id]; });
        }
        if (forms.indexOf('local') >= 0) add('local', 1, '거래 형태: 로컬 수출');
        if (forms.indexOf('import') >= 0) add('importins', 1, '거래 형태: 수입');
        if (forms.length && !exportForms.length) {
            // 로컬 수출·수입만 고른 경우: 해외 바이어 발굴·재발주 과제는 뺀다
            ['target', 'b2b', 'sample', 'exhibit', 'mail', 'verify', 'reorder'].forEach(function (id) { delete list[id]; });
        }

        // 3) 진행 거래(협상·샘플/새 주문) 및 외상·추심 결제 정합성 (전 실적 구간 공통 적용)
        // 2026-12-15 평가서: 단기수출보험·외상 과제는 바이어(기업)와 거래하는 형태(B2B·중계·기타)일 때만. B2C 온라인 판매만이면 넣지 않는다
        var buyerForms = forms.filter(function (f) { return f === 'b2b' || f === 'relay' || f === 'other'; });
        var unpaid = buyerForms.length > 0 && pays.some(function (p) { return p === 'collection' || p === 'deferred' || p === 'other' || p === 'unknown'; });
        var hasCreditPay = buyerForms.length > 0 && pays.some(function (p) { return p === 'collection' || p === 'deferred'; });
        var isActiveDeal = (a.q1b === 'nego' || a.q1b === 'order');
        var isNego = (a.q1b === 'nego');
        if (isActiveDeal) {
            if (hasB2b || !hasB2c) add('verify', 0, '진행 거래 바이어 사전 검증', false, true);
            if (isNego && (hasB2b || !hasB2c)) add('sample', 0, '협상·샘플 진행 중', false, true);
            if (isNego) add('nego', 1, '협상·샘플 진행 중');
            if (exportForms.length) add('price', 0, '진행 거래 견적 기준 확정', false, true);
            if (buyerForms.length) {
                add('insure', 0, unpaid ? '외상거래·선적 전 보험 조기 확인' : '계약·선적 전 보험 조기 확인', false, true);
            }
            add('pay', 1, '협상·결제조건 사전 확정');
            if (hasCreditPay) add('fx', 1, '외상거래 환리스크 대비');
        } else if (unpaid) {
            add('insure', stageWin[5] != null ? Math.min(stageWin[5], 1) : 1, '결제 방식: 선수금·신용장 외 결제', false, true);
            if (hasCreditPay) add('fx', 1, '외상거래 환리스크 대비');
        } else if (stageWin[6] != null && buyerForms.length) {
            add('insure', stageWin[6]);
        }

        // 4) 회사 규모
        // 2026-12-15 평가서: 첫수출 전략은 소상공인용 내용이라 소상공인, 또는 B2C 온라인 판매를 하는 소기업에만 넣는다
        if (sizes.indexOf('smallbiz') >= 0) add('smb', 0, '소상공인', true, true);
        else if (sizes.indexOf('small') >= 0 && hasB2c) add('smb', 0, '소기업 · B2C 온라인 판매', true, true);

        // 5) 1단계 역량 진단: '아직' 항목을 무조건 1~30일에 몰지 않고 성격에 맞는 구간에 배치
        var earlySc = ['intro', 'price', 'hs', 'cert', 'market'];
        if (!Array.isArray(a.sc)) {
            add('sc', 0, '역량 진단을 아직 하지 않음', true, true);
        } else {
            a.sc.forEach(function (n) {
                var id = X.scTask[n];
                if (!id) return;
                if (id === 'insure' && !buyerForms.length && forms.length) return;   // B2C·로컬만: 바이어 한도·단기수출보험 과제는 맞지 않는다
                if (id === 'market' && list.focus) { add('focus', 0, '역량 진단 ‘아직’'); return; }
                if (list[id]) { add(id, list[id].w, '역량 진단 ‘아직’'); return; }
                var sw = earlySc.indexOf(id) >= 0 ? (key === 's0d' && id === 'intro' ? 1 : 0)
                    : id === 'insure' ? ((isActiveDeal || unpaid) ? 0 : (stageWin[6] != null ? stageWin[6] : 1))
                    : Math.max(winOf(id), 1);
                add(id, sw, '역량 진단 ‘아직’');
            });
        }

        // 긴급 연체·미수금 사후 대응 3종 과제를 30일 이내 최우선으로 자동 포함
        function addUrgentOverdue(whyLabel) {
            ['overdue_chk', 'overdue_doc', 'overdue'].forEach(function (uid) {
                if (X.tasks[uid]) add(uid, 0, whyLabel, true, true);
            });
        }

        // 6) 어려운 점(Q6)
        iss.forEach(function (k) {
            if (k === 'overdue') {
                addUrgentOverdue('긴급 대응: 연체·미수금 사후 처리');
                return;
            }
            var id = X.issueTask[k];
            if (!id) return;
            if (id === 'market' && list.focus) { add('focus', 0, '고른 어려움'); return; }
            if (k === 'indirect' && forms.indexOf('local') < 0) { add('local', 1, '고른 어려움'); return; }
            var iw = list[id] ? list[id].w : winOf(id);
            add(id, iw, '고른 어려움', false, false);
        });
        // 6-1) 어려운 점 '기타'에 적은 글에서 맞춘 과제(2026-12-11 작가님). 글은 저장하지 않고 과제 id(a.etcT)만 쓴다
        arr(a.etcT).forEach(function (id) {
            if (id === 'overdue') {
                addUrgentOverdue('긴급 대응: ‘기타’ 연체·미수금 사후 처리');
                return;
            }
            if (!X.tasks[id]) return;
            if (id === 'market' && list.focus) { add('focus', 0, '‘기타’에 적은 내용'); return; }
            var ew = list[id] ? list[id].w : winOf(id);
            add(id, ew, '‘기타’에 적은 내용', false, false);
        });

        // 7) 61~90일 실질 항목 확보 + 적정 개수 정리 + 30/60/90일 균형 배분
        var order = Object.keys(X.tasks);
        var defer1 = (X.deferTo1 || []).slice();
        var defer2 = (X.deferTo2 || []).slice();
        if (isActiveDeal) {
            defer1.push('intro', 'pay');   // 진행 거래 초반 30일이 과밀하면 소개서 보완·세부 결제조건은 31~60일 계약 단계로 이동 가능
        }
        if (hasB2b && hasB2c) {
            // B2B·B2C 병행 시 플랫폼 선정(platform)은 31~60일에 두고, 2차 채널 입점 실행(mall)만 61~90일로 분산
            defer2.push('mall');
        }
        var activeDealLock = isActiveDeal ? ['hs', 'cert', 'price', 'verify', 'insure'] : [];
        if (isNego) activeDealLock.push('sample');

        // 선행 과제가 후행 과제보다 뒤 구간에 놓이지 않도록 보장할 쌍 ([선행, 후행])
        var prereqPairs = [
            ['focus', 'market'],
            ['target', 'b2b'],
            ['target', 'mail'],
            ['target', 'verify'],
            ['b2b', 'mail'],
            ['platform', 'mall'],
            ['mall', 'perf'],
            ['hs', 'cert'],      // 2026-12-15 평가서: HS코드 → 인증 확인 → 견적 순서
            ['cert', 'price'],
            ['price', 'match'],
            ['match', 'shipdocs']
        ];
        function blocksAfter(id, nextW) {
            return prereqPairs.some(function (pr) {
                return pr[0] === id && list[pr[1]] && nextW > list[pr[1]].w;
            });
        }
        function enforcePrereq() {
            for (var pass = 0; pass < 3; pass++) {
                var changed = false;
                prereqPairs.forEach(function (pr) {
                    var aId = pr[0], bId = pr[1];
                    if (list[aId] && list[bId] && list[aId].w > list[bId].w) {
                        list[aId].w = list[bId].w;
                        changed = true;
                    }
                });
                if (!changed) break;
            }
        }

        // 61~90일(w=2)이 3개 미만이면 실제 2~3개월 차에 챙길 사후·후속 항목 보강
        if (hasExport) {
            ['reorder', 'keep', 'claim'].forEach(function (id) {
                if (countsW()[2] < 3 && !list[id]) add(id, 2);
            });
        }

        function rebalance() {
            // 1~30일이 너무 비고 31~60일이 많으면(예: s0 초보 기업) 핵심 선제 검증(HS·인증·견적)을 1~30일로 앞당김
            var pull0 = ['hs', 'cert', 'price'];
            for (var p0 = 0; p0 < pull0.length; p0++) {
                var cp = countsW();
                if (cp[0] >= 5 || cp[1] <= 5) break;
                var pid = pull0[p0];
                if (list[pid] && list[pid].w === 1) list[pid].w = 0;
            }
            // 1~30일 과부하 → 31~60일로 자연스럽게 분산 (선행 과제가 후행 과제보다 뒤로 밀리지 않도록 체크)
            for (var guard = 0; guard < 20; guard++) {
                var c = countsW(), total = c[0] + c[1] + c[2];
                if (c[0] <= 6 || (c[0] <= 7 && c[0] - c[1] < 3 && c[0] <= Math.ceil(total * 0.42))) break;
                var mv1 = Object.keys(list).filter(function (id) {
                    return list[id].w === 0 && !list[id].top && activeDealLock.indexOf(id) < 0 && defer1.indexOf(id) >= 0 && !blocksAfter(id, 1);
                });
                if (!mv1.length) {
                    if (c[0] <= 7) break;
                    mv1 = Object.keys(list).filter(function (id) {
                        return list[id].w === 0 && !list[id].top && activeDealLock.indexOf(id) < 0 && X.tasks[id].p === 2 && !blocksAfter(id, 1);
                    });
                }
                if (!mv1.length) break;
                mv1.sort(function (x, y) {
                    return (list[x].f.length - list[y].f.length) || (X.tasks[y].p - X.tasks[x].p) || (X.tasks[y].s - X.tasks[x].s) || (defer1.indexOf(x) - defer1.indexOf(y));
                });
                list[mv1[0]].w = 1;
            }
            // 31~60일 과부하 또는 61~90일 부족 → 61~90일로 자연스럽게 분산
            for (var guard2 = 0; guard2 < 20; guard2++) {
                var c2 = countsW();
                var needW2 = (c2[2] < 3 && c2[1] > 4) || (c2[1] > 6 && c2[1] - c2[2] >= 2) || (c2[1] > 7 && c2[1] > c2[2]);
                if (!needW2) break;
                var mv2 = Object.keys(list).filter(function (id) {
                    return list[id].w === 1 && !list[id].top && defer2.indexOf(id) >= 0 && !blocksAfter(id, 2);
                });
                if (!mv2.length) break;
                mv2.sort(function (x, y) {
                    return (list[x].f.length - list[y].f.length) || (X.tasks[y].s - X.tasks[x].s) || (X.tasks[y].p - X.tasks[x].p) || (defer2.indexOf(x) - defer2.indexOf(y));
                });
                list[mv2[0]].w = 2;
            }
            enforcePrereq();
        }

        rebalance();

        // 1차 정리(목표 15개): 사유 없는 p2 과제를 가장 많은 구간(단 4개 이상인 구간)에서 제거
        while (Object.keys(list).length > X.target) {
            var perW = countsW();
            var cand = Object.keys(list).filter(function (id) {
                return X.tasks[id].p === 2 && !list[id].f.length && !list[id].top && perW[list[id].w] > 3;
            });
            if (!cand.length) break;
            cand.sort(function (x, y) { return (perW[list[y].w] - perW[list[x].w]) || (order.indexOf(y) - order.indexOf(x)); });
            delete list[cand[0]];
        }
        // 2차 정리(최대 18개 상한): 다중 선택으로 과제가 너무 많을 때 사유가 적은 p2 과제(외상 환리스크·협상 중 샘플/협상 제외)부터 압축
        var cap = X.max || 18;
        while (Object.keys(list).length > cap) {
            var perW2 = countsW();
            var cand2 = Object.keys(list).filter(function (id) {
                if (id === 'fx' && (hasCreditPay || iss.indexOf('fx') >= 0)) return false;
                if (isNego && (id === 'sample' || id === 'nego')) return false;
                return X.tasks[id].p === 2 && !list[id].top && perW2[list[id].w] > 3;
            });
            if (!cand2.length) break;
            cand2.sort(function (x, y) {
                return (list[x].f.length - list[y].f.length) || (perW2[list[y].w] - perW2[list[x].w]) || (order.indexOf(y) - order.indexOf(x));
            });
            delete list[cand2[0]];
        }
        // 3차 정리(2026-12-15 평가서): p2만으로 상한을 못 맞추면, 고른 사유가 없는 일반 과제를 뒤 단계부터 뺀다(긴급·맨 앞 고정은 남김)
        while (Object.keys(list).length > cap) {
            var perW3 = countsW();
            var cand3 = Object.keys(list).filter(function (id) {
                return !list[id].f.length && !list[id].top && !X.tasks[id].urgent && perW3[list[id].w] > 3;
            });
            if (!cand3.length) break;
            cand3.sort(function (x, y) {
                return (X.tasks[y].p - X.tasks[x].p) || (perW3[list[y].w] - perW3[list[x].w]) || (X.tasks[y].s - X.tasks[x].s) || (order.indexOf(y) - order.indexOf(x));
            });
            delete list[cand3[0]];
        }

        rebalance();

        // 수출캘린더: 공고가 다가오는 지원사업 과제는 그 구간 이전으로 당긴다(당기기만 하고 뒤로 미루지 않음)
        // (배포 전 점검 스크립트가 build()만 떼어 실행하므로 calHits가 없을 때는 건너뛴다)
        if (typeof calHits === 'function') ['support', 'fund', 'mall'].forEach(function (id) {
            if (!list[id]) return;
            var hits = calHits(id, today(), a);
            if (!hits.length || hits[0].w >= list[id].w) return;
            list[id].w = hits[0].w;
            add(id, hits[0].w, '수출캘린더 ' + hits[0].m + '월 공고 예정');
        });
        enforcePrereq();

        // 정렬: 구간 → 긴급 최우선 → 맨 앞 고정 → 단계 → 목록 순서
        return Object.keys(list).map(function (id) { return { id: id, w: list[id].w, f: list[id].f, top: list[id].top }; })
            .sort(function (x, y) {
                return (x.w - y.w) || ((X.tasks[y.id].urgent ? 1 : 0) - (X.tasks[x.id].urgent ? 1 : 0)) || ((y.top ? 1 : 0) - (x.top ? 1 : 0)) || (X.tasks[x.id].s - X.tasks[y.id].s) || (order.indexOf(x.id) - order.indexOf(y.id));
            });
    }
    function taskLinks(id) {
        var t = X.tasks[id], links = (t.l || []).slice();
        var a = plan.a || {};
        if (id === 'cert') arr(a.q3).forEach(function (it) { (X.itemCert[it] || []).forEach(function (l) { links.push(l); }); });
        if (id === 'market' && M && M.links) {
            var mk = arr(a.q5).filter(function (m) { return m !== 'undecided'; });
            if (mk.length) ['tribig-mkt', 'dream-nation'].forEach(function (k) { if (M.links[k]) links.push([M.links[k].t, M.links[k].u]); });
        }
        // 2026-12-15 평가서: 재발주 과제의 채널 링크는 고른 거래 형태에 맞춰 보여 준다(B2C를 안 골랐으면 'B2C 역직구', B2B를 안 골랐으면 '바이어 발굴' 숨김)
        if (id === 'reorder' && arr(a.q4).length) {
            var f4 = arr(a.q4);
            var b2cOn = f4.indexOf('b2c') >= 0, b2bOn = f4.some(function (f) { return f === 'b2b' || f === 'relay' || f === 'other'; });
            links = links.filter(function (l) {
                if (l[1] === 'global-expansion.html#b2c') return b2cOn;
                if (l[1] === 'global-expansion.html#buyer') return b2bOn || !b2cOn;
                return true;
            });
        }
        var seen = {};
        return links.filter(function (l) { if (seen[l[1]]) return false; seen[l[1]] = 1; return true; });
    }

    /* ---------- 저장 ---------- */
    function store() {
        try {
            localStorage.setItem(KEY, JSON.stringify(plan));
            var rep = buildPlanReport();
            if (rep) localStorage.setItem(PLAN_REPORT_KEY, JSON.stringify(rep));
        } catch (e) {}
    }
    function load() {
        try {
            var o = JSON.parse(localStorage.getItem(KEY) || 'null');
            return valid(o) ? o : null;
        } catch (e) { return null; }
    }
    function valid(o) {
        return !!(o && o.v === 1 && Array.isArray(o.tasks) && o.tasks.every(function (t) {
            return t && typeof t.id === 'string' && (X.tasks[t.id] || /^c\d$/.test(t.id)) && t.w >= 0 && t.w <= 2;
        }));
    }
    function clean(o) {
        // 불러온 계획(JSON·시트)의 값을 길이·형식에 맞게 다듬는다
        var st = {};
        Object.keys(o.st || {}).forEach(function (id) {
            var s = o.st[id] || {};
            var w = s.w >= 0 && s.w <= 3 ? Math.floor(s.w) : -1;
            // 예전 계획의 목표일(날짜)은 시작일 기준 기한 구간으로 바꾼다
            if (w < 0 && parseDay(s.due) && parseDay(o.start)) w = dueOf(Math.floor((parseDay(s.due) - parseDay(o.start)) / 86400000) + 1);
            st[String(id).slice(0, 12)] = {
                s: s.s === 'done' || s.s === 'na' ? s.s : '',
                d: parseDay(s.d) ? s.d : '',
                m: String(s.m || '').slice(0, 100)
            };
            if (s.c === 1 && s.s !== 'na') st[String(id).slice(0, 12)].c = 1;   // '확인'으로 확정한 과제(2026-12-11)
            if (w >= 0) st[String(id).slice(0, 12)].w = w;
        });
        return {
            v: 1,
            created: String(o.created || today()).slice(0, 10),
            start: parseDay(o.start) ? o.start : today(),
            alias: String(o.alias || '').slice(0, 40),
            a: o.a && typeof o.a === 'object' ? o.a : {},
            sum: String(o.sum || '').slice(0, 300),
            tasks: o.tasks.map(function (t) { return { id: t.id, w: t.w, f: arr(t.f).map(String).slice(0, 4), top: !!t.top }; }),
            custom: arr(o.custom).slice(0, MAX_CUSTOM).map(function (c) { return { id: String(c.id).slice(0, 3), t: String(c.t || '').slice(0, 60), w: c.w >= 0 && c.w <= 3 ? c.w : 0 }; }),
            st: st,
            sheet: o.sheet && /^XP-\d{6}-[A-Z0-9]{4}$/.test(o.sheet.no || '') ? { no: o.sheet.no, tok: String(o.sheet.tok || '').slice(0, 80) } : null,
            cm: String(o.cm || '').slice(0, 2000),
            pid: /^p[a-z0-9]{1,16}$/.test(o.pid || '') ? o.pid : newPid(),
            // 수정본(2026-12-11): root = 원본 pid, rev = 수정본 번호, from = 고친 계획 pid, fz = 목록에서 연 뒤 아직 안 고친 계획
            root: /^p[a-z0-9]{1,16}$/.test(o.root || '') ? o.root : '',
            rev: o.root && o.rev >= 1 && o.rev <= 999 ? Math.floor(o.rev) : 0,
            from: /^p[a-z0-9]{1,16}$/.test(o.from || '') ? o.from : '',
            fz: !!o.fz
        };
    }

    function newPid() { return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

    /* ---------- 이전 계획 목록 ---------- */
    function listGet() {
        try {
            var l = JSON.parse(localStorage.getItem(LIST_KEY) || 'null');
            return Array.isArray(l) ? l.filter(valid).map(clean) : [];
        } catch (e) { return []; }
    }
    function listSet(l) { try { localStorage.setItem(LIST_KEY, JSON.stringify(l.slice(0, LIST_MAX))); } catch (e) {} }
    // 지금 계획을 목록으로 옮긴다. 목록이 가득 차면 옮기지 않고 false
    function archive() {
        if (!plan) return true;
        flush();
        var l = listGet().filter(function (p) { return p.pid !== plan.pid; });
        if (l.length >= LIST_MAX) return false;
        l.unshift(plan);
        listSet(l);
        plan = null;
        try { localStorage.removeItem(KEY); localStorage.removeItem(PLAN_REPORT_KEY); } catch (e) {}
        return true;
    }
    /* ---------- 수정본(2026-12-11) ----------
       목록에서 ‘열기’로 연 계획은 원본 그대로 둔다(fz). 처음 고치는 순간 열 때 모습(snap)을 목록에 그대로 남기고,
       지금 화면의 계획은 새 번호(pid)의 ‘수정본 N’이 된다. 그 뒤 고치는 내용은 이 수정본에 계속 저장된다.
       고친 결과가 열 때와 같으면 수정본을 만들지 않는다. 시트에 연결된 계획이면 수정본도 같은 계획번호 행을 최신 내용으로 갱신한다. */
    var snap = null;
    function body_(p) {
        var st = {};
        Object.keys(p.st || {}).forEach(function (id) {
            var x = p.st[id] || {};
            if (x.s || x.d || x.m || x.w >= 0 || x.c) st[id] = { s: x.s || '', d: x.d || '', m: x.m || '', w: x.w >= 0 ? x.w : -1, c: x.c ? 1 : 0 };
        });
        return JSON.stringify([p.start, p.alias, p.a, p.sum, p.tasks, p.custom, st]);
    }
    function kindOf(p) { return p.rev ? '수정본 ' + p.rev : '원본'; }
    function freeze(p) { p.fz = true; snap = JSON.stringify(p); }
    // 고치기 전에 부른다(고친 뒤 changed()에서 불러도 snap으로 원본을 되살린다). 수정본을 못 만들면 false
    function fork() {
        if (!plan || !plan.fz || !snap) return true;
        var orig = clean(JSON.parse(snap));
        if (body_(orig) === body_(plan)) return true;
        orig.fz = false;
        var l = listGet().filter(function (p) { return p.pid !== orig.pid; });
        if (l.length >= LIST_MAX) {
            plan = orig; freeze(plan); store(); render();
            listMsg('이 기기에 계획이 ' + (LIST_MAX + 1) + '개라 수정본을 더 만들 수 없어 고친 내용을 되돌렸습니다. 위 ‘내 계획 목록’에서 필요 없는 계획을 삭제한 뒤 다시 고쳐 주세요.');
            return false;
        }
        var root = orig.root || orig.pid, rev = 0;
        l.concat([orig]).forEach(function (p) { if ((p.root || p.pid) === root) rev = Math.max(rev, p.rev || 0); });
        l.unshift(orig);
        listSet(l);
        plan.pid = newPid();
        plan.root = root;
        plan.rev = rev + 1;
        plan.from = orig.pid;
        plan.created = today();
        plan.fz = false;
        snap = null;
        $('xpFrozen').hidden = true;
        listMsg('열었던 계획(' + kindOf(orig) + ')은 그대로 두고 ‘수정본 ' + plan.rev + '’을 새로 만들었습니다. 지금부터 고치는 내용은 이 수정본에 저장됩니다.');
        ga('plan_list', { act: 'revise' });
        return true;
    }
    function fullMsg() { return '이 기기에 계획이 ' + (LIST_MAX + 1) + '개라 더 보관할 수 없습니다. 위 ‘내 계획 목록’에서 필요 없는 계획을 삭제한 뒤 다시 해 주세요.'; }
    function pctOf(p) {
        var n = 0, done = 0;
        p.tasks.forEach(function (t) { var s = (p.st[t.id] || {}).s; if (s === 'na') return; n++; if (s === 'done') done++; });
        p.custom.forEach(function (c) { var s = (p.st[c.id] || {}).s; if (s === 'na') return; n++; if (s === 'done') done++; });
        return n ? Math.round(done * 100 / n) : 0;
    }
    function listMsg(t) { $('xpListMsg').textContent = t; }
    function renderList() {
        var box = $('xpList'), ul = $('xpListUl');
        var l = listGet(), all = (plan ? [plan] : []).concat(l);
        box.hidden = !all.length;
        ul.textContent = '';
        // 원본 묶음별(지금 계획·최근 묶음 먼저), 묶음 안은 원본 → 수정본 1 → 2 … 순서
        var groups = {}, order = [], pids = {};
        all.forEach(function (p) { pids[p.pid] = 1; var k = p.root || p.pid; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(p); });
        var rows = [];
        order.forEach(function (k) {
            groups[k].sort(function (a, b) { return (a.rev || 0) - (b.rev || 0); });
            rows = rows.concat(groups[k]);
        });
        rows.forEach(function (p) {
            var cur = plan && p.pid === plan.pid;
            var sub = !!(p.root && pids[p.root]);   // 원본이 목록에 있으면 그 아래 들여 쓴다
            var li = el('li', (cur ? 'is-current' : '') + (sub ? ' is-rev' : ''));
            var info = el('span', 'xp-list-t');
            var many = (groups[p.root || p.pid] || []).length > 1;
            if (p.rev || many) info.appendChild(el('span', 'xp-list-kind' + (p.rev ? ' is-rev' : ''), (sub ? '└ ' : '') + kindOf(p)));
            info.appendChild(el('strong', '', p.alias || '이름 없는 계획'));
            info.appendChild(document.createTextNode(' · ' + (p.rev ? '수정한 날 ' : '만든 날 ') + p.created + ' · 진행 ' + pctOf(p) + '%' + (p.sheet ? ' · ' + p.sheet.no : '')));
            if (cur) info.appendChild(el('span', 'xp-list-cur', '지금 보는 계획'));
            var btns = el('span', 'xp-list-btns');
            if (!cur) {
                var open = el('button', 'xp-list-btn', '열기');
                open.type = 'button';
                open.addEventListener('click', function () { openPlan(p.pid); });
                btns.appendChild(open);
            }
            var del = el('button', 'xp-list-btn is-del', '삭제');
            del.type = 'button';
            var armed = null;
            del.addEventListener('click', function () {
                if (!armed) {   // 한 번 더 눌러야 지운다(앱 안 브라우저에서도 동작하도록 확인 창 대신)
                    del.textContent = '삭제 확인';
                    del.classList.add('is-armed');
                    armed = setTimeout(function () { armed = null; del.textContent = '삭제'; del.classList.remove('is-armed'); }, 4000);
                    return;
                }
                clearTimeout(armed);
                deletePlan(p.pid);
            });
            btns.appendChild(del);
            li.appendChild(info);
            li.appendChild(btns);
            ul.appendChild(li);
        });
    }
    function showEmpty() {
        $('xpMain').hidden = true;
        if (pending && !$('xpReady').hidden) return;   // 요약 카드를 보는 중이면 빈 화면 안내는 띄우지 않는다
        $('xpEmpty').hidden = false;
        var has = listGet().length > 0;
        $('xpEmptyH').textContent = has ? '열려 있는 계획이 없습니다' : '아직 만든 계획이 없습니다';
        $('xpEmptyHas').hidden = !has;
    }
    function openPlan(pid) {
        var target = listGet().filter(function (p) { return p.pid === pid; })[0];
        if (!target) return;
        flush();
        var l = listGet().filter(function (p) { return p.pid !== pid; });
        if (plan) l.unshift(plan);
        listSet(l);
        plan = target;
        freeze(plan);
        $('xpReady').hidden = true;   // 넘어온 가이드 결과 카드는 닫는다(새로 고침하면 다시 보인다)
        store();
        $('xpRebuilt').hidden = true;
        render();
        refreshCm();
        listMsg('');
        ga('plan_list', { act: 'open' });
        $('xpMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function deletePlan(pid) {
        var had = null;
        if (plan && plan.pid === pid) {
            had = plan;
            clearTimeout(saveTimer); saveTimer = null;
            plan = null; snap = null;
            try { localStorage.removeItem(KEY); localStorage.removeItem(PLAN_REPORT_KEY); } catch (e) {}
            showEmpty();
        } else {
            var l = listGet();
            had = l.filter(function (p) { return p.pid === pid; })[0];
            listSet(l.filter(function (p) { return p.pid !== pid; }));
        }
        renderList();
        if (plan == null) showEmpty();
        listMsg(had && had.sheet
            ? '이 기기에서 계획을 삭제했습니다. 시트에 저장된 계획(' + had.sheet.no + ')은 남아 있어 계획번호와 비밀번호로 다시 열 수 있습니다. 시트에서도 지우려면 계획번호를 알려 주세요.'
            : '이 기기에서 계획을 삭제했습니다.');
        ga('plan_list', { act: 'delete' });
    }
    function refreshCm() {
        if (!plan || !plan.sheet) return;
        // 작가님이 시트에 새로 적은 메모를 받아 온다(계획 내용은 이 기기 것을 그대로 쓴다)
        var me = plan;
        var body = new URLSearchParams();
        body.set('action', 'plan_load'); body.set('no', plan.sheet.no); body.set('tok', plan.sheet.tok);
        post(body).then(function (o) {
            if (!o || o.result !== 'success' || plan !== me) return;
            plan.cm = String(o.cm || '').slice(0, 2000);
            store();
            $('xpCm').hidden = !plan.cm.trim();
            $('xpCmText').textContent = plan.cm;
        }).catch(function () {});
    }

    /* ---------- 수출 가이드에서 넘어옴 ----------
       2026-12-11 작가님: 넘어오자마자 계획을 만들지 않고, 먼저 '셀프체크·가이드 결과' 요약 카드(#xpReady)를 보여 준 뒤
       '이 결과로 90일 계획 만들기'를 눌러야 만든다. 넘어온 답은 만들거나 '만들지 않기'를 누를 때까지 이 탭 sessionStorage에 둔다(새로 고침해도 카드 유지).
       수출 가이드로 가는 단추(WANT 표시)를 누르고 가이드를 마치면, 가이드 결과 화면이 이 화면으로 돌아오는 단추를 눈에 띄게 보여 준다. */
    var WANT = 'xpWant';
    var pending = null;
    function readPending() {
        var h = null;
        try { h = JSON.parse(sessionStorage.getItem(FROM) || 'null'); } catch (e) {}
        if (!(h && h.a && typeof h.a === 'object' && h.a.q1)) return null;
        // '기타'에 적은 글은 바로 과제 id 로 바꾸고 글은 지운다(계획·시트에 글을 남기지 않는다, 2026-12-11)
        if (h.a.q6etc != null) {
            h.a.etcT = arr(h.a.q6).indexOf('etc') >= 0 ? X.etcTasks(String(h.a.q6etc).slice(0, 100)) : [];
            delete h.a.q6etc;
            try { sessionStorage.setItem(FROM, JSON.stringify(h)); } catch (e) {}
        }
        return h;
    }
    function dropPending() {
        pending = null;
        try { sessionStorage.removeItem(FROM); sessionStorage.removeItem(WANT); } catch (e) {}
    }
    function labelsOf(qid, vals) {
        var Q = M && (M.questions || []).filter(function (x) { return x.id === qid; })[0];
        if (!Q) return [];
        return arr(vals).map(function (v) { var o = (Q.options || []).filter(function (x) { return x.v === v; })[0]; return o ? o.label : ''; }).filter(Boolean);
    }
    function guideRows(a) {
        var rows = [];
        if (M) {
            var st = (M.stages || []).filter(function (x) { return x.v === a.q1; })[0];
            var s1 = st ? (a.q1 === 's0' ? '없음' : st.short) : '';
            if (a.q1 === 's0' && M.short && M.short.q1b && M.short.q1b[a.q1b]) s1 += ' · ' + M.short.q1b[a.q1b];
            if (s1) rows.push(['수출실적', s1]);
            [['q2', '회사'], ['q3', '품목'], ['q4', '거래 형태'], ['q5', '목표 시장'], ['q6', '어려운 점'], ['q7', '결제 방식']].forEach(function (q) {
                var labs = labelsOf(q[0], a[q[0]]);
                if (q[0] === 'q6' && labs.length > 4) labs = labs.slice(0, 4).concat(['외 ' + (labs.length - 4) + '개']);
                if (labs.length) rows.push([q[1], labs.join(', ')]);
                if (q[0] === 'q6' && arr(a.q6).indexOf('etc') >= 0) {
                    var et = arr(a.etcT).filter(function (id) { return X.tasks[id]; });
                    rows.push(['‘기타’ 내용', et.length
                        ? '과제 ' + et.length + '개로 반영: ' + et.map(function (id) { return X.tasks[id].t; }).join(' / ')
                        : '맞는 과제를 찾지 못했습니다. 상담 신청 때 적어 주시면 함께 정리합니다.']);
                }
            });
        }
        return rows;
    }
    function scInfo(a) {
        // 수출 가이드가 반영한 셀프체크('아직' 번호). 10문항 모두 답해야 결과가 나오므로 '예' = 10 - '아직'
        if (!Array.isArray(a.sc)) return null;
        var N = (M && M.selfCheck && M.selfCheck.names) || {};
        var no = a.sc.filter(function (n) { return n >= 1 && n <= 10; });
        return { yes: 10 - no.length, t: String(a.scT || '').slice(0, 10), not: no.map(function (n) { return N[n] || (n + '번'); }) };
    }
    function showReady(h) {
        pending = h;
        var a = h.a;
        $('xpMain').hidden = true;
        $('xpEmpty').hidden = true;
        $('xpNewBox').hidden = true;
        var box = $('xpReady');
        box.hidden = false;
        // 셀프체크
        var sc = scInfo(a), scBox = $('xpReadySc');
        scBox.textContent = '';
        if (sc) {
            scBox.appendChild(el('p', 'xp-ready-big', '‘예’ ' + sc.yes + ' / 전체 10문항'));
            scBox.appendChild(el('p', 'xp-ready-sub', (sc.t ? '체크한 날 ' + sc.t + ' · ' : '') + (sc.not.length ? '‘아직’: ' + sc.not.join(', ') : '모두 ‘예’')));
            if (sc.not.length) scBox.appendChild(el('p', 'xp-ready-note', '‘아직’ 항목은 선후 관계에 맞춰 1~30일·31~60일·61~90일 구간에 고르게 배치합니다.'));
        } else {
            scBox.appendChild(el('p', 'xp-ready-sub', '이번 수출 가이드에는 셀프체크 결과가 반영되지 않았습니다.'));
            var p = el('p', 'xp-ready-note', '계획 첫 구간에 ‘수출역량 셀프체크 하기’ 과제를 넣습니다. ');
            var l = el('a', '', '셀프체크 먼저 하기');
            l.href = 'export-roadmap.html#self-check';
            l.setAttribute('data-xp', 'ready-selfcheck');
            p.appendChild(l);
            p.appendChild(document.createTextNode('(체크한 뒤 수출 가이드를 다시 하면 결과가 반영됩니다)'));
            scBox.appendChild(p);
        }
        // 가이드 결과
        var dl = $('xpReadyGuide');
        dl.textContent = '';
        guideRows(a).forEach(function (r) {
            var row = el('div', 'xp-ready-row');
            row.appendChild(el('dt', '', r[0]));
            row.appendChild(el('dd', '', r[1]));
            dl.appendChild(row);
        });
        // 만들어질 과제 미리 보기
        var tasks = build(a), n = [0, 0, 0];
        tasks.forEach(function (t) { n[t.w]++; });
        var w0 = X.frame[frameKey(a)][0][0];
        $('xpReadyPreview').textContent = '이 결과로 과제 ' + tasks.length + '개를 만듭니다(30일 이내 ' + n[0] + ' · 31~60일 ' + n[1] + ' · 61~90일 ' + n[2] + '). 1~30일은 로드맵 ' + w0 + '단계 ' + X.stageNames[w0] + '부터 시작합니다.';
        $('xpReadyKeep').hidden = !plan;
        $('xpReadyKeep').textContent = plan ? '지금 보는 계획(' + (plan.alias || '이름 없는 계획') + ')은 ‘내 계획 목록’에 그대로 남습니다.' : '';
        $('xpReadyMerge').hidden = !plan;
        $('xpReadyMsg').textContent = '';
        renderList();
    }
    function hideReady() {
        $('xpReady').hidden = true;
        if (plan) render(); else { renderList(); showEmpty(); }
    }
    // mode 'new': 새 계획(지금 계획은 목록으로), 'merge': 지금 계획의 과제만 다시 만들기(체크·메모·기한·직접 추가·시트 연결 유지)
    function createFromPending(mode) {
        var h = pending;
        if (!h) return;
        var tasks = build(h.a);
        if (mode === 'merge' && plan) {
            plan.a = h.a;
            plan.sum = String(h.sum || '').slice(0, 300);
            plan.tasks = tasks;
            if (!fork()) return;
            $('xpRebuilt').textContent = '수출 가이드 답으로 지금 계획의 과제를 다시 만들었습니다. 이미 체크한 과제와 메모는 그대로 두었습니다.';
            $('xpRebuilt').hidden = false;
        } else {
            if (plan && !archive()) { $('xpReadyMsg').textContent = fullMsg(); return; }
            plan = { v: 1, created: today(), start: today(), alias: '', a: h.a, sum: String(h.sum || '').slice(0, 300), tasks: tasks, custom: [], st: {}, sheet: null, cm: '', pid: newPid(), root: '', rev: 0, from: '', fz: false };
            snap = null;
            winOpen = {};
            $('xpRebuilt').textContent = '셀프체크·수출 가이드 결과로 90일 계획을 만들었습니다. 위 ‘계획 이름’을 적어 두면 목록에서 찾기 쉽습니다.';
            $('xpRebuilt').hidden = false;
        }
        ga('plan_create', { st: h.a.q1 || '', tasks: tasks.length, mode: mode });
        dropPending();
        $('xpReady').hidden = true;
        store();
        render();
        refreshCm();
        $('xpMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // 수출 가이드로 보낼 때: 가이드를 마치면 결과 화면이 이 화면으로 돌아오는 단추를 강조한다
    function markWant() { try { sessionStorage.setItem(WANT, '1'); } catch (e) {} }

    /* ---------- 그리기 ---------- */
    function allTasks() {
        var mw = function (id, w) { var s = plan.st[id]; return s && s.w >= 0 && s.w <= 3 ? s.w : w; };
        var out = plan.tasks.map(function (t) { return { id: t.id, w: mw(t.id, t.w), w0: t.w, f: t.f, t: X.tasks[t.id].t, s: X.tasks[t.id].s }; });
        plan.custom.forEach(function (c) { out.push({ id: c.id, w: c.w, w0: c.w, f: [], t: c.t, s: 0, custom: true }); });
        return out;
    }
    function stOf(id) { return plan.st[id] || (plan.st[id] = { s: '', d: '', m: '' }); }
    function counts(list) {
        var n = 0, done = 0;
        list.forEach(function (t) { var s = (plan.st[t.id] || {}).s; if (s === 'na') return; n++; if (s === 'done') done++; });
        return { n: n, done: done, pct: n ? Math.round(done * 100 / n) : 0 };
    }
    function basisText() {
        var a = plan.a || {}, parts = [];
        if (M) {
            var st = (M.stages || []).filter(function (x) { return x.v === a.q1; })[0];
            if (st) parts.push(a.q1 === 's0' ? '수출실적 없음' : '수출실적 ' + st.short);
            if (a.q1 === 's0' && M.short && M.short.q1b[a.q1b]) parts.push(M.short.q1b[a.q1b]);
            var q = function (id) { return (M.questions || []).filter(function (x) { return x.id === id; })[0]; };
            ['q3', 'q4', 'q5', 'q7'].forEach(function (id) {
                var Q = q(id); if (!Q) return;
                var labs = arr(a[id]).map(function (v) { var o = (Q.options || []).filter(function (x) { return x.v === v; })[0]; return o ? o.label : ''; }).filter(Boolean);
                if (labs.length) parts.push(labs.join('·'));
            });
        }
        var key = frameKey(a), w0 = X.frame[key][0][0];
        return '이 계획의 근거: ' + (parts.length ? parts.join(' / ') : (plan.sum || '수출 가이드 답')) + ' → 1~30일은 로드맵 ' + w0 + '단계 ' + X.stageNames[w0] + '부터';
    }
    function render() {
        if (plan !== lastPlanRef) { pendingDue = {}; lastPlanRef = plan; }
        if ($('xpAiPreview') && $('xpAiPreview').open) $('xpAiText').value = buildAiPrompt();
        var nc = plan.custom.length;
        $('xpAddCnt').textContent = '(' + nc + '/' + MAX_CUSTOM + ')';
        $('xpAddBtn').disabled = nc >= MAX_CUSTOM;
        $('xpEmpty').hidden = true;
        $('xpMain').hidden = false;
        $('xpLoad').open = false;
        $('xpAlias').value = plan.alias || '';
        $('xpStart').value = plan.start;
        var d = dayNo();
        $('xpDay').textContent = d < 1 ? '시작 전' : d > X.days ? X.days + '일 지남(' + d + '일째)' : '오늘 ' + d + '일째';
        var hasRev = plan.rev || listGet().some(function (p) { return p.root === plan.pid; });
        $('xpNo').textContent = (hasRev ? kindOf(plan) + ' · ' : '') + (plan.sheet ? '계획번호 ' + plan.sheet.no + ' · ' : '');
        $('xpFrozen').hidden = !plan.fz;
        $('xpBasis').textContent = basisText();
        var hint = $('xpCreditHint');
        if (hint) {
            var pa = plan.a || {}, pForms = arr(pa.q4), pPays = arr(pa.q7);
            var pExp = !pForms.length || pForms.some(function (f) { return f !== 'local' && f !== 'import'; });
            hint.hidden = !(pExp && pPays.some(function (p) { return p === 'deferred' || p === 'collection'; }));
        }
        var cm = String(plan.cm || '').trim();
        $('xpCm').hidden = !cm;
        $('xpCmText').textContent = cm;
        var box = $('xpWindows');
        box.textContent = '';
        var list = allTasks();
        var curW = dueOf(d);
        DUE.forEach(function (lab, w) {
            var mine = list.filter(function (t) { return t.w === w; });
            if (w === 3 && !mine.length) return;
            var c = counts(mine);
            var det = el('details', 'xp-win');
            det.open = w in winOpen ? winOpen[w] : (w === curW || window.matchMedia('(min-width: 769px)').matches);
            det.addEventListener('toggle', function () { winOpen[w] = det.open; });
            var sum = el('summary', 'xp-win-sum');
            sum.appendChild(el('strong', '', lab));
            var stages = [];
            mine.forEach(function (t) { if (t.s && stages.indexOf(t.s) < 0) stages.push(t.s); });
            stages.sort();
            sum.appendChild(el('span', 'xp-win-st', stages.map(function (s) { return s + ' ' + X.stageNames[s]; }).join(' · ')));
            sum.appendChild(el('span', 'xp-win-cnt', c.done + '/' + c.n));
            det.appendChild(sum);
            var ul = el('ul', 'xp-list');
            mine.forEach(function (t) { ul.appendChild(taskRow(t)); });
            if (!mine.length) ul.appendChild(el('li', 'xp-none', '이 구간에 넣은 과제가 없습니다.'));
            det.appendChild(ul);
            box.appendChild(det);
        });
        var all = counts(list);
        $('xpPct').textContent = all.pct + '%';
        $('xpCount').textContent = '전체 ' + all.n + '개 중 ' + all.done + '개 완료';
        $('xpBar').style.width = all.pct + '%';
        $('xpShareOff').hidden = !!plan.sheet;
        $('xpShareOn').hidden = !plan.sheet;
        if (plan.sheet) $('xpShareNo').textContent = plan.sheet.no;
        paintSaved();
        renderList();
    }
    function taskRow(t) {
        var s = stOf(t.id);
        var ok = s.c === 1 && s.s !== 'na';   // '확인'을 눌러 기한·메모를 확정한 과제
        var li = el('li', 'xp-task' + (s.s === 'done' ? ' is-done' : '') + (s.s === 'na' ? ' is-na' : '') + (ok ? ' is-ok' : ''));
        var top = el('div', 'xp-task-top');
        var lab = el('label', 'xp-check');
        var cb = el('input');
        cb.type = 'checkbox';
        cb.checked = s.s === 'done';
        cb.disabled = s.s === 'na';
        cb.addEventListener('change', function () {
            s.s = cb.checked ? 'done' : '';
            s.d = cb.checked ? today() : '';
            ga('plan_check', { state: s.s || 'open' });
            changed();
        });
        lab.appendChild(cb);
        var txt = el('span', 'xp-task-t', t.t);
        lab.appendChild(txt);
        top.appendChild(lab);
        var badges = el('span', 'xp-badges');
        if (t.s) badges.appendChild(el('span', 'xp-badge', t.s + '단계'));
        if (t.custom) badges.appendChild(el('span', 'xp-badge is-custom', '직접 추가'));
        (t.f || []).forEach(function (f) { badges.appendChild(el('span', 'xp-badge is-why', f)); });
        if (ok) badges.appendChild(el('span', 'xp-badge is-ok', '✓ 확인됨'));
        if (s.s === 'done' && s.d) badges.appendChild(el('span', 'xp-badge is-done', s.d.slice(5).replace('-', '.') + ' 완료'));
        top.appendChild(badges);
        li.appendChild(top);
        if (!t.custom) {
            var links = el('p', 'xp-links');
            taskLinks(t.id).forEach(function (l, i) {
                var href = safeHref(l[1]);
                if (!href) return;
                if (links.childNodes.length) links.appendChild(document.createTextNode(' · '));
                var x = el('a', '', l[0]);
                x.href = href;
                if (/^https:/.test(href)) { x.target = '_blank'; x.rel = 'noopener noreferrer'; }
                x.dataset.xp = 'task-' + t.id;
                links.appendChild(x);
            });
            if (links.childNodes.length) li.appendChild(links);
            // 수출캘린더: 계획 시작일부터 90일 안에 통상 공고 시기가 오는 사업(시작일을 바꾸면 함께 바뀐다)
            var cl = calLine(t.id);
            if (cl) {
                var cal = el('p', 'xp-cal');
                cal.appendChild(el('span', 'xp-cal-k', '수출캘린더'));
                cal.appendChild(document.createTextNode(' ' + cl.text + ' '));
                var go = el('a', '', '캘린더 보기');
                go.href = cl.url;
                go.dataset.xp = 'task-cal-' + t.id;
                cal.appendChild(go);
                li.appendChild(cal);
            }
        }
        var row = el('div', 'xp-task-sub');
        var due = el('select');
        DUE.forEach(function (lab, i) { var o = el('option', '', lab); o.value = String(i); due.appendChild(o); });
        var hasPend = !ok && s.s !== 'na' && (t.id in pendingDue) && pendingDue[t.id] !== t.w;
        due.value = String(hasPend ? pendingDue[t.id] : t.w);
        due.setAttribute('aria-label', '기한: ' + t.t);
        due.disabled = ok || s.s === 'na';
        var dl = el('label', 'xp-due', '기한 ');
        dl.appendChild(due);
        row.appendChild(dl);
        var memo = el('input', 'xp-memo');
        memo.type = 'text';
        memo.maxLength = 100;
        memo.placeholder = '한 줄 메모(바이어 연락처·금액은 적지 마세요)';
        memo.value = s.m || '';
        memo.setAttribute('aria-label', '메모: ' + t.t);
        memo.disabled = ok || s.s === 'na';
        memo.addEventListener('change', function () { s.m = memo.value.slice(0, 100); changed(true); });
        row.appendChild(memo);
        // '확인': 기한·메모를 확정하고, 기한 구간을 바꿨다면 이때 선택한 구간으로 이동한다(완료 체크·진행률과는 별개).
        var cf = null;
        if (s.s !== 'na') {
            cf = el('button', 'xp-ok' + (ok ? ' is-on' : '') + (hasPend ? ' is-pending' : ''), ok ? '수정' : '확인');
            cf.type = 'button';
            cf.setAttribute('aria-pressed', ok ? 'true' : 'false');
            cf.title = ok ? '확정을 풀고 기한·메모를 다시 고칩니다' : '선택한 기한·메모를 확정합니다(기한 변경 시 해당 구간으로 이동)';
            cf.addEventListener('click', function () {
                if (ok) {
                    delete s.c;
                    delete pendingDue[t.id];
                } else {
                    var v = Number(due.value);
                    if (t.custom) plan.custom.forEach(function (c) { if (c.id === t.id) c.w = v; });
                    else if (v === t.w0) delete s.w; else s.w = v;
                    if (v !== t.w) winOpen[v] = true;
                    delete pendingDue[t.id];
                    s.m = memo.value.slice(0, 100);
                    s.c = 1;
                }
                ga('plan_confirm', { state: ok ? 'edit' : 'ok' });
                changed();
            });
            row.appendChild(cf);
        }
        // 기한 구간 선택 시 즉시 이동하지 않고, '확인'을 누른 뒤에 해당 구간으로 이동한다(2026-12-14)
        due.addEventListener('change', function () {
            var v = Number(due.value);
            if (v === t.w) delete pendingDue[t.id];
            else pendingDue[t.id] = v;
            if (cf) cf.classList.toggle('is-pending', v !== t.w);
        });
        var na = el('button', 'xp-na', s.s === 'na' ? '해당 없음 취소' : '해당 없음');
        na.type = 'button';
        na.addEventListener('click', function () { s.s = s.s === 'na' ? '' : 'na'; s.d = ''; delete s.c; delete pendingDue[t.id]; changed(); });
        row.appendChild(na);
        if (t.custom) {
            var del = el('button', 'xp-na', '삭제');
            del.type = 'button';
            del.addEventListener('click', function () {
                plan.custom = plan.custom.filter(function (c) { return c.id !== t.id; });
                delete plan.st[t.id];
                changed();
            });
            row.appendChild(del);
        }
        li.appendChild(row);
        return li;
    }
    function changed(quiet) {
        var wasFz = plan.fz;
        if (!fork()) return;
        if (wasFz && !plan.fz) quiet = false;   // 방금 수정본이 됐으면 머리말·목록을 다시 그린다
        store();
        if (!quiet) render();
        else {
            var all = counts(allTasks());
            $('xpPct').textContent = all.pct + '%';
        }
        queueSheet();
    }

    /* ---------- 요약 글(복사·상담 신청) ---------- */
    function nextDue() {
        // 시트 '다음목표일' 칸: 남은 과제가 있는 가장 이른 기한 구간
        var ws = allTasks().filter(function (t) { var s = plan.st[t.id] || {}; return s.s !== 'done' && s.s !== 'na'; })
            .map(function (t) { return t.w; }).sort();
        return ws.length ? DUE[ws[0]] : '';
    }
    function openTitles() {
        return allTasks().filter(function (t) { var s = (plan.st[t.id] || {}).s; return s !== 'done' && s !== 'na'; }).map(function (t) { return t.t; });
    }
    function dayLabel() {
        var d = dayNo();
        return d < 1 ? '시작 전' : d > X.days ? X.days + '일 지남(' + d + '일째)' : '오늘 ' + d + '일째';
    }
    function summaryText(compact) {
        var list = allTasks(), all = counts(list), L = [];
        L.push('[90일 수출 실행계획]' + (plan.alias ? ' ' + plan.alias : '') + (plan.rev ? ' (수정본 ' + plan.rev + ')' : '') + (plan.sheet ? ' · 계획번호 ' + plan.sheet.no : ''));
        L.push('시작일 ' + plan.start + ' · ' + dayLabel() + ' · 진행률 ' + all.pct + '% (' + all.done + '/' + all.n + ')');
        L.push(basisText());
        DUE.forEach(function (lab, w) {
            var mine = list.filter(function (t) { return t.w === w; });
            if (w === 3 && !mine.length) return;
            var c = counts(mine);
            L.push('');
            L.push('■ ' + lab + ' (' + c.done + '/' + c.n + ')');
            mine.forEach(function (t) {
                var s = plan.st[t.id] || {};
                var tt = compact && t.t.length > 28 ? t.t.slice(0, 27) + '…' : t.t;
                L.push((s.s === 'done' ? '[완료] ' : s.s === 'na' ? '[해당 없음] ' : '[ ] ') + tt + (s.m && !compact ? ' — ' + s.m : ''));
            });
        });
        return L.join('\n');
    }
    function buildPlanReport() {
        if (!plan) return null;
        var list = allTasks(), all = counts(list);
        var windows = [];
        DUE.forEach(function (lab, w) {
            var mine = list.filter(function (t) { return t.w === w; });
            var c = counts(mine);
            windows.push({
                w: w,
                label: lab,
                done: c.done,
                total: c.n,
                tasks: mine.map(function (t) {
                    var s = plan.st[t.id] || {};
                    return {
                        title: t.t,
                        status: s.s === 'done' ? 'done' : s.s === 'na' ? 'na' : 'open',
                        confirmed: !!s.c,
                        memo: s.m || '',
                        custom: !!t.custom,
                        urgent: !!(X.tasks[t.id] && X.tasks[t.id].urgent),
                        doneAt: s.d || '',
                        cal: t.custom ? '' : ((calLine(t.id) || {}).text || ''),
                        calUrl: t.custom ? '' : ('https://www.littlestar.co.kr/' + ((calLine(t.id) || {}).url || ''))
                    };
                })
            });
        });
        return {
            v: '2',
            alias: plan.alias || '',
            rev: plan.rev || 0,
            no: (plan.sheet && plan.sheet.no) ? plan.sheet.no : '',
            start: plan.start || '',
            dayText: dayLabel(),
            pct: all.pct,
            done: all.done,
            total: all.n,
            basis: basisText(),
            cm: plan.cm || '',
            planUrl: 'https://www.littlestar.co.kr/export-plan.html',
            summary: summaryText(false),
            windows: windows
        };
    }
    function memoText() {
        return allTasks().filter(function (t) { return (plan.st[t.id] || {}).m; }).map(function (t) { return t.t.slice(0, 30) + ': ' + plan.st[t.id].m; }).join('\n');
    }

    /* ---------- 시트 저장 ---------- */
    function sheetBody() {
        var all = counts(allTasks());
        var body = new URLSearchParams();
        body.set('action', 'plan_save');
        body.set('agree', 'Y');
        body.set('website', $('xpHp').value || '');
        // 수정본은 시트 '계획이름' 칸 끝에 [수정본 N]을 붙인다(같은 계획번호 행을 최신 내용으로 갱신)
        body.set('alias', plan.rev ? (plan.alias || '').slice(0, 28) + ' [수정본 ' + plan.rev + ']' : plan.alias || '');
        body.set('sum', basisText().replace(/^이 계획의 근거: /, ''));
        body.set('prog', all.pct + '%');
        body.set('done', all.done + '/' + all.n);
        body.set('due', nextDue());
        body.set('open', openTitles().join(' / ').slice(0, 1500));
        body.set('memo', memoText().slice(0, 3000));
        var data = JSON.parse(JSON.stringify(plan));
        delete data.sheet; delete data.cm; delete data.fz;
        body.set('data', JSON.stringify(data));
        return body;
    }
    function post(body) {
        return fetch(SAVE_URL, { method: 'POST', body: body }).then(function (r) { return r.json(); });
    }
    function queueSheet() {
        if (!plan.sheet) return;
        clearTimeout(saveTimer);
        savedFor = null; paintSaved();
        $('xpSaveState').textContent = '저장 대기 중…';
        saveTimer = setTimeout(function () { saveTimer = null; saveSheet(); }, 3000);
    }
    // 다른 계획으로 바꾸기 전에, 기다리던 시트 저장을 바로 보낸다
    function flush() {
        if (!saveTimer || !plan || !plan.sheet || $('xpHp').value) return;
        clearTimeout(saveTimer); saveTimer = null;
        var body = sheetBody();
        body.set('no', plan.sheet.no);
        body.set('tok', plan.sheet.tok);
        post(body).catch(function () {});
    }
    function saveSheet() {
        if (!plan.sheet || $('xpHp').value) return;
        clearTimeout(saveTimer); saveTimer = null;
        var me = plan;
        var body = sheetBody();
        body.set('no', plan.sheet.no);
        body.set('tok', plan.sheet.tok);
        $('xpSaveState').textContent = '저장하는 중…';
        post(body).then(function (o) {
            if (!o || o.result !== 'success') throw new Error(o && o.message || 'fail');
            if (plan !== me) return;
            plan.cm = String(o.cm || '').slice(0, 2000);
            store();
            savedFor = plan; paintSaved();
            $('xpSaveState').textContent = '시트에 저장됨 (' + new Date().toTimeString().slice(0, 5) + ')';
            $('xpCm').hidden = !plan.cm.trim();
            $('xpCmText').textContent = plan.cm;
            ga('plan_sheet_save', { kind: 'update' });
        }).catch(function (e) {
            if (plan === me) { savedFor = null; paintSaved(); }
            $('xpSaveState').textContent = String(e.message) === 'denied'
                ? '시트 저장 권한이 확인되지 않습니다. 아래 ‘계획번호로 열기’로 다시 열어 주세요.'
                : '시트에 저장하지 못했습니다. 이 기기에는 저장되어 있습니다.';
        });
    }
    function startSheet() {
        var msg = $('xpShareMsg');
        if (!$('xpAgree').checked) { msg.textContent = '시트 저장에 동의해 주세요.'; $('xpAgree').focus(); return; }
        var pw = $('xpPw').value;
        if (pw.length < 4) { msg.textContent = '비밀번호를 4자 이상 정해 주세요.'; $('xpPw').focus(); return; }
        if ($('xpHp').value) return;
        var body = sheetBody();
        body.set('pw', pw);
        msg.textContent = '저장하는 중입니다…';
        $('xpShareBtn').disabled = true;
        post(body).then(function (o) {
            if (!o || o.result !== 'success' || !o.no) throw new Error('fail');
            plan.sheet = { no: o.no, tok: String(o.tok || '') };
            plan.cm = String(o.cm || '');
            store();
            savedFor = plan;
            $('xpPw').value = '';
            render();
            $('xpSaveState').textContent = '시트에 저장됨';
            msg.textContent = '저장했습니다. 계획번호 ' + o.no + '와 비밀번호를 적어 두세요.';
            ga('plan_sheet_save', { kind: 'create' });
        }).catch(function () {
            msg.textContent = '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요. 계획은 이 기기에 그대로 있습니다.';
        }).then(function () { $('xpShareBtn').disabled = false; });
    }
    function loadSheet() {
        var msg = $('xpLoadMsg');
        var no = $('xpLoadNo').value.trim().toUpperCase(), pw = $('xpLoadPw').value;
        if (!/^XP-\d{6}-[A-Z0-9]{4}$/.test(no)) { msg.textContent = '계획번호를 XP-000000-XXXX 모양으로 넣어 주세요.'; return; }
        if (!pw) { msg.textContent = '비밀번호를 넣어 주세요.'; return; }
        var body = new URLSearchParams();
        body.set('action', 'plan_load');
        body.set('no', no);
        body.set('pw', pw);
        msg.textContent = '불러오는 중입니다…';
        post(body).then(function (o) {
            if (!o || o.result !== 'success') throw new Error(o && o.message || 'fail');
            var d = JSON.parse(o.data || 'null');
            if (!valid(d)) throw new Error('bad');
            // 같은 계획번호의 계획이 이 기기에 있으면 그 자리를 바꾸고, 지금 계획은 '내 계획 목록'으로 옮긴다
            var l = listGet().filter(function (p) { return !(p.sheet && p.sheet.no === o.no); });
            if (plan && !(plan.sheet && plan.sheet.no === o.no)) {
                if (l.length >= LIST_MAX) { msg.textContent = fullMsg(); return; }
                flush();
                l.unshift(plan);
            }
            listSet(l);
            var oldPid = plan && plan.sheet && plan.sheet.no === o.no ? plan.pid : '';
            plan = clean(d);
            plan.fz = false; snap = null;
            if (oldPid) plan.pid = oldPid;
            plan.sheet = { no: o.no, tok: String(o.tok || '') };
            plan.cm = String(o.cm || '').slice(0, 2000);
            store();
            savedFor = plan;
            $('xpLoadPw').value = '';
            msg.textContent = '';
            render();
            listMsg('');
            $('xpMain').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }).catch(function (e) {
            var m = String(e.message);
            msg.textContent = m === 'blocked' ? '비밀번호를 여러 번 틀려 잠시 막혔습니다. 10분 뒤 다시 시도해 주세요.'
                : m === 'denied' || m === 'bad no' ? '계획번호 또는 비밀번호가 맞지 않습니다.'
                : '불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
        });
    }

    /* ---------- 내보내기·상담 ---------- */
    /* ---------- AI로 이어서 선택지 좁히기(프롬프트 복사형, 2026-12-18 작가님) ----------
       수출 가이드(export-guide.js buildAiPrompt)와 같은 지침. 계획 이름·계획번호·비밀번호·메모·작가님 메모는 넣지 않는다 */
    var SITE = 'https://www.littlestar.co.kr/';
    var AI_ORGS = [   // 2순위 '기관 공식 사이트'(export-guide.js AI_ORGS와 같은 목록)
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
    function absUrl(u) {
        u = String(u || '');
        if (/^https?:\/\//i.test(u)) return u;
        return SITE + u.replace(/^\.?\//, '');
    }
    function buildAiPrompt() {
        if (!plan) return '';
        var list = allTasks(), all = counts(list), L = [], body = [], used = {}, n = 0;
        function src(u) { return (u.indexOf(SITE) === 0 ? '리틀스타: ' : '공식 사이트: ') + u; }
        DUE.forEach(function (lab, w) {
            var mine = list.filter(function (t) { return t.w === w; });
            if (!mine.length) return;
            var c = counts(mine);
            body.push('');
            body.push('[' + lab + ' 구간] 완료 ' + c.done + '/' + c.n);
            mine.forEach(function (t) {
                var s = plan.st[t.id] || {}, X0 = X.tasks[t.id] || {};
                var mark = s.s === 'done' ? '[완료]' : s.s === 'na' ? '[해당 없음]' : '[미완료]';
                n++;
                var links = t.custom ? [] : taskLinks(t.id).map(function (l) { return [l[0], absUrl(l[1])]; });
                var cal = t.custom ? null : calLine(t.id);
                // 사이트 핵심: 과제 링크(리틀스타 페이지) 중 내용이 있는 앞 2곳, 곳마다 2줄(검색 색인에 이미 있는 내용만)
                var fx = [];
                if (window.AiFacts) links.some(function (l) {
                    if (l[1].indexOf(SITE) !== 0 || /export-(guide|plan)\.html/.test(l[1])) return false;   // 가이드·계획 화면 자신은 빼기
                    var f = window.AiFacts.facts(l[1], 2, 140);
                    if (f.length) fx.push([l[0], f]);
                    return fx.length >= 2;
                });
                var hay = t.t + ' ' + links.map(function (l) { return l[0] + ' ' + l[1]; }).join(' ') + ' ' + fx.map(function (x) { return x[1].join(' '); }).join(' ');
                var chk = !!cal || fx.some(function (x) { return x[1].some(function (f) { return /공고\s*확인/.test(f); }); });
                var orgs = AI_ORGS.filter(function (o) { return o.re.test(hay); });
                orgs.forEach(function (o) { used[o.u] = o; });
                body.push(n + '. ' + mark + (s.c && s.s !== 'na' ? '[기한 확인됨]' : '') + (X0.urgent && t.t.indexOf('[긴급]') < 0 ? '[긴급]' : '') + (t.custom ? '[직접 추가]' : '') + ' ' + t.t + (chk ? ' [공고 확인]' : ''));
                if (cal) body.push('   - 수출캘린더: ' + cal.text + ' — ' + src(absUrl(cal.url)));
                links.slice(0, 4).forEach(function (l) { body.push('   - ' + l[0] + ' — ' + src(l[1])); });
                fx.forEach(function (x) { x[1].forEach(function (f) { body.push('   - 사이트 핵심(' + x[0] + '): ' + f); }); });
                if (orgs.length) body.push('   - 관련 기관: ' + orgs.slice(0, 3).map(function (o) { return o.n; }).join(', '));
            });
        });
        var a = plan.a || {};
        L.push('[리틀스타 90일 수출 실행계획으로 이어서 상담하기]');
        L.push('');
        L.push('당신은 한국 수출기업이 수출 준비·지원사업·정책자금·무역보험 가운데 자기 회사에 맞는 실행 방법을 고르도록 돕는 보조 상담자입니다. 아래는 제가 리틀스타(https://www.littlestar.co.kr) 「수출 가이드」에 답한 회사 현황과, 그 답으로 리틀스타가 미리 정한 규칙으로 만든 「90일 수출 실행계획」(과제 ' + n + '개)과 지금까지의 진행 상태입니다. 남은 과제의 순서와 실행 방법을 우리 회사에 맞게 좁히고 구체화하고 싶습니다.');
        L.push('');
        L.push('■ 대화 방식');
        L.push('1. 정답이나 최적안을 판정·단정하지 마세요. 리틀스타는 정답을 찍어 주는 곳이 아니라 선택지를 제시하는 곳이고, 최종 선택은 회사가(필요하면 전문가 상담을 거쳐) 합니다. 당신의 역할은 질문으로 선택지를 좁히고 구체화하는 보조입니다.');
        L.push('2. 먼저 우리 회사 상황을 더 알기 위한 질문을 한 번에 3개 이내로 해 주세요. 답을 들으면 미완료 과제의 순서·방법 후보를 좁히고, 남긴 이유와 뺀 이유를 짧게 적어 주세요.');
        L.push('3. 아래 계획에 없는 과제나 사업을 말할 때는 「목록 밖 제안」이라고 구분해 주세요.');
        L.push('4. 회사명·대표자·연락처·사업자등록번호 같은 개인정보는 묻지 마세요.');
        L.push('');
        L.push('■ 참고 순서');
        L.push('1순위: 각 과제의 「리틀스타:」 주소(www.littlestar.co.kr) 페이지를 먼저 읽고 그 내용을 근거로 답하세요.');
        L.push('2순위: 리틀스타에 없는 내용이거나 최신 여부를 확인해야 할 때만, 맨 아래 「기관 공식 사이트」(또는 과제의 「공식 사이트:」 주소)를 조회하세요.');
        L.push('- 답할 때마다 근거로 삼은 페이지 주소를 함께 적어 주세요.');
        L.push('- 사이트를 열지 못했으면 「열지 못했다」고 분명히 말하고, 추측으로 채우지 말고 이 글에 적힌 내용 범위에서만 답하세요.');
        L.push('- 과제의 「사이트 핵심」은 리틀스타 페이지에 있는 내용을 옮긴 것입니다. 사이트를 열지 못해도 이 내용으로 상담을 이어 갈 수 있습니다(신청 전 최신 공고 확인은 필요).');
        L.push('');
        L.push('■ 확인 원칙');
        L.push('- [공고 확인] 표시 과제의 공고 시기는 수출캘린더의 통상 시기이며 리틀스타에서도 공고 원문과 대조하지 못한 내용입니다. 단정하지 말고 해당 기관의 공식 공고를 확인하라고 권해 주세요.');
        L.push('- 지원 대상·한도·금리·보증료·보험료·일정은 해마다(때로는 수시로) 바뀝니다. 수치·요건을 말할 때는 「공고 원문 확인 필요」를 붙이고, 선정·승인 가능성을 장담하지 마세요.');
        L.push('- 이 대화는 일반 안내이며 법률·세무·금융 자문이 아닙니다. 구체적인 판단이 필요하면 리틀스타 상담 신청(https://www.littlestar.co.kr/index.html#contact, 오주현 경영지도사 / Happy Oh Consulting)을 안내해 주세요.');
        L.push('');
        L.push('■ 우리 회사 현황(수출 가이드에 답한 내용)');
        var rows = guideRows(a);
        if (rows.length) rows.forEach(function (r) { L.push('- ' + r[0] + ': ' + r[1]); });
        else L.push('- (수출 가이드 답 정보가 없는 계획입니다)');
        var sc = scInfo(a);
        if (sc) L.push('- 수출역량 셀프체크: ‘예’ ' + sc.yes + ' / 전체 10문항' + (sc.not.length ? ' · ‘아직’: ' + sc.not.join(', ') : ''));
        if (arr(a.q6).indexOf('overdue') >= 0) L.push('- 주의: 연체·미수금 사후 대응이 필요한 상황으로 골랐습니다(사고 통지 기한·채권 증빙·회수 지원을 먼저 다뤄 주세요).');
        L.push('');
        L.push('■ 90일 실행계획과 진행 상태');
        L.push('- 시작일 ' + plan.start + ' · ' + dayLabel() + ' · 진행률 ' + all.pct + '% (' + all.done + '/' + all.n + ', 해당 없음 제외)');
        L.push('- ' + basisText());
        L.push('- 표시: [완료] 끝낸 과제, [미완료] 남은 과제, [해당 없음] 우리 회사에 맞지 않아 뺀 과제, [기한 확인됨] 기한 구간을 확정한 과제, [직접 추가] 회사가 직접 넣은 과제');
        body.forEach(function (s) { L.push(s); });
        L.push('');
        L.push('■ 기관 공식 사이트(2순위)');
        Object.keys(used).forEach(function (u) { L.push('- ' + used[u].n + ': ' + u); });
        L.push('- ' + AI_BIZINFO.n + ': ' + AI_BIZINFO.u);
        L.push('');
        L.push('위 내용을 이해했다면 먼저 한두 줄로 확인한 뒤, 미완료 과제의 순서·방법을 좁히기 위한 질문부터 시작해 주세요.');
        return L.join('\n');
    }
    function toolMsg(t) { $('xpToolMsg').textContent = t; }
    function addMsg(t) { $('xpAddMsg').textContent = t; }
    function copy(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
        return new Promise(function (res, rej) {
            var ta = el('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
            document.body.removeChild(ta);
        });
    }
    function bind() {
        $('xpAlias').addEventListener('change', function () { plan.alias = this.value.slice(0, 40); changed(true); });
        $('xpStart').addEventListener('change', function () { if (parseDay(this.value)) { plan.start = this.value; changed(); } });
        function addCustom() {
            var t = $('xpAddText').value.trim();
            if (!t) { addMsg('추가할 과제를 적어 주세요.'); $('xpAddText').focus(); return; }
            if (plan.custom.length >= MAX_CUSTOM) { addMsg('직접 추가한 과제는 5개까지입니다. 필요 없는 과제를 ‘삭제’하면 다시 추가할 수 있습니다.'); return; }
            var n = 1;
            while (plan.custom.some(function (c) { return c.id === 'c' + n; })) n++;
            var w = Number($('xpAddWin').value) || 0;
            plan.custom.push({ id: 'c' + n, t: t.slice(0, 60), w: w });
            // 직접 추가한 과제는 이름·기한을 정해서 넣으므로 바로 '확인됨'으로 둔다(2026-12-11 작가님). '수정'으로 풀 수 있다
            plan.st['c' + n] = { s: '', d: '', m: '', c: 1 };
            $('xpAddText').value = '';
            winOpen[w] = true;
            changed();
            addMsg('‘' + t.slice(0, 60) + '’을(를) 기한 ' + DUE[w] + ' 구간 맨 아래에 ‘확인됨’으로 추가했습니다. 고치려면 그 과제의 ‘수정’을 누르세요.');
        }
        $('xpAddBtn').addEventListener('click', addCustom);
        $('xpAddText').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addCustom(); } });
        $('xpShareBtn').addEventListener('click', startSheet);
        $('xpSaveNow').addEventListener('click', saveSheet);
        $('xpLoadBtn').addEventListener('click', loadSheet);
        // '새 계획 만들기'(2026-12-11 작가님): 바로 수출 가이드로 보내지 않고 고르는 상자를 먼저 연다
        $('xpNewBtn').addEventListener('click', function () {
            var box = $('xpNewBox'), same = $('xpNewSame');
            box.hidden = !box.hidden;
            $('xpNewBtn').setAttribute('aria-expanded', String(!box.hidden));
            same.hidden = !(plan && plan.a && plan.a.q1);
            listMsg('');
            if (!box.hidden) ga('plan_list', { act: 'new_open' });
        });
        $('xpNewSame').addEventListener('click', function () {
            // 지금 계획을 만든 셀프체크·가이드 결과로 새 계획(과제는 처음 상태)
            showReady({ a: JSON.parse(JSON.stringify(plan.a)), sum: plan.sum || '' });
            ga('plan_list', { act: 'new_same' });
            $('xpReady').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        $('xpNewCancel').addEventListener('click', function () { $('xpNewBox').hidden = true; $('xpNewBtn').setAttribute('aria-expanded', 'false'); });
        $('xpReadyGo').addEventListener('click', function () { createFromPending('new'); });
        $('xpReadyMerge').addEventListener('click', function () { createFromPending('merge'); });
        $('xpReadyCancel').addEventListener('click', function () { dropPending(); hideReady(); ga('plan_list', { act: 'ready_cancel' }); });
        // 수출 가이드로 가는 단추(data-xp-want): 가이드를 마치면 이 화면으로 돌아오게 표시. 지금 계획은 건드리지 않는다
        document.addEventListener('click', function (e) {
            var a = e.target.closest ? e.target.closest('a[data-xp-want]') : null;
            if (a) { markWant(); if (a.id === 'xpNewGuide') ga('plan_list', { act: 'new' }); }
        });
        $('xpCopy').addEventListener('click', function () {
            copy(summaryText()).then(function () { toolMsg('계획을 복사했습니다.'); ga('plan_export', { type: 'copy' }); }, function () { toolMsg('복사하지 못했습니다.'); });
        });
        $('xpAiCopy').addEventListener('click', function () {
            // '사이트 핵심'을 아직 못 불러왔으면 잠깐(최대 3초) 기다린다. 못 불러와도 나머지 내용으로 복사한다
            if (window.AiFacts && !window.AiFacts.isReady()) {
                var btn = this, done = false;
                btn.disabled = true;
                $('xpAiMsg').textContent = '내용을 준비하는 중입니다…';
                var go = function () { if (done) return; done = true; btn.disabled = false; aiCopyNow(); };
                window.AiFacts.load().then(go, go);
                setTimeout(go, 3000);
                return;
            }
            aiCopyNow();
        });
        function aiCopyNow() {
            var txt = buildAiPrompt();
            if (!txt) return;
            $('xpAiText').value = txt;
            copy(txt).then(function () {
                $('xpAiMsg').textContent = 'AI 상담용 내용(' + txt.length.toLocaleString() + '자)을 복사했습니다. 쓰시는 AI 대화창에 붙여 넣으세요.';
            }, function () {
                $('xpAiPreview').open = true;
                $('xpAiText').focus(); $('xpAiText').select();
                $('xpAiMsg').textContent = '자동 복사가 안 되어 아래에 내용을 펼쳤습니다. 길게 눌러(또는 Ctrl+C) 직접 복사해 주세요.';
            });
            ga('plan_ai_prompt', { act: 'copy', chars: txt.length });
        }
        $('xpAiPreview').addEventListener('toggle', function () {
            if (!this.open) return;
            $('xpAiText').value = buildAiPrompt();
            if (window.AiFacts && !window.AiFacts.isReady()) window.AiFacts.load().then(function () {
                if ($('xpAiPreview').open) $('xpAiText').value = buildAiPrompt();
            }, function () {});
        });
        // 계획 화면이면 '사이트 핵심'을 미리 불러온다(AI 상담용 복사에 씀)
        if (window.AiFacts) window.AiFacts.load().catch(function () {});
        document.querySelectorAll('[data-xp-ai]').forEach(function (a) {
            a.addEventListener('click', function () { ga('plan_ai_prompt', { act: 'open', ai: a.getAttribute('data-xp-ai') }); });
        });
        $('xpExport').addEventListener('click', function () {
            var data = JSON.parse(JSON.stringify(plan));
            delete data.fz;
            if (data.sheet) data.sheet = { no: data.sheet.no };   // 시트 열쇠(tok)는 파일에 넣지 않는다
            var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
            var a = el('a');
            a.href = URL.createObjectURL(blob);
            a.download = '90일-수출-실행계획-' + today() + '.json';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
            ga('plan_export', { type: 'json' });
        });
        $('xpImport').addEventListener('change', function () {
            var f = this.files && this.files[0];
            this.value = '';
            if (!f || f.size > 100000) { toolMsg('불러올 수 없는 파일입니다.'); return; }
            f.text().then(function (s) {
                var o = JSON.parse(s);
                if (!valid(o)) throw new Error('bad');
                var keepSheet = plan && plan.sheet && o.sheet && o.sheet.no === plan.sheet.no ? plan.sheet : null;
                var n = clean(o);
                if (plan && n.pid !== plan.pid && !keepSheet) {
                    // 다른 계획이면 지금 계획은 '내 계획 목록'으로 옮기고, 불러온 계획을 새 계획으로 연다
                    n.pid = newPid();
                    if (!archive()) { toolMsg(fullMsg()); return; }
                } else if (plan) n.pid = plan.pid;
                else if (listGet().some(function (p) { return p.pid === n.pid; })) n.pid = newPid();
                plan = n;
                plan.fz = false; snap = null;
                plan.sheet = keepSheet;
                store();
                render();
                queueSheet();
                toolMsg('백업을 불러왔습니다.');
            }).catch(function () { toolMsg('90일 수출 실행계획 백업 파일이 아닙니다.'); });
        });
        function downloadBlob(blob, filename) {
            var a = el('a');
            a.href = URL.createObjectURL(blob);
            a.download = filename;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 2000);
        }
        function curReportOpts() {
            var plRep = buildPlanReport();
            return {
                pl: plRep,
                planAnswers: plan && plan.a ? plan.a : null
            };
        }
        if ($('xpDownloadHtml')) {
            $('xpDownloadHtml').addEventListener('click', function () {
                if (!plan || !window.LS_REPORT) return;
                try {
                    var opts = curReportOpts();
                    var rep = window.LS_REPORT.loadStoredGuide();
                    opts.rep = rep;
                    var html = window.LS_REPORT.buildStandaloneHtml(opts);
                    var base = window.LS_REPORT.fileBaseName(rep, '', opts.pl);
                    downloadBlob(new Blob(['\uFEFF' + html], { type: 'text/html;charset=utf-8' }), base + '.html');
                    toolMsg('전문가 컨설팅 보고서(.html)를 저장했습니다. 파일을 열면 PDF 인쇄와 추천 사업 링크 이동이 바로 가능합니다.');
                    ga('plan_export', { type: 'html' });
                } catch (e) {
                    toolMsg('보고서 저장에 실패했습니다. 인쇄 / PDF 보고서를 이용해 주세요.');
                }
            });
        }
        if ($('xpDownloadTxt')) {
            $('xpDownloadTxt').addEventListener('click', function () {
                if (!plan || !window.LS_REPORT) return;
                try {
                    var opts = curReportOpts();
                    var rep = window.LS_REPORT.loadStoredGuide();
                    opts.rep = rep;
                    var txt = window.LS_REPORT.buildTxt(opts);
                    var base = window.LS_REPORT.fileBaseName(rep, '', opts.pl);
                    downloadBlob(new Blob(['\uFEFF' + txt], { type: 'text/plain;charset=utf-8' }), base + '.txt');
                    toolMsg('수출 가이드·90일 실행계획 보고서(.txt)를 저장했습니다.');
                    ga('plan_export', { type: 'txt' });
                } catch (e) {
                    toolMsg('보고서 저장에 실패했습니다.');
                }
            });
        }
        function ensurePrintReportStyle() {
            if (!window.LS_REPORT || document.getElementById('xpPrintReportStyle')) return;
            var st = document.createElement('style');
            st.id = 'xpPrintReportStyle';
            st.textContent = window.LS_REPORT.styles();
            document.head.appendChild(st);
        }
        function openAllForPrint() {
            var sheet = $('xpPrintReport');
            if (sheet && window.LS_REPORT && plan && !$('xpMain').hidden) {
                ensurePrintReportStyle();
                sheet.innerHTML = window.LS_REPORT.buildBodyHtml(curReportOpts());
                sheet.removeAttribute('aria-hidden');
                document.body.classList.add('xp-print-report-mode');
                return;
            }
            document.querySelectorAll('.xp-win').forEach(function (d) { d.open = true; });
        }
        function cleanupAfterPrint() {
            document.body.classList.remove('xp-print-report-mode');
            var sheet = $('xpPrintReport');
            if (sheet) {
                sheet.textContent = '';
                sheet.setAttribute('aria-hidden', 'true');
            }
        }
        window.addEventListener('beforeprint', openAllForPrint);
        window.addEventListener('afterprint', cleanupAfterPrint);
        $('xpPrint').addEventListener('click', function () {
            openAllForPrint();
            ga('plan_export', { type: 'print' });
            window.print();
        });
        $('xpToContact').addEventListener('click', function () {
            try {
                sessionStorage.setItem('egHandoff', summaryText(true));
                sessionStorage.setItem('egHandoffSrc', 'export_plan');
                var rep = buildPlanReport();
                if (rep) {
                    var json = JSON.stringify(rep);
                    sessionStorage.setItem('xpReport', json);
                    localStorage.setItem(PLAN_REPORT_KEY, json);
                }
            } catch (e) {}
            if (plan.sheet) saveSheet();
            ga('plan_to_contact');
        });
        document.addEventListener('click', function (e) {
            var a = e.target.closest ? e.target.closest('a[data-xp]') : null;
            if (a) ga('plan_link_click', { target: a.getAttribute('data-xp') });
        });
    }

    /* ---------- 시작 ---------- */
    // 수출캘린더 데이터는 따로 불러오고, 다 불러오면 보고 있는 계획·요약 카드를 다시 그린다
    if (window.fetch) {
        fetch(CAL_URL, { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
                if (!d || !Array.isArray(d.programs)) return;
                CAL = d.programs;
                if (pending && !$('xpReady').hidden) showReady(pending);
                if (plan && !$('xpMain').hidden) render();
            })
            .catch(function () {});
    }
    plan = load();
    if (plan) { plan = clean(plan); if (plan.fz) freeze(plan); store(); }   // 예전 계획에는 목록용 번호(pid)를 붙여 둔다
    bind();
    var h0 = readPending();
    if (h0) {
        if (plan) render();
        showReady(h0);
        if (plan) refreshCm();
    } else if (plan) {
        render();
        refreshCm();
    } else {
        renderList();
        showEmpty();
    }
})();
