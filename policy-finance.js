/* 정책자금 및 수출금융 페이지: 기관 탭 전환 (policy-finance.html) */
(function () {
    'use strict';

    var tabs = Array.prototype.slice.call(document.querySelectorAll('.pf-tab[data-org]'));
    var panels = Array.prototype.slice.call(document.querySelectorAll('.pf-panel'));
    if (!tabs.length) return;

    function show(org, focus) {
        var found = false;
        tabs.forEach(function (t) {
            var on = t.getAttribute('data-org') === org;
            if (on) found = true;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
            if (on && focus) t.focus();
        });
        if (!found) return false;
        panels.forEach(function (p) {
            p.hidden = p.id !== 'panel-' + org;
        });
        return true;
    }

    function syncUrl(org) {
        try {
            var url = new URL(window.location.href);
            url.searchParams.set('org', org);
            history.replaceState(null, '', url.toString());
        } catch (e) { /* file:// 등에서는 무시 */ }
    }

    tabs.forEach(function (t, i) {
        t.addEventListener('click', function () {
            var org = t.getAttribute('data-org');
            show(org);
            syncUrl(org);
        });
        // 방향키로 탭 이동
        t.addEventListener('keydown', function (e) {
            var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            var next = tabs[(i + d + tabs.length) % tabs.length];
            show(next.getAttribute('data-org'), true);
            syncUrl(next.getAttribute('data-org'));
        });
    });

    // ?org=kosmes 로 특정 기관을 바로 열기 (?org=shinbo 는 지역신보 탭 별칭)
    try {
        var org = new URLSearchParams(window.location.search).get('org');
        if (org === 'shinbo') org = 'seoul';
        if (org && show(org)) {
            var hashId = (window.location.hash || '').slice(1);
            if (hashId) {
                var targetEl = document.getElementById(hashId);
                if (targetEl) {
                    if (targetEl.classList.contains('pf-shinbo-card') || hashId === 'seoul-products') {
                        targetEl.classList.add('is-targeted');
                    }
                    setTimeout(function () { targetEl.scrollIntoView({ block: 'start' }); }, 60);
                }
            }
        }
    } catch (e) { /* 무시 */ }
})();

/* 금융 우대조건 섹션 (#preferential-conditions): 카테고리 필터 · 모두 펼치기/접기 · #pref-… 바로 열기 */
(function () {
    'use strict';

    var section = document.getElementById('preferential-conditions');
    if (!section) return;

    var tabs = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-tab'));
    var cards = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-card'));
    var list = section.querySelector('.pf-pref-list');
    var toggleAllBtn = section.querySelector('#pfToggleAllBtn');
    if (!tabs.length || !cards.length || !toggleAllBtn) return;

    function cardMatches(card, filter) {
        if (filter === 'all') return true;
        var cats = (card.getAttribute('data-category') || '').trim().split(/\s+/);
        return cats.indexOf(filter) >= 0;
    }

    // 탭 라벨의 (N) 숫자를 실제 카드 수와 동기화
    tabs.forEach(function (tab) {
        var f = tab.getAttribute('data-filter');
        var cnt = cards.filter(function (c) { return cardMatches(c, f); }).length;
        tab.textContent = tab.textContent.replace(/\(\d+\)$/, '(' + cnt + ')');
    });

    function getVisibleCards() {
        return cards.filter(function (c) { return !c.classList.contains('is-hidden'); });
    }

    function updateToggleLabel() {
        var visible = getVisibleCards();
        var allOpen = visible.length > 0 && visible.every(function (c) { return c.open; });
        toggleAllBtn.textContent = allOpen ? '모두 접기' : '모두 펼치기';
    }

    function applyTab(filter) {
        filter = filter || 'all';
        tabs.forEach(function (t) {
            var on = t.getAttribute('data-filter') === filter;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        cards.forEach(function (card) {
            card.classList.toggle('is-hidden', !cardMatches(card, filter));
        });
        if (list) list.setAttribute('data-active', filter);
        updateToggleLabel();
    }

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            applyTab(tab.getAttribute('data-filter'));
        });
    });

    toggleAllBtn.addEventListener('click', function () {
        var visible = getVisibleCards();
        var allOpen = visible.length > 0 && visible.every(function (c) { return c.open; });
        visible.forEach(function (c) { c.open = !allOpen; });
        updateToggleLabel();
    });

    cards.forEach(function (c) { c.addEventListener('toggle', updateToggleLabel); });
    updateToggleLabel();

    /* 주소 #pref-… 로 들어오면 그 우대조건 카드를 펼쳐 보여 준다 */
    function openFromHash() {
        var id = (location.hash || '').slice(1);
        if (!/^pref-[a-z0-9-]+$/.test(id)) return;
        var card = document.getElementById(id);
        if (!card || card.tagName !== 'DETAILS') return;
        var tabName = card.getAttribute('data-pref-tab');
        if (tabName) {
            applyTab(tabName);
        } else if (card.classList.contains('is-hidden')) {
            applyTab('all');
        }
        card.open = true;
        updateToggleLabel();
        setTimeout(function () { card.scrollIntoView({ block: 'start' }); }, 60);
    }
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
})();

/* 상단 '금리·환율 조회' 버튼: 누르면 바로가기 목록을 펼치고 접으며, #pfRates 주소로 열면 자동 펼침 (2026-12-07) */
(function () {
    'use strict';
    var btn = document.getElementById('pfRatesToggle');
    var box = document.getElementById('pfRates');
    if (!btn || !box) return;
    function setOpen(open) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        box.hidden = !open;
    }
    btn.addEventListener('click', function () {
        setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });
    function openRatesFromHash() {
        if (location.hash !== '#pfRates' && location.hash !== '#pfRatesToggle') return;
        setOpen(true);
        setTimeout(function () { box.scrollIntoView({ block: 'center' }); }, 60);
    }
    openRatesFromHash();
    window.addEventListener('hashchange', openRatesFromHash);
})();
