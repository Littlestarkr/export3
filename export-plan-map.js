// 90일 수출 실행계획(export-plan.html)의 과제 목록과 계획 규칙 (2026-12-10 작가님, PRD 'Claude Doc 90일 수출 실행계획 기획안').
// 원칙: 과제 이름은 수출 로드맵(export-roadmap.html#must '단계별 꼭 챙길 것') 문구를 그대로 쓰고,
//       '어떻게·얼마나'는 사이트 안 기존 페이지 링크로만 보낸다. 금리·한도·금액·기간 같은 새 수치는 쓰지 않는다.
// 로드맵 문구를 고치면 이 파일의 t 도 함께 고친다. 과제 id 를 바꾸면 이미 저장된 계획의 체크가 끊기므로 바꾸지 않는다.
(function () {
    'use strict';

    // id → { s: 로드맵 단계(1~6), t: 과제 이름, l: [[링크 글자, 주소], …], p: 1 기본·2 과제가 많을 때 먼저 빠짐 }
    var TASKS = {
        // 1단계 수출 역량 진단
        sc:        { s: 1, p: 1, t: '1단계 수출 역량 진단 체크(10문항) 해 보기', l: [['역량 진단 체크', 'export-roadmap.html#self-check']] },
        smb:       { s: 1, p: 1, t: '소상공인 첫수출 6가지 전략 읽기', l: [['소상공인 첫수출 전략', 'global-expansion.html#smb-export-lecture']] },
        intro:     { s: 1, p: 1, t: '영문 제품 소개서 준비', l: [['로드맵 1단계', 'export-roadmap.html#step1'], ['영문 바이어 메일', 'export-tools.html#mail']] },
        // 2단계 해외시장 조사
        market:    { s: 2, p: 1, t: '팔 나라를 2~3곳으로 좁히기', l: [['로드맵 2단계', 'export-roadmap.html#step2'], ['KOTRA 해외시장조사', 'global-expansion.html#k-market'], ['무역통계 길잡이', 'https://www.littlestar.co.kr/lawsearch/trade/']] },
        // 3단계 수출 실무 준비
        hs:        { s: 3, p: 1, t: 'HS코드 공식 자료 통해 확인', l: [['무역통계·HS코드', 'global-expansion.html#stats'], ['통관·FTA', 'global-expansion.html#customs']] },
        cert:      { s: 3, p: 1, t: '그 나라에서 꼭 필요한 인증·라벨 확인', l: [['해외인증 조회 가이드', 'cert-guide.html']] },
        price:     { s: 3, p: 1, t: '수출 가격은 원가+수출 부대비용+이익으로 계산, 인코텀즈와 함께 정하기', l: [['수출 단가 계산기', 'export-tools.html#calc']] },
        control:   { s: 3, p: 2, t: '전략물자·제재 대상국·최종 사용자 확인', l: [['통관·FTA·수출통제', 'global-expansion.html#customs']] },
        account:   { s: 3, p: 1, t: '외화를 받을 은행 계좌 준비', l: [['로드맵 3단계', 'export-roadmap.html#step3']] },
        forwarder: { s: 3, p: 2, t: '포워더 여러 곳 견적 비교', l: [['로드맵 3단계', 'export-roadmap.html#step3'], ['물류·통관·결제', 'global-expansion.html#c-logi']] },
        support:   { s: 3, p: 1, t: '받을 수 있는 지원사업 확인(자격·한도는 그해 공고로)', l: [['정부사업 매칭', 'government-support.html'], ['수출캘린더', 'support-calendar.html#now']] },
        ip:        { s: 3, p: 2, t: '진출국 상표·특허 출원 검토', l: [['지재권·수출애로 상담', 'global-expansion.html#ip-help']] },
        esg:       { s: 3, p: 2, t: '바이어가 요구하는 ESG 항목 확인', l: [['ESG 가이드', 'esg-guide.html']] },
        // 4단계 바이어 발굴
        target:    { s: 4, p: 1, t: '찾을 바이어 조건(업종·취급 품목·판매 경로)부터 정하기', l: [['바이어 발굴', 'global-expansion.html#buyer']] },
        b2b:       { s: 4, p: 1, t: '공공 B2B 플랫폼에 제품 올리기', l: [['온라인 B2B 플랫폼', 'global-expansion.html#b-b2b']] },
        mail:      { s: 4, p: 1, t: '바이어에게 거래 제안 메일 보내기', l: [['영문 바이어 메일', 'export-tools.html#mail']] },
        verify:    { s: 4, p: 1, t: '바이어가 실제 회사인지 확인하고, 첫 거래 전 바이어 신용 확인', l: [['국외기업 신용조사', 'trade-insurance.html#credit'], ['바이어 검색', 'global-expansion.html#b-search']] },
        sample:    { s: 4, p: 2, t: '샘플 비용·운송비 부담을 먼저 정하기', l: [['로드맵 4단계', 'export-roadmap.html#step4']] },
        exhibit:   { s: 4, p: 2, t: '전시회·상담회는 만날 곳·물을 것을 미리 정하고, 끝나면 바로 후속 연락', l: [['해외전시회', 'global-expansion.html#k-exhib']] },
        // B2C 온라인 판매(거래 형태 B2C일 때 바이어 발굴 대신)
        platform:  { s: 4, p: 1, t: '팔 온라인 플랫폼 고르기', l: [['플랫폼 선택', 'global-expansion.html#c-platform'], ['B2C 시작 순서', 'global-expansion.html#c-flow']] },
        mall:      { s: 4, p: 1, t: '해외 쇼핑몰 입점 준비와 입점 지원사업 확인', l: [['아마존 입점전략', 'global-expansion.html#c-amazon'], ['글로벌 쇼핑몰 판매지원(중진공)', 'global-mall.html'], ['해외 온라인 플랫폼 판로지원(소진공)', 'overseas-platform.html']] },
        perf:      { s: 4, p: 2, t: '온라인 판매도 수출실적으로 인정받는 방법 확인', l: [['B2C 수출실적 인정받기', 'global-expansion.html#c-perf']] },
        // 5단계 거래 진행
        nego:      { s: 5, p: 2, t: '협상은 단가만이 아니라 수량·결제·포장·운송을 함께, 양보할 선은 미리 정하기', l: [['로드맵 5단계', 'export-roadmap.html#step5']] },
        pay:       { s: 5, p: 1, t: '결제조건(선금·외상 기간) 분명히 하기', l: [['로드맵 5단계', 'export-roadmap.html#step5']] },
        match:     { s: 5, p: 1, t: '오퍼·PI·계약서 조건을 똑같이 맞추기', l: [['수출서류 작성기', 'doc-builder.html'], ['수출서류 점검', 'export-docs.html#flow']] },
        contract:  { s: 5, p: 1, t: '계약서는 품목·수량·가격·결제·납기·독점·해지·분쟁 해결 조항부터 읽고, 모르는 점은 정리해 전문가에게 묻기', l: [['계약서 작성기', 'contract-builder.html'], ['전문가에게 묻기', 'export-roadmap.html#ask-expert']] },
        fraud:     { s: 5, p: 1, t: '계좌 변경 요청은 전화로 다시 확인', l: [['무역사기 주의', 'export-docs.html#fraud']] },
        fund:      { s: 5, p: 1, t: '생산 자금은 선적 전에 미리 신청', l: [['정책자금·수출금융', 'policy-finance.html'], ['금융 우대조건', 'policy-finance.html#preferential-conditions']] },
        shipdocs:  { s: 5, p: 1, t: '송장·포장명세서·B/L 내용 일치 확인', l: [['CI·P/L 작성', 'doc-builder.html?doc=ci']] },
        co:        { s: 5, p: 2, t: '원산지증명서가 필요한지 확인(FTA 관세 혜택)', l: [['통관·FTA', 'global-expansion.html#customs']] },
        release:   { s: 5, p: 2, t: '선금·잔금 방식은 잔금 받은 뒤 화물 넘기기, 외상(선적 후 결제)이면 넘기기 전에 바이어 신용·서류·무역보험 확인', l: [['로드맵 5단계', 'export-roadmap.html#step5'], ['국외기업 신용조사', 'trade-insurance.html#credit']] },
        // 6단계 대금 회수 및 사후관리
        insure:    { s: 6, p: 1, t: '외상이면 계약 전에 무역보험 가능 여부 확인', l: [['단기수출보험', 'trade-insurance.html#short'], ['중소중견Plus+', 'trade-insurance.html#ksure-plus']] },
        fx:        { s: 6, p: 2, t: '환율 하락 위험 대비 검토', l: [['환변동보험', 'trade-insurance.html#fx']] },
        due:       { s: 6, p: 1, t: '결제 만기 관리, 연체되면 바로 대응', l: [['로드맵 6단계', 'export-roadmap.html#step6'], ['보상절차', 'trade-insurance.html#claim']] },
        claim:     { s: 6, p: 2, t: '클레임은 바로 인정·거절하지 말고 사진·서류로 사실부터 확인', l: [['무역클레임 대응 가이드', 'trade-claim.html']] },
        local:     { s: 6, p: 1, t: '로컬 수출이면 구매확인서·내국신용장 받기', l: [['구매확인서·내국신용장', 'policy-finance.html?org=bok#bok-local']] },
        keep:      { s: 6, p: 2, t: '수출신고필증·입금 증빙 등 서류 보관(영세율·관세환급용)', l: [['로드맵 6단계', 'export-roadmap.html#step6']] },
        overdue:   { s: 6, p: 1, t: '연체된 대금은 서류를 모아 바로 회수 절차 알아보기', l: [['해외채권 회수지원', 'trade-insurance.html#recovery'], ['회수불능 확인', 'trade-claim.html#step4']] },
        importins: { s: 6, p: 2, t: '수입 거래의 선급금 위험 대비 검토', l: [['수입보험', 'trade-insurance.html#import']] }
    };

    // 수출실적 구간 → 1~30일·31~60일·61~90일에 담을 로드맵 단계(PRD 1) 표). s0d = 실적 없음 + 협상·첫 주문
    var FRAME = {
        s0:  [[1, 2], [3], [4]],
        s0d: [[3], [5], [6]],
        s1:  [[3], [4], [5]],
        s2:  [[3], [4], [5]],
        s3:  [[4], [5], [6]],
        s4:  [[6], [2, 4], [5]],
        s5:  [[6], [2, 4], [5]],
        s6:  [[6], [2, 4], [5]]
    };
    // 실적 없음 + 협상·첫 주문: 3단계 중 빠지기 쉬운 것만(PRD)
    var S0D_STAGE3 = ['hs', 'cert', 'account'];
    // 기본으로 넣지 않는 과제(조건이 있을 때만)
    var COND_ONLY = ['sc', 'smb', 'platform', 'mall', 'perf', 'local', 'overdue', 'importins', 'ip', 'esg'];

    // 1단계 역량 진단 '아직' 번호 → 과제(로드맵 체크리스트 10문항 순서)
    var SC_TASK = { 1: 'intro', 2: 'price', 3: 'hs', 4: 'cert', 5: 'control', 6: 'account', 7: 'market', 8: 'fund', 9: 'insure', 10: 'support' };
    // 수출 가이드 어려운 점(Q6) → 과제(이 과제에 '우선' 표시)
    var ISSUE_TASK = {
        promo: 'intro', market: 'market', cert: 'cert', hs: 'hs', support: 'support', ip: 'ip', esg: 'esg',
        logistics: 'forwarder', buyer: 'target', mall: 'mall', importer: 'verify', docs: 'match', fraud: 'fraud',
        fund: 'fund', tclaim: 'claim', collect: 'insure', fx: 'fx', overdue: 'overdue', indirect: 'local', factoring: 'due'
    };
    // 수출 가이드 Q6 '기타'(직접 적기 100자)에 적은 글 → 과제(2026-12-11 작가님).
    // 낱말은 가이드 ETC_KEYWORDS 와 같은 말을 쓰고, 과제는 위 TASKS 의 기존 과제(기존 페이지 링크)만 고른다.
    // 영문 3글자 이하(hs·ip·fta 등)는 낱말 경계로만 맞춘다(ship 의 ip 같은 오인 방지). 한 계획에 최대 ETC_MAX 개.
    // 적은 글 자체는 계획(이 기기·시트)에 저장하지 않고, 맞춘 과제 id 만 a.etcT 로 남긴다.
    var ETC_TASK = [
        { k: ['연체', '미수금', '미수채권', '회수대행', '회수지원', '추심', '회수불능', '대손', '떼인', '떼일'], t: ['overdue'] },
        { k: ['보험', '미수', '대금', '못 받', '못받'], t: ['insure'] },
        { k: ['클레임', '분쟁', '중재', '조정'], t: ['claim'] },
        { k: ['사기', '해킹', '계좌변경', '계좌 변경'], t: ['fraud'] },
        { k: ['계약'], t: ['contract'] },
        { k: ['인보이스', 'invoice', '패킹', '선적통지', '선적서류'], t: ['shipdocs'] },
        { k: ['서류', '오퍼'], t: ['match'] },
        { k: ['인증', '규격', '할랄', 'fda', 'ce마크', 'ce 마크', '라벨', '화장품', '의료기기', '식약처'], t: ['cert'] },
        { k: ['hs', '관세', '통관'], t: ['hs'] },
        { k: ['fta', '원산지', 'c/o', '원산지증명'], t: ['co'] },
        { k: ['전략물자', 'yestrade', '수출통제', '제재'], t: ['control'] },
        { k: ['가격', '단가', '원가', '견적', '인코텀즈'], t: ['price'] },
        { k: ['전시', '박람회', '엑스포', '상담회', 'expo', 'fair'], t: ['exhibit'] },
        { k: ['바이어', '거래처', '수입상', '판로', 'buyer'], t: ['target'] },
        { k: ['신용조사', '신용 조사', '신용도'], t: ['verify'] },
        { k: ['샘플'], t: ['sample'] },
        { k: ['협상'], t: ['nego'] },
        { k: ['시장조사', '시장 조사', '유망시장', '유망 시장'], t: ['market'] },
        { k: ['보증', '대출', '융자', '자금', '운전자금', '시설자금', '무역금융', '수출입은행'], t: ['fund'] },
        { k: ['바우처', '지원사업', '공고', '창업', 'r&d', '연구개발'], t: ['support'] },
        { k: ['환율', '환변동', '환리스크', '환 리스크'], t: ['fx'] },
        { k: ['채권', '팩토링', '현금화', '유동화', '네고', '만기'], t: ['due'] },
        { k: ['온라인', '쇼핑몰', '아마존', '쇼피', '이베이', '큐텐', '파워셀러', '역직구', '이커머스', 'b2c'], t: ['mall'] },
        { k: ['b2b', '플랫폼'], t: ['b2b'] },
        { k: ['물류', '배송', '운송', '포워딩', '포워더', '풀필먼트', 'ems'], t: ['forwarder'] },
        { k: ['홍보', '카탈로그', '브로슈어', '홈페이지', '영문', '동영상', '영상', '상세페이지', '마케팅', '소개서'], t: ['intro'] },
        { k: ['수입보험', '선급금', '원자재 수입'], t: ['importins'] },
        { k: ['상표', '특허', '지재권', '지식재산', '디자인권', '위조품', 'ip'], t: ['ip'] },
        { k: ['esg', 'csddd', 'cbam', '탄소국경', '공급망 실사', '에코바디스', 'ecovadis'], t: ['esg'] },
        { k: ['내국신용장', '구매확인서', '로컬', 'local', '간접수출', '영세율', '부가세', '실적증명'], t: ['local'] },
        { k: ['내수기업', '첫 수출', '첫수출', '처음 수출', '소상공인'], t: ['smb'] }
    ];
    var ETC_MAX = 4;
    function etcTasks(text) {
        var low = String(text || '').toLowerCase(), out = [];
        if (!low.trim()) return out;
        ETC_TASK.forEach(function (g) {
            var hit = g.k.some(function (w) {
                if (/^[a-z&\/]{1,3}$/.test(w)) return new RegExp('(^|[^a-z])' + w.replace(/[&\/]/g, '\\$&') + '($|[^a-z])').test(low);
                return low.indexOf(w) >= 0;
            });
            if (hit) g.t.forEach(function (id) { if (TASKS[id] && out.indexOf(id) < 0 && out.length < ETC_MAX) out.push(id); });
        });
        return out;
    }

    // 품목별 인증 과제 링크(수출 가이드 ITEM_GUIDES 와 같은 곳)
    var ITEM_CERT = {
        cosmetic: [['화장품 수출 안내', 'global-expansion.html#cosmetic']],
        agri: [['농수산물 수출 안내', 'global-expansion.html#agri']],
        medical: [['해외인증 품목별 안내', 'cert-guide.html#items']],
        electronics: [['해외인증 품목별 안내', 'cert-guide.html#items']]
    };

    window.XP_MAP = {
        version: 1,
        days: 90,
        target: 15,     // 한 계획의 과제 수(작가님 2026-12-10: 15개 정도)
        max: 16,
        windows: [{ from: 1, to: 30 }, { from: 31, to: 60 }, { from: 61, to: 90 }],
        stageNames: ['', '수출 역량 진단', '해외시장 조사', '수출 실무 준비', '바이어 발굴', '거래 진행', '대금 회수 및 사후관리'],
        tasks: TASKS,
        frame: FRAME,
        s0dStage3: S0D_STAGE3,
        condOnly: COND_ONLY,
        scTask: SC_TASK,
        issueTask: ISSUE_TASK,
        itemCert: ITEM_CERT,
        etcTask: ETC_TASK,
        etcTasks: etcTasks
    };
})();
