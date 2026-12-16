// 90일 수출 실행계획(export-plan.html)의 과제 목록과 계획 규칙 (2026-12-10 작가님, PRD 'Claude Doc 90일 수출 실행계획 기획안').
// 원칙: 과제 이름은 수출 로드맵(export-roadmap.html#must '단계별 꼭 챙길 것') 문구를 그대로 쓰고,
//       '어떻게·얼마나'는 사이트 안 기존 페이지 링크로만 보낸다. 금리·한도·금액·기간 같은 새 수치는 쓰지 않는다.
// 로드맵 문구를 고치면 이 파일의 t 도 함께 고친다. 과제 id 를 바꾸면 이미 저장된 계획의 체크가 끊기므로 바꾸지 않는다.
(function () {
    'use strict';

    // id → { s: 로드맵 단계(1~6), t: 과제 이름, l: [[링크 글자, 주소], …], p: 1 기본·2 과제가 많을 때 먼저 빠짐 }
    var TASKS = {
        // 1단계 수출 역량 진단
        sc:        { s: 1, p: 1, t: '1단계 수출역량 셀프체크(10문항)로 준비 상태 짚어 보기', l: [['수출역량 셀프체크', 'export-roadmap.html#self-check']] },
        smb:       { s: 1, p: 1, t: '소상공인 첫수출 6가지 전략 읽기', l: [['소상공인 첫수출 전략', 'global-expansion.html#smb-export-lecture']] },
        intro:     { s: 1, p: 1, t: '영문 제품 소개서·사양서(성분·규격·용도) 초안 정리', l: [['수출서류 작성기', 'doc-builder.html'], ['영문 바이어 메일', 'export-tools.html#mail']] },
        // 2단계 해외시장 조사
        focus:     { s: 2, p: 1, t: '90일 동안 집중할 1차 목표 시장(1~2곳)과 주력 판매 채널(B2B·B2C) 정하기', l: [['로드맵 2단계', 'export-roadmap.html#step2'], ['수출 가이드', 'export-guide.html'], ['글로벌 진출 안내', 'global-expansion.html']] },
        market:    { s: 2, p: 1, t: '팔 나라를 2~3곳으로 좁히고 유망시장·경쟁제품 살펴보기', l: [['로드맵 2단계', 'export-roadmap.html#step2'], ['KOTRA 해외시장조사', 'global-expansion.html#k-market'], ['무역통계 길잡이', 'https://www.littlestar.co.kr/lawsearch/trade/']] },
        // 3단계 수출 실무 준비
        hs:        { s: 3, p: 1, t: '우리 제품 HS코드(품목번호) 조회 및 관세사 확인', l: [['무역통계·HS코드 길잡이', 'https://www.littlestar.co.kr/lawsearch/trade/'], ['전문가에게 묻기', 'export-roadmap.html#ask-expert']] },
        cert:      { s: 3, p: 1, t: '목표 시장·품목의 필수 해외인증·라벨·위생·통관 규제 확인', l: [['해외인증 조회 가이드', 'cert-guide.html'], ['수출 가이드', 'export-guide.html']] },
        price:     { s: 3, p: 1, t: '원가·포장·물류비를 반영한 수출 견적 기준(EXW·FOB·CIF) 잡기', l: [['수출 단가 계산기', 'export-tools.html#calc'], ['수출서류 작성기', 'doc-builder.html']] },
        control:   { s: 3, p: 2, t: '전략물자·제재 대상국·상표 선점 등 법령·거래 리스크 점검', l: [['법령 길잡이', 'https://www.littlestar.co.kr/lawsearch/'], ['통관·FTA·수출통제', 'global-expansion.html#customs']] },
        account:   { s: 3, p: 1, t: '외화 수령 계좌 개설 및 담당자·영문 소통 창구 정하기', l: [['로드맵 3단계', 'export-roadmap.html#step3'], ['영문 바이어 메일', 'export-tools.html#mail']] },
        forwarder: { s: 3, p: 2, t: '포워더 2~3곳 운임·물류 조건 견적 비교', l: [['물류·통관·결제', 'global-expansion.html#c-logi'], ['전문가에게 묻기', 'export-roadmap.html#ask-expert']] },
        support:   { s: 3, p: 1, t: '우리 기업 조건·우대에 맞는 지원사업 공고·일정 확인', l: [['정부사업 매칭', 'government-support.html'], ['2027 중기부 수출지원사업 통합공고', 'government-support.html#mss-export'], ['수출캘린더', 'support-calendar.html#now']] },
        ip:        { s: 3, p: 2, t: '진출국 상표·특허 선점 여부 및 출원 검토', l: [['지재권·수출애로 상담', 'global-expansion.html#ip-help']] },
        esg:       { s: 3, p: 2, t: '바이어·수입국이 요구하는 ESG 항목 확인', l: [['ESG 가이드', 'esg-guide.html']] },
        // 4단계 바이어 발굴
        target:    { s: 4, p: 1, t: '찾을 바이어 조건(업종·취급 품목·판매 경로)부터 정하기', l: [['바이어 발굴', 'global-expansion.html#buyer']] },
        b2b:       { s: 4, p: 1, t: '공공 B2B 플랫폼에 영문 제품 정보 올리기', l: [['온라인 B2B 플랫폼', 'global-expansion.html#b-b2b']] },
        mail:      { s: 4, p: 1, t: '바이어에게 거래 제안 메일 보내고 회신 관리하기', l: [['영문 바이어 메일', 'export-tools.html#mail']] },
        verify:    { s: 4, p: 1, t: '바이어 실재 여부 확인 및 첫 거래 전 국외기업 신용조사 신청', l: [['국외기업 신용조사', 'trade-insurance.html#credit'], ['바이어 검색', 'global-expansion.html#b-search']] },
        sample:    { s: 4, p: 2, t: '샘플 대금·운송비 부담과 발송·피드백 일정 확정', l: [['로드맵 4단계', 'export-roadmap.html#step4']] },
        exhibit:   { s: 4, p: 2, t: '전시회·상담회 사전 미팅 준비 및 종료 직후 후속 연락', l: [['해외전시회', 'global-expansion.html#k-exhib']] },
        // B2C 온라인 판매(거래 형태 B2C일 때)
        platform:  { s: 4, p: 1, t: '1차 타깃 시장에 맞는 해외 온라인 플랫폼 고르기', l: [['플랫폼 선택', 'global-expansion.html#c-platform'], ['B2C 시작 순서', 'global-expansion.html#c-flow']] },
        mall:      { s: 4, p: 1, t: '해외 쇼핑몰 입점 준비와 입점 지원사업 확인', l: [['아마존 입점전략', 'global-expansion.html#c-amazon'], ['글로벌 쇼핑몰 판매지원(중진공)', 'global-mall.html'], ['해외 온라인 플랫폼 판로지원(소진공)', 'overseas-platform.html']] },
        perf:      { s: 4, p: 2, t: '온라인 판매(B2C) 수출실적 인정·간이수출신고 절차 확인', l: [['B2C 수출실적 인정받기', 'global-expansion.html#c-perf']] },
        // 5단계 거래 진행
        nego:      { s: 5, p: 2, t: '협상은 단가만이 아니라 수량·결제·포장·운송을 함께, 양보할 선 미리 정하기', l: [['로드맵 5단계', 'export-roadmap.html#step5']] },
        pay:       { s: 5, p: 1, t: '결제조건(선금 비율·외상 기간·인코텀즈)과 대금 안전장치 확정', l: [['로드맵 5단계', 'export-roadmap.html#step5'], ['무역보험 안내', 'trade-insurance.html']] },
        match:     { s: 5, p: 1, t: '오퍼·PI(견적송장)·계약서의 품목·단가·결제조건 일치 점검', l: [['수출서류 작성기', 'doc-builder.html'], ['수출서류 점검', 'export-docs.html#flow']] },
        contract:  { s: 5, p: 1, t: '계약서 핵심 조항(납기·품질·클레임·해지·분쟁) 검토 및 전문가 확인', l: [['계약서 작성기', 'contract-builder.html'], ['전문가에게 묻기', 'export-roadmap.html#ask-expert']] },
        fraud:     { s: 5, p: 1, t: '이메일·계좌 변경 사기 예방 문구 반영(변경 요청은 전화 재확인)', l: [['무역사기 주의', 'export-docs.html#fraud']] },
        fund:      { s: 5, p: 1, t: '초도 제작·운영·선적 전 수출자금(정책자금·보증) 신청 검토', l: [['정책자금·수출금융', 'policy-finance.html'], ['금융 우대조건', 'policy-finance.html#preferential-conditions']] },
        shipdocs:  { s: 5, p: 1, t: '선적서류(상업송장 CI·포장명세서 P/L·B/L) 일치 확인 및 통관 준비', l: [['CI·P/L 작성', 'doc-builder.html?doc=ci'], ['통관·FTA', 'global-expansion.html#customs']] },
        co:        { s: 5, p: 2, t: 'FTA 원산지증명서(C/O) 필요 여부 및 발급 서류 확인', l: [['통관·FTA', 'global-expansion.html#customs']] },
        release:   { s: 5, p: 2, t: '결제 방식별 화물 인도 원칙 점검(잔금 확인 또는 외상 선적 전 보험·신용 확인)', l: [['로드맵 5단계', 'export-roadmap.html#step5'], ['국외기업 신용조사', 'trade-insurance.html#credit']] },
        // 6단계 대금 회수 및 사후관리
        insure:    { s: 6, p: 1, t: '계약·선적 전 단기수출보험 가입 가능 여부 및 바이어 한도 확인', l: [['단기수출보험', 'trade-insurance.html#short'], ['중소중견Plus+', 'trade-insurance.html#ksure-plus']] },
        fx:        { s: 6, p: 2, t: '환율 변동에 대비한 환변동보험·결제 통화 관리 검토', l: [['환변동보험', 'trade-insurance.html#fx']] },
        due:       { s: 6, p: 1, t: '대금 입금·결제 만기 관리 및 연체 시 보험 사고 통지 기한 점검', l: [['로드맵 6단계', 'export-roadmap.html#step6'], ['보상절차', 'trade-insurance.html#claim']] },
        claim:     { s: 6, p: 2, t: '클레임 예방 기준 정리 및 발생 시 사진·서류 기반 사실 확인 절차 준비', l: [['무역클레임 대응 가이드', 'trade-claim.html']] },
        local:     { s: 6, p: 1, t: '로컬 수출이면 구매확인서·내국신용장 발급받아 실적·영세율 챙기기', l: [['구매확인서·내국신용장', 'policy-finance.html?org=bok#bok-local']] },
        keep:      { s: 6, p: 1, t: '수출신고필증·입금 증빙 보관 및 영세율·관세환급·수출실적 정산 점검', l: [['로드맵 6단계', 'export-roadmap.html#step6'], ['통관·FTA', 'global-expansion.html#customs']] },
        reorder:   { s: 6, p: 1, t: '거래 진행 결과 점검 및 후속 발주(재주문)·채널 확장 준비', l: [['로드맵 6단계', 'export-roadmap.html#step6'], ['바이어 발굴', 'global-expansion.html#buyer'], ['B2C 역직구', 'global-expansion.html#b2c']] },
        overdue_chk: { s: 6, p: 1, urgent: true, t: '[긴급] 미수채권 현황·만기일 확인 및 무역보험 가입·사고 통지 기한 점검', l: [['보상절차·사고통지', 'trade-insurance.html#claim'], ['단기수출보험 Q&A', 'trade-insurance.html#qna-f']] },
        overdue_doc: { s: 6, p: 1, urgent: true, t: '[긴급] 계약서·인보이스·선적서류(B/L)·독촉 기록 등 채권 증빙 확보', l: [['무역클레임·증빙 가이드', 'trade-claim.html'], ['수출서류 점검', 'export-docs.html#flow']] },
        overdue:     { s: 6, p: 1, urgent: true, t: '[긴급] K-SURE 해외채권 회수지원(추심) 상담·신청 및 추가 선적·거래조건 재검토', l: [['해외채권 회수지원', 'trade-insurance.html#recovery'], ['회수불능 확인', 'trade-claim.html#step4']] },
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
    // 실적 없음 + 협상·첫 주문(s0d): 1~30일에 당장 결정·검증할 3단계 핵심 과제만 둔다
    var S0D_STAGE3 = ['hs', 'cert', 'price'];
    // 기본으로 넣지 않는 과제(조건이 있을 때만)
    var COND_ONLY = ['sc', 'smb', 'focus', 'platform', 'mall', 'perf', 'local', 'overdue_chk', 'overdue_doc', 'overdue', 'importins', 'ip', 'esg'];

    // 1단계 역량 진단 '아직' 번호 → 과제(로드맵 체크리스트 10문항 순서)
    var SC_TASK = { 1: 'intro', 2: 'price', 3: 'hs', 4: 'cert', 5: 'control', 6: 'account', 7: 'market', 8: 'fund', 9: 'insure', 10: 'support' };
    // 구간 과부하 시 뒤 구간으로 자연스럽게 넘길 수 있는 과제(선후 관계 유지: 후행 과제를 선행 과제보다 먼저 분산)
    var DEFER_TO_1 = ['account', 'support', 'forwarder', 'control', 'ip', 'esg', 'fund', 'mall', 'platform', 'sample', 'exhibit', 'fraud', 'fx', 'mail', 'verify', 'b2b', 'target'];
    var DEFER_TO_2 = ['perf', 'co', 'shipdocs', 'release', 'claim', 'keep', 'reorder', 'fx', 'local', 'exhibit', 'due'];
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
        version: 2,
        days: 90,
        target: 15,     // 한 계획의 적정 과제 수(15~18개 범위에서 30/60/90일 균형 배분)
        max: 18,
        windows: [{ from: 1, to: 30 }, { from: 31, to: 60 }, { from: 61, to: 90 }],
        stageNames: ['', '수출 역량 진단', '해외시장 조사', '수출 실무 준비', '바이어 발굴', '거래 진행', '대금 회수 및 사후관리'],
        tasks: TASKS,
        frame: FRAME,
        s0dStage3: S0D_STAGE3,
        condOnly: COND_ONLY,
        deferTo1: DEFER_TO_1,
        deferTo2: DEFER_TO_2,
        scTask: SC_TASK,
        issueTask: ISSUE_TASK,
        itemCert: ITEM_CERT,
        etcTask: ETC_TASK,
        etcTasks: etcTasks
    };
})();
