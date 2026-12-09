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

/* 금융 우대조건 섹션 (#preferential-conditions): 카테고리 필터 & 모두 펼치기/접기 */
(function () {
    'use strict';

    var section = document.getElementById('preferential-conditions');
    if (!section) return;

    var tabs = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-tab'));
    var cards = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-card'));
    var toggleAllBtn = section.querySelector('#pfToggleAllBtn');
    if (!tabs.length || !cards.length || !toggleAllBtn) return;

    function getVisibleCards() {
        return cards.filter(function (c) { return !c.classList.contains('is-hidden'); });
    }

    function updateToggleLabel() {
        var visible = getVisibleCards();
        var allOpen = visible.length > 0 && visible.every(function (c) { return c.open; });
        toggleAllBtn.textContent = allOpen ? '모두 접기' : '모두 펼치기';
    }

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            tabs.forEach(function (t) {
                var on = t === tab;
                t.classList.toggle('is-active', on);
                t.setAttribute('aria-selected', on ? 'true' : 'false');
            });

            var filter = tab.getAttribute('data-filter');
            cards.forEach(function (card) {
                var cats = (card.getAttribute('data-category') || '').split(/\s+/);
                var match = filter === 'all' || cats.indexOf(filter) >= 0; // 카드 하나가 여러 탭에 보일 수 있다(예: 'extra mfg', 2026-12-09)
                card.classList.toggle('is-hidden', !match);
            });
            var list = section.querySelector('.pf-pref-list');
            if (list) list.setAttribute('data-active', filter);
            updateToggleLabel();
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
})();

/* 주소 #pref-… 로 들어오면 그 우대조건 카드를 펼쳐 보여 준다(수출 가이드 '제조업' 추천 등, 2026-11-25) */
(function () {
    'use strict';
    function openFromHash() {
        var id = (location.hash || '').slice(1);
        if (!/^pref-[a-z0-9-]+$/.test(id)) return;
        var card = document.getElementById(id);
        if (!card || card.tagName !== 'DETAILS') return;
        var tabName = card.getAttribute('data-pref-tab'); // #pref-mfg는 제조업 탭 전체(카드 3개)를 보여 준다(2026-12-09)
        if (tabName) {
            var tab = document.querySelector('.pf-pref-tab[data-filter="' + tabName + '"]');
            if (tab) tab.click();
        }
        card.open = true;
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
