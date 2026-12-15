/* 수출 실무 도구함 (export-tools.html)
   1. 수출 단가 계산기 (EXW · FCA · FOB · CFR · CPT · CIF · CIP)
   2. 영문 바이어 메일 템플릿 5종
   3. 초보용 수출 용어사전 (33개 핵심 용어)
   모든 계산과 문구 생성은 브라우저 안에서만 동작하며 서버로 전송되지 않습니다. */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.et-tab'));
    var panels = {
        calc: $('panel-calc'),
        mail: $('panel-mail'),
        glossary: $('panel-glossary')
    };

    function activateTab(key, pushHash) {
        if (!panels[key]) key = 'calc';
        tabs.forEach(function (t) {
            var on = t.getAttribute('data-tab') === key;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        Object.keys(panels).forEach(function (k) {
            if (panels[k]) panels[k].hidden = (k !== key);
        });
        if (pushHash && history.replaceState) {
            history.replaceState(null, '', '#' + key);
        }
    }

    tabs.forEach(function (t) {
        t.addEventListener('click', function () {
            activateTab(t.getAttribute('data-tab'), true);
        });
    });

    function initTabFromUrl() {
        var h = (location.hash || '').replace(/^#/, '').toLowerCase();
        var q = '';
        try { q = (new URLSearchParams(location.search).get('tab') || '').toLowerCase(); } catch (e) {}
        var target = panels[h] ? h : (panels[q] ? q : 'calc');
        activateTab(target, false);
    }

    window.addEventListener('hashchange', function () {
        var h = (location.hash || '').replace(/^#/, '').toLowerCase();
        if (panels[h]) activateTab(h, false);
        else openDeepHash(true);
    });

    // 통합 검색 '내용 일치'에서 온 주소(2026-12-15): #gl-<영문 용어> = 용어 카드, #mail-<틀 id> = 메일 틀.
    // 용어 카드 id는 영문 이름(en)에서 만든다(.github/scripts/build_search_content.mjs 의 glSlug와 같은 규칙).
    function glSlug(en) {
        return String(en || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }
    function scrollToEl(el) {
        if (!el) return;
        // 브라우저가 페이지를 다 불러온 뒤 주소의 #카드로 한 번 더 옮기므로(탭 줄에 가려짐) 조금 뒤에 다시 맞춘다
        [0, 400].forEach(function (ms) { setTimeout(go, ms); });
        if (document.readyState !== 'complete') window.addEventListener('load', function () { setTimeout(go, 0); }, { once: true });
        function go() {
            var de = document.documentElement;
            de.style.scrollBehavior = 'auto';
            el.scrollIntoView({ block: 'start' });
            // 위에 붙어 있는 탭 줄(.et-tabs-bar, sticky)에 가리지 않게 그 아래로 내린다
            var bar = document.querySelector('.et-tabs-bar');
            var gap = bar ? bar.getBoundingClientRect().bottom + 12 - el.getBoundingClientRect().top : 0;
            if (gap > 0) window.scrollBy(0, -gap);
            de.style.scrollBehavior = '';
        }
    }
    function openDeepHash(fromEvent) {
        var h = (location.hash || '').replace(/^#/, '').toLowerCase();
        var m = h.match(/^gl-([a-z0-9-]+)$/);
        if (m && typeof GLOSSARY !== 'undefined') {
            activateTab('glossary', false);
            var card = document.getElementById(h);
            if (!card) {
                // 분류·검색어로 가려져 있으면 전체로 되돌린다
                activeCat = '전체';
                if ($('glossSearch')) $('glossSearch').value = '';
                renderGlossCats();
                renderGlossary();
                card = document.getElementById(h);
            }
            if (card) {
                Array.prototype.forEach.call(document.querySelectorAll('.et-gloss-card.is-hit'), function (c) { c.classList.remove('is-hit'); });
                card.classList.add('is-hit');
                scrollToEl(card);
            }
            return;
        }
        m = h.match(/^mail-([a-z0-9-]+)$/);
        if (m && typeof MAIL_TEMPLATES !== 'undefined') {
            var tpl = MAIL_TEMPLATES.filter(function (t) { return t.id === m[1]; })[0];
            if (!tpl) return;
            activateTab('mail', false);
            activeMailId = tpl.id;
            renderMailPicker();
            renderMail();
            scrollToEl($('mailPicker'));
        }
    }

    function copyText(text, toastEl, msg) {
        var done = function () {
            if (!toastEl) return;
            toastEl.textContent = msg || '클립보드에 복사했습니다.';
            clearTimeout(toastEl._t);
            toastEl._t = setTimeout(function () { toastEl.textContent = ''; }, 2800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(function () {
                fallbackCopy(text);
                done();
            });
        } else {
            fallbackCopy(text);
            done();
        }
    }

    function fallbackCopy(text) {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
    }

    /* ============================================================
       1. 수출 단가 계산기 (EXW · FCA · FOB · CFR · CPT · CIF · CIP)
       ============================================================ */
    var DEFAULTS = {
        cProduct: 'K-Food Gim Snack (50g)',
        cUnit: 'EA',
        cQty: 5000,
        cFx: 1400,
        cUnitCost: 1800,
        cMargin: 25,
        cPack: 350000,
        cInland: 450000,
        cCustoms: 400000,
        cBuffer: 1.5,
        cFreight: 1200,
        cFreightCur: 'USD',
        cInsRate: 0.35,
        cFocus: 'FOB'
    };

    function numVal(id, minVal) {
        var el = $(id);
        var v = parseFloat(el ? el.value : 0);
        if (!isFinite(v)) v = 0;
        if (minVal !== undefined && v < minVal) v = minVal;
        return v;
    }

    function fmtUsd(v) {
        return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function fmtKrw(v) {
        return Math.round(v).toLocaleString('ko-KR') + '원';
    }

    var lastCalc = null;

    function recalc() {
        var product = ($('cProduct') ? $('cProduct').value.trim() : '') || 'Export Item';
        var unit = ($('cUnit') ? $('cUnit').value.trim() : '') || 'EA';
        var qty = Math.max(1, Math.round(numVal('cQty', 1)));
        var fx = Math.max(100, numVal('cFx', 100));
        var unitCost = numVal('cUnitCost', 0);
        var marginPct = numVal('cMargin', 0);
        var packKrw = numVal('cPack', 0);
        var inlandKrw = numVal('cInland', 0);
        var customsKrw = numVal('cCustoms', 0);
        var bufferPct = numVal('cBuffer', 0);
        var freightRaw = numVal('cFreight', 0);
        var freightCur = $('cFreightCur') ? $('cFreightCur').value : 'USD';
        var insRatePct = Math.min(20, numVal('cInsRate', 0));
        var focus = $('cFocus') ? $('cFocus').value : 'FOB';

        var baseGoodsKrw = unitCost * qty * (1 + marginPct / 100);
        var exwKrw = (baseGoodsKrw + packKrw) * (1 + bufferPct / 100);
        var domesticKrw = (inlandKrw + customsKrw) * (1 + bufferPct / 100);
        var fobKrw = exwKrw + domesticKrw;

        var freightKrw = freightCur === 'USD' ? freightRaw * fx : freightRaw;
        var cfrKrw = fobKrw + freightKrw;

        var insRate = insRatePct / 100;
        var denom = 1 - (1.1 * insRate);
        var cifKrw = denom > 0.05 ? (cfrKrw / denom) : cfrKrw;
        var insKrw = Math.max(0, cifKrw - cfrKrw);

        // 개당 USD 단가를 센트 단위로 먼저 확정하고, 총액 = 단가 × 수량 (PI 단가 × 수량 = 총액 일치)
        function toUsd(krw) {
            return Math.round(krw / fx / qty * 100) / 100 * qty;
        }
        var rows = [
            { code: 'EXW', label: 'EXW (공장인도)', krw: exwKrw, usd: toUsd(exwKrw) },
            { code: 'FCA', label: 'FCA (운송인인도)', krw: fobKrw, usd: toUsd(fobKrw) },
            { code: 'FOB', label: 'FOB (본선인도)', krw: fobKrw, usd: toUsd(fobKrw) },
            { code: 'CPT', label: 'CPT (운송비지급)', krw: cfrKrw, usd: toUsd(cfrKrw) },
            { code: 'CFR', label: 'CFR (운임포함)', krw: cfrKrw, usd: toUsd(cfrKrw) },
            { code: 'CIP', label: 'CIP (운송비\u2060·\u2060보험료지급)', krw: cifKrw, usd: toUsd(cifKrw) },
            { code: 'CIF', label: 'CIF (운임·보험료포함)', krw: cifKrw, usd: toUsd(cifKrw) }
        ];
        // FCA·CPT·CIP는 이 계산기에서 같은 비용 구성(FOB·CFR·CIF)과 같은 금액으로 본다.
        // 실제로는 인도 장소·운송 방식에 따라 국내 비용이 다르고, CIP는 ICC(A) 조건이라 보험료율이 더 높을 수 있다.

        var focused = rows.filter(function (r) { return r.code === focus; })[0] || rows[2];

        var intlOff = focus === 'EXW' || focus === 'FCA' || focus === 'FOB';
        if ($('calcIntlNote')) $('calcIntlNote').hidden = !intlOff;
        if ($('calcIntlRow')) $('calcIntlRow').classList.toggle('is-muted', intlOff);

        if ($('calcFocusBadge')) $('calcFocusBadge').textContent = '주력 제시 조건 · ' + focused.label;
        if ($('calcFocusUnit')) $('calcFocusUnit').textContent = fmtUsd(focused.usd / qty) + ' / ' + unit;
        if ($('calcFocusUnitKrw')) $('calcFocusUnitKrw').textContent = '약 ' + fmtKrw(focused.krw / qty) + ' / ' + unit + ' (환율 ' + fx.toLocaleString('ko-KR') + '원)';
        if ($('calcFocusTotal')) $('calcFocusTotal').textContent = fmtUsd(focused.usd);
        if ($('calcFocusTotalKrw')) $('calcFocusTotalKrw').textContent = '약 ' + fmtKrw(focused.krw) + ' · 총 ' + qty.toLocaleString('ko-KR') + ' ' + unit;

        var tbody = $('calcTableBody');
        if (tbody) {
            tbody.textContent = '';
            rows.forEach(function (r) {
                var tr = document.createElement('tr');
                if (r.code === focus) tr.className = 'is-focus';
                var td1 = document.createElement('td');
                td1.textContent = r.label;
                var td2 = document.createElement('td');
                td2.textContent = fmtUsd(r.usd / qty);
                var td3 = document.createElement('td');
                td3.textContent = fmtUsd(r.usd);
                var td4 = document.createElement('td');
                td4.textContent = fmtKrw(r.krw);
                tr.appendChild(td1);
                tr.appendChild(td2);
                tr.appendChild(td3);
                tr.appendChild(td4);
                tbody.appendChild(tr);
            });
        }

        // CIF 원가 구성 비중 바
        var bar = $('calcBar');
        var legend = $('calcLegend');
        if (bar && legend && cifKrw > 0) {
            var segs = [
                { cls: 'et-seg-base', name: '제품원가·마진·포장', pct: (exwKrw / cifKrw) * 100 },
                { cls: 'et-seg-dom', name: '국내물류·통관', pct: (domesticKrw / cifKrw) * 100 },
                { cls: 'et-seg-frt', name: '국제운임', pct: (freightKrw / cifKrw) * 100 },
                { cls: 'et-seg-ins', name: '적하보험료', pct: (insKrw / cifKrw) * 100 }
            ];
            bar.textContent = '';
            legend.textContent = '';
            segs.forEach(function (s) {
                var div = document.createElement('div');
                div.className = 'et-bar-seg ' + s.cls;
                div.style.width = Math.max(0, s.pct).toFixed(2) + '%';
                bar.appendChild(div);

                var li = document.createElement('li');
                var dot = document.createElement('span');
                dot.className = 'et-dot ' + s.cls;
                li.appendChild(dot);
                li.appendChild(document.createTextNode(s.name + ' ' + s.pct.toFixed(1) + '%'));
                legend.appendChild(li);
            });
        }

        lastCalc = {
            product: product,
            unit: unit,
            qty: qty,
            fx: fx,
            focus: focused,
            rows: rows
        };
        saveCalc();
    }

    /* 단가 계산 결과 → 영문 메일·수출서류 작성기의 단가 칸에 흐린 기본값(placeholder)으로 보여 준다.
       고객이 계산기 값을 직접 바꾼 뒤에만 이 기기 localStorage 'etCalcLast'에 남긴다(서버 전송 없음).
       담는 값: 품목명·단위·수량·환율·주력 조건·인코텀즈별 개당 USD 단가. '초기화'를 누르면 지운다. */
    var CALC_KEY = 'etCalcLast';
    var CR = window.CalcRecords;
    var calcTouched = false;
    function calcSnapshot() {
        var o = { v: 1, t: Date.now(), product: lastCalc.product, unit: lastCalc.unit, qty: lastCalc.qty, fx: lastCalc.fx, focus: lastCalc.focus.code, cur: 'USD', prices: {} };
        lastCalc.rows.forEach(function (r) { o.prices[r.code] = Math.round(r.usd / lastCalc.qty * 100) / 100; });
        return o;
    }
    function saveCalc() {
        if (!calcTouched || !lastCalc) return;
        try { localStorage.setItem(CALC_KEY, JSON.stringify(calcSnapshot())); } catch (e) { /* 저장 못 하면 흐린 값만 안 나온다 */ }
        if (mailReady) syncPricePh();
    }
    // 'USD 1.85 / EA (FOB Busan)' 모양의 제시 단가 글자
    function priceText(code, usdUnit, unit) {
        var portSuffix = code === 'EXW' ? 'EXW Korea'
            : code === 'FOB' ? 'FOB Busan'
            : code === 'FCA' ? 'FCA [Named Place], Korea'
            : (code === 'CPT' || code === 'CIP') ? code + ' [Named Place of Destination]'
            : code + ' Destination Port';
        return 'USD ' + Number(usdUnit).toFixed(2) + ' / ' + unit + ' (' + portSuffix + ')';
    }
    // 영문 메일에 쓸 계산 기록: 메일 탭에서 고른 원본·수정본, 고르지 않았으면 가장 최근 계산
    var mailCalcId = '';
    function readCalc() { return CR ? CR.pick(mailCalcId) : null; }
    function calcPriceText() {
        var c = readCalc();
        return c ? priceText(c.focus, c.prices[c.focus], c.unit) : '';
    }

    ['cProduct', 'cUnit', 'cQty', 'cFx', 'cUnitCost', 'cMargin', 'cPack', 'cInland', 'cCustoms', 'cBuffer', 'cFreight', 'cFreightCur', 'cInsRate', 'cFocus'].forEach(function (id) {
        var el = $(id);
        if (!el) return;
        var on = function () { calcTouched = true; recalc(); noteCalcEdit(); };
        el.addEventListener('input', on);
        el.addEventListener('change', on);
    });

    Array.prototype.slice.call(document.querySelectorAll('.et-preset')).forEach(function (btn) {
        btn.addEventListener('click', function () {
            if ($('cFx')) $('cFx').value = btn.getAttribute('data-fx');
            calcTouched = true;
            recalc();
        });
    });

    if ($('calcResetBtn')) {
        $('calcResetBtn').addEventListener('click', function () {
            Object.keys(DEFAULTS).forEach(function (k) {
                if ($(k)) $(k).value = DEFAULTS[k];
            });
            calcTouched = false;
            try { localStorage.removeItem(CALC_KEY); } catch (e) { /* 무시 */ }
            viewingCalc = null;
            recalc();
            renderCalcHist();
            if (mailReady) syncPricePh();
        });
    }

    /* 저장한 단가 계산: '이 기기에 저장'을 누를 때만 localStorage 'etCalcHist'(최대 20건, calc-records.js)에 남긴다.
       저장한 계산을 '보기'로 불러와 고친 뒤 저장하면 원본은 두고 '수정본 N'을 새로 만든다. 서버 전송 없음. */
    var CALC_FIELDS = Object.keys(DEFAULTS);
    var viewingCalc = null, calcEditNoted = false;
    function calcInputs() {
        var o = {};
        CALC_FIELDS.forEach(function (id) { o[id] = $(id) ? String($(id).value).trim() : ''; });
        return o;
    }
    function sameInputs(a, b) {
        return CALC_FIELDS.every(function (k) { return String((a || {})[k] == null ? '' : a[k]) === String((b || {})[k] == null ? '' : b[k]); });
    }
    function calcMsg(t) { if ($('calcHistMsg')) $('calcHistMsg').textContent = t; }
    function noteCalcEdit() {
        if (!viewingCalc || calcEditNoted || !CR) return;
        var r = CR.get(viewingCalc);
        if (!r || sameInputs(r.inp, calcInputs())) return;
        calcEditNoted = true;
        calcMsg('‘' + CR.kind(r) + '’ 값을 고쳤습니다. ‘이 기기에 저장’을 누르면 ‘' + CR.kind(r) + '’은(는) 그대로 두고 수정본이 새로 생깁니다.');
    }
    function renderCalcHist() {
        var ul = $('calcHistList');
        if (!ul || !CR) return;
        var h = CR.grouped();
        $('calcHistCnt').textContent = h.length ? '(' + h.length + '건)' : '';
        $('calcHistEmpty').hidden = h.length > 0;
        ul.textContent = '';
        h.forEach(function (o) {
            var li = document.createElement('li');
            li.className = (o.root ? 'lh-rev' : '') + (viewingCalc === o.id ? ' is-viewing' : '');
            var txt = document.createElement('span');
            txt.className = 'lh-t';
            var tag = document.createElement('span');
            tag.className = 'lh-tag' + (o.root ? ' is-rev' : '');
            tag.textContent = CR.kind(o);
            txt.appendChild(tag);
            var b = document.createElement('strong');
            b.textContent = o.product || '품목 미입력';
            txt.appendChild(b);
            txt.appendChild(document.createTextNode(' · ' + CR.unitText(o) + ' · ' + Number(o.qty).toLocaleString('ko-KR') + ' ' + o.unit + ' · ' + CR.stamp(o.t)));
            if (o.root) {
                var src = CR.get(o.from) || CR.get(o.root);
                var sub = document.createElement('span');
                sub.className = 'lh-sub';
                sub.textContent = src ? '‘' + CR.kind(src) + '’(' + CR.stamp(src.t) + ')을 고친 것' : '고친 기록은 삭제됨';
                txt.appendChild(sub);
            }
            var btns = document.createElement('span');
            btns.className = 'lh-btns';
            var view = document.createElement('button');
            view.type = 'button'; view.className = 'lh-btn'; view.textContent = '보기';
            view.addEventListener('click', function () {
                CALC_FIELDS.forEach(function (id) { if ($(id) && o.inp && id in o.inp) $(id).value = o.inp[id]; });
                viewingCalc = o.id;
                calcEditNoted = false;
                calcTouched = true;
                recalc();
                renderCalcHist();
                calcMsg('‘' + CR.kind(o) + '’ 계산을 불러왔습니다. 항목을 고친 뒤 ‘이 기기에 저장’을 누르면 이 기록은 그대로 두고 수정본이 새로 생깁니다.');
                track('tools_calc_hist', { act: 'view', kind: o.root ? 'rev' : 'orig' });
            });
            var del = document.createElement('button');
            del.type = 'button'; del.className = 'lh-btn is-del'; del.textContent = '삭제';
            var armed = null;
            del.addEventListener('click', function () {
                if (!armed) {
                    del.textContent = '삭제 확인';
                    del.classList.add('is-armed');
                    armed = setTimeout(function () { armed = null; del.textContent = '삭제'; del.classList.remove('is-armed'); }, 4000);
                    return;
                }
                clearTimeout(armed);
                CR.save(CR.list().filter(function (x) { return x.id !== o.id; }));
                if (viewingCalc === o.id) viewingCalc = null;
                renderCalcHist();
                if (mailReady) syncPricePh();
                calcMsg('‘' + CR.kind(o) + '’ 1건을 이 기기에서 삭제했습니다' + (o.root ? '.' : '(이 원본을 고친 수정본은 남아 있습니다).'));
                track('tools_calc_hist', { act: 'delete' });
            });
            btns.appendChild(view);
            btns.appendChild(del);
            li.appendChild(txt);
            li.appendChild(btns);
            ul.appendChild(li);
        });
    }
    if ($('calcSaveBtn') && CR) {
        $('calcSaveBtn').addEventListener('click', function () {
            if (!lastCalc) recalc();
            var inp = calcInputs(), base = viewingCalc ? CR.get(viewingCalc) : null;
            if (base && sameInputs(base.inp, inp)) {
                calcMsg('불러온 ‘' + CR.kind(base) + '’에서 바뀐 값이 없어 새로 저장하지 않았습니다. 항목을 고친 뒤 저장하면 수정본이 생깁니다.');
                return;
            }
            var o = calcSnapshot();
            o.id = 'c' + Date.now().toString(36);
            o.inp = inp;
            var h = CR.list();
            if (base) {
                o.root = base.root || base.id;
                o.from = base.id;
                o.rev = 1 + h.reduce(function (m, x) { return x.root === o.root ? Math.max(m, x.rev || 1) : m; }, 0);
            }
            h.unshift(o);
            if (!CR.save(h)) { calcMsg('이 브라우저에서는 저장할 수 없습니다(사생활 보호 모드 등). ‘견적 요약 복사’로 보관해 주세요.'); return; }
            try { localStorage.setItem(CALC_KEY, JSON.stringify(calcSnapshot())); } catch (e) { /* 무시 */ }
            viewingCalc = o.id;
            calcEditNoted = false;
            renderCalcHist();
            if (mailReady) syncPricePh();
            calcMsg((base ? '‘' + CR.kind(base) + '’은(는) 그대로 두고 수정본을 새로 저장했습니다: ‘' + CR.kind(o) + '’.' : '이 기기에 저장했습니다: ‘원본’.') + (h.length > CR.MAX ? ' (20건이 넘어 가장 오래된 기록은 지웠습니다)' : '') + ' 영문 메일·수출서류 작성기에서 골라 쓸 수 있습니다.');
            if ($('calcHist')) $('calcHist').scrollIntoView({ behavior: 'smooth', block: 'start' });
            track('tools_calc_hist', { act: 'save', kind: base ? 'rev' : 'orig' });
        });
    }
    if ($('calcNewBtn')) {
        $('calcNewBtn').addEventListener('click', function () {
            Object.keys(DEFAULTS).forEach(function (k) { if ($(k)) $(k).value = DEFAULTS[k]; });
            viewingCalc = null;
            calcTouched = false;
            recalc();
            renderCalcHist();
            calcMsg('새로 계산합니다. 예시값을 고쳐 넣은 뒤 ‘이 기기에 저장’을 누르면 ‘원본’으로 남습니다.');
            track('tools_calc_hist', { act: 'new' });
            if ($('cProduct')) $('cProduct').focus();
        });
    }
    window.addEventListener('storage', function (e) {
        if (!CR || (e.key !== CR.HIST && e.key !== CALC_KEY)) return;
        if (viewingCalc && !CR.get(viewingCalc)) viewingCalc = null;
        renderCalcHist();
        if (mailReady) syncPricePh();
    });

    if ($('calcCopyBtn')) {
        $('calcCopyBtn').addEventListener('click', function () {
            if (!lastCalc) recalc();
            var lines = [
                '[수출 견적 요약 — 리틀스타 수출 단가 계산기]',
                '품목: ' + lastCalc.product + ' / 수량: ' + lastCalc.qty.toLocaleString('ko-KR') + ' ' + lastCalc.unit + ' / 기준환율: ' + lastCalc.fx.toLocaleString('ko-KR') + ' KRW/USD',
                ''
            ];
            lastCalc.rows.forEach(function (r) {
                var mark = r.code === lastCalc.focus.code ? ' ★주력' : '';
                lines.push('- ' + r.label + ': 개당 ' + fmtUsd(r.usd / lastCalc.qty) + ' / 총액 ' + fmtUsd(r.usd) + ' (' + fmtKrw(r.krw) + ')' + mark);
            });
            copyText(lines.join('\n').replace(/\u2060/g, ''), $('calcToast'), '견적 요약을 클립보드에 복사했습니다.');
        });
    }

    if ($('calcToMailBtn')) {
        $('calcToMailBtn').addEventListener('click', function () {
            if (!lastCalc) recalc();
            if ($('mProduct')) $('mProduct').value = lastCalc.product;
            if ($('mQty')) $('mQty').value = lastCalc.qty.toLocaleString('ko-KR') + ' ' + lastCalc.unit;
            if ($('mPrice')) $('mPrice').value = priceText(lastCalc.focus.code, lastCalc.focus.usd / lastCalc.qty, lastCalc.unit);
            activeMailId = 'pi';
            renderMailPicker();
            renderMail();
            activateTab('mail', true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    /* ============================================================
       2. 영문 바이어 메일 템플릿 5종
       ============================================================ */
    var MAIL_TEMPLATES = [
        {
            id: 'inquiry',
            label: '1. 첫 문의 답장',
            title: '바이어 첫 문의 답장 (카탈로그·MOQ·샘플 안내)',
            subject: 'Re: Product Inquiry — {product} ({company})',
            body:
                'Dear {buyer},\n\n' +
                'Thank you very much for your interest in our {product}.\n' +
                'We are {company}, a Korean manufacturer and exporter specializing in quality products for international markets.\n\n' +
                'Please find our initial offer overview below:\n' +
                '- Product: {product}\n' +
                '- Indicative Price: {price}\n' +
                '- MOQ: {qty}\n' +
                '- Payment Terms: {pay}\n' +
                '- Lead Time / ETD: {lead}\n\n' +
                'I have attached our English product catalog for your review. You can also find more about our company and products on our website: [Website URL]. Product specification sheets and certificates are available upon request.\n\n' +
                'If you would like to evaluate product quality first, we would be happy to arrange samples upon your request.\n\n' +
                'Could you kindly share your target destination port and estimated order quantity so we can prepare an official quotation (Proforma Invoice)?\n\n' +
                'Looking forward to hearing from you.\n\n' +
                'Best regards,\n' +
                '{sender}\n' +
                '{company}',
            ko:
                '안녕하세요 {buyer}님,\n' +
                '저희 {product}에 관심 가져 주셔서 감사합니다. 저희는 한국 제조·수출기업 {company}입니다.\n' +
                '기본 견적 조건(품목·예시 단가·최소주문수량·결제조건·납기)을 안내드리며, 영문 카탈로그를 첨부합니다. 회사·제품 소개는 홈페이지([Website URL])에서 보실 수 있고, 제품 사양서와 인증서는 요청하시면 보내드립니다.\n' +
                '품질 확인을 원하시면 샘플 발송도 가능합니다. 도착항과 예상 수량을 알려 주시면 정식 견적서(PI)를 보내드리겠습니다.',
            tip: '실무 팁: 첫 답장은 24시간 안에 보내는 것이 가장 중요합니다. 처음부터 최저가를 내기보다 "Indicative Price(참고 단가)"로 제시하고, 수량·도착항을 물어본 뒤 정식 PI를 발급하세요.'
        },
        {
            id: 'sample',
            label: '2. 샘플 발송 안내',
            title: '샘플 발송 완료 및 운송장(Tracking No.) 안내',
            subject: 'Sample Shipment Notice — {product} ({track})',
            body:
                'Dear {buyer},\n\n' +
                'We are pleased to inform you that the samples of {product} have been dispatched today.\n\n' +
                'Shipment Details:\n' +
                '- Item: {product} (Sample)\n' +
                '- Courier & Tracking No.: {track}\n' +
                '- Commercial Value: Free of charge (for sample evaluation only)\n\n' +
                'You can track the delivery status online using the tracking number above. Once you receive and test the samples, we would greatly appreciate your honest feedback.\n\n' +
                'Please let us know if you need any additional product specifications, certificates, or pricing details for your initial order ({qty}).\n\n' +
                'Best regards,\n' +
                '{sender}\n' +
                '{company}',
            ko:
                '안녕하세요 {buyer}님,\n' +
                '요청하신 {product} 샘플을 오늘 발송했습니다. 특송사 및 운송장 번호({track})로 배송 조회가 가능합니다.\n' +
                '샘플을 받아 테스트해 보신 후 피드백을 부탁드리며, 초도 물량({qty})에 필요한 시험성적서·인증서나 추가 견적이 필요하시면 언제든 말씀해 주세요.',
            tip: '실무 팁: 식품·화장품 샘플은 수입국 통관 규정에 따라 바이어의 수입자 번호(IOR)나 성분표(Ingredients List)가 필요할 수 있으니 특송 발송 전 바이어와 통관 요건을 확인하세요.'
        },
        {
            id: 'pi',
            label: '3. 견적서(PI) 송부',
            title: '정식 견적서(Proforma Invoice) 및 거래조건 안내',
            subject: 'Proforma Invoice ({due}) — {product} | {company}',
            body:
                'Dear {buyer},\n\n' +
                'Thank you for confirming your order details. Please find attached our official Proforma Invoice ({due}) for your review and confirmation.\n\n' +
                'Order Summary:\n' +
                '- Product: {product}\n' +
                '- Quantity: {qty}\n' +
                '- Unit Price & Terms: {price}\n' +
                '- Payment Terms: {pay}\n' +
                '- Estimated Lead Time / ETD: {lead}\n\n' +
                'Please kindly check all details in the attached PI. {piAction}\n\n' +
                'If you have any questions regarding packaging, labeling, or shipping documents, please feel free to contact us.\n\n' +
                'Best regards,\n' +
                '{sender}\n' +
                '{company}',
            ko:
                '안녕하세요 {buyer}님,\n' +
                '확정해 주신 주문 내역을 반영한 정식 견적송장(PI · {due})을 첨부해 드립니다.\n' +
                '품목·수량·단가 및 인코텀즈·결제조건·납기를 확인해 주시고, {piActionKo}',
            tip: '실무 팁: 외상(O/A·D/A)이나 잔금 조건이 포함된 첫 거래라면 PI 확정 직후·선적 전에 한국무역보험공사 단기수출보험(다이렉트-중소Plus+ 또는 지자체 단체보험) 가입 가능 여부를 꼭 먼저 확인하세요.'
        },
        {
            id: 'shipping',
            label: '4. 선적 완료·서류 송부',
            title: '선적 완료 통지 (Shipping Advice) 및 선적서류 사본 전달',
            subject: 'Shipping Advice & Copy Documents — {product} ({bl})',
            body:
                'Dear {buyer},\n\n' +
                'We are glad to notify you that your order ({due}) has been shipped as scheduled.\n\n' +
                'Shipment Summary:\n' +
                '- Product & Quantity: {product} / {qty}\n' +
                '- B/L (or AWB) No. / ETD: {bl}\n' +
                '- ETA: [ETA at destination]\n' +
                '- Terms: {price}\n\n' +
                'Attached please find the copies of the shipping documents for your import customs clearance:\n' +
                '1. Commercial Invoice (C/I)\n' +
                '2. Packing List (P/L)\n' +
                '3. Copy of B/L (or AWB)\n' +
                '4. Certificate of Origin (C/O), if applicable\n\n' +
                '{shipPay}\n\n' +
                'Best regards,\n' +
                '{sender}\n' +
                '{company}',
            ko:
                '안녕하세요 {buyer}님,\n' +
                '주문 건({due})이 예정대로 선적 완료되었습니다. B/L(또는 AWB) 번호·출항일(ETD)은 {bl}이며, 도착 예정일(ETA)은 [ETA at destination]입니다. 수입 통관에 필요한 상업송장(CI), 포장명세서(P/L), B/L(또는 AWB) 사본, 원산지증명서(해당 시)를 첨부합니다.\n' +
                '{shipPayKo}',
            tip: '실무 팁: 잔금을 받기 전에는 절대 원본 B/L을 보내거나 Surrender(Telex Release) 처리하지 마세요. 잔금 입금이 계좌에 실제 확인된 뒤 해제해야 대금 미회수 사고를 막을 수 있습니다.'
        },
        {
            id: 'payment',
            label: '5. 대금 입금 확인 요청',
            title: '선금·잔금 또는 외상 만기 대금 정중한 확인 요청',
            subject: 'Gentle Reminder: Payment Status for {due} — {company}',
            body:
                'Dear {buyer},\n\n' +
                'I hope this email finds you well.\n\n' +
                'I am writing to gently follow up on the payment for {product} ({qty}), in accordance with our agreed payment terms ({pay}).\n\n' +
                'Payment Details:\n' +
                '- PI / Invoice No. & Due Date: {due}\n' +
                '- Amount Due: [Currency & Amount]\n\n' +
                'If the bank transfer has already been processed, could you please kindly share a copy of the remittance slip (MT103 / T/T receipt) so our finance team can verify and update the account promptly?\n\n' +
                'If there is any issue or delay on your side, please let us know the expected payment date so we can coordinate our production / document schedule accordingly.\n\n' +
                'Thank you very much for your cooperation and continued partnership.\n\n' +
                'Best regards,\n' +
                '{sender}\n' +
                '{company}',
            ko:
                '안녕하세요 {buyer}님,\n' +
                '약정된 결제조건({pay})에 따른 {product}({due}) 대금 입금 현황을 정중히 확인드립니다. 청구 금액은 [Currency & Amount]입니다.\n' +
                '이미 송금하셨다면 회계팀 확인을 위해 송금증 사본(MT103 / T/T 영수증)을 공유 부탁드리며, 일정 변동이 있다면 예정 입금일을 알려 주시면 감사하겠습니다.',
            tip: '실무 팁: 만기 후에도 입금이 지연된다면 모든 이메일·송금 약속 기록을 보관하고, 무역보험 가입 건이라면 정해진 기한(수출대금 미결제 통지 기한) 안에 한국무역보험공사에 지체 없이 통지해야 보험금 청구가 가능합니다.'
        }
    ];

    var activeMailId = 'inquiry';

    function valOrPh(id, ph) {
        var el = $(id);
        var v = el ? el.value.trim() : '';
        return v || ph;
    }

    // 결제 조건 글자로 거래 유형을 가늠한다: L/C · 외상(O/A·D/A·D/P) · 그 밖(T/T 등)
    function payKind() {
        var v = ($('mPay') ? $('mPay').value : '').toUpperCase();
        if (/L\s*\/\s*C|LETTER OF CREDIT/.test(v)) return 'lc';
        if (/O\s*\/\s*A|D\s*\/\s*A|D\s*\/\s*P|OPEN ACCOUNT|DAYS AFTER|DAYS FROM/.test(v)) return 'credit';
        return 'tt';
    }

    var PAY_TEXT = {
        tt: {
            piAction: 'Upon receiving your signed PI (or PO) and the payment due under the terms above, we will start production and confirm the shipping schedule.',
            piActionKo: '서명된 PI(또는 PO)와 위 결제조건에 따른 입금이 확인되면 생산에 착수해 선적 일정을 확정하겠습니다.',
            shipPay: 'In accordance with our agreed payment terms ({pay}), please kindly arrange the balance payment and send us the bank transfer slip so we can release the original B/L (or telex release) promptly.',
            shipPayKo: '약정된 결제조건({pay})에 따라 잔금 송금 후 송금증 사본을 보내 주시면 즉시 원본 B/L 발송 또는 서렌더(Telex Release) 처리해 드리겠습니다.'
        },
        lc: {
            piAction: 'Upon receiving your signed PI (or PO) and the L/C issued in line with the terms above, we will start production and confirm the shipping schedule. Please make sure the L/C details (amount, latest shipment date, expiry date and required documents) match this PI.',
            piActionKo: '서명된 PI(또는 PO)와 위 조건에 맞게 개설된 L/C를 받으면 생산에 착수해 선적 일정을 확정하겠습니다. L/C의 금액·최종 선적일·유효기일·요구 서류가 이 PI와 일치하는지 확인 부탁드립니다.',
            shipPay: 'In accordance with our agreed payment terms ({pay}), we will present the shipping documents to the bank as required under the L/C.',
            shipPayKo: '약정된 결제조건({pay})에 따라 L/C에서 요구하는 선적서류를 은행에 제시하겠습니다.'
        },
        credit: {
            piAction: 'Upon receiving your signed PI (or PO), we will start production and confirm the shipping schedule. Payment will be due as stated in the payment terms above.',
            piActionKo: '서명된 PI(또는 PO)를 받으면 생산에 착수해 선적 일정을 확정하겠습니다. 대금은 위 결제조건에 적힌 만기에 결제해 주시면 됩니다.',
            shipPay: 'In accordance with our agreed payment terms ({pay}), please kindly arrange payment by the due date (ref. {due}).',
            shipPayKo: '약정된 결제조건({pay})에 따라 만기일({due})까지 대금을 결제해 주시기 바랍니다.'
        }
    };

    function fillTpl(str) {
        var pt = PAY_TEXT[payKind()];
        str = str.replace(/\{(piAction|piActionKo|shipPay|shipPayKo)\}/g, function (_, k) { return pt[k]; });
        var map = {
            buyer: valOrPh('mBuyer', '[Buyer Name]'),
            company: valOrPh('mCompany', '[Your Company Name]'),
            sender: valOrPh('mSender', '[Your Name / Title]'),
            product: valOrPh('mProduct', '[Product Name]'),
            qty: valOrPh('mQty', '[Quantity / MOQ]'),
            price: valOrPh('mPrice', calcPriceText() || '[Unit Price & Incoterms]'),
            pay: valOrPh('mPay', '[Payment Terms]'),
            lead: valOrPh('mLead', '[Lead Time]'),
            track: valOrPh('mTrack', '[Courier & Tracking No.]'),
            bl: valOrPh('mBL', '[B/L or AWB No. / ETD]'),
            due: valOrPh('mDue', '[PI / Invoice No. & Due Date]')
        };
        return str.replace(/\{(\w+)\}/g, function (_, k) {
            return map[k] !== undefined ? map[k] : _;
        });
    }

    function renderMailPicker() {
        var box = $('mailPicker');
        if (!box) return;
        box.textContent = '';
        MAIL_TEMPLATES.forEach(function (tpl) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'et-mail-pill' + (tpl.id === activeMailId ? ' is-active' : '');
            btn.textContent = tpl.label;
            btn.addEventListener('click', function () {
                activeMailId = tpl.id;
                renderMailPicker();
                renderMail();
            });
            box.appendChild(btn);
        });
    }

    function renderMail() {
        var tpl = MAIL_TEMPLATES.filter(function (t) { return t.id === activeMailId; })[0] || MAIL_TEMPLATES[0];
        if ($('mailTitleHead')) $('mailTitleHead').textContent = '2. ' + tpl.title;
        if ($('mailSubject')) $('mailSubject').textContent = fillTpl(tpl.subject);
        if ($('mailBody')) $('mailBody').value = fillTpl(tpl.body);
        if ($('mailKo')) $('mailKo').textContent = fillTpl(tpl.ko);
        if ($('mailTip')) $('mailTip').textContent = tpl.tip;
        checkBrackets();
    }

    // 본문·제목에 [대괄호] 자리표시가 남아 있으면 발송 전 경고
    function checkBrackets() {
        var warn = $('mailPhWarn');
        if (!warn) return;
        var text = ($('mailSubject') ? $('mailSubject').textContent : '') + '\n' + ($('mailBody') ? $('mailBody').value : '');
        var left = text.match(/\[[^\]\n]{1,60}\]/g) || [];
        warn.hidden = left.length === 0;
        if (left.length) {
            warn.textContent = '아직 채우지 않은 [대괄호] 항목이 ' + left.length + '곳 있습니다: ' + left.slice(0, 4).join(', ') + (left.length > 4 ? ' 등' : '') + '. 보내기 전에 실제 내용으로 바꾸거나 지워 주세요.';
        }
    }
    if ($('mailBody')) $('mailBody').addEventListener('input', checkBrackets);

    ['mBuyer', 'mCompany', 'mSender', 'mProduct', 'mQty', 'mPrice', 'mPay', 'mLead', 'mTrack', 'mBL', 'mDue'].forEach(function (id) {
        var el = $(id);
        if (el) el.addEventListener('input', renderMail);
    });

    if ($('mailClearBtn')) {
        $('mailClearBtn').addEventListener('click', function () {
            ['mBuyer', 'mCompany', 'mSender', 'mProduct', 'mQty', 'mPrice', 'mPay', 'mLead', 'mTrack', 'mBL', 'mDue'].forEach(function (id) {
                if ($(id)) $(id).value = '';
            });
            renderMail();
        });
    }

    if ($('mailCopyAll')) {
        $('mailCopyAll').addEventListener('click', function () {
            var subj = $('mailSubject') ? $('mailSubject').textContent : '';
            var body = $('mailBody') ? $('mailBody').value : '';
            copyText('Subject: ' + subj + '\n\n' + body, $('mailToast'), '제목과 본문을 함께 복사했습니다.');
        });
    }

    if ($('mailCopyBody')) {
        $('mailCopyBody').addEventListener('click', function () {
            var body = $('mailBody') ? $('mailBody').value : '';
            copyText(body, $('mailToast'), '영문 본문을 복사했습니다.');
        });
    }

    /* 단가 칸 흐린 기본값: 계산기 값이 있으면 placeholder로 보여 주고, 칸을 비워 두면 그 값이 메일에 들어간다.
       직접 적으면 적은 값이 쓰인다. 처음 보여 주는 견본 단가는 계산기 값이 있을 때 비운다. */
    var mailReady = false;
    var SAMPLE_PRICE = 'USD 1.85 / EA (FOB Busan)';
    var PRICE_PH = '예: USD 3.20 / BOX, CFR Manila';
    function syncPricePh() {
        var el = $('mPrice'), note = $('mPriceCalc');
        if (!el) return;
        var sel = $('mCalcPick'), wrap = $('mCalcPickWrap');
        if (sel && CR) {
            var n = CR.fillSelect(sel, mailCalcId);
            if (sel.value !== mailCalcId) mailCalcId = sel.value;
            if (wrap) wrap.hidden = n === 0;
        }
        var c = readCalc(), txt = calcPriceText();
        if (txt) {
            el.placeholder = txt;
            if (el.value.trim() === SAMPLE_PRICE) el.value = '';
        } else {
            el.placeholder = PRICE_PH;
        }
        if (note) {
            note.hidden = !txt;
            var which = mailCalcId ? '단가 계산 기록 ‘' + CR.kind(c) + '’(' + CR.stamp(c.t) + ')' : '가장 최근 단가 계산';
            note.textContent = txt ? '흐린 글자는 ' + which + ' 값입니다(' + c.focus + ' 기준, 수량 ' + Number(c.qty).toLocaleString('ko-KR') + ' ' + c.unit + '). 칸을 비워 두면 이 값이 메일에 들어가고, 직접 적으면 적은 값이 쓰입니다.' : '';
        }
        renderMail();
    }
    if ($('mCalcPick')) {
        $('mCalcPick').addEventListener('change', function () {
            mailCalcId = this.value;
            syncPricePh();
            var c = readCalc();
            track('tools_calc_pick', { tool: 'mail', kind: !mailCalcId ? 'last' : (c && c.root ? 'rev' : 'orig') });
        });
    }

    /* 이전에 쓴 메일: '이 기기에 저장'을 누를 때만 localStorage 'etMailHist'(최신순 최대 10건)에 남긴다. 서버 전송 없음. */
    var MAIL_HIST = 'etMailHist', HIST_MAX = 10;
    var MAIL_FIELDS = ['mBuyer', 'mCompany', 'mSender', 'mProduct', 'mQty', 'mPrice', 'mPay', 'mLead', 'mTrack', 'mBL', 'mDue'];
    var viewingMail = null;
    function mailHistGet() {
        try { var h = JSON.parse(localStorage.getItem(MAIL_HIST) || '[]'); return Array.isArray(h) ? h.filter(function (x) { return x && x.id && x.f; }) : []; } catch (e) { return []; }
    }
    function mailHistSet(h) {
        try { localStorage.setItem(MAIL_HIST, JSON.stringify(h.slice(0, HIST_MAX))); return true; } catch (e) { return false; }
    }
    function stamp(t) {
        var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    function mailMsg(t) { if ($('mailHistMsg')) $('mailHistMsg').textContent = t; }
    function track(name, params) { try { if (typeof gtag === 'function') gtag('event', name, params); } catch (e) { /* 무시 */ } }
    function renderMailHist() {
        var ul = $('mailHistList');
        if (!ul) return;
        var h = mailHistGet();
        $('mailHistCnt').textContent = h.length ? '(' + h.length + '건)' : '';
        $('mailHistEmpty').hidden = h.length > 0;
        ul.textContent = '';
        h.forEach(function (o) {
            var tpl = MAIL_TEMPLATES.filter(function (t) { return t.id === o.tpl; })[0];
            var li = document.createElement('li');
            if (viewingMail === o.id) li.className = 'is-viewing';
            var txt = document.createElement('span');
            txt.className = 'lh-t';
            var b = document.createElement('strong');
            b.textContent = tpl ? tpl.label.replace(/^\d+\.\s*/, '') : '메일';
            txt.appendChild(b);
            txt.appendChild(document.createTextNode(' · ' + (o.f.mBuyer || '바이어 미입력') + (o.f.mProduct ? ' · ' + o.f.mProduct : '') + ' · ' + stamp(o.t)));
            var btns = document.createElement('span');
            btns.className = 'lh-btns';
            var view = document.createElement('button');
            view.type = 'button'; view.className = 'lh-btn'; view.textContent = '보기';
            view.addEventListener('click', function () {
                MAIL_FIELDS.forEach(function (id) { if ($(id)) $(id).value = o.f[id] || ''; });
                if (tpl) activeMailId = tpl.id;
                renderMailPicker();
                renderMail();
                if (o.body && $('mailBody')) { $('mailBody').value = o.body; checkBrackets(); }
                viewingMail = o.id;
                renderMailHist();
                mailMsg('저장한 메일을 불러왔습니다. 고친 뒤 다시 ‘이 기기에 저장’을 누르면 새 항목으로 남습니다.');
                track('tools_mail_hist', { act: 'view' });
            });
            var del = document.createElement('button');
            del.type = 'button'; del.className = 'lh-btn is-del'; del.textContent = '삭제';
            var armed = null;
            del.addEventListener('click', function () {
                if (!armed) {   // 한 번 더 눌러야 지운다(앱 안 브라우저에서도 동작하도록 확인 창 대신)
                    del.textContent = '삭제 확인';
                    del.classList.add('is-armed');
                    armed = setTimeout(function () { armed = null; del.textContent = '삭제'; del.classList.remove('is-armed'); }, 4000);
                    return;
                }
                clearTimeout(armed);
                mailHistSet(mailHistGet().filter(function (x) { return x.id !== o.id; }));
                if (viewingMail === o.id) viewingMail = null;
                renderMailHist();
                mailMsg('저장한 메일 1건을 이 기기에서 삭제했습니다.');
                track('tools_mail_hist', { act: 'delete' });
            });
            btns.appendChild(view);
            btns.appendChild(del);
            li.appendChild(txt);
            li.appendChild(btns);
            ul.appendChild(li);
        });
    }
    if ($('mailSaveBtn')) {
        $('mailSaveBtn').addEventListener('click', function () {
            var o = { id: 'm' + Date.now().toString(36), t: Date.now(), tpl: activeMailId, f: {}, body: $('mailBody') ? $('mailBody').value : '' };
            MAIL_FIELDS.forEach(function (id) { o.f[id] = $(id) ? $(id).value.trim() : ''; });
            // 칸을 비워 둬 계산기 흐린 값이 쓰였다면 그 값을 그대로 남긴다(나중에 계산기를 바꿔도 이 메일은 그대로)
            if (!o.f.mPrice) o.f.mPrice = calcPriceText();
            var h = mailHistGet();
            h.unshift(o);
            if (!mailHistSet(h)) { mailMsg('이 브라우저에서는 저장할 수 없습니다(사생활 보호 모드 등). 복사해서 보관해 주세요.'); return; }
            viewingMail = o.id;
            renderMailHist();
            mailMsg('이 기기에 저장했습니다' + (h.length > HIST_MAX ? '(10건이 넘어 가장 오래된 메일은 지웠습니다)' : '') + '. 위 ‘이 기기에 저장한 메일’에서 다시 볼 수 있습니다.');
            track('tools_mail_hist', { act: 'save', tpl: activeMailId });
        });
    }
    if ($('mailNewBtn')) {
        $('mailNewBtn').addEventListener('click', function () {
            MAIL_FIELDS.forEach(function (id) { if ($(id)) $(id).value = ''; });
            viewingMail = null;
            renderMail();
            renderMailHist();
            mailMsg('새 메일을 씁니다. 빈칸을 채우면 오른쪽 메일이 바로 바뀝니다.');
            track('tools_mail_hist', { act: 'new' });
            if ($('mBuyer')) $('mBuyer').focus();
        });
    }

    /* ============================================================
       3. 초보용 수출 용어사전 (33개 핵심 용어)
       ============================================================ */
    var GLOSSARY = [
        // 결제·금융
        {
            term: 'T/T (전신환 송금)', en: 'Telegraphic Transfer', cat: '결제·금융',
            def: '바이어가 은행 계좌이체(외화송금)로 대금을 직접 보내는 방식입니다. 선적 전 미리 받으면 선금(T/T in Advance), 선적 후 받으면 사후송금(O/A)이 됩니다.',
            tip: '첫 거래는 100% 선금 또는 선금 30% + 선적 전(또는 B/L 사본 확인 후) 잔금 70% 구조가 안전합니다.'
        },
        {
            term: 'L/C (신용장)', en: 'Letter of Credit', cat: '결제·금융',
            def: '바이어 거래 은행이 "수출자가 조건에 맞는 선적서류를 제시하면 은행이 대금을 대신 지급하겠다"고 보증해 주는 지급확약서입니다.',
            tip: '서류에 작은 오타(하자·Discrepancy)만 있어도 은행이 지급을 거절할 수 있으므로, L/C 개설 즉시 독소조항과 선적기일을 점검하세요.',
            diff: 'T/T는 바이어가 직접 송금하는 방식, D/P·D/A는 은행이 서류를 넘겨주며 대금을 받아 주지만 지급을 약속하지는 않는 방식, L/C는 은행이 조건부로 지급을 약속하는 방식입니다. 은행이 끼는 만큼 절차와 수수료도 늘어납니다.',
            kw: '네고 매입 negotiation',
            link: { label: '수출서류 점검 보기', url: 'export-docs.html' }
        },
        {
            term: 'D/P (지급인도 추심)', en: 'Documents against Payment', cat: '결제·금융',
            def: '수출자가 은행을 통해 선적서류(B/L 등)를 보내고, 바이어가 은행에 대금을 결제해야만 서류를 넘겨받아 물건을 찾을 수 있는 방식입니다.',
            tip: '바이어가 수입을 포기하고 서류 인수를 거부하면 반송·처분 손실이 생기므로 무역보험 가입을 함께 검토하세요.'
        },
        {
            term: 'D/A (인수인도 추심)', en: 'Documents against Acceptance', cat: '결제·금융',
            def: '바이어가 환어음에 "만기일(예: 60일 뒤)에 갚겠다"고 서명(인수)만 하면 서류를 먼저 넘겨주고, 나중에 대금을 받는 외상 추심 방식입니다.',
            tip: '물건은 이미 바이어 손에 넘어가므로 대금 미회수 위험이 큽니다. 선적 전 단기수출보험 가입이 필수입니다.',
            link: { label: '단기수출보험 보기', url: 'trade-insurance.html' }
        },
        {
            term: 'O/A (사후송금 · 외상거래)', en: 'Open Account', cat: '결제·금융',
            def: '수출자가 물건을 먼저 선적하고 B/L 등 서류까지 바이어에게 직접 보낸 뒤, 약정된 기간(30~90일 등) 후에 T/T로 대금을 받는 순수 외상거래입니다.',
            tip: '신용도 확인 없이 외상을 주면 떼일 위험이 가장 높습니다. 바이어 신용조사와 단기수출보험을 반드시 챙기세요.',
            link: { label: '무역보험 한눈에', url: 'trade-insurance.html' }
        },
        {
            term: '구매확인서 (로컬수출)', en: 'Purchase Confirmation', cat: '결제·금융',
            def: '국내 수출기업(또는 무역상사)에 원자재·완제품을 납품할 때 발급받는 서류로, 부가가치세 영세율(0%) 적용과 간접수출실적 인정 혜택을 받습니다.',
            tip: '직접 해외로 선적하지 않아도 구매확인서를 발급받으면 수출실적으로 인정되어 정책자금·수출지원사업 자격이 열립니다.',
            diff: '직접 수출은 수출신고필증으로, 국내 수출업체에 물품을 공급하는 간접 수출은 구매확인서나 내국신용장으로 수출실적과 부가세 영세율을 인정받습니다. 지원사업마다 인정하는 실적 범위가 다르니 공고를 확인하세요.',
            kw: '간접수출 로컬 local'
        },
        {
            term: '내국신용장 (Local L/C)', en: 'Local Letter of Credit', cat: '결제·금융',
            def: '원수출자가 국내 납품업체로부터 수출용 물품을 구매할 때 국내 은행이 지급을 보증해 개설해 주는 신용장입니다.',
            tip: '구매확인서와 마찬가지로 영세율·수출실적 인정이 되며, 은행 지급보증이 붙어 대금 회수가 더 안전합니다.'
        },
        {
            term: '수출실적증명서', en: 'Certificate of Export Performance', cat: '결제·금융',
            def: '한국무역협회(KITA)나 외국환은행에서 발급하는 공식 수출실적 확인서입니다. 직접수출(관세청 통관)과 간접수출(구매확인서·내국신용장)을 합산합니다.',
            tip: '수출바우처·무역금융·정책자금 신청 시 가장 먼저 요구되는 기본 서류입니다.'
        },

        // 인코텀즈·물류
        {
            term: 'EXW (공장인도)', en: 'Ex Works', cat: '인코텀즈·물류',
            def: '수출자 공장·창고 문 앞에서 물건을 넘겨주면 끝나는 조건입니다. 수출 통관, 국내 운송, 국제 운임 모두 바이어가 부담합니다.',
            tip: '수출자 부담은 가장 적지만, 바이어가 한국 수출통관을 직접 처리하기 어려워 실무에서는 FCA·FOB를 더 많이 씁니다.'
        },
        {
            term: 'FCA (운송인인도)', en: 'Free Carrier', cat: '인코텀즈·물류',
            def: '수출자가 수출 통관을 마친 뒤 바이어가 지정한 운송인(포워더 창고·공항 등)에게 물건을 넘겨주는 조건입니다. 해상·항공·컨테이너 모두 사용 가능합니다.',
            tip: '항공 운송이나 소량 혼적(LCL) 화물은 FOB보다 FCA가 인코텀즈 2020 규정에 정확히 맞습니다.',
            diff: 'FOB는 배에 실었을 때, FCA는 지정 장소에서 운송인에게 넘겼을 때 위험이 바이어에게 넘어갑니다. FOB·CFR·CIF는 해상 전용이고, 컨테이너·항공 화물에는 FCA·CPT·CIP가 실제 흐름에 맞습니다.'
        },
        {
            term: 'FOB (본선인도)', en: 'Free On Board', cat: '인코텀즈·물류',
            def: '수출자가 한국 선적항(예: 부산항)의 배에 물건을 실어 올릴 때까지의 비용과 위험을 책임지는 조건입니다. 해상 운임부터는 바이어 부담입니다.',
            tip: '초보 수출기업이 첫 해상 수출 견적을 낼 때 가장 널리 쓰이는 표준 기준입니다.'
        },
        {
            term: 'CFR (운임포함인도)', en: 'Cost and Freight', cat: '인코텀즈·물류',
            def: 'FOB에 목적항까지의 해상 운임을 수출자가 추가로 부담하는 조건입니다. 단, 운송 중 파손·분실 위험은 선적항 본선에 올린 시점에 바이어로 넘어갑니다.',
            tip: '운임은 수출자가 내지만 해상 적하보험은 바이어가 직접 들어야 합니다.'
        },
        {
            term: 'CIF (운임·보험료포함인도)', en: 'Cost, Insurance and Freight', cat: '인코텀즈·물류',
            def: 'CFR 조건에 목적항까지의 해상 적하보험료까지 수출자가 부담해 가입해 주는 조건입니다.',
            tip: '관행적으로 CIF 금액의 110%를 부보합니다. 위 수출 단가 계산기에서 자동으로 계산해 볼 수 있습니다.',
            diff: 'CIF는 해상 전용이고 수출자가 드는 보험이 최소 ICC(C) 수준이면 되지만, CIP는 모든 운송 방식에 쓰이고 ICC(A) 수준이 기본입니다(인코텀즈 2020).'
        },
        {
            term: 'CPT · CIP (운송비지급인도 · 운송비보험료지급인도)', en: 'Carriage Paid To / Carriage and Insurance Paid To', cat: '인코텀즈·물류',
            def: 'CPT는 수출자가 목적지까지 운송비를 내지만 위험은 첫 운송인에게 넘긴 때 바이어에게 넘어가는 조건이고, CIP는 여기에 적하보험까지 수출자가 드는 조건입니다. 해상·항공·컨테이너 등 모든 운송 방식에 쓸 수 있습니다.',
            tip: '컨테이너·항공 화물로 운임까지 포함한 견적을 낼 때 CFR·CIF 대신 씁니다. 위 수출 단가 계산기에서 CFR·CIF와 나란히 비교해 볼 수 있습니다.',
            diff: 'CFR·CIF는 배에 실은 때, CPT·CIP는 첫 운송인에게 넘긴 때 위험이 넘어갑니다. CIP 보험은 ICC(A) 수준이 기본이라 CIF보다 보험료가 높을 수 있습니다.',
            kw: 'cpt cip carriage'
        },
        {
            term: 'DDP (관세지급인도)', en: 'Delivered Duty Paid', cat: '인코텀즈·물류',
            def: '수출자가 바이어 국가의 수입 통관, 관세·부가세 납부, 현지 내륙 배송까지 전부 책임지고 문 앞까지 배달하는 조건입니다.',
            tip: '수출자 부담이 가장 큽니다. 수입국 세율과 현지 통관 대행 가능 여부를 사전에 확인하지 않으면 큰 손실이 날 수 있습니다.'
        },
        {
            term: '포워더 (국제물류주선업자)', en: 'Freight Forwarder', cat: '인코텀즈·물류',
            def: '선사·항공사 부킹, 픽업, 수출 통관 연계, B/L 발행, 해외 배송까지 국제 물류 전체를 대행해 주는 물류 파트너입니다.',
            tip: '초보 수출기업은 2~3곳의 포워더에 품목·무게·부피(CBM)·도착항을 보내 견적을 비교해 두면 단가 산정이 훨씬 쉬워집니다.'
        },
        {
            term: 'MOQ (최소주문수량)', en: 'Minimum Order Quantity', cat: '인코텀즈·물류',
            def: '수출자가 생산·포장·물류 채산성을 맞추기 위해 바이어에게 요구하는 최소 주문 단위입니다.',
            tip: '첫 거래 바이어에게는 MOQ를 너무 높게 잡기보다 "초도 테스트 물량(Trial Order)" 옵션을 두어 거래 물꼬를 트는 전략이 효과적입니다.'
        },
        {
            term: 'ETD / ETA', en: 'Estimated Time of Departure / Arrival', cat: '인코텀즈·물류',
            def: 'ETD는 선박·항공기의 출발 예정일, ETA는 목적지 도착 예정일입니다.',
            tip: '잔금 결제 조건을 "ETA 7일 전까지"로 잡으면 도착 직전 통관 지연을 막으면서 안전하게 잔금을 회수할 수 있습니다.'
        },
        {
            term: 'THC / CFS (항만 부대비용)', en: 'Terminal Handling Charge / Container Freight Station', cat: '인코텀즈·물류',
            def: '컨테이너 터미널 하역비(THC), 소량 화물(LCL) 혼적 작업비(CFS) 등 해상 운임 외에 항구에서 별도로 청구되는 부대비용입니다.',
            tip: '포워더 견적서를 받을 때 순수 운임(O/F) 외에 한국 측 부대비용(Local Charge)이 얼마인지 꼭 따로 확인해 FOB 단가에 넣으세요.'
        },

        // 서류·통관
        {
            term: 'HS Code (품목분류번호)', en: 'Harmonized System Code', cat: '서류·통관',
            def: '국제 무역에서 거래되는 모든 상품에 붙이는 숫자 코드입니다. 앞 6자리는 전 세계 공통이며, 한국은 10자리(HSK)를 씁니다.',
            tip: 'HS코드가 확정되어야 상대국 수입 관세율, FTA 혜택, 필수 해외인증 여부를 정확히 조회할 수 있습니다.',
            link: { label: '무역통계·HS코드 조회', url: 'https://www.littlestar.co.kr/lawsearch/trade/' }
        },
        {
            term: 'PI (견적송장)', en: 'Proforma Invoice', cat: '서류·통관',
            def: '본 계약·선적 전에 수출자가 바이어에게 품목, 수량, 단가, 결제조건, 선적 조건, 입금 계좌를 정리해 보내는 공식 견적서입니다.',
            tip: '소액·초도 거래에서는 바이어가 서명해 돌려보낸 PI 자체가 간이 계약서 역할을 합니다.',
            link: { label: 'PI 초안 작성기 열기', url: 'doc-builder.html' }
        },
        {
            term: 'CI (상업송장)', en: 'Commercial Invoice', cat: '서류·통관',
            def: '실제 선적할 물품의 명세와 금액을 적은 정식 대금청구서이자, 수출입 세관 통관의 핵심 서류입니다.',
            tip: 'PI와 수량·단가·품명이 일치해야 하며, B/L·포장명세서와 오타 없이 정확히 맞춰야 통관 지연을 피할 수 있습니다.',
            link: { label: 'CI 초안 작성기 열기', url: 'doc-builder.html' }
        },
        {
            term: 'P/L (포장명세서)', en: 'Packing List', cat: '서류·통관',
            def: '선적 화물이 몇 박스로 포장되었는지, 순중량(Net Weight)·총중량(Gross Weight)·부피(CBM)가 얼마인지 적은 서류입니다.',
            tip: '세관 검사와 창고 입출고의 기준이 되므로 박스 수량과 중량 합계를 반드시 재검산하세요.',
            link: { label: 'P/L 초안 작성기 열기', url: 'doc-builder.html' }
        },
        {
            term: 'B/L (선하증권) / AWB', en: 'Bill of Lading / Air Waybill', cat: '서류·통관',
            def: '선사(B/L)나 항공사(AWB)가 화물을 선적했음을 증명하는 운송서류입니다. 특히 해상 원본 B/L은 물건을 찾을 수 있는 권리증권입니다.',
            tip: '항공 AWB는 권리증권이 아니어서 바이어가 서류 없이도 물건을 찾을 수 있으니 항공 수출은 선금 조건을 권장합니다.',
            diff: '해상 원본 B/L은 물건을 찾을 권리를 담은 서류라 원본을 쥐고 있으면 대금 회수를 지킬 수 있지만, AWB는 그런 성격이 없어 서류만으로 화물을 묶어 둘 수 없습니다.',
            kw: 'BL 선하증권 항공화물운송장 서렌더 surrender telex release'
        },
        {
            term: 'C/O (원산지증명서)', en: 'Certificate of Origin', cat: '서류·통관',
            def: '수출 물품이 한국산임을 증명하는 서류입니다. FTA 협정국(아세안·미국·EU·베트남 등)으로 수출할 때 바이어가 관세 감면(0% 등)을 받으려면 FTA C/O가 필요합니다.',
            tip: '대한상공회의소(코참패스)나 관세청(유니패스)을 통해 발급하며, 품목별 원산지 결정기준을 미리 챙겨 두세요.'
        },
        {
            term: '수출신고필증 (수출면장)', en: 'Export Declaration Certificate', cat: '서류·통관',
            def: '세관에 정식 수출신고를 마치고 수리되었을 때 발급되는 공식 증빙서류입니다.',
            tip: '부가세 영세율 신고, 수출실적 인정, 관세 환급, 정부지원사업 증빙의 기본이 되므로 특송 발송이라도 꼭 정식·간이 수출신고를 하세요.'
        },
        {
            term: '적재이행 (적재완료)', en: 'Loading Confirmation', cat: '서류·통관',
            def: '수출신고 수리 후 물품이 실제로 선박·항공기에 실려 출국(선적)되었음이 관세청 전산에 최종 확인되는 절차입니다.',
            tip: '수출신고만 하고 30일 안에 적재이행이 완료되지 않으면 신고가 취소되거나 과태료 대상이 되며, 수출실적도 인정되지 않습니다.'
        },
        {
            term: '간이수출신고 (FOB 500만 원 이하)', en: 'Simplified Export Declaration', cat: '서류·통관',
            def: '전자상거래·소액 화물을 일반 수출신고보다 항목을 대폭 줄여 간편하게 신고하는 제도입니다. 2026년 6월 26일부터 「수출 및 반송통관에 관한 고시」에 따라 기준 한도가 FOB 500만 원 이하로 확대되었습니다(FOB 200만 원 이하 중 관세환급 비대상 물품은 목록통관 가능).',
            tip: '소액 해외직판(B2C)이라도 간이수출신고를 해 두어야 정식 수출실적과 영세율 혜택을 챙길 수 있습니다.',
            link: { label: '온라인 수출 안내 보기', url: 'global-expansion.html#c-perf' }
        },

        // 무역보험·지원
        {
            term: '단기수출보험 (다이렉트-중소Plus+ 등)', en: 'Short-term Export Insurance', cat: '무역보험·지원',
            def: '외상(O/A·D/A)이나 추심·신용장 수출 후 바이어 부도·지급거절·수입국 비상위험 등으로 대금을 못 받게 되었을 때 한국무역보험공사가 손실을 보상하는 보험입니다.',
            tip: '지자체·유관기관 단체보험에 가입하면 보험료 부담을 크게 낮추거나 무료 지원받을 수 있습니다.',
            diff: '단기수출보험은 선적한 뒤 대금을 못 받는 위험을 보상하는 보험이고, 수출신용보증은 은행에서 수출 자금을 빌리거나 수출채권을 매입받을 때 보증을 서 주는 제도입니다. 하나는 대금 회수, 하나는 자금 조달입니다.',
            link: { label: '무역보험 한눈에', url: 'trade-insurance.html' }
        },
        {
            term: '수출신용보증 (선적전·선적후)', en: 'Export Credit Guarantee', cat: '무역보험·지원',
            def: '담보가 부족한 수출 중소기업이 은행에서 수출용 자재 구매·제작자금(선적전)이나 수출채권 매입·할인(선적후) 대출을 받을 수 있도록 무보가 서 주는 보증입니다.',
            tip: '수출실적이 아직 0인 기업은 신보(수출희망)·기보(수출예상) 보증부터 상담하고, 실적이 쌓이면 무보 수출신용보증으로 확장하세요.',
            link: { label: '정책자금 총정리', url: 'policy-finance.html' }
        },
        {
            term: '환변동보험', en: 'Foreign Exchange Risk Insurance', cat: '무역보험·지원',
            def: '수출 계약 시점과 대금 입금 시점 사이에 환율이 급락해 발생하는 환차손을 보전해 주는 한국무역보험공사의 환리스크 헤지 상품입니다.',
            tip: '옵션형(범위선물환 등)을 활용하면 환율 하락 손실은 막고 상승 이익의 일부는 누릴 수 있습니다.',
            link: { label: '환변동보험 안내', url: 'trade-insurance.html' }
        },
        {
            term: '수출바우처', en: 'Export Voucher', cat: '무역보험·지원',
            def: '정부(중기부·산업부)가 수출 중소·중견기업에 바우처(쿠폰)를 지급해 디자인, 영문 카탈로그, 해외마케팅, 통번역, 해외인증, 전시회 등 수출 서비스를 골라 쓰게 하는 대표 지원사업입니다. 중기부 수출바우처는 2027년부터 수출기반바우처(내수·수출 초보기업)와 수출성장패키지(성장단계별)로 나뉩니다.',
            tip: '2027년은 수출성장패키지 2026년 12월, 수출기반바우처 2027년 3월 공고 예정입니다(연 2회 모집). 농식품 기업은 aT 농식품글로벌성장패키지와 중복 불가하므로 조건을 비교해 선택하세요.',
            link: { label: '정부지원사업 보기', url: 'government-support.html' }
        },
        {
            term: '해외규격인증획득지원사업', en: 'Overseas Certification Support', cat: '무역보험·지원',
            def: '미국 FDA, 유럽 CE, 할랄(HALAL), 일본 PMDA 등 수출 대상국 필수 인증 취득에 드는 시험·컨설팅·인증 비용의 50~70%를 정부가 지원하는 사업입니다.',
            tip: '계약 전에 수출국 필수 인증 여부를 먼저 조회해 두어야 통관 거부와 납기 지연을 막을 수 있습니다.',
            link: { label: '해외인증 조회 가이드', url: 'cert-guide.html' }
        }
    ];

    var CATS = ['전체', '결제·금융', '인코텀즈·물류', '서류·통관', '무역보험·지원'];
    var activeCat = '전체';

    function renderGlossCats() {
        var box = $('glossCats');
        if (!box) return;
        box.textContent = '';
        CATS.forEach(function (c) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'et-cat-chip' + (c === activeCat ? ' is-active' : '');
            var n = c === '전체' ? GLOSSARY.length : GLOSSARY.filter(function (g) { return g.cat === c; }).length;
            btn.textContent = c + ' (' + n + ')';
            btn.addEventListener('click', function () {
                activeCat = c;
                renderGlossCats();
                renderGlossary();
            });
            box.appendChild(btn);
        });
    }

    function normGloss(str) {
        return String(str).toLowerCase().replace(/[\s\/·・\-.,()]/g, '');
    }

    function renderGlossary() {
        var q = ($('glossSearch') ? $('glossSearch').value : '').trim().toLowerCase();
        // 띄어쓰기·빗금·가운뎃점·하이픈을 무시하고, 띄어 쓴 낱말은 모두 들어 있어야 찾는다 (B/L = BL, 수출 보험 = 수출…보험)
        var words = q.split(/\s+/).map(normGloss).filter(Boolean);
        var filtered = GLOSSARY.filter(function (item) {
            if (activeCat !== '전체' && item.cat !== activeCat) return false;
            if (!words.length) return true;
            var hay = normGloss([item.term, item.en, item.def, item.tip, item.diff || '', item.kw || '', item.cat].join(' '));
            return words.every(function (w) { return hay.indexOf(w) !== -1; });
        });

        if ($('glossCount')) {
            $('glossCount').textContent = '총 ' + GLOSSARY.length + '개 용어 중 ' + filtered.length + '개 표시';
        }
        var grid = $('glossGrid');
        var empty = $('glossEmpty');
        if (!grid) return;
        grid.textContent = '';

        if (!filtered.length) {
            if (empty) empty.hidden = false;
            return;
        }
        if (empty) empty.hidden = true;

        filtered.forEach(function (item) {
            var card = document.createElement('article');
            card.className = 'et-gloss-card';
            if (item.en) card.id = 'gl-' + glSlug(item.en);

            var top = document.createElement('div');
            top.className = 'et-gloss-top';
            var h = document.createElement('h4');
            h.className = 'et-gloss-term';
            h.textContent = item.term;
            var cat = document.createElement('span');
            cat.className = 'et-gloss-cat';
            cat.textContent = item.cat;
            top.appendChild(h);
            top.appendChild(cat);
            card.appendChild(top);

            var en = document.createElement('p');
            en.className = 'et-gloss-en';
            en.textContent = item.en;
            card.appendChild(en);

            var def = document.createElement('p');
            def.className = 'et-gloss-def';
            def.textContent = item.def;
            card.appendChild(def);

            var tip = document.createElement('p');
            tip.className = 'et-gloss-tip';
            tip.textContent = '실무 팁: ' + item.tip;
            card.appendChild(tip);

            if (item.diff) {
                var diff = document.createElement('p');
                diff.className = 'et-gloss-diff';
                var b = document.createElement('strong');
                b.textContent = '헷갈리기 쉬운 차이: ';
                diff.appendChild(b);
                diff.appendChild(document.createTextNode(item.diff));
                card.appendChild(diff);
            }

            if (item.link) {
                var a = document.createElement('a');
                a.className = 'et-gloss-link';
                a.href = item.link.url;
                if (/^https?:\/\//.test(item.link.url)) {
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                }
                a.appendChild(document.createTextNode(item.link.label + ' '));
                var ic = document.createElement('i');
                ic.className = 'fa-solid fa-arrow-right';
                ic.setAttribute('aria-hidden', 'true');
                a.appendChild(ic);
                card.appendChild(a);
            }

            grid.appendChild(card);
        });
    }

    if ($('glossSearch')) {
        $('glossSearch').addEventListener('input', renderGlossary);
    }

    // 초기 렌더링
    recalc();
    renderMailPicker();
    renderMail();
    mailReady = true;
    syncPricePh();
    renderCalcHist();
    renderMailHist();
    renderGlossCats();
    renderGlossary();
    initTabFromUrl();
    openDeepHash(false);
})();
