/* B2C 판매 준비 간이 점검 (global-expansion.html #c-quick, 2026-12-25 작가님)
 * 4개 분야 14문항, '예/아직'만 고른다. 2026-12-25 작가님 지시로 옛 '판매 전 점검표'(#c-check)를 합쳤다.
 * '결과표 보기' 뒤 결과표(#bqRows)를 화면에 그리고, '결과표 인쇄·PDF 저장'은 body.bq-print 상태로 window.print()(결과표만 인쇄). 점수·등급 없음. 답은 저장하지 않는다(이 화면 메모리에만 있음).
 * '아직' 항목은 이 사이트에 이미 있는 안내 페이지로 연결한다. GA: b2c_quick_check(not_yet 개수·areas 분야 번호만).
 * 문항 문장은 리틀스타 표현으로 새로 썼다(다른 기관 자가진단의 문항 구성·문장을 따르지 않음). */
(function () {
    'use strict';
    var form = document.getElementById('bqForm');
    if (!form) return;
    var TOTAL = 14;
    var AREAS = { a: '상품·규제', b: '가격·정산', c: '배송·수출신고', d: '판매 운영' };
    var Q = {
        1: { area: 'a', name: '판매 가능 여부', text: '진출국 수입 금지·제한 품목과 플랫폼 판매 금지 품목(배터리·액체·식품 등)을 먼저 확인하세요. 막히는 품목이면 다른 나라나 다른 플랫폼을 고르는 편이 빠릅니다.',
            links: [{ t: '해외인증 조회 가이드', u: 'cert-guide.html' }, { t: '법령 길잡이', u: '#law' }] },
        2: { area: 'a', name: '인증·현지어 표시', text: '전기·화장품·식품·어린이 제품은 진출국 인증과 현지어 라벨이 필요한 경우가 많습니다. 등록 전에 품목별 요건을 확인하세요.',
            links: [{ t: '해외인증 조회 가이드', u: 'cert-guide.html' }, { t: '해외인증 지원', u: '#cert' }] },
        3: { area: 'a', name: '상표·브랜드', text: '진출국에 같은 상표가 먼저 등록되어 있으면 판매가 막히거나 분쟁이 생길 수 있습니다. 상표 검색과 출원 계획을 판매 전에 챙기고, 플랫폼의 브랜드 보호 등록(예: 아마존 브랜드 등록)을 할 수 있는지도 확인하세요.',
            links: [{ t: '지재권·수출애로 상담', u: '#ip-help' }, { t: '키프리스 상표 검색', u: 'https://www.kipris.or.kr', ext: true }] },
        4: { area: 'a', name: '상품 정보', text: '현지 소비자가 검색하는 상품명, 상세 설명, 사진이 판매를 좌우합니다. 영문·현지어 콘텐츠 제작은 공공 지원을 먼저 알아보세요.',
            links: [{ t: 'AI무역지원센터', u: '#k-aitc' }, { t: '플랫폼 선택', u: '#c-platform' }] },
        5: { area: 'b', name: '판매가 계산', text: '플랫폼·결제 수수료, 국제 배송비, 현지 관세·부가세, 반품 비용, 환율을 모두 넣어야 실제로 남는 금액이 보입니다. 상품별 원가표를 만들어 팔수록 손해가 나지 않는지 먼저 계산하세요.',
            links: [{ t: '수출 단가 계산기', u: 'export-tools.html?tab=calc' }, { t: '물류·통관·결제', u: '#c-logi' }] },
        6: { area: 'b', name: '사업자·정산 계정', text: '사업자등록증, 영문 상호·주소, 판매대금을 받을 정산 서비스(또는 외화 계좌), 해외결제 카드를 준비하세요. 정산 계정은 가입 뒤 유형을 바꿀 수 없는 경우가 있어 처음에 잘 고릅니다.',
            links: [{ t: '물류·통관·결제', u: '#c-logi' }, { t: '페이오니아', u: 'https://www.payoneer.com/ko/', ext: true }] },
        7: { area: 'b', name: '초기 비용·지원사업', text: '입점비·광고비·샘플·재고 같은 첫 몇 달 비용을 정해 두세요. 지원사업은 선정 뒤 쓴 비용만 인정하는 경우가 많아 돈을 쓰기 전에 공고부터 봅니다.',
            links: [{ t: '국내 지원사업', u: '#c-support' }, { t: '글로벌 쇼핑몰 판매지원(중진공)', u: 'global-mall.html' }, { t: '해외 온라인 플랫폼 판로지원(소진공)', u: 'overseas-platform.html' }] },
        8: { area: 'c', name: '배송 방식', text: '주문마다 보내는 방식(우체국 EMS·특송)과 현지 창고에 미리 넣어 두는 방식(풀필먼트) 중 무엇으로 시작할지 정하세요. 무게·부피에 따라 요금이 달라지고, 배송 기간과 추적 가능 여부는 고객 만족과 분쟁 처리에 영향을 줍니다.',
            links: [{ t: '물류·통관·결제', u: '#c-logi' }] },
        9: { area: 'c', name: '수출신고·증빙', text: '목록통관만 하면 수출실적이 남지 않을 수 있습니다. 소액은 간이수출신고, 그 밖은 정식 수출신고로 신고 기록을 남기고 송장·영수증을 보관해야 수출실적과 부가세 영세율 증빙으로 쓸 수 있습니다.',
            links: [{ t: 'B2C 수출실적 인정받기', u: '#c-perf' }, { t: '통관·FTA·수출통제', u: '#customs' }, { t: '관세청 유니패스', u: 'https://unipass.customs.go.kr/', ext: true }] },
        10: { area: 'c', name: '포장·배송 사고', text: '장거리 배송에 맞는 포장을 정하고, 파손·분실이 생기면 누가 어떻게 처리할지(재발송·환불·배송사 보상 청구) 미리 적어 두세요.',
            links: [{ t: '물류·통관·결제', u: '#c-logi' }] },
        11: { area: 'd', name: '첫 시장·채널', text: '처음부터 여러 나라·여러 몰을 열지 말고, 우리 상품이 잘 팔리는 나라 1곳과 그 나라에서 많이 쓰는 플랫폼 1~2곳을 고르세요.',
            links: [{ t: '역직구 시작 순서', u: '#c-flow' }, { t: '플랫폼 선택', u: '#c-platform' }, { t: '무역통계 길잡이', u: '#stats' }] },
        12: { area: 'd', name: '고객 응대·반품', text: '현지어(또는 영어) 문의에 누가 몇 시간 안에 답할지, 반품·환불은 어떤 기준으로 받을지 정해 두세요. 플랫폼마다 응답 시간과 반품 규정이 있어 판매자 평가에 영향을 주므로 판매자 정책을 먼저 읽어 둡니다.',
            links: [{ t: '플랫폼 선택', u: '#c-platform' }, { t: '아마존 입점전략', u: '#c-amazon' }] },
        13: { area: 'd', name: '리뷰·광고', text: '첫 리뷰를 어떻게 모을지와 소액 광고 예산을 정하고, 반응을 보며 조금씩 늘리세요. 온라인 마케팅은 기관 지원사업과 민간 교육을 함께 찾아볼 수 있습니다.',
            links: [{ t: '기관·민간 추가 지원', u: '#c-more' }, { t: '국내 지원사업', u: '#c-support' }] },
        14: { area: 'd', name: '시험 판매', text: '한 나라·한 플랫폼·상품 몇 개로 주문부터 배송·정산까지 한 번 끝까지 해 보세요. 실제로 겪어 보면 가격·포장·응대에서 고칠 점이 드러나고, 그다음에 상품과 나라를 늘리는 편이 안전합니다.',
            links: [{ t: '역직구 시작 순서', u: '#c-flow' }, { t: '물류·통관·결제', u: '#c-logi' }] }
    };
    var result = document.getElementById('bqResult');
    var msg = document.getElementById('bqMsg');
    var items = document.getElementById('bqItems');

    function ga(name, p) { if (typeof gtag === 'function') gtag('event', name, p || {}); }
    function answers() {
        var r = { yes: 0, no: [], miss: [] };
        for (var n = 1; n <= TOTAL; n++) {
            var c = form.querySelector('input[name="bq' + n + '"]:checked');
            var li = form.querySelector('li[data-bq="' + n + '"]');
            if (li) li.classList.toggle('is-missing', !c);
            if (!c) r.miss.push(n);
            else if (c.value === 'y') r.yes++;
            else r.no.push(n);
        }
        return r;
    }
    function link(lk) {
        var a = document.createElement('a');
        a.href = lk.u;
        a.textContent = lk.t;
        if (lk.ext) {
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.appendChild(document.createTextNode(' '));
            var ic = document.createElement('i');
            ic.className = 'fa-solid fa-arrow-up-right-from-square pf-ext';
            ic.setAttribute('aria-hidden', 'true');
            a.appendChild(ic);
        }
        return a;
    }
    function show(r) {
        document.getElementById('bqTally').textContent = '‘예’ ' + r.yes + ' / 전체 ' + TOTAL + '문항';
        var sum = document.getElementById('bqAreaSum');
        sum.textContent = '';
        Object.keys(AREAS).forEach(function (k) {
            var tot = 0, no = 0;
            for (var n = 1; n <= TOTAL; n++) if (Q[n].area === k) { tot++; if (r.no.indexOf(n) >= 0) no++; }
            var li = document.createElement('li');
            li.textContent = AREAS[k] + ' ' + (tot - no) + '/' + tot;
            if (no) li.className = 'is-gap';
            sum.appendChild(li);
        });
        var rows = document.getElementById('bqRows');
        rows.textContent = '';
        for (var m = 1; m <= TOTAL; m++) {
            var tr = document.createElement('tr');
            var isNo = r.no.indexOf(m) >= 0;
            if (isNo) tr.className = 'is-no';
            [[String(m), '번호'], [AREAS[Q[m].area], '분야'], [Q[m].name, '점검 항목'], [isNo ? '아직' : '예', '답']].forEach(function (c, ci) {
                var td = document.createElement(ci === 2 ? 'th' : 'td');
                if (ci === 2) td.scope = 'row';
                td.setAttribute('data-label', c[1]);
                td.textContent = c[0];
                tr.appendChild(td);
            });
            rows.appendChild(tr);
        }
        var d = new Date();
        document.getElementById('bqDate').textContent = d.getFullYear() + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2);
        document.getElementById('bqSubNo').hidden = !r.no.length;
        items.textContent = '';
        r.no.forEach(function (n) {
            var q = Q[n];
            var card = document.createElement('article');
            card.className = 'bq-item';
            var h = document.createElement('p');
            h.className = 'bq-item-h';
            var t = document.createElement('strong');
            t.textContent = n + '. ' + q.name;
            var tag = document.createElement('span');
            tag.textContent = AREAS[q.area] + ' · 아직';
            h.appendChild(t);
            h.appendChild(tag);
            card.appendChild(h);
            var d = document.createElement('p');
            d.className = 'bq-item-desc';
            d.textContent = q.text;
            card.appendChild(d);
            var row = document.createElement('div');
            row.className = 'bq-links';
            q.links.forEach(function (lk) { row.appendChild(link(lk)); });
            card.appendChild(row);
            items.appendChild(card);
        });
        document.getElementById('bqAll').hidden = r.no.length > 0;
        result.hidden = false;
        try { result.focus({ preventScroll: true }); } catch (e) {}
        result.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var r = answers();
        if (r.miss.length) {
            msg.textContent = '아직 고르지 않은 문항이 ' + r.miss.length + '개 있습니다(' + r.miss.join(', ') + '번). 모두 ‘예’ 또는 ‘아직’을 골라 주세요.';
            result.hidden = true;
            return;
        }
        msg.textContent = '';
        show(r);
        var areas = [];
        r.no.forEach(function (n) { if (areas.indexOf(Q[n].area) < 0) areas.push(Q[n].area); });
        ga('b2c_quick_check', { not_yet: r.no.length, areas: areas.sort().join('') });
    });
    var printBtn = document.getElementById('bqPrint');
    if (printBtn) printBtn.addEventListener('click', function () {
        for (var el = result.parentElement; el && el !== document.body; el = el.parentElement) el.classList.add('bq-keep');
        document.body.classList.add('bq-print');
        ga('b2c_quick_check_print', {});
        var done = function () { document.body.classList.remove('bq-print'); Array.prototype.forEach.call(document.querySelectorAll('.bq-keep'), function (el) { el.classList.remove('bq-keep'); }); window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done);
        window.print();
    });
    form.addEventListener('reset', function () {
        msg.textContent = '';
        result.hidden = true;
        items.textContent = '';
        Array.prototype.forEach.call(form.querySelectorAll('li.is-missing'), function (li) { li.classList.remove('is-missing'); });
    });
})();
