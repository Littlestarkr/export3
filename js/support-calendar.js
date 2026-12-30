// 정부 수출지원사업 연간 캘린더 (support-calendar.html)
// data/support-calendar.json 을 불러와 화면을 그린다. 새 사업은 JSON의 programs 배열에 블록을 더하기만 하면 된다.
// 화면은 textContent 로만 그리고(HTML 주입 없음), 바깥 링크는 http(s)만, 전화는 숫자·하이픈만 허용한다.
// 개인정보는 받지 않는다. GA에는 사업 id와 링크 종류만 보낸다.
(function () {
    'use strict';

    var DATA_URL = 'data/support-calendar.json?v=18';
    var CONSULT_DEFAULT = 'index.html#contact';
    var PINNED_LIMIT = 4;

    // 표시 이름. JSON에 새 값이 오면 그 값을 그대로 보여 준다.
    // PRD 4.1: 일정 유형(고정값)과 일정 상태(변동 배지)를 나눈다.
    var TYPE_LABEL = { urgent: '긴급·한시', always: '상시', rolling: '수시', regular: '정기' };
    var TYPE_CHIP = { regular: '정기(월별)' };
    var STATUS_LABEL = { expected: '통상 시기(예정)', tentative: '잠정', open: '접수중', closed: '마감' };
    // 필터 칩 순서(여기 없는 새 값은 뒤에 붙는다)
    var ORDER = {
        type: ['regular', 'always', 'rolling', 'urgent'],
        year: [],
        cat: ['바우처·마케팅', '금융·무역보험', '인증·지재권·규제', '전시·상담회', '물류·통관·FTA', '농식품(K-푸드)', '스타트업·조달'],
        agency: ['K-SURE', 'KOTRA', '중기부·중진공', 'aT', '기타 유관기관'],
        stage: ['내수·무실적 가능', '수출 초보·유망', '성장·중견']
    };
    var GROUPS = [
        { key: 'type', label: '일정 유형' },
        { key: 'year', label: '연도' },
        { key: 'cat', label: '지원 분야' },
        { key: 'agency', label: '주관기관' },
        { key: 'stage', label: '수출 단계' }
    ];

    var $ = function (id) { return document.getElementById(id); };
    var state = { q: '', sel: { type: {}, year: {}, cat: {}, agency: {}, stage: {} }, pinnedOpen: false };
    var data = null;
    var consultUrl = CONSULT_DEFAULT;
    var NOW = kstMonth();
    var TODAY_UTC = kstTodayUtc();
    var NOW_YEAR = new Date(TODAY_UTC).getUTCFullYear();
    // 공유 보기: ?view=12-1 처럼 달을 적은 주소로 열면 그 달들만 보여 준다(링크 복사 버튼이 만든다, 2026-12-16)
    var SHARE = shareMonths();

    function normYear(v) {
        var s = String(v == null ? '' : v).trim();
        return /^20\d{2}$/.test(s) ? s : 'annual';
    }
    function yearLabel(y) {
        return y === 'annual' ? '매년 통상' : (y + '년');
    }
    function yearHeading(y, month) {
        if (y === 'annual') return '매년 통상 공고';
        if (month === 12 && parseInt(y, 10) > NOW_YEAR) {
            return y + '년 사업 (’' + String(NOW_YEAR).slice(-2) + '.12월 선오픈)';
        }
        return y + '년 사업';
    }
    function sortYears(keys) {
        return keys.slice().sort(function (a, b) {
            if (a === b) return 0;
            if (a === 'annual') return 1;
            if (b === 'annual') return -1;
            return parseInt(a, 10) - parseInt(b, 10);
        });
    }
    function yearFor(p, month) {
        if (month && p._monthYears && p._monthYears[String(month)]) {
            return p._monthYears[String(month)];
        }
        return p._baseYear || 'annual';
    }

    function shareMonths() {
        try {
            var v = new URLSearchParams(location.search).get('view') || '';
            if (!/^\d{1,2}(-\d{1,2}){0,2}$/.test(v)) return null;
            var out = [];
            v.split('-').forEach(function (x) {
                var n = parseInt(x, 10);
                if (n >= 1 && n <= 12 && out.indexOf(n) < 0) out.push(n);
            });
            return out.length ? out : null;
        } catch (e) { return null; }
    }
    function inShare(p) {
        if (!SHARE) return true;
        for (var i = 0; i < SHARE.length; i++) {
            if (p._months.indexOf(SHARE[i]) >= 0 && anyIn(state.sel.year, [yearFor(p, SHARE[i])])) return true;
        }
        return false;
    }

    function kstMonth() {
        try {
            var m = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', month: 'numeric' }).format(new Date());
            var n = parseInt(m, 10);
            if (n >= 1 && n <= 12) return n;
        } catch (e) {}
        return new Date().getMonth() + 1;
    }
    function kstTodayUtc() {
        try {
            var ps = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric'
            }).formatToParts(new Date());
            var y = 0, m = 0, d = 0;
            ps.forEach(function (x) {
                if (x.type === 'year') y = parseInt(x.value, 10);
                else if (x.type === 'month') m = parseInt(x.value, 10);
                else if (x.type === 'day') d = parseInt(x.value, 10);
            });
            if (y && m && d) return Date.UTC(y, m - 1, d);
        } catch (e) {}
        var now = new Date();
        return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    }
    // 명시된 마감일(JSON deadline 또는 '~2026.12.20(일) 마감' 형식) 중 오늘~21일 이내만 반환한다
    function parseDeadline(p) {
        if (!p || p.status === 'closed' || p.scheduleType === 'always') return null;
        var m = null;
        if (p.deadline) {
            m = /^(20\d{2})-(\d{2})-(\d{2})$/.exec(String(p.deadline).trim());
        }
        if (!m) {
            m = /~\s*(20\d{2})\.(\d{1,2})\.(\d{1,2})(?:\([^)]*\))?\s*마감/.exec(String(p.periodLabel || ''));
        }
        if (!m) return null;
        var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), da = parseInt(m[3], 10);
        if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
        var days = Math.round((Date.UTC(y, mo - 1, da) - TODAY_UTC) / 86400000);
        if (days < 0 || days > 21) return null;
        return { year: y, month: mo, day: da, days: days };
    }
    function deadlineFor(p, month) {
        var dl = p && p._deadline;
        if (!dl) return null;
        if (month && dl.month !== month) return null;
        return dl;
    }
    function nextMonth(m) { return m === 12 ? 1 : m + 1; }

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null && text !== '') e.textContent = String(text);
        return e;
    }
    function icon(cls) {
        var i = document.createElement('i');
        i.className = cls;
        i.setAttribute('aria-hidden', 'true');
        return i;
    }
    function safeUrl(u) {
        u = String(u || '').trim();
        return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : '';
    }
    function safeLocal(u) {
        u = String(u || '').trim();
        if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return u;
        return /^[a-z0-9\-_.\/]+\.html(#[a-z0-9\-_]+)?$/i.test(u) ? u : '';
    }
    function telHref(t) {
        var s = String(t || '').trim();
        return /^[0-9][0-9\-]{2,}$/.test(s) ? 'tel:' + s.replace(/-/g, '') : '';
    }
    function arr(v) { return Array.isArray(v) ? v : []; }
    function track(name, params) {
        try { if (typeof window.gtag === 'function') window.gtag('event', name, params); } catch (e) {}
    }
    function reduceMotion() {
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }

    // ── 불러오기 ──
    function load() {
        if (!window.fetch) { fail(); return; }
        fetch(DATA_URL, { cache: 'no-cache' })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(function (json) {
                if (!json || !Array.isArray(json.programs)) throw new Error('형식 오류');
                init(json);
            })
            .catch(function () { fail(); });
    }

    function fail() {
        var box = $('scState');
        box.className = 'sc-state sc-state-err';
        box.textContent = '';
        var p = el('p');
        p.appendChild(icon('fa-solid fa-circle-exclamation'));
        p.appendChild(document.createTextNode(' 지원사업 목록을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.'));
        box.appendChild(p);
        var p2 = el('p', null, '그동안은 아래 페이지에서 주요 사업을 확인하실 수 있습니다.');
        box.appendChild(p2);
        var ul = el('ul', 'sc-fallback');
        [['government-support.html', '정부지원사업(수출바우처 등)'], ['policy-finance.html', '정책자금 및 수출금융'],
         ['trade-insurance.html', '무역보험 및 수출 안전망'], ['notices.html', '핫뉴스(최신 공고 소식)'],
         ['index.html#contact', 'AI·1:1 문의']].forEach(function (l) {
            var li = el('li'); var a = el('a', null, l[1]); a.href = l[0]; li.appendChild(a); ul.appendChild(li);
        });
        box.appendChild(ul);
        $('scAsof').textContent = '불러오지 못함';
        var hb = document.querySelector('.sc-hero .pf-hero-btns');
        if (hb) hb.hidden = true;
    }

    // ── 시작 ──
    function init(json) {
        data = json;
        var meta = json.meta || {};
        consultUrl = safeLocal(meta.consultingUrl) || CONSULT_DEFAULT;
        // 옛 주소(github.io/export3)는 상담 신청 칸이 아니라 첫 화면으로 가므로 현재 사이트 상담 신청으로 보낸다.
        if (/littlestarkr\.github\.io/i.test(consultUrl)) consultUrl = CONSULT_DEFAULT;
        if (meta.notice) $('scNotice').textContent = meta.notice;
        if (meta.notice) $('scNotice2').textContent = meta.notice;
        $('scCtaConsult').href = consultUrl;
        var asof = $('scAsof');
        if (meta.lastUpdated && /^\d{4}-\d{2}-\d{2}$/.test(meta.lastUpdated)) {
            var d = meta.lastUpdated.split('-');
            asof.setAttribute('datetime', meta.lastUpdated);
            asof.textContent = d[0] + '.' + d[1] + '.' + d[2];
        } else {
            asof.textContent = meta.lastUpdated || '표기 없음';
        }

        data.list = json.programs.filter(function (p) { return p && p.isActive !== false && p.title; });
        data.list.forEach(function (p, i) {
            p._id = String(p.id || ('p' + i)).replace(/[^a-z0-9\-_]/gi, '');
            p._months = arr(p.months).map(function (m) { return parseInt(m, 10); }).filter(function (m) { return m >= 1 && m <= 12; });
            p._deadline = parseDeadline(p);
            p._baseYear = normYear(p.year);
            p._monthYears = {};
            if (p.monthYears && typeof p.monthYears === 'object') {
                Object.keys(p.monthYears).forEach(function (k) {
                    p._monthYears[String(k)] = normYear(p.monthYears[k]);
                });
            }
            var ySeen = {};
            if (p._months.length) {
                p._months.forEach(function (m) { ySeen[yearFor(p, m)] = true; });
            } else {
                ySeen[p._baseYear] = true;
            }
            p._years = sortYears(Object.keys(ySeen));
            p._text = [p.title, p.agency, p.agencyGroup, p.summary, p.target, p.tip, p.periodLabel,
                arr(p.categories).join(' '), arr(p.stages).join(' '), arr(p.tags).join(' '),
                p._years.map(yearLabel).join(' '),
                TYPE_LABEL[p.scheduleType] || ''].join(' ').toLowerCase();
        });

        // 히어로 버튼: '지금은 ○월입니다 — 이번 달 주목할 사업 N건 바로 보기'(PRD 3.1)
        var nowCnt = data.list.filter(function (p) { return p._months.indexOf(NOW) >= 0; }).length;
        $('scNowLabel').textContent = '지금은 ' + NOW + '월입니다 — 이번 달 주목할 사업 ' + nowCnt + '건 바로 보기';
        $('scNowBtn').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); goMonth(NOW); });
        var nx = nextMonth(NOW);
        $('scNextBtn').textContent = '다음 달(' + nx + '월) 미리 보기';
        $('scNextBtn').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); goMonth(nx); });
        var allBtn = $('scAllBtn');
        if (allBtn) {
            if (SHARE) {
                allBtn.href = (location.pathname.split('/').pop() || 'support-calendar.html') + '#months';
            } else {
                allBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); jumpToSection('months'); });
            }
        }

        // 고정 헤더 높이(메뉴가 두 줄이 되는 화면 포함)에 맞춰 검색·필터 막대가 붙을 위치를 정한다
        var setTop = function () {
            var hd = document.querySelector('header');
            var top = (hd && getComputedStyle(hd).position === 'fixed') ? hd.offsetHeight : 0;
            document.documentElement.style.setProperty('--sc-top', top + 'px');
        };
        setTop();
        window.addEventListener('resize', setTop);
        window.addEventListener('load', setTop);

        buildChips();
        buildMonthNav();
        bindFilter();
        bindShare(nx);

        $('scState').hidden = true;
        $('scApp').hidden = false;
        render();

        // 주소에 #m-11 처럼 달이 있으면 그 달로
        // #now 는 이번 달로(수출 가이드 결과 화면의 캘린더 배너가 쓴다), #months 는 1~12월 전체 캘린더로
        var m = /^#m-(\d{1,2})$/.exec(location.hash);
        var target = m ? parseInt(m[1], 10) : (location.hash === '#now' ? NOW : 0);
        if (SHARE && !location.hash) {
            // 공유 보기(?view=…)로 열면 첫 화면 소개를 건너뛰고 해당 달 영역으로 바로 내려간다
            var autoScroll = true;
            var stopAuto = function () { autoScroll = false; };
            ['wheel', 'touchstart', 'mousedown', 'keydown'].forEach(function (ev) {
                window.addEventListener(ev, stopAuto, { passive: true, once: true });
            });
            var toMonths = function () { if (autoScroll) scrollToEl($('months'), true); };
            setTimeout(toMonths, 50);
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(toMonths);
            if (document.readyState === 'complete') setTimeout(toMonths, 120);
            else window.addEventListener('load', function () { setTimeout(toMonths, 120); });
            setTimeout(stopAuto, 1500);
        } else if (target) {
            // 글꼴·아이콘이 늦게 들어와 높이가 바뀌므로, 다 불러온 뒤 한 번 더 맞춘다
            setTimeout(function () { goMonth(target, true); }, 50);
            var again = function () { setTimeout(function () { goMonth(target, true); }, 120); };
            if (document.readyState === 'complete') again(); else window.addEventListener('load', again);
        } else if (location.hash === '#months') {
            setTimeout(function () { jumpToSection('months', true); }, 50);
            var againM = function () { setTimeout(function () { jumpToSection('months', true); }, 120); };
            if (document.readyState === 'complete') againM(); else window.addEventListener('load', againM);
        }
    }

    // ── 필터 칩 ──
    function valuesOf(key) {
        var seen = {};
        data.list.forEach(function (p) {
            var vs = key === 'type' ? [p.scheduleType] : key === 'year' ? p._years : key === 'cat' ? arr(p.categories)
                : key === 'agency' ? [p.agencyGroup || p.agency] : arr(p.stages);
            vs.forEach(function (v) { if (v) seen[v] = true; });
        });
        if (key === 'year') return sortYears(Object.keys(seen));
        var out = ORDER[key].filter(function (v) { return seen[v]; });
        Object.keys(seen).forEach(function (v) { if (out.indexOf(v) < 0) out.push(v); });
        return out;
    }

    function buildChips() {
        var box = $('scChips');
        GROUPS.forEach(function (g) {
            var row = el('div', 'sc-chip-row');
            row.setAttribute('role', 'group');
            row.setAttribute('aria-label', g.label);
            row.appendChild(el('span', 'sc-chip-label', g.label));
            var wrap = el('div', 'sc-chip-list');
            var all = el('button', 'sc-chip sc-chip-all', '전체');
            all.type = 'button';
            all.setAttribute('aria-pressed', 'true');
            all.dataset.group = g.key;
            all.dataset.value = '';
            wrap.appendChild(all);
            valuesOf(g.key).forEach(function (v) {
                var lbl = g.key === 'type' ? (TYPE_CHIP[v] || TYPE_LABEL[v] || v) : (g.key === 'year' ? yearLabel(v) : v);
                var b = el('button', 'sc-chip', lbl);
                b.type = 'button';
                b.setAttribute('aria-pressed', 'false');
                b.dataset.group = g.key;
                b.dataset.value = v;
                wrap.appendChild(b);
            });
            row.appendChild(wrap);
            box.appendChild(row);
        });
        box.addEventListener('click', function (e) {
            var b = e.target.closest('.sc-chip');
            if (!b) return;
            var g = b.dataset.group;
            if (!b.dataset.value) state.sel[g] = {};
            else if (state.sel[g][b.dataset.value]) delete state.sel[g][b.dataset.value];
            else state.sel[g][b.dataset.value] = true;
            syncChips();
            render();
        });
        // 넓은 화면은 처음부터 펼친다(공유 보기는 임박 일정이 바로 보이도록 접어 둔다)
        if (!SHARE && window.matchMedia && window.matchMedia('(min-width: 1025px)').matches) setChips(true);
    }

    function syncChips() {
        Array.prototype.forEach.call(document.querySelectorAll('.sc-chip'), function (b) {
            var s = state.sel[b.dataset.group];
            var on = b.dataset.value ? !!s[b.dataset.value] : !Object.keys(s).length;
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function setChips(open) {
        $('scChips').hidden = !open;
        $('scFilterToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function resetAll() {
        state.q = ''; $('scQ').value = ''; $('scHint').hidden = true;
        Object.keys(state.sel).forEach(function (k) { state.sel[k] = {}; });
        syncChips();
        render();
    }

    // 검색어는 입력하는 동안에는 반영하지 않고, 엔터(휴대폰 키보드 '검색')나 [검색·필터] 버튼을 눌렀을 때만 반영한다
    // (2026-12-16 작가님: 글자마다 목록이 바뀌어 화면이 오락가락함). 검색어를 모두 지우면 바로 전체로 돌아간다.
    function pendingQ() {
        var v = $('scQ').value.trim().toLowerCase();
        return v !== state.q ? v : null;
    }
    function applyQ() {
        var v = pendingQ();
        $('scHint').hidden = true;
        if (v === null) return false;
        state.q = v;
        render();
        return true;
    }

    function bindFilter() {
        $('scQ').addEventListener('input', function () {
            if (!this.value.trim()) { applyQ(); return; }
            $('scHint').hidden = pendingQ() === null;
        });
        $('scQ').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); applyQ(); this.blur(); }
        });
        // [검색·필터]: 반영 안 된 검색어가 있으면 검색만 반영하고(칩 패널은 그대로), 없으면 예전처럼 칩 패널을 열고 닫는다
        $('scFilterToggle').addEventListener('click', function () {
            if (applyQ()) return;
            setChips($('scChips').hidden);
        });
        $('scReset').addEventListener('click', resetAll);
        $('scNoneReset').addEventListener('click', resetAll);
        $('scPinnedMore').addEventListener('click', function () {
            state.pinnedOpen = !state.pinnedOpen;
            render();
            if (!state.pinnedOpen) scrollToEl($('pinned'));
        });
    }

    function activeCount() {
        var n = 0;
        Object.keys(state.sel).forEach(function (k) { n += Object.keys(state.sel[k]).length; });
        return n;
    }
    function anyIn(sel, vals) {
        var keys = Object.keys(sel);
        if (!keys.length) return true;
        for (var i = 0; i < vals.length; i++) if (sel[vals[i]]) return true;
        return false;
    }
    function match(p) {
        if (!anyIn(state.sel.type, [p.scheduleType])) return false;
        if (!anyIn(state.sel.year, p._years)) return false;
        if (!anyIn(state.sel.cat, arr(p.categories))) return false;
        if (!anyIn(state.sel.agency, [p.agencyGroup || p.agency])) return false;
        if (!anyIn(state.sel.stage, arr(p.stages))) return false;
        if (state.q) {
            var words = state.q.split(/\s+/);
            for (var i = 0; i < words.length; i++) if (words[i] && p._text.indexOf(words[i]) < 0) return false;
        }
        return true;
    }

    // ── 카드 ──
    function badge(cls, text) { return el('span', 'sc-badge ' + cls, text); }

    function buildCard(p, opts) {
        opts = opts || {};
        var urgent = p.scheduleType === 'urgent';
        var dlInfo = urgent ? null : deadlineFor(p, opts.month);
        var dlCls = dlInfo ? (dlInfo.days <= 7 ? ' is-deadline-hot' : ' is-deadline-soon') : '';
        var card = el('article', 'sc-card' + (urgent ? ' sc-card-urgent' : '') + (opts.now ? ' is-now' : '') + dlCls);
        if (opts.anchor) card.id = opts.anchor;

        var badges = el('div', 'sc-badges');
        if (dlInfo) {
            var dlTxt = dlInfo.days === 0 ? '오늘 마감 D-Day' : (dlInfo.days <= 7 ? '마감 임박 D-' + dlInfo.days : '마감 D-' + dlInfo.days);
            badges.appendChild(badge('sc-b-deadline ' + (dlInfo.days <= 7 ? 'is-hot' : 'is-soon'), dlTxt));
        }
        var yr = yearFor(p, opts.month);
        if (yr !== 'annual') {
            var yn = parseInt(yr, 10);
            var yCls = yn > NOW_YEAR ? 'is-next' : (yn === NOW_YEAR ? 'is-cur' : 'is-past');
            badges.appendChild(badge('sc-b-year ' + yCls, yr + '년'));
        }
        badges.appendChild(badge('sc-b-type sc-t-' + (p.scheduleType || 'etc'), (urgent ? '⚠ ' : '') + (TYPE_LABEL[p.scheduleType] || p.scheduleType || '일정')));
        if (p.status) badges.appendChild(badge('sc-b-status sc-s-' + p.status, STATUS_LABEL[p.status] || p.status));
        if (p.agencyGroup || p.agency) badges.appendChild(badge('sc-b-agency', p.agencyGroup || p.agency));
        card.appendChild(badges);

        card.appendChild(el('h4', 'sc-title', p.title));

        var when = el('p', 'sc-when');
        when.appendChild(icon('fa-regular fa-calendar'));
        when.appendChild(el('span', 'sc-k', '공고시기'));
        when.appendChild(document.createTextNode(p.periodLabel || '공고 확인'));
        card.appendChild(when);
        if (p._months.length > 1 && !urgent) {
            card.appendChild(el('p', 'sc-multi', p._months.map(function (m) { return m + '월'; }).join('·') + ' 캘린더에 함께 표시'));
        }

        if (p.summary) card.appendChild(el('p', 'sc-summary', p.summary));

        if (p.tip) {
            var tip = el('p', 'sc-tip');
            var tk = el('strong', null);
            tk.appendChild(icon('fa-solid fa-lightbulb'));
            tk.appendChild(document.createTextNode(' 실무 팁 '));
            tip.appendChild(tk);
            tip.appendChild(document.createTextNode(p.tip));
            card.appendChild(tip);
        }

        var gu = safeLocal(p.guideUrl);
        if (gu) {
            var gl = el('a', 'sc-guide-link');
            gl.href = gu;
            gl.appendChild(icon('fa-solid fa-book-open'));
            gl.appendChild(el('span', 'sc-guide-link-txt', p.guideLabel || '정부지원사업 세부내용 보기'));
            gl.appendChild(icon('fa-solid fa-arrow-right sc-guide-link-arr'));
            gl.setAttribute('data-sc', 'guide');
            card.appendChild(gl);
        }

        var body = urgent ? el('div', 'sc-detail sc-detail-open') : el('div', 'sc-detail');
        var dl = el('dl', 'sc-dl');
        function row(k, v, node) {
            if (!v && !node) return;
            dl.appendChild(el('dt', null, k));
            var dd = el('dd', null, node ? '' : v);
            if (node) dd.appendChild(node);
            dl.appendChild(dd);
        }
        row('추천 대상·자격', p.target);
        row('주관기관', p.agency);
        row('지원 분야', arr(p.categories).join(', '));
        row('수출 단계', arr(p.stages).join(', '));
        var th = telHref(p.contact);
        if (th) {
            var tel = el('a', 'sc-tel');
            tel.href = th;
            tel.appendChild(icon('fa-solid fa-phone'));
            tel.appendChild(document.createTextNode(' ' + p.contact));
            tel.setAttribute('data-sc', 'tel');
            row('문의', null, tel);
        } else if (p.contact) {
            row('문의', p.contact);
        }
        if (p.applyLabel) row('신청처', p.applyLabel);
        body.appendChild(dl);

        if (arr(p.tags).length) {
            var tags = el('p', 'sc-tags');
            arr(p.tags).forEach(function (t) { tags.appendChild(el('span', null, '#' + t)); });
            body.appendChild(tags);
        }

        var btns = el('div', 'sc-btns');
        var au = safeUrl(p.applyUrl);
        if (au) {
            var a = el('a', 'sc-btn sc-btn-apply');
            a.href = au; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.appendChild(document.createTextNode('공식 신청처 바로가기 ↗'));
            a.setAttribute('aria-label', '공식 신청처 바로가기: ' + (p.applyLabel || p.title) + ' (새 창)');
            a.setAttribute('data-sc', 'apply');
            btns.appendChild(a);
        }
        var c = el('a', 'sc-btn sc-btn-consult');
        c.href = consultUrl;
        c.appendChild(icon('fa-regular fa-comments'));
        c.appendChild(document.createTextNode(' 이 사업 상담 문의'));
        c.setAttribute('data-sc', 'consult');
        btns.appendChild(c);
        body.appendChild(btns);

        card.dataset.pid = p._id;
        if (urgent) {
            card.appendChild(body);
        } else {
            var det = el('details', 'sc-acc');
            var sum = el('summary', null);
            sum.appendChild(el('span', 'sc-acc-open', '추천 대상·문의·신청처 보기'));
            sum.appendChild(el('span', 'sc-acc-close', '접기'));
            sum.appendChild(icon('fa-solid fa-chevron-down sc-chev'));
            det.appendChild(sum);
            det.appendChild(body);
            card.appendChild(det);
        }
        return card;
    }

    // ── 월 바로가기 ──
    // ── 이번 달+다음 달 링크 복사 / 공유 보기 ──
    function shareUrl(nx) {
        return location.origin + location.pathname + '?view=' + NOW + '-' + nx;
    }
    function showShareMsg(text, url) {
        var box = $('scShareMsg');
        box.textContent = '';
        box.appendChild(el('p', null, text));
        if (url) {
            // 복사가 막힌 브라우저: 주소를 골라 둔 칸을 보여 직접 복사하게 한다
            var inp = el('input', 'sc-share-url');
            inp.type = 'text';
            inp.readOnly = true;
            inp.value = url;
            inp.setAttribute('aria-label', '공유 링크 주소');
            box.appendChild(inp);
            setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 30);
        }
        box.hidden = false;
    }
    function copyText(t) {
        if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
        return new Promise(function (ok, no) {
            var ta = document.createElement('textarea');
            ta.value = t;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-1000px';
            document.body.appendChild(ta);
            ta.select();
            var done = false;
            try { done = document.execCommand('copy'); } catch (e) {}
            document.body.removeChild(ta);
            if (done) ok(); else no();
        });
    }
    function bindShare(nx) {
        var btn = $('scShareBtn');
        $('scShareLabel').textContent = '이번 달+다음 달(' + NOW + '·' + nx + '월) 링크 복사하기';
        btn.hidden = false;
        btn.addEventListener('click', function () {
            var url = shareUrl(nx);
            var cnt = data.list.filter(function (p) { return p._months.indexOf(NOW) >= 0 || p._months.indexOf(nx) >= 0; }).length;
            var msg = NOW + '월·' + nx + '월 일정(' + cnt + '건)과 상시·수시 사업이 보이는 링크를 복사했습니다. 카카오톡·문자에 붙여 넣어 보내세요.';
            copyText(url).then(function () {
                showShareMsg(msg, url);
            }, function () {
                showShareMsg('자동 복사가 되지 않았습니다. 아래 주소를 길게 눌러(또는 Ctrl+C) 복사해 주세요.', url);
            });
            track('calendar_share_copy', { months: NOW + '-' + nx });
        });

        if (!SHARE) return;
        var names = SHARE.map(function (m) { return m + '월'; }).join('·');
        $('scMonthsTitle').textContent = names + ' 공고 캘린더';
        $('scMonthsLead').hidden = true;
        $('pinned').hidden = true;
        $('scMonthNav').hidden = true;

        var pinnedBtn = $('scPinnedBtn');
        if (pinnedBtn) {
            pinnedBtn.href = '#share-always';
            pinnedBtn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                jumpShareSection(['share-always', 'share-rolling', 'scShareUrgent']);
            });
        }

        var bar = $('scShareBar');
        bar.textContent = '';
        var topRow = el('div', 'sc-share-top');
        topRow.appendChild(el('p', null, names + ' 임박 일정과 상시·수시 사업만 모아 보고 있습니다. 다른 달 일정은 전체 캘린더에서 확인할 수 있습니다.'));
        var a = el('a', 'sc-share-all', '전체 캘린더 보기');
        a.href = location.pathname.split('/').pop() || 'support-calendar.html';
        a.insertBefore(icon('fa-regular fa-calendar'), a.firstChild);
        a.insertBefore(document.createTextNode(' '), a.childNodes[1]);
        topRow.appendChild(a);
        bar.appendChild(topRow);

        var jump = el('div', 'sc-share-jump');
        jump.id = 'scShareJump';
        jump.setAttribute('role', 'navigation');
        jump.setAttribute('aria-label', '임박 일정 빠른 이동');
        jump.addEventListener('click', function (e) {
            var b = e.target.closest('.sc-sj-btn');
            if (!b || b.disabled) return;
            if (b.dataset.month) goMonth(parseInt(b.dataset.month, 10));
            else if (b.dataset.target) jumpToSection(b.dataset.target);
        });
        bar.appendChild(jump);
        bar.hidden = false;
        document.title = names + ' 수출지원사업 일정 | ' + document.title;
    }

    function buildMonthNav() {
        var nav = $('scMonthNav');
        var ul = el('ol', 'sc-mn-list');
        for (var m = 1; m <= 12; m++) {
            var li = el('li');
            var b = el('button', 'sc-mn' + (m === NOW ? ' is-now' : ''));
            b.type = 'button';
            b.dataset.month = m;
            b.appendChild(el('span', 'sc-mn-m', m + '월'));
            b.appendChild(el('span', 'sc-mn-n', '0'));
            if (m === NOW) {
                b.appendChild(el('span', 'sc-mn-now', '이번 달'));
                b.setAttribute('aria-current', 'date');
            }
            li.appendChild(b);
            ul.appendChild(li);
        }
        nav.appendChild(ul);
        nav.addEventListener('click', function (e) {
            var b = e.target.closest('.sc-mn');
            if (b) goMonth(parseInt(b.dataset.month, 10));
        });
    }

    function headerOffset() {
        var off = 0;
        var header = document.querySelector('header');
        if (header && getComputedStyle(header).position === 'fixed') off += header.offsetHeight;
        var bar = $('scFilter');
        if (bar) off += bar.offsetHeight;
        return off + 10;
    }
    function scrollToEl(t, instant) {
        if (!t) return;
        var y = t.getBoundingClientRect().top + window.pageYOffset - headerOffset();
        window.scrollTo({ top: Math.max(0, y), behavior: (instant || reduceMotion()) ? 'auto' : 'smooth' });
    }
    function goMonth(m, instant) {
        var t = $('m-' + m);
        if (!t) return;
        var prevY = window.scrollY;
        // 필터 때문에 숨은 달이면 조건을 풀고 이동한다
        if (t.hidden) { resetAll(); t = $('m-' + m); if (!t || t.hidden) return; }
        // 펼친 필터 칩이 화면을 가리지 않게, 달로 이동할 때는 접는다(고른 조건은 그대로, 버튼에 개수 표시)
        if (!$('scChips').hidden) setChips(false);
        if (!instant && typeof window.pfPushBackReturn === 'function') {
            window.pfPushBackReturn('#m-' + m, prevY);
        } else {
            try { history.replaceState(history.state, '', '#m-' + m); } catch (e) {}
        }
        scrollToEl(t, instant);
        track('calendar_month_jump', { month: m });
    }
    function jumpToSection(id, instant) {
        var t = $(id);
        if (!t) return false;
        var prevY = window.scrollY;
        if (t.hidden) {
            resetAll();
            t = $(id);
            if (!t || t.hidden) return false;
        }
        if (!$('scChips').hidden) setChips(false);
        if (!instant && typeof window.pfPushBackReturn === 'function') {
            window.pfPushBackReturn('#' + id, prevY);
        } else {
            try { history.replaceState(history.state, '', '#' + id); } catch (e) {}
        }
        scrollToEl(t, instant);
        return true;
    }
    function jumpShareSection(ids) {
        for (var i = 0; i < ids.length; i++) {
            var elTarget = $(ids[i]);
            if (elTarget && !elTarget.hidden) return jumpToSection(ids[i]);
        }
        if (state.q || activeCount() > 0) {
            resetAll();
            for (var j = 0; j < ids.length; j++) {
                var retry = $(ids[j]);
                if (retry && !retry.hidden) return jumpToSection(ids[j]);
            }
        }
        return false;
    }

    // ── 그리기 ──
    function render() {
        var list = data.list.filter(match);
        var filtering = !!state.q || activeCount() > 0;

        // 필터 상태 표시
        var n = activeCount();
        $('scFcount').hidden = !n;
        $('scFcount').textContent = n ? String(n) : '';
        $('scReset').hidden = !filtering;

        // 공유 보기: 긴급 사업은 맨 위(#scShareUrgent)에, 해당 달 일정은 월별에, 상시·수시는 아래에 배치한다
        var shareUrgent = [];
        if (SHARE) {
            shareUrgent = list.filter(function (p) { return p.scheduleType === 'urgent'; });
        }
        // 월이 있는 사업은 월별 타임라인에. 긴급 사업은 상단 배너에 나오면 월별에서는 뺀다.
        var monthly = list.filter(function (p) {
            if (SHARE) return p.scheduleType !== 'urgent' && p._months.length && inShare(p);
            return p._months.length && !(p.scheduleType === 'urgent' && p.isPinned !== false);
        });
        // 공유 보기: 해당 달 일정 뒤에 상시, 그 뒤에 수시 사업을 붙인다(긴급·월별에 이미 나온 사업은 제외)
        var shareAlways = [], shareRolling = [];
        if (SHARE) {
            list.forEach(function (p) {
                if (p.scheduleType === 'urgent' || monthly.indexOf(p) >= 0) return;
                if (p.scheduleType === 'always') shareAlways.push(p);
                else if (p.scheduleType === 'rolling') shareRolling.push(p);
            });
        }

        // 공유 보기 상단 긴급 배너(#scShareUrgent)
        var shareUrgentBox = $('scShareUrgent');
        if (shareUrgentBox) {
            shareUrgentBox.textContent = '';
            if (SHARE && shareUrgent.length) {
                shareUrgent.forEach(function (p) {
                    shareUrgentBox.appendChild(buildCard(p, { anchor: 'su-' + p._id }));
                });
                shareUrgentBox.hidden = false;
            } else {
                shareUrgentBox.hidden = true;
            }
        }

        var visibleTotal = SHARE
            ? (shareUrgent.length + monthly.length + shareAlways.length + shareRolling.length)
            : list.length;

        // 전체 결과 0건 안내(PRD 4.3)
        $('scNone').hidden = visibleTotal > 0;
        if (!visibleTotal) {
            // 결과가 없어 페이지가 짧아지면 막대가 화면 밖으로 밀려날 수 있어, 안내가 보이도록 막대로 옮긴다
            setTimeout(function () {
                var bar = $('scFilter');
                var top = parseInt(getComputedStyle(bar).top, 10) || 0;
                var r = bar.getBoundingClientRect();
                if (r.top < top - 1 || r.top > window.innerHeight) {
                    window.scrollTo({ top: Math.max(0, window.pageYOffset + r.top - top), behavior: 'auto' });
                }
            }, 60);
        }
        var shareCountParts = [];
        if (SHARE) {
            if (shareUrgent.length) shareCountParts.push('긴급 ' + shareUrgent.length + '건');
            shareCountParts.push(SHARE.map(function (x) { return x + '월'; }).join('·') + ' 일정 ' + monthly.length + '건');
            shareCountParts.push('상시 ' + shareAlways.length + '건');
            shareCountParts.push('수시 ' + shareRolling.length + '건');
        }
        $('scCount').textContent = (filtering && !SHARE)
            ? '조건에 맞는 사업 ' + list.length + '건 (전체 ' + data.list.length + '건)'
            : (SHARE ? shareCountParts.join(' · ') : '전체 ' + data.list.length + '건');

        // Section A: 긴급 + 상시(고정). 월이 비어 있는 사업도 여기서 보여 줘 빠지지 않게 한다.
        var urgentBox = $('scUrgent');
        urgentBox.textContent = '';
        var pinned = [];
        list.forEach(function (p) {
            if (p.scheduleType === 'urgent') {
                if (p.isPinned !== false || !p._months.length) urgentBox.appendChild(buildCard(p, { anchor: 'u-' + p._id }));
            } else if (p.isPinned === true || !p._months.length) {
                pinned.push(p);
            }
        });
        var pBox = $('scPinned');
        pBox.textContent = '';
        var showAll = filtering || state.pinnedOpen;
        pinned.forEach(function (p, i) {
            if (!showAll && i >= PINNED_LIMIT) return;
            pBox.appendChild(buildCard(p));
        });
        $('scPinnedEmpty').hidden = !!(pinned.length || urgentBox.children.length) || !list.length;
        var more = $('scPinnedMore');
        if (!filtering && pinned.length > PINNED_LIMIT) {
            more.hidden = false;
            more.setAttribute('aria-expanded', state.pinnedOpen ? 'true' : 'false');
            more.textContent = state.pinnedOpen ? '접기' : '상시·수시 사업 전체 보기 (' + pinned.length + '개 중 ' + PINNED_LIMIT + '개 표시 중)';
        } else {
            more.hidden = true;
        }

        // Section C: 1~12월
        var box = $('scMonths');
        box.textContent = '';
        var guides = data.monthGuides || {};
        var tasksMap = data.monthTasks || {};
        var monthCounts = {};
        for (var m = 1; m <= 12; m++) {
            var items = monthly.filter(function (p) {
                return p._months.indexOf(m) >= 0 && anyIn(state.sel.year, [yearFor(p, m)]);
            });
            monthCounts[m] = items.length;
            if (SHARE && items.length > 1) {
                // 공유 보기(임박 알림)에서는 해당 달 마감일이 명시된 임박 사업을 앞으로 올린다(나머지 순서 유지)
                items = items.map(function (p, idx) { return { p: p, i: idx, dl: deadlineFor(p, m) }; })
                    .sort(function (a, b) {
                        var ad = a.dl ? a.dl.days : 9999;
                        var bd = b.dl ? b.dl.days : 9999;
                        return ad !== bd ? ad - bd : a.i - b.i;
                    })
                    .map(function (x) { return x.p; });
            }
            var nb = document.querySelector('.sc-mn[data-month="' + m + '"]');
            if (nb) {
                nb.querySelector('.sc-mn-n').textContent = String(items.length);
                nb.classList.toggle('is-zero', !items.length);
                // 조건으로 0건이 된 달은 숨기므로 바로가기도 누를 수 없게 한다
                nb.disabled = filtering && !items.length;
                nb.setAttribute('aria-label', m + '월, ' + items.length + '건' + (m === NOW ? ', 이번 달' : ''));
            }
            var sec = el('section', 'sc-month' + (m === NOW ? ' is-now' : '') + (!items.length ? ' is-empty' : ''));
            sec.id = 'm-' + m;
            sec.setAttribute('tabindex', '-1');
            var h = el('h4', 'sc-month-title');
            h.appendChild(el('span', 'sc-month-num', m + '월'));
            if (m === NOW) h.appendChild(el('span', 'sc-month-now', '이번 달'));
            else if (m === nextMonth(NOW)) h.appendChild(el('span', 'sc-month-next', '다음 달'));
            h.appendChild(el('span', 'sc-month-cnt', items.length + '건'));
            sec.appendChild(h);
            var guideTxt = guides[m] || guides[String(m)] || '';
            var mTasks = arr(tasksMap[m] || tasksMap[String(m)]);
            if (guideTxt || mTasks.length) {
                var gWrap = el('div', 'sc-guide');
                if (guideTxt) {
                    var gp = el('p', 'sc-guide-lead');
                    var gk = el('strong', null);
                    gk.appendChild(icon('fa-solid fa-compass'));
                    gk.appendChild(document.createTextNode(' 컨설턴트 액션 가이드 '));
                    gp.appendChild(gk);
                    gp.appendChild(document.createTextNode(guideTxt));
                    gWrap.appendChild(gp);
                }
                if (mTasks.length) {
                    var tul = el('ul', 'sc-guide-tasks');
                    mTasks.forEach(function (t) { tul.appendChild(el('li', null, t)); });
                    gWrap.appendChild(tul);
                }
                sec.appendChild(gWrap);
            }
            if (items.length) {
                var byYear = {};
                items.forEach(function (p) {
                    var yk = yearFor(p, m);
                    if (!byYear[yk]) byYear[yk] = [];
                    byYear[yk].push(p);
                });
                sortYears(Object.keys(byYear)).forEach(function (yk) {
                    var grp = el('div', 'sc-year-group');
                    grp.dataset.year = yk;
                    var yh = el('h5', 'sc-year-head');
                    var yCls = yk === 'annual' ? 'is-annual'
                        : (parseInt(yk, 10) > NOW_YEAR ? 'is-next' : (parseInt(yk, 10) === NOW_YEAR ? 'is-cur' : 'is-past'));
                    yh.appendChild(el('span', 'sc-year-pill ' + yCls, yearHeading(yk, m)));
                    yh.appendChild(el('span', 'sc-year-cnt', byYear[yk].length + '건'));
                    grp.appendChild(yh);
                    var grid = el('div', 'sc-grid');
                    byYear[yk].forEach(function (p) { grid.appendChild(buildCard(p, { now: m === NOW, month: m })); });
                    grp.appendChild(grid);
                    sec.appendChild(grp);
                });
            } else {
                sec.appendChild(el('p', 'sc-empty', mTasks.length
                    ? '이 달에 새로 열리는 정기 공고는 없습니다. 위의 월별 실무 체크포인트와 상시·수시 사업을 함께 점검하세요.'
                    : '이 달에 새로 열리는 정기 공고는 없습니다. 위의 상시·수시 사업과 이미 선정된 사업의 협약·집행 일정을 점검하세요.'));
            }
            // 검색·필터 결과가 0건인 달은 숨긴다(PRD 4.3). 조건 없이 볼 때는 빈 달도 액션 가이드와 함께 보여 준다.
            if (filtering && !items.length) sec.hidden = true;
            if (SHARE && SHARE.indexOf(m) < 0) sec.hidden = true;
            box.appendChild(sec);
        }
        // 공유 보기(예: 12월·1월)는 해가 바뀌어도 고른 순서대로 보이게 다시 놓는다
        if (SHARE) SHARE.forEach(function (x) { var sx = $('m-' + x); if (sx) box.appendChild(sx); });
        if (SHARE) {
            renderShareExtra(shareAlways, shareRolling, filtering);
            renderShareJump(shareUrgent, monthCounts, shareAlways, shareRolling, filtering);
        }
        if (filtering && visibleTotal && !monthly.length) {
            var emptyMonthlyMsg = '조건에 맞는 월별 정기 사업은 없습니다. 위의 상시·긴급 사업을 확인하세요.';
            if (SHARE) {
                var shareNames = SHARE.map(function (x) { return x + '월'; }).join('·');
                var hasExtra = shareAlways.length || shareRolling.length;
                if (shareUrgent.length && hasExtra) emptyMonthlyMsg = '조건에 맞는 ' + shareNames + ' 일정은 없습니다. 위의 긴급 사업과 아래의 상시·수시 사업을 확인하세요.';
                else if (shareUrgent.length) emptyMonthlyMsg = '조건에 맞는 ' + shareNames + ' 일정은 없습니다. 위의 긴급 사업을 확인하세요.';
                else emptyMonthlyMsg = '조건에 맞는 ' + shareNames + ' 일정은 없습니다. 아래의 상시·수시 사업을 확인하세요.';
            }
            box.appendChild(el('p', 'sc-empty', emptyMonthlyMsg));
        }
    }

    function renderShareJump(urgent, monthCounts, always, rolling, filtering) {
        var jump = $('scShareJump');
        if (!jump) return;
        jump.textContent = '';
        var hasAnyUrgent = data.list.some(function (p) { return p.scheduleType === 'urgent'; });
        function addBtn(label, cnt, opts) {
            var b = el('button', 'sc-sj-btn' + (opts.cls ? ' ' + opts.cls : '') + (!cnt ? ' is-zero' : ''));
            b.type = 'button';
            if (opts.month) b.dataset.month = String(opts.month);
            if (opts.target) b.dataset.target = opts.target;
            b.disabled = (filtering && !cnt) || (opts.target === 'scShareUrgent' && !cnt);
            b.appendChild(el('span', 'sc-sj-label', label));
            b.appendChild(el('span', 'sc-sj-cnt', String(cnt)));
            b.setAttribute('aria-label', label + ' ' + cnt + '건으로 이동');
            jump.appendChild(b);
        }
        if (hasAnyUrgent && (!filtering || urgent.length)) {
            addBtn('⚠ 긴급', urgent.length, { target: 'scShareUrgent', cls: 'is-urgent' });
        }
        SHARE.forEach(function (m) {
            addBtn(m + '월', monthCounts[m] || 0, { month: m, cls: m === NOW ? 'is-now' : '' });
        });
        addBtn('상시', always.length, { target: 'share-always' });
        addBtn('수시', rolling.length, { target: 'share-rolling' });
    }

    function renderShareExtra(always, rolling, filtering) {
        var wrap = $('scShareExtra');
        wrap.textContent = '';
        [
            { id: 'share-always', title: '상시 사업', lead: '연중 언제든 신청할 수 있는 사업입니다.', items: always },
            { id: 'share-rolling', title: '수시 사업', lead: '공고가 수시로 나오거나 예산 소진 때까지 받는 사업입니다.', items: rolling }
        ].forEach(function (g) {
            if (filtering && !g.items.length) return;
            var sec = el('section', 'sc-month sc-share-sec' + (!g.items.length ? ' is-empty' : ''));
            sec.id = g.id;
            sec.setAttribute('tabindex', '-1');
            var h = el('h4', 'sc-month-title');
            h.appendChild(el('span', 'sc-month-num', g.title));
            h.appendChild(el('span', 'sc-month-cnt', g.items.length + '건'));
            sec.appendChild(h);
            sec.appendChild(el('p', 'sc-share-lead', g.lead));
            if (g.items.length) {
                var grid = el('div', 'sc-grid');
                g.items.forEach(function (p) {
                    grid.appendChild(buildCard(p, {}));
                });
                sec.appendChild(grid);
            } else {
                sec.appendChild(el('p', 'sc-empty', '해당 사업이 없습니다.'));
            }
            wrap.appendChild(sec);
        });
        wrap.hidden = !wrap.children.length;
    }

    // GA: 신청처·상담·전화 클릭 (사업 id·종류만)
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[data-sc]');
        if (!a) return;
        var card = a.closest('.sc-card');
        track('calendar_link_click', { link_type: a.getAttribute('data-sc'), program_id: card ? card.dataset.pid : '' });
    });

    load();
})();
