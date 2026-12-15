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

/* 금융 우대조건 섹션 (#preferential-conditions): 카테고리 필터 · 실시간 검색 · 모두 펼치기/접기 */
(function () {
    'use strict';

    var section = document.getElementById('preferential-conditions');
    if (!section) return;

    var tabs = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-tab'));
    var cards = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-card'));
    var list = section.querySelector('.pf-pref-list');
    var toggleAllBtn = section.querySelector('#pfToggleAllBtn');
    var searchInput = section.querySelector('#pfPrefSearch');
    var clearBtn = section.querySelector('#pfPrefSearchClear');
    var statusBox = section.querySelector('#pfPrefStatus');
    var emptyBox = section.querySelector('#pfPrefEmpty');
    var showAllBtn = section.querySelector('#pfPrefShowAllBtn');
    var resetBtn = section.querySelector('#pfPrefResetBtn');
    var qtags = Array.prototype.slice.call(section.querySelectorAll('.pf-pref-qtag'));
    if (!tabs.length || !cards.length || !toggleAllBtn) return;

    var activeFilter = 'all';
    var defaultOpenIds = {};

    // 카드별 검색용 정규화 텍스트와 기본 펼침 상태 캐싱
    var cardMeta = cards.map(function (card) {
        if (card.open && card.id) defaultOpenIds[card.id] = true;
        var cats = (card.getAttribute('data-category') || '').trim().split(/\s+/).filter(Boolean);
        var kw = card.getAttribute('data-keywords') || '';
        var raw = (card.textContent || '') + ' ' + kw;
        var items = Array.prototype.slice.call(card.querySelectorAll('.pf-pref-ul li'));
        var itemTexts = items.map(function (li) {
            return normalize(li.textContent || '');
        });
        return {
            el: card,
            cats: cats,
            haystack: normalize(raw),
            haystackCompact: normalize(raw).replace(/\s+/g, ''),
            items: items,
            itemTexts: itemTexts
        };
    });

    function normalize(str) {
        return (str || '').toLowerCase().replace(/[·ㆍ\/,&()\[\]<>]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function tokenize(q) {
        var norm = normalize(q);
        return norm ? norm.split(' ').filter(Boolean) : [];
    }

    function matchesQuery(meta, tokens) {
        if (!tokens.length) return true;
        return tokens.every(function (tok) {
            return meta.haystack.indexOf(tok) >= 0 || meta.haystackCompact.indexOf(tok) >= 0;
        });
    }

    function matchesCategory(meta, filter) {
        return filter === 'all' || meta.cats.indexOf(filter) >= 0;
    }

    // 탭 라벨의 (N) 숫자를 실제 카드 수와 동기화
    tabs.forEach(function (tab) {
        var f = tab.getAttribute('data-filter');
        var cnt = cardMeta.filter(function (m) { return matchesCategory(m, f); }).length;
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

    function syncQuickTags(rawQ) {
        var normQ = normalize(rawQ);
        qtags.forEach(function (btn) {
            var q = normalize(btn.getAttribute('data-q') || '');
            btn.classList.toggle('is-active', !!normQ && normQ === q);
        });
    }

    function setActiveTab(filter) {
        activeFilter = filter || 'all';
        tabs.forEach(function (t) {
            var on = t.getAttribute('data-filter') === activeFilter;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (list) list.setAttribute('data-active', activeFilter);
    }

    function applyFilter(opts) {
        opts = opts || {};
        var rawQ = searchInput ? searchInput.value.trim() : '';
        var tokens = tokenize(rawQ);
        var hasQuery = tokens.length > 0;

        if (clearBtn) clearBtn.hidden = !rawQ;
        syncQuickTags(rawQ);

        var visibleCount = 0;
        var allTabMatchCount = 0;
        var matchedItemCount = 0;
        var visibleMetas = [];

        cardMeta.forEach(function (meta) {
            var qOk = matchesQuery(meta, tokens);
            if (qOk) allTabMatchCount++;
            var show = matchesCategory(meta, activeFilter) && qOk;
            meta.el.classList.toggle('is-hidden', !show);

            // 검색 중에는 일치하는 항목(li) 강조
            var cardLiMatches = 0;
            meta.items.forEach(function (li, idx) {
                var liHit = hasQuery && show && tokens.some(function (tok) {
                    return meta.itemTexts[idx].indexOf(tok) >= 0 ||
                        meta.itemTexts[idx].replace(/\s+/g, '').indexOf(tok) >= 0;
                });
                li.classList.toggle('is-match', liHit);
                if (liHit) cardLiMatches++;
            });

            if (show) {
                visibleCount++;
                matchedItemCount += cardLiMatches;
                visibleMetas.push(meta);
            }
        });

        // 검색 결과 1~5개면 자동 펼침, 검색어를 비우면 기본 펼침 복원
        if (opts.fromSearch) {
            if (hasQuery && visibleCount > 0 && visibleCount <= 5) {
                visibleMetas.forEach(function (m) { m.el.open = true; });
            } else if (!hasQuery) {
                cards.forEach(function (c) { c.open = !!(c.id && defaultOpenIds[c.id]); });
            }
        }

        // 상태 표시줄
        if (statusBox) {
            if (hasQuery) {
                statusBox.hidden = false;
                var msg = '“' + rawQ + '” 검색 결과: 우대조건 ' + visibleCount + '개 카드';
                if (matchedItemCount > 0) msg += ' (일치 항목 ' + matchedItemCount + '건)';
                statusBox.textContent = '';
                var span = document.createElement('span');
                span.textContent = msg;
                statusBox.appendChild(span);
                var clr = document.createElement('button');
                clr.type = 'button';
                clr.className = 'pf-pref-status-btn';
                clr.textContent = '검색 초기화';
                clr.addEventListener('click', function () {
                    if (searchInput) searchInput.value = '';
                    applyFilter({ fromSearch: true });
                    if (searchInput) searchInput.focus();
                });
                statusBox.appendChild(clr);
            } else {
                statusBox.hidden = true;
                statusBox.textContent = '';
            }
        }

        // 결과 없음 박스
        if (emptyBox) {
            emptyBox.hidden = visibleCount > 0;
            if (showAllBtn) {
                if (visibleCount === 0 && activeFilter !== 'all' && allTabMatchCount > 0) {
                    showAllBtn.hidden = false;
                    showAllBtn.textContent = '전체 보기에서 ' + allTabMatchCount + '개 카드 보기';
                } else {
                    showAllBtn.hidden = true;
                }
            }
        }

        updateToggleLabel();
    }

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            setActiveTab(tab.getAttribute('data-filter'));
            applyFilter();
        });
    });

    if (searchInput) {
        searchInput.addEventListener('input', function () {
            applyFilter({ fromSearch: true });
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', function () {
            if (searchInput) {
                searchInput.value = '';
                searchInput.focus();
            }
            applyFilter({ fromSearch: true });
        });
    }

    qtags.forEach(function (btn) {
        btn.addEventListener('click', function () {
            if (!searchInput) return;
            var q = btn.getAttribute('data-q') || '';
            if (normalize(searchInput.value) === normalize(q)) {
                searchInput.value = '';
            } else {
                searchInput.value = q;
                setActiveTab('all');
            }
            applyFilter({ fromSearch: true });
        });
    });

    if (showAllBtn) {
        showAllBtn.addEventListener('click', function () {
            setActiveTab('all');
            applyFilter({ fromSearch: true });
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', function () {
            if (searchInput) searchInput.value = '';
            setActiveTab('all');
            applyFilter({ fromSearch: true });
        });
    }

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
        if (searchInput && searchInput.value) {
            searchInput.value = '';
        }
        var tabName = card.getAttribute('data-pref-tab');
        if (tabName) {
            setActiveTab(tabName);
        } else if (card.classList.contains('is-hidden')) {
            setActiveTab('all');
        }
        applyFilter();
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
