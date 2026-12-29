/* 글로벌 진출 지원 페이지: 소상공인 첫수출 전략 아코디언 제어 (global-expansion.html) */
(function () {
    'use strict';

    var section = document.getElementById('smb-export-lecture');
    if (!section) return;

    var items = Array.prototype.slice.call(section.querySelectorAll('details.sl-item'));
    var toggleAllBtn = document.getElementById('slToggleAllBtn');
    if (!items.length) return;

    function reduceMotion() {
        return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function updateToggleAll() {
        if (!toggleAllBtn) return;
        var allOpen = items.every(function (d) { return d.open; });
        toggleAllBtn.textContent = allOpen ? '모두 접기' : '전체 펼치기';
        toggleAllBtn.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
    }

    if (toggleAllBtn) {
        toggleAllBtn.addEventListener('click', function () {
            var allOpen = items.every(function (d) { return d.open; });
            items.forEach(function (d) { d.open = !allOpen; });
            updateToggleAll();
        });
    }

    items.forEach(function (d) {
        d.addEventListener('toggle', updateToggleAll);
    });

    // 각 단계 하단 '다음 단계 보기' 버튼 클릭 시 다음 아코디언을 열고 부드럽게 이동
    section.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('.sl-next-btn[data-next]');
        if (!btn) return;
        var targetId = btn.getAttribute('data-next');
        var nextDetails = targetId && document.getElementById(targetId);
        if (!nextDetails) return;
        nextDetails.open = true;
        updateToggleAll();
        nextDetails.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
        var summary = nextDetails.querySelector('summary');
        if (summary) {
            try { summary.focus({ preventScroll: true }); } catch (err) {}
        }
    });

    // 전략 바로가기(.sl-jump): 해당 전략을 펼치고 그 위치로 이동
    var jump = section.querySelector('.sl-jump');
    if (jump) {
        jump.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('a[data-sl-jump]');
            if (!a) return;
            var target = document.getElementById(a.getAttribute('data-sl-jump'));
            if (!target) return;
            e.preventDefault();
            e.stopPropagation();
            target.open = true;
            updateToggleAll();
            target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
        });
    }

    // 직접 해시(#sl-step-N)로 진입했을 때 해당 단계 자동 펼침
    function openHashStep() {
        var h = location.hash;
        if (!h || h.indexOf('#sl-step-') !== 0) return;
        var target = document.getElementById(h.slice(1));
        if (target && target.tagName === 'DETAILS') {
            target.open = true;
            updateToggleAll();
        }
    }

    openHashStep();
    window.addEventListener('hashchange', openHashStep);
    updateToggleAll();
})();

/* KOTRA 활용사례: 2026·2025 성공사례집 요약 두 메뉴(탭) 전환 (2026-12-28)
   기본은 최신 2026. 주소가 2025 쪽(#k-cases-2025, #k-cases-1, #k-cases-2)이나 2026 쪽(#k26-…)을 가리키면 그 탭을 연다. */
(function () {
    'use strict';
    var bar = document.getElementById('kcTabs');
    if (!bar) return;
    var tabs = Array.prototype.slice.call(bar.querySelectorAll('.pf-tab[data-kc]'));
    function panel(t) { return document.getElementById(t.getAttribute('aria-controls')); }
    function show(key, focus) {
        tabs.forEach(function (t) {
            var on = t.getAttribute('data-kc') === key;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.setAttribute('tabindex', on ? '0' : '-1');
            var p = panel(t);
            if (p) p.hidden = !on;
            if (on && focus) t.focus();
        });
    }
    tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { show(t.getAttribute('data-kc')); });
        t.addEventListener('keydown', function (e) {
            var k = e.key, n = -1;
            if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % tabs.length;
            else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
            else if (k === 'Home') n = 0;
            else if (k === 'End') n = tabs.length - 1;
            if (n < 0) return;
            e.preventDefault();
            show(tabs[n].getAttribute('data-kc'), true);
        });
    });
    function fromHash() {
        var id = (location.hash || '').slice(1);
        if (!id) return false;
        var el = document.getElementById(id);
        if (!el) return false;
        if (el.tagName === 'DETAILS') el.open = true;
        for (var i = 0; i < tabs.length; i++) {
            var p = panel(tabs[i]);
            if (p && p.contains(el)) {
                var wasHidden = p.hidden;
                show(tabs[i].getAttribute('data-kc'));
                if (wasHidden) el.scrollIntoView({ block: 'start' });
                return true;
            }
        }
        return false;
    }
    /* 종합분석 탭(2026-12-29): 다른 탭 안 기업 행(#k26-…·#k25-…)이나 유형 카드(#kcs-…)로 가는 링크를 누르면
       그 탭을 먼저 연다. 스크롤은 뒤에 등록된 back-nav.js가 맡는다(이 파일이 먼저 불러와져 먼저 실행된다). */
    var box = document.getElementById('k-cases');
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a || !box || !box.contains(a)) return;
        var el = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
        if (!el || !box.contains(el)) return;
        if (el.tagName === 'DETAILS') el.open = true;
        for (var i = 0; i < tabs.length; i++) {
            var p = panel(tabs[i]);
            if (p && p.contains(el)) {
                if (p.hidden) show(tabs[i].getAttribute('data-kc'));
                break;
            }
        }
        if (el.tagName === 'TR') {
            el.classList.remove('kc-hit');
            void el.offsetWidth;
            el.classList.add('kc-hit');
        }
    });
    show('2026');
    fromHash();
    window.addEventListener('hashchange', fromHash);
})();
