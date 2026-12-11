/* 단가 계산 기록 (export-tools.html · doc-builder.html 공용)
   - 'etCalcLast': 단가 계산기에서 마지막으로 계산한 값(값을 바꿀 때마다 덮어씀, '예시값 복원'으로 지움).
   - 'etCalcHist': '이 기기에 저장'을 누른 계산(최대 20건). 저장한 계산을 불러와 고친 뒤 저장하면
     원본은 그대로 두고 '수정본 N'이 새로 생긴다(root = 원본 id, from = 고친 기록 id, rev = 수정본 번호).
   - 모두 이 기기 브라우저에만 있고 서버로 보내지 않는다.
   - 영문 메일·수출서류 작성기는 여기서 기록을 골라(기본: 가장 최근 계산) 단가 칸 흐린 기본값으로 쓴다. */
(function () {
    'use strict';
    var LAST = 'etCalcLast', HIST = 'etCalcHist', MAX = 20;

    function valid(o) { return !!(o && o.v === 1 && o.prices && o.focus && isFinite(o.prices[o.focus])); }
    function last() {
        try { var o = JSON.parse(localStorage.getItem(LAST) || 'null'); return valid(o) ? o : null; } catch (e) { return null; }
    }
    function list() {
        try {
            var h = JSON.parse(localStorage.getItem(HIST) || '[]');
            return Array.isArray(h) ? h.filter(function (x) { return x && x.id && valid(x); }) : [];
        } catch (e) { return []; }
    }
    // 오래된 것부터 지워 MAX건을 지킨다. 저장 못 하면 false.
    function save(h) {
        var keep = h.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, MAX);
        var ids = {}; keep.forEach(function (x) { ids[x.id] = 1; });
        try { localStorage.setItem(HIST, JSON.stringify(h.filter(function (x) { return ids[x.id]; }))); return true; } catch (e) { return false; }
    }
    function get(id) { return list().filter(function (x) { return x.id === id; })[0] || null; }
    function stamp(t) {
        var d = new Date(t), p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    function kind(r) { return r && r.root ? '수정본 ' + (r.rev || 1) : '원본'; }
    function unitText(r) { return 'USD ' + Number(r.prices[r.focus]).toFixed(2) + '/' + r.unit + ' (' + r.focus + ')'; }
    // 고르기 목록용 한 줄: '원본 · 품목 · USD 1.85/EA (FOB) · 2026.12.11 09:20'
    function label(r) { return kind(r) + ' · ' + (r.product || '품목 미입력') + ' · ' + unitText(r) + ' · ' + stamp(r.t); }
    // 원본 묶음별(최근에 손댄 묶음 먼저), 묶음 안은 원본 → 수정본 1 → 2 … 순서
    function grouped() {
        var h = list(), groups = {}, order = [];
        h.forEach(function (r) {
            var k = r.root || r.id;
            if (!groups[k]) { groups[k] = []; order.push(k); }
            groups[k].push(r);
        });
        var latest = function (k) { return Math.max.apply(null, groups[k].map(function (r) { return r.t; })); };
        order.sort(function (a, b) { return latest(b) - latest(a); });
        var out = [];
        order.forEach(function (k) {
            groups[k].sort(function (a, b) { return (a.root ? a.rev || 1 : 0) - (b.root ? b.rev || 1 : 0); });
            out = out.concat(groups[k]);
        });
        return out;
    }
    // 연동에 쓸 기록: id가 없거나 지워졌으면 가장 최근 계산(etCalcLast), 그것도 없으면 가장 최근 저장 기록
    function pick(id) {
        if (id) { var r = get(id); if (r) return r; }
        var l = last();
        if (l) return l;
        var h = list().sort(function (a, b) { return b.t - a.t; });
        return h[0] || null;
    }
    function fillSelect(sel, current) {
        var h = grouped(), l = last();
        sel.textContent = '';
        var o0 = document.createElement('option');
        o0.value = '';
        o0.textContent = l ? '가장 최근 계산 · ' + (l.product || '품목 미입력') + ' · ' + unitText(l) : '가장 최근 저장한 계산';
        sel.appendChild(o0);
        h.forEach(function (r) {
            var o = document.createElement('option');
            o.value = r.id;
            o.textContent = (r.root ? '└ ' : '') + label(r);
            sel.appendChild(o);
        });
        sel.value = current && get(current) ? current : '';
        return h.length;
    }
    window.CalcRecords = { LAST: LAST, HIST: HIST, MAX: MAX, last: last, list: list, save: save, get: get, grouped: grouped,
        pick: pick, kind: kind, label: label, unitText: unitText, stamp: stamp, fillSelect: fillSelect };
})();
