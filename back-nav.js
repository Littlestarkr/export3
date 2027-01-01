// 하위 페이지 공통: 이전 화면(왼쪽 아래), 맨 위로, 홈(오른쪽 아래), 목차로 돌아가기
(function () {
    'use strict';
    function reduceMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

    var returnScrollY = null;

    function restoreScrollY(y) {
        var de = document.documentElement;
        function apply() {
            de.style.scrollBehavior = 'auto';
            void de.offsetHeight;
            try { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); }
            catch (err) { window.scrollTo(0, y); }
            de.style.scrollBehavior = '';
        }
        apply();
        requestAnimationFrame(apply);
        setTimeout(apply, 60);
    }

    function goBack() {
        if (history.state && history.state.pfReturn) {
            history.back();
            return;
        }
        var sameSite = false;
        try { sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
        if (sameSite && history.length > 1) {
            // 수출 가이드는 질문마다 history 항목을 쌓는다(egDepth). 그 항목들을 건너뛰어 직전 페이지로 간다
            var d = 0;
            try { d = (history.state && typeof history.state.egDepth === 'number') ? history.state.egDepth : 0; } catch (e) {}
            if (d > 0) history.go(-(d + 1)); else history.back();
        } else {
            location.href = 'index.html#services';
        }
    }

    // 떠다니는 버튼
    var bar = document.createElement('div');
    bar.className = 'pf-floatnav';
    bar.innerHTML = '<button type="button" class="pf-fn-back"><i class="fa-solid fa-arrow-left"></i> 이전 화면</button>' +
        '<button type="button" class="pf-fn-top" aria-label="맨 위로"><i class="fa-solid fa-arrow-up"></i></button>';
    document.body.appendChild(bar);
    bar.querySelector('.pf-fn-back').addEventListener('click', goBack);
    var home = document.createElement('div');
    home.className = 'pf-floatnav pf-floatnav-r';
    home.innerHTML = '<a href="index.html" class="pf-fn-home"><i class="fa-solid fa-house"></i> 홈</a>';
    document.body.appendChild(home);
    bar.querySelector('.pf-fn-top').addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    });

    // 각 세부 항목 끝에 '목차로 돌아가기'
    var n = 0;
    document.querySelectorAll('.pf-grp').forEach(function (grp) {
        var box = grp.closest('.pf-panel, .pf-section');
        var jump = box && box.querySelector('.pf-jump');
        if (!jump) return;
        if (!jump.id) jump.id = 'pfjump-' + (++n);
        var a = document.createElement('a');
        a.className = 'pf-uplink';
        a.href = '#' + jump.id;
        a.innerHTML = '<i class="fa-solid fa-arrow-up"></i> 목차로 돌아가기';
        grp.appendChild(a);
    });

    // 주소에 #가 붙은 채로 열리면 부드러운 스크롤이 긴 문서에서 중간에 멈추고, 글꼴·이미지가 늦게 들어오면 문서 높이가 바뀌어 위치가 어긋난다.
    // 그래서 즉시 이동한 뒤, 사용자가 직접 스크롤하기 전까지 로딩이 끝나는 동안 몇 차례 다시 맞춘다.
    (function () {
        var h = location.hash;
        if (h.length < 2) return;
        var id;
        try { id = decodeURIComponent(h.slice(1)); } catch (e) { return; }
        var t = document.getElementById(id);
        if (!t || t.hidden) return;
        var de = document.documentElement;
        var active = true;
        function jump() {
            if (!active) return;
            de.style.scrollBehavior = 'auto';
            t.scrollIntoView();
            de.style.scrollBehavior = '';
        }
        function stop() { active = false; }
        ['wheel', 'touchstart', 'mousedown', 'keydown'].forEach(function (ev) {
            window.addEventListener(ev, stop, { passive: true, once: true });
        });
        jump();
        window.addEventListener('load', jump);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(jump);
        [300, 800, 1600].forEach(function (ms) { setTimeout(jump, ms); });
        setTimeout(stop, 2000);
    })();

    function pushBackReturn(href, scrollY) {
        var y = (typeof scrollY === 'number') ? scrollY : window.scrollY;
        try {
            if (history.state && history.state.pfReturn) {
                history.replaceState({ pfReturn: true }, '', href);
            } else {
                returnScrollY = y;
                var prev = {};
                if (history.state && typeof history.state === 'object') {
                    Object.keys(history.state).forEach(function (k) { prev[k] = history.state[k]; });
                }
                prev.pfScrollY = y;
                history.replaceState(prev, '', location.href);
                history.pushState({ pfReturn: true }, '', href);
            }
        } catch (err) {}
    }
    window.pfPushBackReturn = pushBackReturn;

    // 페이지 안 이동은 기본적으로 history 항목을 쌓지 않아 '이전 화면'이 직전 페이지로 간다.
    // 단, data-back-return 속성이 붙은 링크(예: 단계별 도표·수출캘린더 버튼)는 history를 1단계 쌓아
    // '이전 화면'·브라우저 뒤로가기로 방금 보던 위치로 바로 돌아올 수 있게 한다.
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href^="#"]');
        if (!a || a.getAttribute('href').length < 2) return;
        var href = a.getAttribute('href');
        var t = document.getElementById(decodeURIComponent(href.slice(1)));
        if (!t || t.hidden) return;
        e.preventDefault();
        if (t.tagName === 'DETAILS' && (t.classList.contains('qa-item') || t.classList.contains('sl-item'))) {
            t.open = true;
        }
        // 접힌 칸 안에 든 대상이면 바깥 칸도 펼친다(2027-01-01)
        for (var p = t.parentElement && t.parentElement.closest('details.qa-item, details.sl-item'); p; p = p.parentElement && p.parentElement.closest('details.qa-item, details.sl-item')) {
            p.open = true;
        }
        if (a.hasAttribute('data-back-return')) {
            pushBackReturn(href);
        } else {
            try { history.replaceState(history.state, '', href); } catch (err) {}
        }
        t.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
        if (a.classList.contains('skip-link')) { try { t.focus({ preventScroll: true }); } catch (err) {} }
    });

    window.addEventListener('popstate', function (e) {
        var st = e.state;
        if (st && st.pfReturn) {
            if (location.hash.length > 1) {
                var id;
                try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { return; }
                var t = document.getElementById(id);
                if (t && !t.hidden) {
                    var de = document.documentElement;
                    de.style.scrollBehavior = 'auto';
                    t.scrollIntoView();
                    de.style.scrollBehavior = '';
                }
            }
            return;
        }
        var y = (returnScrollY !== null) ? returnScrollY : (st && typeof st.pfScrollY === 'number' ? st.pfScrollY : null);
        if (y !== null) {
            returnScrollY = null;
            restoreScrollY(y);
        }
    });
})();

// 방문 통계: 카카오톡 문의(오픈채팅) 링크 클릭 1건 기록. 개인정보는 보내지 않는다.
// GA 이벤트 이름 'kakao_click', 매개변수 link_area = 'home_contact'(홈 상담 영역) / 'page_cta'(하위 페이지 하단 상담 안내) / 'export_guide'(수출 가이드 결과의 상담 상자).
(function () {
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href*="open.kakao.com"]');
        if (!a) return;
        try {
            if (typeof gtag === 'function') {
                gtag('event', 'kakao_click', {
                    link_area: a.closest('.eg-consult') ? 'export_guide' : a.closest('#contact') ? 'home_contact' : (a.closest('.pf-cta') ? 'page_cta' : 'other'),
                    transport_type: 'beacon'
                });
            }
        } catch (err) {}
    });
})();
