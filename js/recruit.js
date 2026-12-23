// 리틀스타 모집 공고 보드 (recruit.html): data/recruit-notices.json(매일 자동 갱신)을 읽어
// KPI 프리셋 · 마감 타임라인 리본 · 좌측 칩 필터 · 2열 카드 보드 · 기관 허브로 렌더링한다.
// 스크랩(★)과 열람 표시는 로그인 없이 브라우저 localStorage 에만 저장된다.
(function () {
    'use strict';

    var DATA_URL = 'data/recruit-notices.json';
    var PAGE_SIZE = 20;
    var URGENT_DAYS = 7;
    var BM_KEY = 'ls_recruit_bookmarks_v1';
    var READ_KEY = 'ls_recruit_read_v1';

    var $ = function (id) { return document.getElementById(id); };
    if (!$('rcCardGrid')) return;

    var allItems = [];
    var institutions = [];
    var sourcesMeta = [];
    var todayStr = todayKst();
    var hubTab = 'export';

    var ROLES = ['지원사업', '컨설턴트', '전문위원', '자문위원', '평가위원', '멘토', '강사·교육', '수행기관', '용역입찰'];
    var FIELDS = ['수출·무역', '소상공인', '정책자금·보증', '창업·사업화', '마케팅·판로', '디지털·AI', '전략·경영', '기타'];
    var STATUSES = [
        { id: 'open', label: '접수중' },
        { id: 'urgent', label: '마감임박' },
        { id: 'upcoming', label: '접수예정' },
        { id: 'rolling', label: '상시' },
        { id: 'unknown', label: '일정 미확인' },
        { id: 'closed', label: '마감' }
    ];

    var state = {
        preset: 'export',  // '', 'export', 'expert', 'urgent', 'scrap' (초기 진입 시 지원사업(수출분야) 기본 선택)
        deadlineDate: '',  // 타임라인 날짜 필터 YYYY-MM-DD
        q: '',
        role: '',
        field: '',
        status: '',
        agencyGroup: '',
        region: '',
        onlyUnread: false,
        onlyPerson: false,
        sort: 'recommend',
        shown: PAGE_SIZE
    };

    var bookmarks = loadSet(BM_KEY);
    var readSet = loadSet(READ_KEY);
    var hitCardId = '';

    function cardId(id) {
        return String(id || '').replace(/[^A-Za-z0-9_-]/g, '');
    }

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    function todayKst() {
        return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    }

    function dayDiff(a, b) {
        return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
    }

    function dowKo(ymd) {
        var names = ['일', '월', '화', '수', '목', '금', '토'];
        return names[new Date(ymd + 'T00:00:00Z').getUTCDay()];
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
        if (st === 'urgent') return dday === 0 ? '오늘 마감' : (dday > 0 ? 'D-' + dday + ' 임박' : '마감임박');
        if (st === 'open') return dday != null && dday >= 0 ? '접수중 · D-' + dday : '접수중';
        if (st === 'upcoming') return '접수예정';
        if (st === 'rolling') return '상시모집';
        if (st === 'closed') return '접수마감';
        return '일정 미확인';
    }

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
        }).filter(function (it) {
            // 일정 미확인 공고는 최초 공고일(registeredAt)로부터 3주(21일) 초과 시 제외
            if (it.status === 'unknown' && it.registeredAt && dayDiff(it.registeredAt, todayStr) > 21) {
                return false;
            }
            return true;
        });
    }

    function isExpertItem(it) {
        return it.noticeType === '위원·전문가' || it.roles.some(function (r) {
            return ['컨설턴트', '전문위원', '자문위원', '평가위원', '멘토', '강사·교육'].indexOf(r) >= 0;
        });
    }

    function isExportSupportItem(it) {
        return !!it.isExportFocus && !isExpertItem(it);
    }

    function hasRole(it, r) {
        if (r === '지원사업') return it.noticeType === '지원사업·모집' || !it.roles.length;
        return it.roles.indexOf(r) >= 0;
    }

    // ---- 1. 상단 KPI 프리셋 타일 ----
    function renderKpis() {
        var active = allItems.filter(function (it) { return it.status !== 'closed'; });
        var expCnt = active.filter(isExportSupportItem).length;
        var expertCnt = active.filter(isExpertItem).length;
        var urgCnt = active.filter(function (it) { return it.status === 'urgent'; }).length;
        var scrapCnt = allItems.filter(function (it) { return !!bookmarks[it.id]; }).length;

        $('kpiExportVal').textContent = expCnt + '건';
        $('kpiExpertVal').textContent = expertCnt + '건';
        $('kpiUrgentVal').textContent = urgCnt + '건';
        $('kpiScrapVal').textContent = scrapCnt + '건';

        ['kpiExport', 'kpiExpert', 'kpiUrgent', 'kpiScrap'].forEach(function (id) {
            var b = $(id);
            var on = state.preset === b.getAttribute('data-preset');
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    // ---- 2. 다가오는 마감 타임라인 리본 ----
    function renderTimeline() {
        var byDate = {};
        allItems.forEach(function (it) {
            if (!it.deadline || it.status === 'closed') return;
            if (it.dday == null || it.dday < 0 || it.dday > 30) return;
            byDate[it.deadline] = (byDate[it.deadline] || 0) + 1;
        });
        var dates = Object.keys(byDate).sort();
        var box = $('rcTimelineBox');
        var strip = $('rcTimelineStrip');
        if (!dates.length) { box.hidden = true; return; }
        box.hidden = false;
        strip.textContent = '';

        dates.slice(0, 14).forEach(function (ymd) {
            var diff = dayDiff(todayStr, ymd);
            var pill = el('button', 'rc-day-pill' + (state.deadlineDate === ymd ? ' is-on' : ''));
            pill.type = 'button';
            var label = Number(ymd.slice(5, 7)) + '/' + Number(ymd.slice(8, 10)) + '(' + dowKo(ymd) + ')';
            pill.appendChild(el('span', '', label));
            pill.appendChild(el('span', 'dd', diff === 0 ? '오늘' : 'D-' + diff));
            pill.appendChild(el('span', 'cnt', byDate[ymd] + '건'));
            pill.addEventListener('click', function () {
                state.deadlineDate = state.deadlineDate === ymd ? '' : ymd;
                if (state.deadlineDate && state.preset && !allItems.some(matches)) {
                    state.preset = '';
                }
                state.shown = PAGE_SIZE;
                renderAll();
            });
            strip.appendChild(pill);
        });
    }

    // ---- 3. 좌측 사이드바 칩 필터 ----
    function renderFilterChips() {
        var active = allItems.filter(function (it) { return it.status !== 'closed'; });

        // 역할 칩
        var rBox = $('rcRoleChips');
        rBox.textContent = '';
        ROLES.forEach(function (r) {
            var cnt = active.filter(function (it) { return hasRole(it, r); }).length;
            var btn = el('button', 'rc-chip' + (state.role === r ? ' is-on' : ''), r);
            btn.type = 'button';
            btn.appendChild(el('span', 'n', String(cnt)));
            btn.addEventListener('click', function () {
                state.role = state.role === r ? '' : r;
                if (state.preset === 'expert' || (state.preset === 'export' && r !== '지원사업')) state.preset = '';
                state.shown = PAGE_SIZE;
                renderAll();
            });
            rBox.appendChild(btn);
        });

        // 분야 칩
        var fBox = $('rcFieldChips');
        fBox.textContent = '';
        FIELDS.forEach(function (f) {
            var cnt = active.filter(function (it) { return it.fields.indexOf(f) >= 0; }).length;
            if (!cnt && state.field !== f) return;
            var btn = el('button', 'rc-chip' + (state.field === f ? ' is-on' : ''), f);
            btn.type = 'button';
            btn.appendChild(el('span', 'n', String(cnt)));
            btn.addEventListener('click', function () {
                state.field = state.field === f ? '' : f;
                if (state.preset === 'export') state.preset = '';
                state.shown = PAGE_SIZE;
                renderAll();
            });
            fBox.appendChild(btn);
        });

        // 상태 칩
        var sBox = $('rcStatusChips');
        sBox.textContent = '';
        STATUSES.forEach(function (st) {
            var cnt = st.id === 'open'
                ? allItems.filter(function (it) { return it.status === 'open' || it.status === 'urgent'; }).length
                : allItems.filter(function (it) { return it.status === st.id; }).length;
            var btn = el('button', 'rc-chip' + (state.status === st.id ? ' is-on' : ''), st.label);
            btn.type = 'button';
            btn.appendChild(el('span', 'n', String(cnt)));
            btn.addEventListener('click', function () {
                state.status = state.status === st.id ? '' : st.id;
                if (state.preset === 'urgent' || (state.status === 'closed' && state.preset && state.preset !== 'scrap')) {
                    state.preset = '';
                }
                state.shown = PAGE_SIZE;
                renderAll();
            });
            sBox.appendChild(btn);
        });

        $('rcUnreadToggle').classList.toggle('is-on', state.onlyUnread);
        $('rcPersonToggle').classList.toggle('is-on', state.onlyPerson);
        $('rcSearch').value = state.q;
        $('rcAgencyGroup').value = state.agencyGroup;
        $('rcRegion').value = state.region;
        $('rcSort').value = state.sort;
    }

    function matches(it) {
        if (state.preset === 'export' && (!isExportSupportItem(it) || it.status === 'closed')) return false;
        if (state.preset === 'urgent' && it.status !== 'urgent') return false;
        if (state.preset === 'expert' && (!isExpertItem(it) || it.status === 'closed')) return false;
        if (state.preset === 'scrap' && !bookmarks[it.id]) return false;
        if (state.deadlineDate && it.deadline !== state.deadlineDate) return false;

        if (state.status) {
            if (state.status === 'open') {
                if (it.status !== 'open' && it.status !== 'urgent') return false;
            } else if (it.status !== state.status) {
                return false;
            }
        }
        if (state.role && !hasRole(it, state.role)) return false;
        if (state.field && it.fields.indexOf(state.field) < 0) return false;
        if (state.agencyGroup && it.agencyGroup !== state.agencyGroup) return false;
        if (state.region && it.region !== state.region) return false;
        if (state.onlyUnread && readSet[it.id]) return false;
        if (state.onlyPerson && it.applicantType !== '개인 지원 가능') return false;

        if (state.q) {
            var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
            var hay = (it.title + ' ' + it.agency + ' ' + it.source + ' ' + (it.noticeType || '') + ' ' + it.roles.join(' ') + ' ' + it.fields.join(' ') + ' ' + it.region).toLowerCase();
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

    function renderActivePills() {
        var box = $('rcActivePills');
        box.textContent = '';
        var pills = [];
        var presetNames = { export: '지원사업 (수출분야)', expert: '컨설턴트 · 위원', urgent: '마감 임박(D-7)', scrap: '내 스크랩함 ★' };
        if (state.preset) pills.push({ label: presetNames[state.preset], clear: function () { state.preset = ''; } });
        if (state.deadlineDate) pills.push({ label: '마감일 ' + state.deadlineDate.replace(/-/g, '.'), clear: function () { state.deadlineDate = ''; } });
        if (state.q) pills.push({ label: '검색: ' + state.q, clear: function () { state.q = ''; } });
        if (state.role) pills.push({ label: '유형: ' + state.role, clear: function () { state.role = ''; } });
        if (state.field) pills.push({ label: '분야: ' + state.field, clear: function () { state.field = ''; } });
        if (state.status) pills.push({ label: '상태: ' + statusLabel(state.status, null), clear: function () { state.status = ''; } });
        if (state.agencyGroup) pills.push({ label: '기관: ' + state.agencyGroup, clear: function () { state.agencyGroup = ''; } });
        if (state.region) pills.push({ label: '지역: ' + state.region, clear: function () { state.region = ''; } });
        if (state.onlyUnread) pills.push({ label: '안 읽은 공고만', clear: function () { state.onlyUnread = false; } });
        if (state.onlyPerson) pills.push({ label: '개인 지원 가능', clear: function () { state.onlyPerson = false; } });

        box.hidden = pills.length === 0;
        pills.forEach(function (p) {
            var span = el('span', 'rc-active-pill', p.label);
            var x = el('button', '', '×');
            x.type = 'button';
            x.setAttribute('aria-label', p.label + ' 해제');
            x.addEventListener('click', function () { p.clear(); state.shown = PAGE_SIZE; renderAll(); });
            span.appendChild(x);
            box.appendChild(span);
        });
    }

    function markRead(id) {
        readSet[id] = true;
        saveSet(READ_KEY, readSet);
    }

    function toggleBookmark(id) {
        if (bookmarks[id]) delete bookmarks[id];
        else bookmarks[id] = true;
        saveSet(BM_KEY, bookmarks);
        renderAll();
    }

    // ---- 4. 우측 2열 공고 카드 보드 ----
    function renderCards() {
        var rows = sortRows(allItems.filter(matches));
        var countEl = $('rcTotalCount');
        countEl.textContent = '검색 결과 ' + rows.length + '건';
        countEl.appendChild(el('small', '', '(전체 ' + allItems.length + '건 중)'));

        var grid = $('rcCardGrid');
        grid.textContent = '';

        if (!rows.length) {
            grid.appendChild(el('div', 'rc-empty', '선택한 조건에 맞는 공고가 없습니다. 좌측 필터에서 조건을 완화하거나 초기화해 보세요.'));
            $('rcMoreBtn').hidden = true;
            return;
        }

        rows.slice(0, state.shown).forEach(function (it) {
            var cid = cardId(it.id);
            var cls = 'rc-item-card'
                + (it.isExportFocus ? ' is-export' : '')
                + (it.status === 'urgent' ? ' is-urgent' : '')
                + (readSet[it.id] ? ' is-read' : '')
                + (hitCardId && cid === hitCardId ? ' is-hit' : '');
            var card = el('article', cls);
            if (cid) card.id = cid;

            // 상단 바: 상태 + NEW + 수출 배지 + 스크랩 버튼
            var top = el('div', 'rc-card-top');
            var badges = el('div', 'rc-card-badges');
            badges.appendChild(el('span', 'rc-st-pill ' + it.status, statusLabel(it.status, it.dday)));
            if (it.isExportFocus) badges.appendChild(el('span', 'rc-badge-export', '수출·무역'));
            if (it.isNew) badges.appendChild(el('span', 'rc-badge-new', 'NEW'));
            top.appendChild(badges);

            var bm = el('button', 'rc-bm-btn' + (bookmarks[it.id] ? ' is-on' : ''), bookmarks[it.id] ? '★' : '☆');
            bm.type = 'button';
            bm.title = bookmarks[it.id] ? '스크랩 해제' : '스크랩함 저장 (브라우저 저장)';
            bm.setAttribute('aria-label', bm.title);
            bm.addEventListener('click', function () { toggleBookmark(it.id); });
            top.appendChild(bm);
            card.appendChild(top);

            // 제목
            var h = el('h4', 'rc-card-title');
            var a = el('a', '', it.title);
            if (/^https?:\/\//i.test(it.url || '')) { a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
            a.addEventListener('click', function () { markRead(it.id); card.classList.add('is-read'); });
            h.appendChild(a);
            card.appendChild(h);

            // 기관 · 지역 · 출처
            var org = el('div', 'rc-card-org');
            org.appendChild(el('strong', '', it.agency));
            if (it.region && it.region !== '전국') org.appendChild(el('span', 'rc-tag is-region', it.region));
            org.appendChild(el('span', '', '· ' + it.source));
            card.appendChild(org);

            // 역할 + 분야 + 개인지원 태그
            var tags = el('div', 'rc-card-tags');
            if (it.roles.length) {
                it.roles.slice(0, 2).forEach(function (r) { tags.appendChild(el('span', 'rc-tag is-role', r)); });
            } else if (it.noticeType === '지원사업·모집') {
                tags.appendChild(el('span', 'rc-tag is-support', '지원사업'));
            }
            it.fields.slice(0, 2).forEach(function (f) {
                if (f === '수출·무역') return; // 상단 골드 배지로 이미 표시
                tags.appendChild(el('span', 'rc-tag', f));
            });
            if (it.applicantType === '개인 지원 가능') tags.appendChild(el('span', 'rc-tag is-person', '개인 지원 가능'));
            if (tags.childNodes.length) card.appendChild(tags);

            // 푸터: 날짜 + 원문 링크
            var foot = el('div', 'rc-card-foot');
            var dateParts = [];
            if (it.registeredAt) dateParts.push('등록 ' + it.registeredAt.replace(/-/g, '.'));
            if (it.deadline) dateParts.push('마감 ' + it.deadline.replace(/-/g, '.'));
            foot.appendChild(el('span', '', dateParts.join(' · ') || '일정 원문 확인'));
            if (/^https?:\/\//i.test(it.url || '')) {
                var go = el('a', 'rc-go-link', '원문 보기 ↗');
                go.href = it.url; go.target = '_blank'; go.rel = 'noopener noreferrer';
                go.addEventListener('click', function () { markRead(it.id); card.classList.add('is-read'); });
                foot.appendChild(go);
            }
            card.appendChild(foot);

            grid.appendChild(card);
        });

        var more = $('rcMoreBtn');
        more.hidden = !(rows.length > state.shown);
        if (!more.hidden) more.textContent = '공고 더 보기 (' + Math.min(state.shown, rows.length) + ' / ' + rows.length + ')';
    }

    // ---- 5. 하단 기관별 공식 공고 허브 (탭 전환형) ----
    var HUB_TABS = [
        { id: 'export', label: '수출·무역 핵심', test: function (x) { return x.group === '수출·무역'; } },
        { id: 'public', label: '공공기관·보증·진흥원', test: function (x) { return ['공공기관', '소상공인', '정책자금·보증', '지역진흥원', '통합포털'].indexOf(x.group) >= 0; } },
        { id: 'shinbo', label: '전국 지역신용보증재단', test: function (x) { return x.group === '지역신보'; } }
    ];

    function renderHub() {
        var tBox = $('rcHubTabs');
        var gBox = $('rcHubGrid');
        tBox.textContent = '';
        gBox.textContent = '';

        HUB_TABS.forEach(function (t) {
            var list = institutions.filter(t.test);
            var btn = el('button', 'rc-hub-tab' + (hubTab === t.id ? ' is-on' : ''), t.label + ' (' + list.length + ')');
            btn.type = 'button';
            btn.addEventListener('click', function () { hubTab = t.id; renderHub(); });
            tBox.appendChild(btn);
        });

        var cur = HUB_TABS.filter(function (t) { return t.id === hubTab; })[0] || HUB_TABS[0];
        institutions.filter(cur.test).forEach(function (inst) {
            var a = el('a', 'rc-hub-item');
            a.href = inst.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.appendChild(el('span', '', inst.name));
            a.appendChild(el('small', '', (inst.region || '전국') + ' ↗'));
            gBox.appendChild(a);
        });
    }

    function renderSourcesFooter(meta) {
        var activeSrc = (sourcesMeta || []).filter(function (s) { return (s.status === 'ok' || s.status === 'cached') && s.count > 0; })
            .map(function (s) { return s.name + ' ' + s.count + '건'; });
        var txt = '자동 갱신 출처: ' + (activeSrc.length ? activeSrc.join(' · ') : '기관 게시판');
        if (meta && meta.updatedAt) txt += ' | 최근 갱신 ' + String(meta.updatedAt).slice(0, 16).replace('T', ' ') + ' (KST)';
        $('rcSourcesFoot').textContent = txt;
        if (meta && meta.updatedAt) {
            $('rcUpdated').textContent = '매일 오전 자동 갱신 · 최근 ' + String(meta.updatedAt).slice(0, 16).replace('T', ' ') + ' KST (총 ' + allItems.length + '건)';
        }
    }

    function renderAll() {
        renderKpis();
        renderTimeline();
        renderFilterChips();
        renderActivePills();
        renderCards();
    }

    // 통합 검색(#rc_...)으로 진입 시 해당 공고 카드로 이동하고 강조 표시한다.
    function focusHashCard() {
        var gone = $('rcGone');
        var raw = (location.hash || '').replace(/^#/, '');
        if (!/^rc_[A-Za-z0-9_-]+$/.test(raw)) {
            if (gone) gone.hidden = true;
            return;
        }
        var found = null;
        for (var i = 0; i < allItems.length; i++) {
            if (cardId(allItems[i].id) === raw) { found = allItems[i]; break; }
        }
        if (!found) {
            hitCardId = '';
            if (gone) gone.hidden = false;
            return;
        }
        if (gone) gone.hidden = true;
        hitCardId = raw;

        if (!matches(found)) {
            state.deadlineDate = '';
            state.q = '';
            state.role = '';
            state.field = '';
            state.status = '';
            state.agencyGroup = '';
            state.region = '';
            state.onlyUnread = false;
            state.onlyPerson = false;
            if (found.status !== 'closed' && isExportSupportItem(found)) state.preset = 'export';
            else if (found.status !== 'closed' && isExpertItem(found)) state.preset = 'expert';
            else state.preset = '';
        }

        var rows = sortRows(allItems.filter(matches));
        var idx = -1;
        for (var j = 0; j < rows.length; j++) {
            if (cardId(rows[j].id) === raw) { idx = j; break; }
        }
        if (idx >= state.shown) state.shown = idx + 1;
        renderAll();
        var target = $(raw);
        if (target && target.scrollIntoView) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function resetFilters() {
        state.preset = '';
        state.deadlineDate = '';
        state.q = '';
        state.role = '';
        state.field = '';
        state.status = '';
        state.agencyGroup = '';
        state.region = '';
        state.onlyUnread = false;
        state.onlyPerson = false;
        state.sort = 'recommend';
        state.shown = PAGE_SIZE;
        hitCardId = '';
        renderAll();
    }

    function wireEvents() {
        ['kpiExport', 'kpiExpert', 'kpiUrgent', 'kpiScrap'].forEach(function (id) {
            $(id).addEventListener('click', function () {
                var p = $(id).getAttribute('data-preset');
                state.preset = state.preset === p ? '' : p;
                state.shown = PAGE_SIZE;
                renderAll();
            });
        });
        $('rcSearch').addEventListener('input', function () { state.q = $('rcSearch').value.trim(); state.shown = PAGE_SIZE; renderAll(); });
        $('rcAgencyGroup').addEventListener('change', function () { state.agencyGroup = $('rcAgencyGroup').value; state.shown = PAGE_SIZE; renderAll(); });
        $('rcRegion').addEventListener('change', function () { state.region = $('rcRegion').value; state.shown = PAGE_SIZE; renderAll(); });
        $('rcSort').addEventListener('change', function () { state.sort = $('rcSort').value; renderCards(); });
        $('rcUnreadToggle').addEventListener('click', function () { state.onlyUnread = !state.onlyUnread; state.shown = PAGE_SIZE; renderAll(); });
        $('rcPersonToggle').addEventListener('click', function () { state.onlyPerson = !state.onlyPerson; state.shown = PAGE_SIZE; renderAll(); });
        $('rcResetBtn').addEventListener('click', resetFilters);
        $('rcMoreBtn').addEventListener('click', function () { state.shown += PAGE_SIZE; renderCards(); });
        window.addEventListener('hashchange', function () { if (allItems.length) focusHashCard(); });

        // 모바일 필터 접기/펼치기
        if (window.innerWidth <= 980) $('rcSidebar').classList.add('is-collapsed');
        $('rcMobileFilterBtn').addEventListener('click', function () {
            var hidden = $('rcSidebar').classList.toggle('is-collapsed');
            $('rcMobileFilterBtn').textContent = hidden ? '조건 필터 열기' : '조건 필터 닫기';
        });
    }

    wireEvents();

    fetch(DATA_URL + '?t=' + Math.floor(Date.now() / 600000), { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
            allItems = prepare(data.items || []);
            institutions = data.institutions || [];
            sourcesMeta = data.sources || [];
            renderAll();
            renderHub();
            renderSourcesFooter(data);
            focusHashCard();
        })
        .catch(function () {
            $('rcCardGrid').textContent = '';
            $('rcCardGrid').appendChild(el('div', 'rc-empty', '모집 공고를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.'));
        });
})();
