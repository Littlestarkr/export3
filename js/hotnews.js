// 핫뉴스 '기업마당 수출지원 공고': data/hotnews.json(매일 오전 7시 GitHub Actions가 갱신)을 읽어 그린다.
// 인증키는 이 파일에 없다. 화면은 textContent로만 그리고, 링크는 http(s)만 쓴다.
(function () {
    'use strict';

    var DATA_URL = 'data/hotnews.json';
    var PAGE = 10;
    var URGENT_DAYS = 7;
    var tab = 'all';
    var shown = PAGE;
    var items = [];
    var $ = function (id) { return document.getElementById(id); };
    var list = $('hnList');
    if (!list) return;

    var TABS = [
        { id: 'all', label: '전체' },
        { id: 'urgent', label: 'D-7 임박' },
        { id: 'new', label: '신규' },
        { id: 'rolling', label: '상시' }
    ];

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    // 한국 시간 기준 오늘(YYYY-MM-DD)
    function todayKst() {
        return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    }
    function dayDiff(a, b) {
        return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
    }

    // 파일이 하루쯤 늦게 갱신돼도 맞도록 D-day·임박·만료는 화면에서 다시 계산한다.
    function prepare(raw) {
        var today = todayKst();
        return raw.filter(function (it) {
            return it && it.title && !(it.deadline && it.deadline < today);
        }).map(function (it) {
            var d = it.deadline ? dayDiff(today, it.deadline) : null;
            var st = it.status;
            if (d != null && d <= URGENT_DAYS) st = 'urgent';
            else if (st === 'urgent') st = it.isNew ? 'new' : 'open';
            var copy = {};
            for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) copy[k] = it[k];
            copy.dday = d;
            copy.st = st;
            return copy;
        });
    }

    function inTab(it, t) {
        if (t === 'all') return true;
        if (t === 'urgent') return it.st === 'urgent';
        if (t === 'new') return !!it.isNew;
        if (t === 'rolling') return it.st === 'rolling';
        return true;
    }

    function state(msg) {
        list.setAttribute('aria-busy', 'false');
        list.textContent = '';
        list.appendChild(el('p', 'nt-state', msg));
        $('hnMore').hidden = true;
        $('hnCount').textContent = '';
    }

    function renderTabs() {
        var box = $('hnTabs');
        box.textContent = '';
        box.hidden = false;
        TABS.forEach(function (t) {
            var n = items.filter(function (it) { return inTab(it, t.id); }).length;
            var b = el('button', 'hn-tab hn-tab-' + t.id + (tab === t.id ? ' is-active' : ''), t.label + ' ');
            b.type = 'button';
            b.setAttribute('aria-pressed', tab === t.id ? 'true' : 'false');
            b.appendChild(el('span', 'hn-tab-n', String(n)));
            b.addEventListener('click', function () { tab = t.id; shown = PAGE; renderTabs(); render(); });
            box.appendChild(b);
        });
    }

    function row(det, label, value) {
        if (!value) return;
        var p = el('p', 'hn-row');
        p.appendChild(el('span', 'hn-row-k', label));
        p.appendChild(el('span', 'hn-row-v', value));
        det.appendChild(p);
    }

    // 카드 주소 #hn-<공고ID>: 통합 검색 '내용 일치'에서 공고를 누르면 이 카드로 와서 펼친다(2026-12-19 작가님).
    // 공고ID(기업마당 pblancId)는 매일 갱신돼도 바뀌지 않는다. build_search_content.mjs 의 규칙과 같아야 한다.
    function cardId(id) { return 'hn-' + String(id).replace(/[^A-Za-z0-9_-]/g, ''); }

    function card(it) {
        var c = el('details', 'nt-item hn-item' + (it.st === 'urgent' ? ' is-urgent' : ''));
        if (it.id) c.id = cardId(it.id);
        var sum = el('summary', 'nt-sum');
        var meta = el('div', 'nt-meta');
        if (it.st === 'urgent') {
            meta.appendChild(el('span', 'nt-chip hn-urgent', it.dday === 0 ? '오늘 마감' : 'D-' + it.dday));
        } else if (it.st === 'rolling') {
            meta.appendChild(el('span', 'nt-chip hn-rolling', '상시'));
        }
        if (it.isNew) meta.appendChild(el('span', 'nt-chip new', '신규'));
        if (it.category) meta.appendChild(el('span', 'nt-chip', it.category));
        if (it.agency) meta.appendChild(el('span', 'hn-agency', it.agency));
        sum.appendChild(meta);
        sum.appendChild(el('h3', 'nt-title', it.title));
        var sub = [];
        if (it.deadline) sub.push('마감 ' + it.deadline.replace(/-/g, '.') + (it.st !== 'urgent' && it.dday != null ? ' (D-' + it.dday + ')' : ''));
        else if (it.period) sub.push('신청 ' + it.period);
        if (sub.length) sum.appendChild(el('p', 'hn-sub', sub.join(' · ')));
        c.appendChild(sum);

        var det = el('div', 'nt-detail');
        row(det, '신청기간', it.period);
        row(det, '지원대상', it.target);
        row(det, '소관기관', it.ministry);
        row(det, '수행기관', it.agency && it.agency !== it.ministry ? it.agency : '');
        row(det, '등록일', it.registeredAt ? it.registeredAt.replace(/-/g, '.') : '');
        if (/^https?:\/\//i.test(it.url || '')) {
            var a = el('a', 'nt-link', '기업마당 공고 보기 ↗');
            a.href = it.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
            det.appendChild(a);
        }
        c.appendChild(det);
        return c;
    }

    function render() {
        var rows = items.filter(function (it) { return inTab(it, tab); });
        list.setAttribute('aria-busy', 'false');
        list.textContent = '';
        if (!rows.length) {
            state(tab === 'all' ? '지금 보여 드릴 공고가 없습니다.' : '이 분류에 해당하는 공고가 없습니다.');
            return;
        }
        rows.slice(0, shown).forEach(function (it) { list.appendChild(card(it)); });
        $('hnCount').textContent = '총 ' + rows.length + '건';
        $('hnMore').hidden = !(rows.length > shown);
    }

    function foot(meta) {
        var f = $('hnFoot');
        f.textContent = '';
        var t = meta && meta.updatedAt ? String(meta.updatedAt) : '';
        var m = t.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
        f.appendChild(document.createTextNode('마지막 업데이트 ' + (m ? m[1] + '.' + m[2] + '.' + m[3] + ' ' + m[4] + ':' + m[5] + ' (한국 시간)' : '확인 불가') + ' · 출처: '));
        var a = el('a', '', '중소벤처기업부·기업마당');
        a.href = 'https://www.bizinfo.go.kr'; a.target = '_blank'; a.rel = 'noopener noreferrer';
        f.appendChild(a);
        f.appendChild(document.createTextNode(' (공공데이터포털 지원사업 공고 조회 서비스)'));
    }

    $('hnMore').addEventListener('click', function () { shown += PAGE; render(); });

    // 상단 3단 탭 전환 (리틀스타 핫뉴스 ↔ 기업마당 수출지원 공고). #bizinfo 또는 #hn-… 해시 진입 시 자동으로 기업마당 탭을 연다.
    var tabNews = $('ntTabNews');
    var tabBiz = $('ntTabBizinfo');
    var panelNews = $('ntPanelNews');
    var panelBiz = $('bizinfo');

    function setBoardTab(mode) {
        if (!panelNews || !panelBiz) return;
        var isBiz = mode === 'bizinfo';
        panelNews.hidden = isBiz;
        panelBiz.hidden = !isBiz;
        if (tabNews) {
            tabNews.classList.toggle('is-active', !isBiz);
            if (!isBiz) tabNews.setAttribute('aria-current', 'page');
            else tabNews.removeAttribute('aria-current');
        }
        if (tabBiz) {
            tabBiz.classList.toggle('is-active', isBiz);
            if (isBiz) tabBiz.setAttribute('aria-current', 'page');
            else tabBiz.removeAttribute('aria-current');
        }
    }

    function syncBoardTabFromHash() {
        var h = location.hash || '';
        setBoardTab(h === '#bizinfo' || h.indexOf('#hn-') === 0 ? 'bizinfo' : 'news');
    }

    if (tabNews) {
        tabNews.addEventListener('click', function (e) {
            e.preventDefault();
            if (location.hash) history.replaceState(null, '', 'notices.html');
            setBoardTab('news');
        });
    }
    if (tabBiz) {
        tabBiz.addEventListener('click', function (e) {
            e.preventDefault();
            if (location.hash !== '#bizinfo') history.replaceState(null, '', '#bizinfo');
            setBoardTab('bizinfo');
        });
    }
    syncBoardTabFromHash();

    // 주소가 #hn-… 이면 기업마당 탭을 열고 그 공고가 보이도록 '전체' 탭으로 바꾼 뒤 카드를 열어 옮긴다.
    // 마감·삭제로 목록에서 빠진 공고면 섹션 맨 위에 안내 한 줄을 보이고 섹션으로 옮긴다.
    var loaded = false;
    function jump(e) {
        syncBoardTabFromHash();
        var h = location.hash;
        if (!loaded || h.indexOf('#hn-') !== 0) return;
        var want = h.slice(1);
        var note = $('hnGone');
        if (note) note.hidden = true;
        var idx = -1;
        for (var i = 0; i < items.length; i++) { if (items[i].id && cardId(items[i].id) === want) { idx = i; break; } }
        var target;
        if (idx < 0) {
            if (note) note.hidden = false;
            target = $('bizinfo');
        } else {
            tab = 'all';
            if (shown < idx + 1) shown = Math.ceil((idx + 1) / PAGE) * PAGE;
            renderTabs();
            render();
            target = document.getElementById(want);
            if (target) {
                target.open = true;
                target.classList.add('is-hit');
            }
        }
        if (!target) return;
        var go = function () {
            var de = document.documentElement;
            de.style.scrollBehavior = 'auto';
            target.scrollIntoView({ block: 'start' });
            de.style.scrollBehavior = '';
        };
        setTimeout(go, 0);
        if (!e) setTimeout(function () { if (location.hash === h) go(); }, 400);
    }
    window.addEventListener('hashchange', jump);

    fetch(DATA_URL + '?t=' + todayKst(), { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (data) {
            items = prepare((data && data.items) || []);
            var cntBadge = $('ntTabBizCnt');
            if (cntBadge && items.length) {
                cntBadge.textContent = String(items.length);
                cntBadge.hidden = false;
            }
            foot(data && data.meta);
            renderTabs();
            render();
            loaded = true;
            jump();
        })
        .catch(function () {
            state('기업마당 공고를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.');
        });
})();
