// 모집 공고 (recruit.html): data/recruit-notices.json(매일 자동 갱신)을 읽어 로그인 없이 조회·필터링한다.
// 관심 공고(★)와 열람 기록은 브라우저 localStorage 에만 저장된다.
(function () {
    'use strict';

    var DATA_URL = 'data/recruit-notices.json';
    var PAGE_SIZE = 20;
    var URGENT_DAYS = 7;
    var BM_KEY = 'ls_recruit_bookmarks_v1';
    var READ_KEY = 'ls_recruit_read_v1';

    var $ = function (id) { return document.getElementById(id); };
    if (!$('rcListBody')) return;

    var allItems = [];
    var institutions = [];
    var sourcesMeta = [];
    var todayStr = todayKst();
    var briefType = '위원·전문가';
    var selectedCalDate = '';

    var state = {
        status: 'all',
        q: '',
        role: '',
        field: '',
        agencyGroup: '',
        region: '',
        applicant: '',
        sort: 'recommend',
        onlyBookmarked: false,
        onlyUnread: false,
        onlyExport: false,
        shown: PAGE_SIZE
    };

    var bookmarks = loadSet(BM_KEY);
    var readSet = loadSet(READ_KEY);

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    function todayKst() {
        return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    }

    function addDays(ymd, delta) {
        var t = Date.parse(ymd + 'T00:00:00Z') + delta * 86400000;
        return new Date(t).toISOString().slice(0, 10);
    }

    function dayDiff(a, b) {
        return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
    }

    function loadSet(key) {
        try {
            var arr = JSON.parse(localStorage.getItem(key) || '[]');
            var m = {};
            if (Array.isArray(arr)) arr.forEach(function (x) { m[x] = true; });
            return m;
        } catch (e) { return {}; }
    }

    function saveSet(key, map) {
        try { localStorage.setItem(key, JSON.stringify(Object.keys(map))); } catch (e) {}
    }

    function statusLabel(st, dday) {
        if (st === 'urgent') return dday === 0 ? '오늘 마감' : (dday > 0 ? '마감임박 D-' + dday : '마감임박');
        if (st === 'open') return '접수중';
        if (st === 'upcoming') return '접수예정';
        if (st === 'rolling') return '상시';
        if (st === 'closed') return '마감';
        return '일정 미확인';
    }

    // 화면 시점(오늘 KST) 기준으로 상태·D-day 재계산
    function prepare(rawItems) {
        return (rawItems || []).filter(function (it) { return it && it.title; }).map(function (it) {
            var copy = {};
            for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) copy[k] = it[k];
            var d = copy.deadline ? dayDiff(todayStr, copy.deadline) : null;
            copy.dday = d;
            if (copy.deadline) {
                if (d < 0) copy.status = 'closed';
                else if (copy.startDate && copy.startDate > todayStr) copy.status = 'upcoming';
                else if (d <= URGENT_DAYS) copy.status = 'urgent';
                else copy.status = 'open';
            }
            copy.roles = Array.isArray(copy.roles) ? copy.roles : [];
            copy.fields = Array.isArray(copy.fields) && copy.fields.length ? copy.fields : ['기타'];
            return copy;
        });
    }

    function isActiveStatus(st) {
        return st !== 'closed';
    }

    // ---- 1. 브리핑 대시보드 ----
    var BRIEF_TYPES = ['위원·전문가', '수행기관 등록', '용역 입찰', '지원사업·모집', '전체'];

    function renderBriefing() {
        var active = allItems.filter(function (it) { return isActiveStatus(it.status); });
        var tabsBox = $('rcBriefTabs');
        tabsBox.textContent = '';

        // 현재 선택된 탭에 항목이 없으면 항목이 있는 첫 탭으로 자동 이동
        var hasInCur = briefType === '전체' || active.some(function (it) { return it.noticeType === briefType; });
        if (!hasInCur) {
            for (var i = 0; i < BRIEF_TYPES.length; i++) {
                var cand = BRIEF_TYPES[i];
                if (cand === '전체' || active.some(function (it) { return it.noticeType === cand; })) {
                    briefType = cand;
                    break;
                }
            }
        }

        BRIEF_TYPES.forEach(function (tp) {
            var cnt = tp === '전체' ? active.length : active.filter(function (it) { return it.noticeType === tp; }).length;
            var btn = el('button', 'rc-type-tab' + (briefType === tp ? ' is-active' : ''), tp);
            btn.type = 'button';
            btn.appendChild(el('span', 'n', String(cnt)));
            btn.addEventListener('click', function () {
                briefType = tp;
                renderBriefing();
            });
            tabsBox.appendChild(btn);
        });

        var rows = (briefType === '전체' ? active : active.filter(function (it) { return it.noticeType === briefType; })).slice(0, 6);
        var ul = $('rcBriefList');
        ul.textContent = '';
        if (!rows.length) {
            ul.appendChild(el('li', 'nt-state', '해당 분류의 접수 가능 공고가 없습니다.'));
        } else {
            rows.forEach(function (it) {
                var li = el('li', 'rc-brief-item');
                var left = el('div');
                var h = el('p', 'rc-brief-title');
                if (it.isNew) { h.appendChild(el('span', 'rc-tag is-new', 'NEW')); h.appendChild(document.createTextNode(' ')); }
                var a = el('a', '', it.title);
                if (/^https?:\/\//i.test(it.url || '')) { a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
                a.addEventListener('click', function () { markRead(it.id); });
                h.appendChild(a);
                left.appendChild(h);

                var meta = el('div', 'rc-brief-meta');
                meta.appendChild(el('span', '', it.agency));
                if (it.region && it.region !== '전국') meta.appendChild(el('span', 'rc-tag is-region', it.region));
                if (it.roles.length) meta.appendChild(el('span', '', it.roles.slice(0, 2).join(', ')));
                if (it.applicantType === '개인 지원 가능') meta.appendChild(el('span', 'rc-tag is-person', '개인 지원 가능'));
                left.appendChild(meta);
                li.appendChild(left);

                var right = el('div', 'rc-brief-right');
                right.appendChild(el('div', 'rc-st ' + it.status, statusLabel(it.status, it.dday)));
                right.appendChild(el('div', 'rc-date', it.deadline ? it.deadline.replace(/-/g, '.') : (it.registeredAt ? it.registeredAt.replace(/-/g, '.') : '-')));
                li.appendChild(right);
                ul.appendChild(li);
            });
        }

        var moreBtn = $('rcBriefMoreBtn');
        moreBtn.textContent = (briefType === '전체' ? '전체 공고' : briefType + ' 공고') + ' 전체 보기 →';
        moreBtn.onclick = function () {
            resetFilters(false);
            if (briefType === '위원·전문가') {
                // 공고 찾기 영역으로 스크롤
            } else if (briefType === '수행기관 등록') {
                state.role = '수행기관';
            } else if (briefType === '용역 입찰') {
                state.role = '용역입찰';
            }
            syncFilterControls();
            renderFinder();
            $('rcFinder').scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
    }

    // ---- 2. 우측 2주 마감 캘린더 + 분야별 현황 ----
    function renderCalendar() {
        var box = $('rcCalGrid');
        box.textContent = '';
        var dows = ['일', '월', '화', '수', '목', '금', '토'];
        dows.forEach(function (d, idx) {
            box.appendChild(el('div', 'rc-cal-dow' + (idx === 0 ? ' sun' : idx === 6 ? ' sat' : ''), d));
        });

        var byDate = {};
        allItems.forEach(function (it) {
            if (!it.deadline || it.status === 'closed') return;
            if (!byDate[it.deadline]) byDate[it.deadline] = [];
            byDate[it.deadline].push(it);
        });

        // 오늘이 속한 주의 일요일부터 14일 표시
        var todayObj = new Date(todayStr + 'T00:00:00Z');
        var startDay = addDays(todayStr, -todayObj.getUTCDay());
        var firstWithItems = '';

        for (var i = 0; i < 14; i++) {
            var ymd = addDays(startDay, i);
            var cnt = (byDate[ymd] || []).length;
            if (!firstWithItems && cnt > 0 && ymd >= todayStr) firstWithItems = ymd;
            var btn = el('button', 'rc-cal-cell' + (ymd === todayStr ? ' is-today' : '') + (ymd === selectedCalDate ? ' is-sel' : ''));
            btn.type = 'button';
            btn.appendChild(el('span', 'd', String(Number(ymd.slice(8, 10)))));
            btn.appendChild(el('span', 'cnt', cnt ? cnt + '건' : ''));
            (function (dateKey) {
                btn.addEventListener('click', function () {
                    selectedCalDate = (selectedCalDate === dateKey) ? '' : dateKey;
                    renderCalendar();
                });
            })(ymd);
            box.appendChild(btn);
        }

        var showDate = selectedCalDate || firstWithItems || todayStr;
        var list = byDate[showDate] || [];
        var det = $('rcCalDetail');
        det.textContent = '';
        var head = el('div', '', showDate.replace(/-/g, '.') + ' 마감 (' + list.length + '건)');
        head.style.fontWeight = '700';
        det.appendChild(head);
        if (!list.length) {
            det.appendChild(el('p', 'muted', '선택한 날짜에 마감되는 공고가 없습니다.'));
        } else {
            var ul = el('ul');
            list.slice(0, 4).forEach(function (it) {
                var li = el('li');
                var a = el('a', '', it.title);
                if (/^https?:\/\//i.test(it.url || '')) { a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
                li.appendChild(a);
                li.appendChild(el('div', 'rc-date', it.agency));
                ul.appendChild(li);
            });
            det.appendChild(ul);
        }
    }

    function renderFieldBars() {
        var box = $('rcFieldBars');
        box.textContent = '';
        var active = allItems.filter(function (it) { return isActiveStatus(it.status); });
        var counts = {};
        active.forEach(function (it) {
            it.fields.forEach(function (f) { counts[f] = (counts[f] || 0) + 1; });
        });
        var order = ['수출·무역', '소상공인', '정책자금·보증', '창업·사업화', '마케팅·판로', '디지털·AI', '전략·경영', '기타'];
        var rows = order.map(function (f) { return { name: f, count: counts[f] || 0 }; }).filter(function (x) { return x.count > 0; });
        rows.sort(function (a, b) {
            if (a.name === '수출·무역') return -1;
            if (b.name === '수출·무역') return 1;
            return b.count - a.count;
        });
        var max = rows.reduce(function (m, x) { return Math.max(m, x.count); }, 1);
        rows.forEach(function (r) {
            var btn = el('button', 'rc-bar-btn');
            btn.type = 'button';
            btn.appendChild(el('span', 'rc-bar-lbl', r.name));
            var tr = el('span', 'rc-bar-track');
            var fill = el('span', 'rc-bar-fill' + (r.name === '수출·무역' ? ' is-export' : ''));
            fill.style.width = Math.max(6, Math.round((r.count / max) * 100)) + '%';
            tr.appendChild(fill);
            btn.appendChild(tr);
            btn.appendChild(el('span', 'rc-bar-cnt', r.count + '건'));
            btn.addEventListener('click', function () {
                state.field = r.name;
                state.status = 'all';
                state.shown = PAGE_SIZE;
                syncFilterControls();
                renderFinder();
                $('rcFinder').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            box.appendChild(btn);
        });
    }

    // ---- 3. 공고 찾기 (상태 탭 + 다중 필터 + 테이블) ----
    var STATUS_TABS = [
        { id: 'all', label: '전체' },
        { id: 'open', label: '접수중' },
        { id: 'urgent', label: '마감임박' },
        { id: 'upcoming', label: '접수예정' },
        { id: 'rolling', label: '상시' },
        { id: 'unknown', label: '일정 미확인' },
        { id: 'closed', label: '마감' }
    ];

    function matchesFilters(it, ignoreStatus) {
        if (!ignoreStatus && state.status !== 'all') {
            if (state.status === 'open') {
                if (it.status !== 'open' && it.status !== 'urgent') return false;
            } else if (it.status !== state.status) {
                return false;
            }
        }
        if (state.onlyBookmarked && !bookmarks[it.id]) return false;
        if (state.onlyUnread && readSet[it.id]) return false;
        if (state.onlyExport && !it.isExportFocus) return false;
        if (state.role && it.roles.indexOf(state.role) < 0) return false;
        if (state.field && it.fields.indexOf(state.field) < 0) return false;
        if (state.agencyGroup && it.agencyGroup !== state.agencyGroup) return false;
        if (state.region && it.region !== state.region) return false;
        if (state.applicant && it.applicantType !== state.applicant) return false;
        if (state.q) {
            var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
            var hay = (it.title + ' ' + it.agency + ' ' + it.source + ' ' + it.roles.join(' ') + ' ' + it.fields.join(' ') + ' ' + it.region).toLowerCase();
            for (var i = 0; i < terms.length; i++) {
                if (hay.indexOf(terms[i]) < 0) return false;
            }
        }
        return true;
    }

    function sortRows(rows) {
        var arr = rows.slice();
        var rank = { urgent: 0, open: 1, upcoming: 2, rolling: 3, unknown: 4, closed: 5 };
        arr.sort(function (a, b) {
            if (state.sort === 'latest') {
                var ra = a.registeredAt || '0000-00-00';
                var rb = b.registeredAt || '0000-00-00';
                if (ra !== rb) return ra < rb ? 1 : -1;
            } else if (state.sort === 'deadline') {
                var da = a.deadline || '9999-99-99';
                var db = b.deadline || '9999-99-99';
                if (da !== db) return da < db ? -1 : 1;
            }
            var sa = rank[a.status] != null ? rank[a.status] : 4;
            var sb = rank[b.status] != null ? rank[b.status] : 4;
            if (sa !== sb) return sa - sb;
            if (a.isExportFocus !== b.isExportFocus) return a.isExportFocus ? -1 : 1;
            var d1 = a.deadline || '9999-99-99';
            var d2 = b.deadline || '9999-99-99';
            if (d1 !== d2) return d1 < d2 ? -1 : 1;
            return (b.registeredAt || '').localeCompare(a.registeredAt || '');
        });
        return arr;
    }

    function markRead(id) {
        readSet[id] = true;
        saveSet(READ_KEY, readSet);
    }

    function toggleBookmark(id) {
        if (bookmarks[id]) delete bookmarks[id];
        else bookmarks[id] = true;
        saveSet(BM_KEY, bookmarks);
        updateBookmarkCount();
        renderFinder();
    }

    function updateBookmarkCount() {
        var cnt = Object.keys(bookmarks).filter(function (id) {
            return allItems.some(function (it) { return it.id === id; });
        }).length;
        $('rcBmToggle').textContent = '★ 관심 공고 (' + cnt + ')';
    }

    function renderFinder() {
        // 상태 탭 카운트 (현재 기타 필터 반영)
        var base = allItems.filter(function (it) { return matchesFilters(it, true); });
        var stBox = $('rcStatusTabs');
        stBox.textContent = '';
        STATUS_TABS.forEach(function (t) {
            var cnt = t.id === 'all' ? base.length
                : t.id === 'open' ? base.filter(function (x) { return x.status === 'open' || x.status === 'urgent'; }).length
                : base.filter(function (x) { return x.status === t.id; }).length;
            var btn = el('button', 'rc-status-tab' + (state.status === t.id ? ' is-active' : ''), t.label);
            btn.type = 'button';
            btn.appendChild(el('span', 'n', String(cnt)));
            btn.addEventListener('click', function () {
                state.status = t.id;
                state.shown = PAGE_SIZE;
                renderFinder();
            });
            stBox.appendChild(btn);
        });

        var rows = sortRows(allItems.filter(function (it) { return matchesFilters(it, false); }));
        $('rcTotalCount').textContent = '총 ' + rows.length + '개의 공고';

        var tbody = $('rcListBody');
        tbody.textContent = '';
        if (!rows.length) {
            var tr = el('tr');
            var td = el('td', 'nt-state', '선택한 조건에 맞는 공고가 없습니다. 필터를 초기화해 보세요.');
            td.colSpan = 7;
            tr.appendChild(td);
            tbody.appendChild(tr);
            $('rcMoreBtn').hidden = true;
            return;
        }

        rows.slice(0, state.shown).forEach(function (it) {
            var tr = el('tr', readSet[it.id] ? 'is-read' : '');

            // 1. 공고명 / 기관
            var td1 = el('td');
            var h = el('p', 'rc-row-title');
            if (it.isNew) { h.appendChild(el('span', 'rc-tag is-new', 'NEW')); h.appendChild(document.createTextNode(' ')); }
            var a = el('a', '', it.title);
            if (/^https?:\/\//i.test(it.url || '')) { a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
            a.addEventListener('click', function () { markRead(it.id); tr.classList.add('is-read'); });
            h.appendChild(a);
            td1.appendChild(h);

            var sub = el('div', 'rc-row-sub');
            sub.appendChild(el('span', '', it.agency));
            if (it.region && it.region !== '전국') sub.appendChild(el('span', 'rc-tag is-region', it.region));
            sub.appendChild(el('span', '', '· ' + it.source));
            if (it.applicantType === '개인 지원 가능') sub.appendChild(el('span', 'rc-tag is-person', '개인 지원 가능'));
            td1.appendChild(sub);
            tr.appendChild(td1);

            // 2. 분야
            var td2 = el('td', 'rc-td-inline');
            it.fields.slice(0, 2).forEach(function (f, idx) {
                if (idx) td2.appendChild(document.createTextNode(' '));
                td2.appendChild(el('span', 'rc-tag' + (f === '수출·무역' ? ' is-export' : ''), f));
            });
            tr.appendChild(td2);

            // 3. 역할 / 유형
            var td3 = el('td', 'rc-td-inline');
            var roleText = it.roles.length ? it.roles.slice(0, 2).join(', ') : it.noticeType;
            td3.appendChild(el('span', 'rc-date', roleText));
            tr.appendChild(td3);

            // 4. 상태
            var td4 = el('td', 'rc-td-inline');
            td4.appendChild(el('span', 'rc-st ' + it.status, statusLabel(it.status, it.dday)));
            tr.appendChild(td4);

            // 5. 등록일
            var td5 = el('td', 'rc-td-inline');
            td5.appendChild(el('span', 'rc-date', it.registeredAt ? it.registeredAt.replace(/-/g, '.') : '-'));
            tr.appendChild(td5);

            // 6. 마감일
            var td6 = el('td', 'rc-td-inline');
            td6.appendChild(el('span', 'rc-date', it.deadline ? it.deadline.replace(/-/g, '.') : '-'));
            tr.appendChild(td6);

            // 7. 관심 공고 ★
            var td7 = el('td', 'rc-td-bm');
            var bm = el('button', 'rc-bm-btn' + (bookmarks[it.id] ? ' is-on' : ''), bookmarks[it.id] ? '★' : '☆');
            bm.type = 'button';
            bm.title = bookmarks[it.id] ? '관심 공고 해제' : '관심 공고 저장 (브라우저 저장)';
            bm.setAttribute('aria-label', bm.title);
            bm.addEventListener('click', function () { toggleBookmark(it.id); });
            td7.appendChild(bm);
            tr.appendChild(td7);

            tbody.appendChild(tr);
        });

        var more = $('rcMoreBtn');
        more.hidden = !(rows.length > state.shown);
        if (!more.hidden) more.textContent = '더 보기 (' + Math.min(state.shown, rows.length) + ' / ' + rows.length + ')';
    }

    // ---- 4. 주요 기관 · 전국 지역신용보증재단 바로가기 디렉토리 ----
    function renderInstitutions() {
        var box = $('rcInstGroups');
        box.textContent = '';
        var groups = [
            { title: '수출 · 무역 핵심 기관', filter: function (x) { return x.group === '수출·무역'; } },
            { title: '공공기관 · 소상공인 · 보증 · 통합포털', filter: function (x) { return ['공공기관', '소상공인', '정책자금·보증', '지역진흥원', '통합포털'].indexOf(x.group) >= 0; } },
            { title: '신용보증재단중앙회 및 전국 지역신용보증재단 (17곳)', filter: function (x) { return x.group === '지역신보'; } }
        ];
        groups.forEach(function (g) {
            var items = institutions.filter(g.filter);
            if (!items.length) return;
            var sec = el('div');
            sec.appendChild(el('p', 'rc-inst-group-title', g.title));
            var chips = el('div', 'rc-inst-chips');
            items.forEach(function (inst) {
                var a = el('a', 'rc-inst-chip', inst.name + ' ↗');
                a.href = inst.url;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                chips.appendChild(a);
            });
            sec.appendChild(chips);
            box.appendChild(sec);
        });
    }

    function renderSourcesFooter(meta) {
        var activeSrc = (sourcesMeta || []).filter(function (s) { return s.status === 'ok'; })
            .map(function (s) { return s.name + ' ' + s.count + '건'; });
        var txt = '자동 갱신 출처: ' + (activeSrc.length ? activeSrc.join(' · ') : '기관 게시판');
        if (meta && meta.updatedAt) txt += ' | 최근 갱신 ' + String(meta.updatedAt).slice(0, 16).replace('T', ' ') + ' (KST)';
        $('rcSourcesFoot').textContent = txt;
        if (meta && meta.updatedAt) {
            $('rcUpdated').textContent = '최근 갱신: ' + String(meta.updatedAt).slice(0, 16).replace('T', ' ') + ' KST · 총 ' + allItems.length + '건';
        }
    }

    function syncFilterControls() {
        $('rcSearch').value = state.q;
        $('rcRole').value = state.role;
        $('rcField').value = state.field;
        $('rcAgencyGroup').value = state.agencyGroup;
        $('rcRegion').value = state.region;
        $('rcApplicant').value = state.applicant;
        $('rcSort').value = state.sort;
        $('rcBmToggle').classList.toggle('is-on', state.onlyBookmarked);
        $('rcUnreadToggle').classList.toggle('is-on', state.onlyUnread);
        $('rcExportToggle').classList.toggle('is-on', state.onlyExport);
    }

    function resetFilters(rerender) {
        state.status = 'all';
        state.q = '';
        state.role = '';
        state.field = '';
        state.agencyGroup = '';
        state.region = '';
        state.applicant = '';
        state.sort = 'recommend';
        state.onlyBookmarked = false;
        state.onlyUnread = false;
        state.onlyExport = false;
        state.shown = PAGE_SIZE;
        syncFilterControls();
        if (rerender !== false) renderFinder();
    }

    function wireEvents() {
        $('rcSearch').addEventListener('input', function () { state.q = $('rcSearch').value.trim(); state.shown = PAGE_SIZE; renderFinder(); });
        $('rcRole').addEventListener('change', function () { state.role = $('rcRole').value; state.shown = PAGE_SIZE; renderFinder(); });
        $('rcField').addEventListener('change', function () { state.field = $('rcField').value; state.shown = PAGE_SIZE; renderFinder(); });
        $('rcAgencyGroup').addEventListener('change', function () { state.agencyGroup = $('rcAgencyGroup').value; state.shown = PAGE_SIZE; renderFinder(); });
        $('rcRegion').addEventListener('change', function () { state.region = $('rcRegion').value; state.shown = PAGE_SIZE; renderFinder(); });
        $('rcApplicant').addEventListener('change', function () { state.applicant = $('rcApplicant').value; state.shown = PAGE_SIZE; renderFinder(); });
        $('rcSort').addEventListener('change', function () { state.sort = $('rcSort').value; renderFinder(); });
        $('rcBmToggle').addEventListener('click', function () { state.onlyBookmarked = !state.onlyBookmarked; state.shown = PAGE_SIZE; syncFilterControls(); renderFinder(); });
        $('rcUnreadToggle').addEventListener('click', function () { state.onlyUnread = !state.onlyUnread; state.shown = PAGE_SIZE; syncFilterControls(); renderFinder(); });
        $('rcExportToggle').addEventListener('click', function () { state.onlyExport = !state.onlyExport; state.shown = PAGE_SIZE; syncFilterControls(); renderFinder(); });
        $('rcResetBtn').addEventListener('click', function () { resetFilters(true); });
        $('rcMoreBtn').addEventListener('click', function () { state.shown += PAGE_SIZE; renderFinder(); });
    }

    wireEvents();

    fetch(DATA_URL + '?t=' + Math.floor(Date.now() / 600000), { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
            allItems = prepare(data.items || []);
            institutions = data.institutions || [];
            sourcesMeta = data.sources || [];
            updateBookmarkCount();
            renderBriefing();
            renderCalendar();
            renderFieldBars();
            renderFinder();
            renderInstitutions();
            renderSourcesFooter(data);
        })
        .catch(function () {
            $('rcListBody').textContent = '';
            var tr = el('tr');
            var td = el('td', 'nt-state', '모집 공고를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.');
            td.colSpan = 7;
            tr.appendChild(td);
            $('rcListBody').appendChild(tr);
        });
})();
