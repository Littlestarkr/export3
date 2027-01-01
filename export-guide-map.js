/* =========================================
   수출 가이드 (export-guide.html) — 질문·링크·추천 규칙 데이터
   문구·링크·점수만 고칠 때는 이 파일만 고친다. 고치면 MAP_VERSION 을 1 올린다(시트 '매핑 버전' 열).
   링크는 사이트 안 페이지·칸 id 기준(2026-11-22 확인). 페이지 칸 id 가 바뀌면 여기도 함께 고친다.
   설계: Claude Doc '수출 가이드 PRD'
   ========================================= */
(function () {
    'use strict';

    var MAP_VERSION = 111;

    // 수출실적 7단계(핵심 축). 순서 = 단계 번호(0~6)
    var STAGES = [
        { v: 's0', label: '없음', short: '실적 없음' },
        { v: 's1', label: '1천 달러 미만', short: '1천 달러 미만' },
        { v: 's2', label: '1천 달러 이상 ~ 1만 달러 미만', short: '1천~1만 달러' },
        { v: 's3', label: '1만 달러 이상 ~ 10만 달러 미만', short: '1만~10만 달러' },
        { v: 's4', label: '10만 달러 이상 ~ 100만 달러 미만', short: '10만~100만 달러' },
        { v: 's5', label: '100만 달러 이상 ~ 1천만 달러 미만', short: '100만~1천만 달러' },
        { v: 's6', label: '1천만 달러 이상', short: '1천만 달러 이상' }
    ];

    // 최근 1년(또는 전년도) 매출실적 6구간(매칭 5단계, 2026-11-23 작가님: 매출 없음과 1억 원 미만 구분)
    var REVENUES = [
        { v: 'r0', label: '매출 없음', short: '매출 없음', tier: 1 },
        { v: 'r1', label: '1억 원 미만', short: '1억 원 미만', tier: 1 },
        { v: 'r2', label: '1억 ~ 5억 원 미만', short: '1억~5억 원', tier: 2 },
        { v: 'r3', label: '5억 ~ 20억 원 미만', short: '5억~20억 원', tier: 3 },
        { v: 'r4', label: '20억 ~ 100억 원 미만', short: '20억~100억 원', tier: 4 },
        { v: 'r5', label: '100억 원 이상', short: '100억 원 이상', tier: 5 }
    ];

    // 진행 거래 계약금액 5구간(Q1 보조 질문의 꼬리 질문, 2026-11-24 작가님). 협상·샘플 진행 중이면 예상 금액
    var DEALS = [
        { v: 'd1', label: '1천 달러 미만', short: '1천 달러 미만' },
        { v: 'd2', label: '1천 달러 이상 ~ 1만 달러 미만', short: '1천~1만 달러' },
        { v: 'd3', label: '1만 달러 이상 ~ 10만 달러 미만', short: '1만~10만 달러' },
        { v: 'd4', label: '10만 달러 이상 ~ 50만 달러 미만', short: '10만~50만 달러' },
        { v: 'd5', label: '50만 달러 이상', short: '50만 달러 이상' }
    ];

    // 전국 17개 시·도 사업장 소재지, 관할 지역신용보증재단(policy-finance.html #shinbo-all) 및 대표 경제진흥원(regional-agency.html)
    // specials: 해당 지역신보에 등재된 우대·특례·협약보증 조건 매칭(q2Pref: 장애인·사회적·청년·창업·재창업·ESG·혁신·장수 등 우대조건 직접 해당)
    var REGIONS = [
        {
            v: 'seoul', label: '서울특별시', short: '서울', shinbo: '서울신용보증재단', url: 'https://www.seoulshinbo.co.kr/', nonCapital: false, anchor: 'shinbo-seoul',
            agency: {
                name: '서울경제진흥원(SBA)',
                url: 'https://www.sba.seoul.kr',
                anchor: 'agency-seoul',
                mainBiz: '중소기업 창업·기술사업화·판로·인력양성 지원',
                exportSupport: '해외 온라인 커머스(아마존·쇼피·큐텐·틱톡샵 등) 입점 및 기획전·마케팅 지원, 글로벌 판로 개척'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '장애인기업', name: '장애인 기업 보증(BUSI5388)', anchor: 'seoul-products', when: function (c) { return c.disabled; } },
                { pref: true, q2Pref: true, tag: '사회적기업', name: '일자리 창출 / 사회적 기업 보증(BUSI4763)', anchor: 'seoul-products', when: function (c) { return c.social; } },
                { pref: true, q2Pref: true, tag: 'ESG', name: 'ESG 실천기업 보증(BUSI5389)', anchor: 'seoul-products', when: function (c) { return c.esgNeed; } },
                { pref: true, q2Pref: true, tag: '창업', name: '창업자금 특별보증·창업기업 보증(BUSI5337)', anchor: 'seoul-products', when: function (c) { return c.under7; } },
                { pref: true, q2Pref: true, tag: '혁신기업', name: '미래성장산업 보증(BUSI4617)', anchor: 'seoul-products', when: function (c) { return c.venture || c.innobiz || c.lab; } }
            ],
            general: ['사업장 임차자금 특별보증', '모바일 앱 자동심사(BUSI2346)']
        },
        {
            v: 'gyeonggi', label: '경기도', short: '경기', shinbo: '경기신용보증재단', url: 'https://www.gcgf.or.kr/', nonCapital: false, anchor: 'shinbo-gyeonggi',
            agency: {
                name: '경기도경제과학진흥원(GBSA)',
                url: 'https://www.gbsa.or.kr',
                anchor: 'agency-gyeonggi',
                mainBiz: 'R&D·기술지원·창업·판로·기업지원(경기기업비서 연계)',
                exportSupport: '경기비즈니스센터(GBC) 활용 현지 시장조사·바이어 발굴·수출대행(GMS), 수출기업 물류비 지원'
            },
            specials: [
                { pref: false, q2Pref: false, tag: '소상공인', name: '소상공인지원자금 보증·비즈플러스 카드보증(Easy-One 비대면 연계)', when: function (c) { return c.smallbiz; } },
                { pref: false, q2Pref: false, tag: '중소기업', name: '경기도 중소기업육성자금 연계 보증', when: function (c) { return c.sme && !c.smallbiz; } }
            ],
            general: ['경기도 중소기업육성자금 연계 보증', '소상공인지원자금 보증', '비즈플러스 카드보증(Easy-One 비대면 연계)']
        },
        {
            v: 'incheon', label: '인천광역시', short: '인천', shinbo: '인천신용보증재단', url: 'https://www.icsinbo.or.kr/', nonCapital: false, anchor: 'shinbo-incheon',
            agency: {
                name: '인천테크노파크(수출지원센터 연계)',
                url: 'https://www.itp.or.kr',
                anchor: 'agency-incheon',
                mainBiz: '주력산업 육성·기술·창업 및 수출 인프라 지원',
                exportSupport: '해외시장개척단, 외국어 카탈로그·홈페이지 제작, 해외시장조사 및 해외지사화 지원'
            },
            specials: [],
            general: ['2026 미래 성장 협약보증', '2026 하나은행 나눔통장(마이너스 통장) 협약보증', '2026 인천 하나·이음 협약보증', '성장대로']
        },
        {
            v: 'busan', label: '부산광역시', short: '부산', shinbo: '부산신용보증재단', url: 'https://www.busansinbo.or.kr/', nonCapital: true, anchor: 'shinbo-busan',
            agency: {
                name: '부산경제진흥원',
                url: 'http://www.bepa.kr',
                subUrl: 'https://trade.bepa.kr',
                subLabel: '부산수출플랫폼',
                anchor: 'agency-busan',
                mainBiz: '소상공인·중소기업 경영안정, 일자리·판로 지원',
                exportSupport: '해외전시회 공동관·개별참가, 무역사절단, 아마존 등 해외몰 입점 및 외국어 홍보물 제작'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '창업', name: '2026년 부산시 창업 특례보증', when: function (c) { return c.under7; } },
                { pref: true, q2Pref: false, tag: '수출·통상', name: '글로벌 리스크 대응 협약보증', when: function (c) { return c.st >= 1 || c.directExport || c.dealFund; } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '부산시 3無 희망잇기 카드 특례보증·2026년 부산시 임차 소상공인 지원 협약보증·민생안심 협약보증', when: function (c) { return c.smallbiz; } }
            ],
            general: ['민생안심 협약보증(민생112 특별자금)', '소상공인 희망채움기금 금융지원 협약보증', '모두 비타민 PLUS 협약보증']
        },
        {
            v: 'daegu', label: '대구광역시', short: '대구', shinbo: '대구신용보증재단', url: 'https://www.dgsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-daegu',
            agency: {
                name: '대구수출지원시스템(대구테크노파크 등 연계)',
                url: 'https://trade.daegu.go.kr',
                anchor: 'agency-daegu',
                mainBiz: '지역 기업 성장·기술·마케팅 및 수출 통합 안내',
                exportSupport: '외국어 통·번역, KOTRA 해외지사화 참가비 지원, 수출보험료·국제특송 물류비 지원 연계'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '장애인기업', name: '장애인기업 특례보증', when: function (c) { return c.disabled; } },
                { pref: true, q2Pref: true, tag: '사회적기업', name: '사회적경제기업 특례보증', when: function (c) { return c.social; } },
                { pref: true, q2Pref: true, tag: '예비창업', name: '유망 예비창업자 사전보증', when: function (c) { return c.pre; } },
                { pref: true, q2Pref: true, tag: '창업', name: '대구형 창업·성장 플러스 특별보증', when: function (c) { return c.under7 && !c.pre; } },
                { pref: true, q2Pref: true, tag: '재창업', name: '재도전지원 특례보증·창업실패자 재도약 특례보증·브릿지보증', when: function (c) { return c.restart; } },
                { pref: true, q2Pref: true, tag: '혁신기업', name: '대구형 특화·혁신기업 우대 특별보증', when: function (c) { return c.venture || c.innobiz || c.mainbiz || c.lab; } },
                { pref: true, q2Pref: true, tag: '제조·소재부품', name: '대구 중소기업 시설및 경쟁력 강화 특례보증·자동차부품 협력업체 상생 특례보증', when: function (c) { return c.mfg || c.hasItem('materials'); } },
                { pref: true, q2Pref: false, tag: '수출', name: '수출유망 중소기업 지원 특례보증', when: function (c) { return c.st >= 1 || c.directExport || c.dealFund; } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '기업가형 소상공인 육성 협약보증·소상공인 비즈+카드보증·소상공인 성장촉진 보증대출', when: function (c) { return c.smallbiz; } }
            ],
            general: ['온택트 특례보증', '미래성과연동 특례보증', '금융기관 특별출연 협약보증']
        },
        {
            v: 'gwangju', label: '광주광역시', short: '광주', shinbo: '광주신용보증재단', url: 'https://www.gjsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-gwangju',
            agency: {
                name: '광주경제진흥상생일자리재단',
                url: 'https://www.gjep.or.kr',
                anchor: 'agency-gwangju',
                mainBiz: '상생일자리·소상공인·중소기업 판로 및 경영지원',
                exportSupport: '지역 기업 해외시장 개척 및 판로 다변화 프로그램 운영'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '장애인기업', name: '장애인기업 특례보증', when: function (c) { return c.disabled; } },
                { pref: true, q2Pref: true, tag: '사회적기업', name: '사회적경제기업 특례보증', when: function (c) { return c.social; } },
                { pref: true, q2Pref: true, tag: '재창업', name: '재도전지원 특례보증·브릿지보증', when: function (c) { return c.restart; } },
                { pref: true, q2Pref: false, tag: '수출', name: '수출유망 중소기업 지원 특례보증', when: function (c) { return c.st >= 1 || c.directExport || c.dealFund; } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '2026년 광주광역시 희망통장 특별보증·소상공인 성장촉진 보증대출·비즈 플러스 카드보증', when: function (c) { return c.smallbiz; } }
            ],
            general: ['온택트 특례보증(비대면 자동심사)', '민생회복 통합(대환)보증', '금융기관 특별출연 협약보증']
        },
        {
            v: 'daejeon', label: '대전광역시', short: '대전', shinbo: '대전신용보증재단', url: 'https://www.sinbo.or.kr/', nonCapital: true, anchor: 'shinbo-daejeon',
            agency: {
                name: '대전일자리경제진흥원',
                url: 'https://www.djbea.or.kr',
                anchor: 'agency-daejeon',
                mainBiz: '일자리·창업·중소기업 지원 및 기업정보 제공(대전비즈)',
                exportSupport: '무역지원정보 제공 및 해외 판로·마케팅 지원사업 연계'
            },
            specials: [],
            general: ['대전시 소기업·소상공인 신용보증', '정책자금 특례보증']
        },
        {
            v: 'ulsan', label: '울산광역시', short: '울산', shinbo: '울산신용보증재단', url: 'https://www.ulsanshinbo.co.kr/', nonCapital: true, anchor: 'shinbo-ulsan',
            agency: {
                name: '울산경제일자리진흥원',
                url: 'https://www.ubpi.or.kr',
                anchor: 'agency-ulsan',
                mainBiz: '지역 경제·일자리·중소기업 및 소상공인 지원',
                exportSupport: '주력·수출 중소기업의 해외 마케팅 및 판로 지원'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '사회적기업', name: '사회적경제기업 특례보증', when: function (c) { return c.social; } }
            ],
            general: ['울산광역시 소기업·소상공인 및 중소기업 지원 보증']
        },
        {
            v: 'sejong', label: '세종특별자치시', short: '세종', shinbo: '세종신용보증재단', url: 'https://www.sjsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-sejong',
            agency: {
                name: '(재)세종테크노파크 등 유관기관 연계',
                url: 'https://www.bizinfo.go.kr',
                anchor: 'agency-sejong',
                mainBiz: '지역 전략산업·중소기업 성장 및 기업지원',
                exportSupport: '수출상담회·전시회·해외규격인증 등 유관기관 연계 사업 공고 활용(기업마당 지자체 공고 확인 권장)'
            },
            specials: [
                { pref: false, q2Pref: false, tag: '소상공인', name: '세종특별자치시 소상공인 이차보전 연계 특례보증·온(溫, ON)택트 특례보증', when: function (c) { return c.smallbiz || c.has2('small'); } }
            ],
            general: ['희망어부바 특별보증', '온(溫, ON)택트 특례보증(비대면상품)', '세종특별자치시 소상공인 이차보전 연계 특례보증']
        },
        {
            v: 'gangwon', label: '강원특별자치도', short: '강원', shinbo: '강원신용보증재단', url: 'https://www.gwsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-gangwon',
            agency: {
                name: '강원특별자치도경제진흥원',
                url: 'https://gwep.or.kr',
                anchor: 'agency-gangwon',
                mainBiz: '도내 기업 경영·판로·일자리·지식재산 지원',
                exportSupport: '글로벌IP스타기업 육성 및 해외시장 진출 지원 연계'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '청년창업', name: '2026년 청년창업자금 무이자대출 지원사업 협약보증', when: function (c) { return c.youth; } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '2026 소상공인 경영안정자금 협약보증·2026 영세소상공인 경영안정자금 협약보증', when: function (c) { return c.smallbiz || c.has2('small'); } }
            ],
            general: ['2026 소상공인 경영안정자금 협약보증', '금융기관·시군 출연 소상공인 협약보증']
        },
        {
            v: 'chungbuk', label: '충청북도', short: '충북', shinbo: '충북신용보증재단', url: 'https://www.cbsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-chungbuk',
            agency: {
                name: '충청북도기업진흥원',
                url: 'https://www.cba.ne.kr',
                anchor: 'agency-chungbuk',
                mainBiz: '중소기업 자금·판로·인력·기업애로 해소 지원',
                exportSupport: '도내 수출기업 해외마케팅 및 판로 개척 사업 운영'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '장애인기업', name: '장애인기업 특례보증', when: function (c) { return c.disabled; } },
                { pref: true, q2Pref: true, tag: '사회적기업', name: '사회적 경제기업 특례보증', when: function (c) { return c.social; } },
                { pref: true, q2Pref: true, tag: '청년·창업', name: '옥천군 특별출연 청년·창업 소상공인 특례보증', when: function (c) { return c.youth && (c.smallbiz || c.under7); } },
                { pref: true, q2Pref: true, tag: '창업', name: '충북 스타트업 활성화 지원 특별보증', when: function (c) { return c.under7; } },
                { pref: true, q2Pref: true, tag: '재창업', name: '재도전지원 특례보증·브릿지 보증', when: function (c) { return c.restart; } },
                { pref: true, q2Pref: false, tag: '수출', name: '수출유망 소상공인 지원 특례보증(수출 두드림 / 일반 수출기업)', when: function (c) { return c.st >= 1 || c.directExport || c.dealFund; } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '소상공인 성장촉진 보증대출·소상공인 비즈플러스 카드보증·기업가형 소상공인 육성 협약보증', when: function (c) { return c.smallbiz; } }
            ],
            general: ['충북경제 활력 제고 금융지원 특별보증', '온(溫, ON)택트 특례보증', '미래성과연동 특례보증']
        },
        {
            v: 'chungnam', label: '충청남도', short: '충남', shinbo: '충남신용보증재단', url: 'https://www.cnsinbo.co.kr/', nonCapital: true, anchor: 'shinbo-chungnam',
            agency: {
                name: '충남경제진흥원',
                url: 'https://www.cepa.or.kr',
                subUrl: 'https://cntrade.chungnam.go.kr',
                subLabel: '충남 온라인수출지원',
                anchor: 'agency-chungnam',
                mainBiz: '기업지원·일자리·소상공인 및 수출기반 조성',
                exportSupport: '자율선택형 수출기반활용(디자인·마케팅 등) 및 해외시장 진출 지원'
            },
            specials: [
                { pref: false, q2Pref: false, tag: '소상공인', name: '중소벤처기업부 소상공인자금 연계 보증·천안시 등 시·군 소상공인 특례보증', when: function (c) { return c.smallbiz || c.has2('small'); } }
            ],
            general: ['중소벤처기업부 소상공인자금 연계 보증', '천안시·금융기관 연계 소상공인 특례보증', '시·군 협약자금 보증']
        },
        {
            v: 'jeonbuk', label: '전북특별자치도', short: '전북', shinbo: '전북신용보증재단', url: 'https://www.jbcredit.or.kr/', nonCapital: true, anchor: 'shinbo-jeonbuk',
            agency: {
                name: '전북특별자치도경제통상진흥원',
                url: 'https://www.jbba.kr',
                anchor: 'agency-jeonbuk',
                mainBiz: '중소기업·소상공인·통상 및 일자리 지원',
                exportSupport: '해외바이어 발굴·무역상담·통상진흥 프로그램 운영'
            },
            specials: [],
            general: ['희망더드림 특례보증', '도·시군 및 금융기관 연계 신용보증']
        },
        {
            v: 'jeonnam', label: '전라남도', short: '전남', shinbo: '전남신용보증재단', url: 'https://www.jnsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-jeonnam',
            agency: {
                name: '전라남도중소기업일자리경제진흥원',
                url: 'https://www.jepa.kr',
                anchor: 'agency-jeonnam',
                mainBiz: '중소기업 육성·일자리·경제활성화 지원',
                exportSupport: '도내 기업 해외 판로 개척 및 수출역량 강화 지원'
            },
            specials: [
                { pref: true, q2Pref: true, tag: 'ESG', name: 'ESG경영 실천기업 특별보증', when: function (c) { return c.esgNeed; } },
                { pref: true, q2Pref: true, tag: '창업', name: '2026 창업기업 지원 특별보증', when: function (c) { return c.under7; } },
                { pref: true, q2Pref: true, tag: '소기업', name: '2026 소기업 지원 특별보증', when: function (c) { return c.has2('small'); } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '소상공인 버팀목 마이너스통장 보증·소상공인 성장촉진 보증대출', when: function (c) { return c.smallbiz; } }
            ],
            general: ['전남광주통합 더 큰성장 특별보증', '2026 지방소멸 위기 대응 특별보증', '2026 시설개선자금 지원 특별보증']
        },
        {
            v: 'gyeongbuk', label: '경상북도', short: '경북', shinbo: '경북신용보증재단', url: 'https://gbsinbo.co.kr/', nonCapital: true, anchor: 'shinbo-gyeongbuk',
            agency: {
                name: '경상북도경제진흥원',
                url: 'https://www.gepa.kr',
                anchor: 'agency-gyeongbuk',
                mainBiz: '기업지원·일자리·판로·통상 경쟁력 강화',
                exportSupport: '수출기업 해외규격인증·수출물류비 지원, 해외바이어 초청 수출상담회·해외전시회 공동관 운영'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '장애인기업', name: '장애인기업 특례보증·소상공인 정책자금(장애인기업 지원자금)', when: function (c) { return c.disabled; } },
                { pref: true, q2Pref: true, tag: '사회적기업', name: '사회적경제기업 특례보증', when: function (c) { return c.social; } },
                { pref: true, q2Pref: true, tag: '청년', name: '소상공인 정책자금(청년고용연계자금)·2026 의성군 청년기업 융자지원 특례보증', when: function (c) { return c.youth; } },
                { pref: true, q2Pref: true, tag: '재창업', name: '재도전지원 특례보증', when: function (c) { return c.restart; } },
                { pref: true, q2Pref: false, tag: '수출', name: '수출유망 중소기업 특례보증', when: function (c) { return c.st >= 1 || c.directExport || c.dealFund; } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '2026 경북 버팀금융 이차보전·2025 경북 비상금 통장대출 특례보증·시·군 소상공인 특례보증', when: function (c) { return c.smallbiz; } }
            ],
            general: ['2026 경북 버팀금융 이차보전', '중소기업 운전자금 보증', '소상공인 성장촉진 보증대출(위탁보증)']
        },
        {
            v: 'gyeongnam', label: '경상남도', short: '경남', shinbo: '경남신용보증재단', url: 'https://www.gnsinbo.or.kr/', nonCapital: true, anchor: 'shinbo-gyeongnam',
            agency: {
                name: '경남투자경제진흥원',
                url: 'https://giba.or.kr',
                anchor: 'agency-gyeongnam',
                mainBiz: '투자유치·경제정책·중소기업 지원',
                exportSupport: '도내 기업 글로벌 진출 및 수출 경쟁력 강화 사업 연계'
            },
            specials: [
                { pref: true, q2Pref: true, tag: '장수기업', name: '장수기업 소상공인 특별보증', when: function (c) { return c.over7 && (c.smallbiz || c.has2('small')); } },
                { pref: false, q2Pref: false, tag: '소상공인', name: '경상남도 비상금통장 특별보증·경상남도 소상공인 특별보증·시·군 소상공인 육성자금', when: function (c) { return c.smallbiz || c.has2('small'); } }
            ],
            general: ['재단 첫거래 기업 소액금융특별보증', '경상남도 비상금통장 특별보증', '시·군 소상공인 육성자금']
        },
        {
            v: 'jeju', label: '제주특별자치도', short: '제주', shinbo: '제주신용보증재단', url: 'https://jcgf.or.kr/', nonCapital: true, anchor: 'shinbo-jeju',
            agency: {
                name: '제주특별자치도 경제통상진흥원',
                url: 'https://www.jba.or.kr',
                anchor: 'agency-jeju',
                mainBiz: '중소기업·소상공인 지원, 경제·통상 진흥',
                exportSupport: '제주 특화상품 해외 판로 개척 및 수출 마케팅 지원'
            },
            specials: [],
            general: ['제주 희망온 특별보증', '희망드림 특별보증']
        }
    ];

    // 선택한 지역(rg)과 기업 조건(c)에 맞는 지역신용보증재단 우대·특례·협약보증 매칭(2026-12-07)
    function matchRegionalShinbo(rg, c) {
        if (!rg) return null;
        var prefHits = [], q2PrefHits = [], otherHits = [];
        var customAnchor = '';
        if (c) {
            (rg.specials || []).forEach(function (sp) {
                if (!sp.when || !sp.when(c)) return;
                if (sp.anchor && !customAnchor) customAnchor = sp.anchor;
                if (sp.q2Pref) q2PrefHits.push(sp);
                if (sp.pref) prefHits.push(sp);
                else otherHits.push(sp);
            });
        }
        var allHits = prefHits.concat(otherHits);
        var anchor = customAnchor || rg.anchor || 'shinbo-all';
        var pageUrl = 'policy-finance.html?org=seoul#' + anchor;
        var names = allHits.map(function (h) { return h.name; });
        var q2Names = q2PrefHits.map(function (h) { return h.name; });
        var q2Tags = [];
        q2PrefHits.forEach(function (h) { if (q2Tags.indexOf(h.tag) < 0) q2Tags.push(h.tag); });
        var prefNames = prefHits.map(function (h) { return h.name; });
        var general = rg.general || [];
        var desc = '';
        if (names.length) {
            var joinedNames = names.slice(0, 4).join(', ');
            var extraGen = names.length < 3
                ? general.filter(function (g) { return joinedNames.indexOf(g) < 0; }).slice(0, 2)
                : [];
            desc = rg.shinbo + ' 맞춤 보증: ' + joinedNames +
                (names.length > 4 ? ' 등' : '') +
                (extraGen.length ? ' · 주요 협약·특례(' + extraGen.join(', ') + ')' : '') +
                '. 세부 요건·마감 여부는 관할 재단 공고를 확인하세요.';
        } else if (general.length) {
            var extraHint = (c && (c.disabled || c.social))
                ? ' 장애인·사회적기업 특례보증 운영 여부는 관할 재단 공고에서 함께 확인하세요.'
                : ' 세부 요건·마감 여부는 관할 재단 공고를 확인하세요.';
            desc = rg.shinbo + ' 주요 보증: ' + general.join(', ') + ' 등.' + extraHint;
        }
        return {
            rg: rg,
            anchor: anchor,
            pageUrl: pageUrl,
            hasPref: prefHits.length > 0,
            hasQ2Pref: q2PrefHits.length > 0,
            q2Tags: q2Tags,
            q2Names: q2Names,
            prefNames: prefNames,
            names: names,
            general: general,
            desc: desc
        };
    }

    // 2027 중기부 수출지원사업 통합공고(공고 제2026-667호) 상세로 가는 작은 배지(2026-12-16 작가님).
    // 기존 카드와 같은 사업은 새 카드를 만들지 않고 이 배지만 붙인다. [정부사업 매칭 #mss-N, 번호]
    var MSS_LINKS = {
        'voucher':    [['mss-1', '①'], ['mss-2', '②']],
        'voucher-base-youth': [['mss-1', '①']],
        'gobizkorea': [['mss-9', '⑨']],
        'gm-kosmes':  [['mss-6', '⑥']],
        'op-semas':   [['mss-17', '⑰']],
        'cert':       [['mss-7', '⑦']],
        'kosmes-dom': [['mss-11', '⑪']],
        'kosmes-glb': [['mss-11', '⑪']]
    };

    // 주요 제도별 통상 공고 시기(수출캘린더 data/support-calendar.json 연동 표시용, 2026-12-05)
    var CALENDAR_HINTS = {
        'voucher':            '성장패키지 1차 2026.12.30~2027.1.15 17시 · 기반바우처 2027.3월 공고 예정',
        'voucher-base-youth': '기반바우처 2027.3월(1차)·6월(2차) 접수 예정',
        'k-domestic':         '통상 1월 공고',
        'k-branch':           '연중 상시(차수별)',
        'kosmes-dom':         '통상 12월 말~1월 초 공고',
        'kosmes-glb':         '통상 12월 말~1월 초 공고',
        'kosmes-startup':     '통상 12월 말~1월 초 공고',
        'kosmes-growth':      '통상 12월 말~1월 초 공고',
        'ksure-group':        '통상 1~3월 지자체 오픈',
        'ins-support':        '통상 1~3월 집중 오픈',
        'ksure-dplus':        '연중 상시(비대면)',
        'ksure-plus':         '연중 상시',
        'ksure-agri':         '연중 상시 · aT 1~2월 연계',
        'at-ops':             '통상 1~2월 공고',
        'at-ins':             '통상 1월 말~2월 초 공고',
        'kfta-ins':           '2026년은 2월 초 공고 · 예산 소진 시 마감',
        'at-pkg':             '통상 1월 말~2월 초 공고',
        'agri':               '통상 1~2월 공고',
        'cert':               '2027년 1·5·8월 공고 예정',
        'cert-medical':       '2027년 1·5·8월 공고 예정',
        'cert-elec':          '2027년 1·5·8월 공고 예정',
        'gm-kosmes':          '2026년은 3월 공고(마감)',
        'op-semas':           '연도별 공고 확인',
        'sb27-all':           '2026.12.29. 통합공고 · 사업별 2026.12월~2027.7월 개별 공고',
        'sb27-innov':         '2027년 1~2월 공고 예정(요약표 1월·본문 2월)',
        'sb27-lips':          '2027년 1~2월 공고 예정 · 공고 후 상시 접수',
        'sb27-brand':         '2027년 3월 공고 예정(판판대로)',
        'sb27-smart-maker':   '2027년 1~2월 공고·신청 예정',
        'hope':               '2027년 1~2월 공고·신청 예정',
        'sba-ecommerce':      '통상 3~4월 공고 (2026년 3.25~4.8)',
        'ip-help':            '통상 2~3월 공고',
        'ip-desk':            '통상 2~3월 공고',
        'rnd-early':          '통상 12~2월 공고',
        'rnd-leap':           '통상 12~1월 공고',
        'rnd':                '통상 1~2월 공고',
        'innovation-voucher': '통상 1~2월 공고',
        'women-accel':        '통상 2~3월 공고',
        'c-more':             '통상 2월 공고'
    };

    // 애로사항(Q6) 19개 + 기타 1개
    var ISSUES = {
        buyer:   '바이어를 못 찾겠다',
        docs:    '수출서류·계약서가 어렵다',
        collect: '대금을 못 받을까 걱정된다',
        fund:    '자금조달이 필요하다',
        factoring: '수출채권 유동화(선적 후 대금 조기 현금화)가 필요하다',
        fx:      '환율 변동이 부담된다',
        importer: '수입자 신용조사가 필요하다',
        cert:    '해외인증·규제를 모른다',
        hs:      'HS코드·관세·통관·FTA를 모른다',
        support: '받을 수 있는 정부지원사업을 모른다',
        fraud:   '무역사기가 걱정된다',
        market:  '어느 나라로 갈지 모르겠다',
        tclaim:  '무역클레임(품질·수량·납기 분쟁)이 걱정된다',
        logistics: '물류·배송이 어렵거나 비용이 부담된다',
        overdue: '연체된 수출대금(미수금) 회수가 필요하다',
        mall:    '해외 온라인 쇼핑몰(아마존·쇼피 등) 입점이 어렵다',
        ip:      '해외 상표권·특허(IP) 보호가 필요하다',
        promo:   '해외 마케팅·영문 홍보물(카탈로그·홈페이지)이 없다',
        // 2026-12-15 평가서: 규칙(export-guide.js I.indirect·90일 계획 local 과제)·시트(L.q6)는 남아 있는데 보기가 빠져 있어 되살렸다
        indirect: '구매확인서·부가세 영세율·수출실적 인정이 어렵다',
        esg:     'ESG 대응',
        trouble: '경영애로(매출 급감·관세·환율 피해·거래처 도산 등)',
        etc:     '기타(찾는 서비스 직접 적기)'
    };
    // '기타'(2026-11-22 작가님): '더 보기' 목록 맨 끝에 있고(2026-11-24), 고르면 입력칸(100자)이 열린다. 전체 선택에는 넣지 않는다.
    // 적은 글은 아래 낱말과 맞춰 안내한다(소문자로 바꿔 '포함' 여부만 본다). 시트에는 글을 보내지 않고 '기타' 선택 여부만 저장한다.
    var ETC_KEYWORDS = [
        { k: ['전시', '박람회', '엑스포', '상담회', 'expo', 'fair'], ids: ['k-exhib', 'akei'] },
        { k: ['바이어', '거래처', '수입상', '판로', 'buyer'], ids: ['buyer', 'ksight', 'buykorea', 'k-domestic'] },
        { k: ['시장조사', '시장 조사', '유망시장', '유망 시장'], ids: ['k-market', 'trade-stats'] },
        { k: ['지사'], ids: ['k-branch'] },
        { k: ['보증', '대출', '융자', '자금', '정책자금', '운전자금', '시설자금'], ids: ['policy-fund', 'guarantee', 'kodit', 'kibo'] },
        { k: ['무역진흥자금', '무역협회'], ids: ['kita-fund'] },
        { k: ['수출입은행'], ids: ['exim'] },
        { k: ['서비스수출보험', '서비스보험', '서비스종합보험', '콘텐츠', '문화콘텐츠', '소프트웨어', '용역'], ids: ['ksure-service', 'kodit-service', 'kibo-content'] },
        { k: ['연체', '미수금', '미수채권', '회수대행', '회수지원', '추심', '회수불능', '대손', '떼인', '떼일'], ids: ['debt-collect', 'claim', 'debt-writeoff'] },
        { k: ['보험', '미수', '대금', '못 받', '못받'], ids: ['ksure-plus', 'claim', 'debt-collect'] },
        { k: ['신용조사', '신용 조사', '신용도'], ids: ['credit'] },
        { k: ['환율', '환변동', '환리스크', '환 리스크', '현재환율', '매매기준율', '전신환'], ids: ['fx', 'rate-fx', 'fxinfo'] },
        { k: ['금리', '기준금리', '대출금리', '하나은행', 'cofix'], ids: ['rate-fx', 'policy-fund'] },
        { k: ['인증', '규격', '할랄', 'fda', 'ce마크', 'ce 마크'], ids: ['cert'] },
        { k: ['hs', '관세', '통관', 'fta', '원산지', 'c/o', '원산지증명'], ids: ['trade-stats', 'customs', 'fta-portal', 'trade-navi'] },
        { k: ['통상변화', '무역조정', '관세피해', '관세 피해'], ids: ['kosmes-trade', 'ibk-export'] },
        { k: ['사업전환', '업종전환'], ids: ['kosmes-transition'] },
        { k: ['구조개선', '자율구조개선', '경영정상화'], ids: ['kosmes-restructure', 'kodit-revive'] },
        { k: ['밸류업', '빌드업', '경영애로', '만기연장'], ids: ['kodit-revive', 'kosmes-urgent', 'kosmes-restructure'] },
        { k: ['법령', '법률', '대외무역법', '관세법'], ids: ['lawsearch'] },
        { k: ['계약'], ids: ['contract'] },
        { k: ['서류', '인보이스', 'invoice', '패킹', '오퍼', '선적통지'], ids: ['doc-builder', 'export-docs'] },
        { k: ['사기', '해킹', '계좌변경', '계좌 변경'], ids: ['fraud'] },
        { k: ['클레임', '분쟁', '중재', '조정'], ids: ['trade-claim', 'kcab'] },
        { k: ['혁신바우처', '중대재해', '탄소바우처', '탄소중립'], ids: ['innovation-voucher', 'kibo-green'] },
        { k: ['바우처'], ids: ['voucher', 'innovation-voucher'] },
        { k: ['초기창업패키지', '초창패'], ids: ['rnd-early', 'rnd'] },
        { k: ['창업도약패키지', '창도패'], ids: ['rnd-leap', 'rnd'] },
        { k: ['창진원', '창업진흥원', 'k-startup'], ids: ['rnd-early', 'rnd-leap', 'rnd'] },
        { k: ['창업', 'r&d', '연구개발', '팁스', 'tips'], ids: ['rnd', 'rnd-early', 'rnd-leap', 'kibo-rnd'] },
        { k: ['재기', '재도전', '재창업', '채무조정'], ids: ['kibo-retry', 'kodit-retry', 'kosmes-restart', 'semas-retry'] },
        { k: ['기보', '기술보증'], ids: ['kibo', 'kibo-rnd', 'kibo-ip', 'kibo-green', 'kibo-retry'] },
        { k: ['탄소가치', '택소노미', '녹색보증', '녹색금융'], ids: ['kibo-green', 'kosmes-smart', 'esg-guide'] },
        { k: ['스마트공장', '스마트제조'], ids: ['kosmes-smart', 'kibo-smart', 'kodit-esg'] },
        { k: ['원클릭', '원클릭보증'], ids: ['kibo-oneclick'] },
        { k: ['투자연계', '보증연계투자', '엔젤투자', 'vc투자'], ids: ['kibo-invest', 'kibo-star'] },
        { k: ['온라인', '쇼핑몰', '아마존', '쇼피', '이베이', '큐텐', '파워셀러', '역직구', '이커머스', 'b2c'], ids: ['c-amazon', 'gm-kosmes', 'op-semas', 'b2c', 'c-more', 'k-domestic'] },
        { k: ['sba', '서울경제진흥원'], ids: ['sba-ecommerce', 'regional-agency'] },
        { k: ['경제진흥원', '기업진흥원', '경제통상진흥원', '일자리경제진흥원', '투자경제진흥원', '테크노파크', 'gbsa', 'bepa', 'cepa', 'gepa', 'gwep', 'gjep', 'djbea', 'ubpi', 'jbba', 'jepa', 'giba', 'jba', 'itp', '지자체 지원'], ids: ['regional-agency'] },
        { k: ['b2b', '플랫폼'], ids: ['b-b2b', 'buykorea'] },
        { k: ['물류', '배송', '운송', '포워딩', '포워더', '풀필먼트', 'ems'], ids: ['logi-support', 'c-logi', 'customs'] },
        { k: ['홍보', '카탈로그', '브로슈어', '홈페이지', '영문', '동영상', '영상', '상세페이지', '디자인', '마케팅'], ids: ['voucher', 'k-aitc', 'gobizkorea'] },
        { k: ['수입보험', '선급금', '원자재 수입'], ids: ['import-ins'] },
        { k: ['벤처', '이노비즈', 'innobiz', '기업부설연구소', '연구소', '기업인증'], ids: ['biz-cert'] },
        { k: ['메인비즈', 'mainbiz', '경영혁신'], ids: ['biz-cert-mainbiz'] },
        { k: ['iso', '품질경영', '환경경영', '안전보건', '식품안전'], ids: ['iso-cert'] },
        { k: ['공공조달', '조달', '수의계약', '나라장터', 'b2g'], ids: ['public-proc'] },
        { k: ['혁신제품', '혁신장터'], ids: ['pp-innov', 'iso-cert'] },
        { k: ['녹색제품', '환경표지', '저탄소', 'gr인증'], ids: ['pp-green', 'iso-cert'] },
        { k: ['우수조달', '우수제품'], ids: ['pp-excellent', 'iso-cert'] },
        { k: ['직접생산', '중소기업자간', '중소기업간'], ids: ['pp-sme-mfg'] },
        { k: ['벤처나라'], ids: ['pp-venture'] },
        { k: ['지방소재', '비수도권', '지방기업'], ids: ['pref-local', 'seoul-shinbo', 'regional-agency', 'voucher'] },
        { k: ['여성기업', '액셀러레이팅', '엑셀러레이팅'], ids: ['women-accel', 'pp-women'] },
        { k: ['채권', '팩토링', '현금화', '유동화', '네고'], ids: ['ksure-postship', 'kibo-factoring'] },
        { k: ['농산물', '수산물', '식품', '농식품'], ids: ['agri', 'at'] },
        { k: ['화장품', '뷰티', '미용'], ids: ['cosmetic'] },
        { k: ['의료기기', '바이오', '헬스케어', '식약처'], ids: ['cert-medical', 'cert'] },
        { k: ['전략물자', 'yestrade', '수출통제', '전기전자', 'ul', 'fcc'], ids: ['cert-elec', 'customs'] },
        { k: ['상표', '특허', '지재권', '지식재산', 'ip-desk', '디자인권', '위조품', 'ip'], ids: ['ip-help', 'ip-desk', 'kibo-ip', 'voucher'] },
        { k: ['내수기업', '첫 수출', '첫수출', '처음 수출', '소상공인'], ids: ['smb-strategy', 'k-domestic'] },
        { k: ['우대', '여성기업', '장애인기업', '사회적기업', '벤처', '이노비즈', '메인비즈', '청년기업', '기업부설연구소'], ids: ['pref-cond', 'seoul-shinbo', 'policy-fund'] },
        { k: ['지역신보', '신용보증재단', '특례보증', '협약보증', '이차보전', '보증드림'], ids: ['seoul-shinbo', 'regional-agency', 'policy-fund'] },
        { k: ['컨설팅', 'trade-sure', '트레이드슈어', '무료 자문', '무료자문'], ids: ['trade-sure'] },
        { k: ['고비즈', 'gobiz', '바이코리아', 'buykorea'], ids: ['gobizkorea', 'buykorea-portal'] },
        { k: ['트라이빅', 'tribig', '해외경제정보', 'dream'], ids: ['tribig', 'kotra-dream', 'kita-portal'] },
        { k: ['내국신용장', '구매확인서', '로컬', 'local', '간접수출', '영세율', '부가세', '수출실적', '실적증명', 'utradehub', 'ktnet'], ids: ['utradehub', 'bok-local', 'kita-perf'] },
        { k: ['기업은행', 'ibk', '무역금융', '관세피해'], ids: ['bok-tf', 'ibk-export', 'ibk-smallbiz', 'kosmes-trade'] },
        { k: ['esg', 'csddd', 'cbam', 'scope', '지속가능경영', '공급망 실사', '탄소국경', 'mrv', '에코바디스', 'ecovadis'], ids: ['esg-guide', 'kibo-green', 'iso-cert'] },
        { k: ['최신', '공고', '소식'], ids: ['notices'] }
    ];
    // Q2 '혁신·녹색·우수조달제품' 세부 선택(선택 안 하면 3종 모두 추천, 2026-11-26)
    var Q2_PROC_OPTS = [
        { v: 'innov', label: '혁신제품' },
        { v: 'green', label: '녹색제품' },
        { v: 'excellent', label: '우수조달물품' }
    ];
    // Q2 우대 조건 '기타' 입력 키워드 매칭(지방소재·비수도권·ESG·소부장·ISO·가족친화 등, 2026-11-26)
    var Q2_ETC_KEYWORDS = [
        { k: ['지방', '비수도권', '수도권 외', '수도권외', '지역', '글로컬', '지방소재', '지방기업', '지역특화'],
          flags: ['localBiz', 'esg'],
          ids: ['pref-local', 'seoul-shinbo', 'regional-agency', 'voucher', 'policy-fund', 'exim-promo'],
          why: '지방소재·비수도권 기업 지역 우대·보증·지자체 경제진흥원·수출지원 추천' },
        { k: ['소부장', '소재부품', '소재·부품', '뿌리', '부품장비'],
          flags: ['esg'],
          ids: ['pref-cond', 'import-ins', 'biz-cert', 'iso-cert'],
          why: '소부장·뿌리기업 우대 보증·공급망·인증 지원 추천' },
        { k: ['esg', '친환경', '탄소', 're100', '넷제로'],
          flags: ['esg'],
          ids: ['esg-guide', 'kibo-green', 'pref-cond', 'iso-cert', 'pp-green'],
          why: 'ESG·친환경 기업 대응 가이드·기보 녹색 보증·우대 보증·ISO 14001·녹색조달 추천' },
        { k: ['스마트공장', '스마트제조', '자동화'],
          flags: ['esg'],
          ids: ['kosmes-smart', 'kibo-smart', 'pref-cond', 'iso-cert', 'biz-cert'],
          why: '스마트공장·스마트제조 기업 정책자금·기보 보증·인증 우대 추천' },
        { k: ['iso', '9001', '14001', '45001', '22000', '13485', 'iatf', '품질경영', '환경경영', '안전보건', 'haccp', '해썹'],
          flags: ['q2EtcIso'],
          ids: ['iso-cert', 'cert', 'pref-cond'],
          why: 'ISO·품질·환경 경영시스템 인증 연계 정부지원·조달 가점 추천' },
        { k: ['혁신제품', '혁신장터', '혁신조달'],
          flags: ['procInnov'],
          ids: ['pp-innov', 'iso-cert'],
          why: '혁신제품 공공조달 3년 금액 제한 없는 수의계약·시범구매 추천' },
        { k: ['녹색', '환경표지', '저탄소', 'gr인증'],
          flags: ['procGreen', 'esg'],
          ids: ['pp-green', 'kibo-green', 'iso-cert'],
          why: '녹색제품 공공조달 의무구매·수의계약·기보 녹색 보증·ISO 14001 연계 추천' },
        { k: ['우수조달', '우수제품'],
          flags: ['procExcl'],
          ids: ['pp-excellent', 'iso-cert'],
          why: '우수조달물품 나라장터 종합쇼핑몰 직행·15% 의무구매 추천' },
        { k: ['벤처나라'],
          ids: ['pp-venture'],
          why: '조달청 벤처나라 전용 쇼핑몰 등록 추천' },
        { k: ['직접생산', '중소기업자간', '중소기업간'],
          ids: ['pp-sme-mfg'],
          why: '중소기업자 간 경쟁제품·직접생산확인 입찰 참여 추천' },
        { k: ['공공조달', '조달', '수의계약', '나라장터', 'b2g'],
          ids: ['public-proc'],
          why: '공공조달 우대지원·수의계약 특례 안내' },
        { k: ['가족친화', '일자리', '고용', '청년친화', '강소', '수출유망', '유망중소', '백년소공인', '백년가게', '선도기업', '명문장수'],
          ids: ['pref-cond', 'policy-fund', 'kodit-export', 'voucher', 'ksure-plus'],
          why: '우대 인증·선정기업 정책금융·보증·수출바우처 가점 추천' },
        { k: ['특허', '지재권', '지식재산', '실용신안', '디자인권', 'ip'],
          ids: ['kibo-ip', 'kibo-rnd', 'ip-help', 'biz-cert', 'pref-cond'],
          why: '특허·지식재산 보유기업 기보 IP 평가·인수보증·기술보증·IP 지원·기업인증 추천' },
        { k: ['투자유치', '투자 유치', '엔젤', 'vc', '벤처투자'],
          ids: ['kibo-invest', 'kibo-star'],
          why: '투자유치 기술기업 기보 투자연계보증·Kibo-Star 밸리 보증 추천' },
        { k: ['소공인', '소상공인'],
          ids: ['pp-small', 'smb-strategy'],
          why: '소상공인·소공인 공공조달 수의계약 우대·첫수출 전략 추천' }
    ];
    // 단계별로 먼저 보이는 애로(순서대로, 6~9개). 나머지는 '다른 어려움 더 보기'
    // 2026-11-22 작가님: 10만 달러 이상이어도 바이어·시장·인증은 필요 → 1만 달러 이상은 9개를 먼저 보인다
    var ISSUE_ORDER = {
        s0: ['market', 'buyer', 'support', 'cert', 'hs', 'docs', 'collect', 'importer'],
        s1: ['buyer', 'docs', 'hs', 'cert', 'support', 'fraud', 'collect', 'importer'],
        s2: ['buyer', 'docs', 'collect', 'fund', 'fraud', 'support', 'cert', 'hs'],
        s3: ['buyer', 'collect', 'importer', 'fund', 'market', 'cert', 'docs', 'factoring', 'tclaim'],
        s4: ['buyer', 'market', 'cert', 'collect', 'importer', 'fund', 'factoring', 'fx', 'tclaim'],
        s5: ['buyer', 'market', 'cert', 'fx', 'collect', 'importer', 'factoring', 'tclaim', 'fund'],
        s6: ['buyer', 'market', 'cert', 'fx', 'collect', 'importer', 'factoring', 'tclaim', 'fund']
    };
    var ISSUE_HELP = {
        s0: '어디서부터 시작할지 막막하신가요? 시작 단계에서 자주 겪는 어려움부터 먼저 보여 드립니다.',
        s1: '샘플·소량 거래를 정식 거래로 키우는 단계입니다.',
        s2: '거래를 늘리며 서류·대금을 다지는 단계입니다.',
        s3: '바이어가 늘고 외상·자금 문제가 생기는 단계입니다.',
        s4: '규모가 커지며 위험 관리가 필요한 단계입니다.',
        s5: '신시장·대형 거래를 다지는 단계입니다.',
        s6: '대형 거래·글로벌 확장을 관리하는 단계입니다.'
    };

    // 2026-11-30 작가님: 장애인기업·사회적기업은 '장애인·사회적기업'(dis_social) 하나로 묶고,
    // '재창업·중장년 기업'(restart)은 '재창업기업'(restart)·'중장년기업'(senior)으로 나눴다.
    // 중장년기업은 신보 신중년행복드림보증(kodit-senior)만 추천한다(작가님 같은 날 확정).
    // 옛 결과의 disabled·social 값은 그대로 읽는다(LEGACY_PREF_VALS, 화면에는 보이지 않음).
    var PREF_VALS = ['youth', 'women', 'dis_social', 'venture', 'innobiz', 'mainbiz', 'lab', 'mfg', 'restart', 'smart', 'proc_cert', 'pref_etc'];
    var LEGACY_PREF_VALS = ['disabled', 'social', 'senior'];

    // 2026-11-30 작가님: 품목 8개 → 10개. 옛 묶음 코드 → 새 코드. 옛 묶음 코드를 묻는 추천 규칙(hasItem('consumer') 등)은
    // 새 두 코드 중 하나만 골라도 그대로 걸리고, 이전 결과의 옛 코드는 새 두 코드로 펼쳐 읽는다.
    var ITEM_ALIAS = { consumer: ['fashion', 'living'], industrial: ['machinery', 'materials'] };

    // 질문. type: one(하나) | multi(여러 개). 모두 필수(2026-11-24 건너뛰기 없앰). when: 보일 조건
    var QUESTIONS = [
        {
            id: 'q1', type: 'one', title: '최근 1년(또는 전년도) 수출 및 매출실적은 얼마인가요?',
            help: '수출실적(직수출·로컬 수출·온라인 해외 판매 합산)과 최근 1년(또는 전년도) 매출실적을 각각 하나씩 골라 주세요. 정확히 모르면 대략적인 구간을 골라 주세요.',
            subLabel: '최근 1년(또는 전년도) 수출실적',
            options: STAGES.map(function (s) { return { v: s.v, label: s.label }; }),
            extraOne: {
                id: 'q1r',
                label: '최근 1년(또는 전년도) 매출실적',
                options: REVENUES.map(function (r) { return { v: r.v, label: r.label }; })
            }
        },
        {
            id: 'q1b', type: 'one', title: '지금 진행 중인 해외 거래가 있나요?',
            // 2026-11-24 작가님: 실적이 있어도 추가 계약이 있으니 모두에게 묻는다(질문 9개로 통일). 실적 있음이면 보기 글자만 바뀐다(labelExp)
            help: '최근 1년 수출실적과 별개로, 지금 진행 중인 거래를 알려 주세요.',
            options: [
                { v: 'prep', label: '아직 없음(준비 중)', labelExp: '지금 진행 중인 새 거래 없음' },
                { v: 'nego', label: '바이어와 협상·샘플 진행 중' },
                { v: 'order', label: '첫 주문을 받았음', labelExp: '새 주문(계약)을 받았음' }
            ],
            // 꼬리 질문(2026-11-24 작가님): 협상·샘플 진행 중이거나 첫 주문을 받았으면 같은 화면 아래에 계약금액을 묻는다(필수).
            // '아직 없음'으로 바꾸면 고른 금액은 지운다(export-guide.js pick).
            followOne: {
                id: 'q1c',
                label: '이번 건 계약금액은 얼마인가요?',
                help: '위 1번의 최근 1년 수출실적과 별개로, 지금 진행 중인 이번 거래 한 건의 금액입니다. 협상 중이면 예상 금액을 골라 주세요.',
                when: function (a) { return a.q1b === 'nego' || a.q1b === 'order'; },
                options: DEALS.map(function (d) { return { v: d.v, label: d.label }; })
            }
        },
        {
            id: 'q2', type: 'multi', regionSelect: true, title: '회사는 어느 쪽인가요? (복수 선택 가능)',
            help: '창업 연차와 기업 규모는 하나씩, 업종·인증·우대 조건은 해당하는 것을 모두 고를 수 있습니다. 아래에서 사업장 소재지(시·도)도 고르시면 관할 지역신보·지자체 지원과 비수도권 지역우대 혜택까지 맞춰 안내합니다.',
            // 창업 연차·기업 규모는 같은 묶음 안에서 하나만(모순 조합 방지), 우대 조건(multi: true)은 복수 선택
            groups: [
                { label: '창업 연차', vs: ['pre', 'startup', 'y7', 'y7p'] },
                { label: '업종·인증·우대 조건 (복수 선택 가능)', multi: true, vs: PREF_VALS },
                {
                    label: '기업 규모',
                    vs: ['smallbiz', 'small', 'medium', 'mid', 'large', 'etc'],
                    note: [
                        '※ 소상공인: 상시근로자(대표자 제외) 수 기준',
                        'ㆍ광업·제조업·건설업·운수업 10명 미만',
                        'ㆍ기타 업종 5명 미만'
                    ]
                }
            ],
            options: [
                { v: 'pre', label: '예비창업자' },
                { v: 'startup', label: '창업 3년 이내' },
                { v: 'y7', label: '3년 초과~7년 이내' },
                { v: 'y7p', label: '7년 초과' },
                { v: 'youth', label: '청년기업(대표자 만 39세 이하)' },
                { v: 'women', label: '여성기업' },
                { v: 'dis_social', label: '장애인·사회적기업' },
                { v: 'venture', label: '벤처기업' },
                { v: 'innobiz', label: '이노비즈' },
                { v: 'mainbiz', label: '메인비즈' },
                { v: 'lab', label: '기업부설연구소·전담부서' },
                { v: 'mfg', label: '제조업' },
                { v: 'restart', label: '재창업기업(과거 폐업 이력 있음)' },
                { v: 'smart', label: '스마트공장(도입·고도화)' },
                { v: 'proc_cert', label: '혁신·녹색·우수조달제품' },
                { v: 'pref_etc', label: '기타 우대조건(직접 입력)' },
                { v: 'smallbiz', label: '소상공인' },
                { v: 'small', label: '소기업(소상공인 제외)' },
                { v: 'medium', label: '중기업' },
                { v: 'mid', label: '중견기업' },
                { v: 'large', label: '대기업' },
                { v: 'etc', label: '기타(비영리·협동조합 등)' },
                // 옛 결과용(화면에 나오지 않는다)
                { v: 'disabled', label: '장애인기업' },
                { v: 'social', label: '사회적기업' },
                { v: 'senior', label: '중장년기업' }
            ]
        },
        {
            id: 'q3', type: 'multi', grid2: true, title: '어떤 품목인가요?', help: '여러 개를 고를 수 있습니다.',
            options: [
                { v: 'cosmetic', label: '화장품·뷰티', sub: '스킨케어·색조·미용기기' },
                { v: 'agri', label: '농수산·가공식품', sub: 'K-푸드·음료·건강기능식품' },
                { v: 'fashion', label: '패션·의류·섬유', sub: '의류·원단·가방·신발·잡화' },
                { v: 'living', label: '생활·리빙·일반소비재', sub: '주방·가구·유아·반려동물' },
                { v: 'medical', label: '의료기기·바이오·헬스케어', sub: '의료기기·진단·제약·건강관리' },
                { v: 'electronics', label: '전기·전자·IT기기', sub: '가전·스마트기기·ICT·전자부품' },
                { v: 'machinery', label: '기계·장비·산업설비', sub: '산업기계·자동화·건설·플랜트' },
                { v: 'materials', label: '소재·부품·화학', sub: '소부장·자동차부품·금속·화학' },
                { v: 'service', label: '서비스·SW·콘텐츠', sub: '앱·게임·디자인·용역·프랜차이즈' },
                // 2026-11-30 10개로 세분화: 옛 consumer(생활·패션·일반소비재)→fashion·living, industrial(기계·장비·소재·부품)→machinery·materials.
                // 옛 코드는 화면에 보이지 않는 보기로 남겨 이전 결과의 이름표를 읽는다(ITEM_ALIAS 참고).
                { v: 'consumer', label: '생활·패션·일반소비재', retired: true },
                { v: 'industrial', label: '기계·장비·소재·부품', retired: true },
                { v: 'etc', label: '기타', sub: '복합·특수 품목' }
            ]
        },
        {
            id: 'q4', type: 'multi', title: '(희망하는) 무역 거래 형태는?', help: '여러 개를 고를 수 있습니다. 원자재·상품을 들여오는 경우 수입도 함께 골라 주세요.',
            options: [
                { v: 'local', label: '로컬 수출(국내 수출업체 납품·구매확인서)' },
                { v: 'b2c', label: 'B2C 온라인 판매' },
                { v: 'b2b', label: '일반수출(B2B)' },
                { v: 'relay', label: '중계무역' },
                { v: 'import', label: '원자재·상품 수입(수입보험 등)' },
                { v: 'other', label: '기타' }
            ]
        },
        {
            id: 'q5', type: 'multi', title: '목표 시장은 어디인가요?', help: '여러 개를 고를 수 있습니다.', exclusive: ['undecided'],
            options: [
                { v: 'undecided', label: '아직 미정' },
                { v: 'cnjp', label: '중국·일본' },
                { v: 'sea', label: '동남아' },
                { v: 'na', label: '미국·캐나다' },
                { v: 'eu', label: '유럽' },
                { v: 'mea', label: '중동·아프리카' },
                { v: 'other', label: '그 밖의 지역' }
            ]
        },
        {
            id: 'q6', type: 'multi', title: '지금 어려운 점은 무엇인가요? (복수 선택 가능)', help: '해당하는 것을 모두 골라 주세요.',
            options: Object.keys(ISSUES).map(function (k) { return { v: k, label: ISSUES[k] }; }),
            followOne: {
                id: 'q6fund',
                label: '필요한 자금의 용도는 무엇인가요?',
                help: '정책자금·보증은 운전자금과 시설자금의 한도·만기·가능 상품이 다릅니다.',
                when: function (a) {
                    var q6 = Array.isArray(a.q6) ? a.q6 : [];
                    return q6.indexOf('fund') >= 0;
                },
                options: [
                    { v: 'working', label: '운전자금(원자재·인건비·수출이행·운영비)' },
                    { v: 'facility', label: '시설자금(공장·설비·기계·스마트공장 구축)' },
                    { v: 'both', label: '둘 다 필요' }
                ]
            }
        },
        {
            id: 'q7', type: 'multi', title: '대금은 어떤 방식으로 받나요?', titlePlan: '계획 중인 대금 결제 방식은 무엇인가요?',
            help: '여러 개를 고를 수 있습니다. 아직 협의 전이면 ‘아직 모름(협의 전)’을 골라 주세요.', exclusive: ['unknown'],
            options: [
                { v: 'prepay', label: '선수금', sub: '선적 전 미리 송금(T/T 사전결제)' },
                { v: 'lc', label: '신용장(L/C)', sub: '바이어 은행이 대금 지급을 보증' },
                { v: 'collection', label: '추심방식(D/P, D/A)', sub: '은행을 통해 선적서류를 넘기고 결제' },
                { v: 'deferred', label: '외상거래(선적 후 결제)', sub: '물건을 먼저 보내고 나중에 송금(O/A·T/T 후불)' },
                { v: 'other', label: '기타', sub: '카드·페이팔·PG 정산·혼합 결제 등' },
                { v: 'unknown', label: '아직 모름(협의 전)', sub: '결제 조건을 아직 정하지 않은 경우', planOrNegoOnly: true }
            ]
        },
        {
            // 2026-11-24 작가님: 질문 삭제(상담 신청은 결과 화면에 이미 있음). 화면에는 안 나오고(retired),
            // 이전에 저장된 결과·기록의 글자를 읽으려고 정의만 남긴다. 추천 규칙의 'need:*'는 Q6 어려운 점과 겹쳐 따로 옮기지 않았다.
            id: 'q8', type: 'multi', retired: true, title: '지금 가장 필요한 것은 무엇인가요?', help: '여러 개를 고를 수 있습니다.',
            options: [
                { v: 'info', label: '수출 자료·도구' },
                { v: 'market', label: '시장개척·바이어 발굴' },
                { v: 'fund', label: '자금·무역보험·지원사업' },
                { v: 'consult', label: '전문가 상담' }
            ]
        }
    ];

    // 안내할 곳. ext: 새 탭
    var LINKS = {
        'smb-strategy':{ t: '소상공인·소기업 첫수출 전략 (6가지 실전 전략)', u: 'global-expansion.html#smb-export-lecture', d: '하이브리드 진출 전략·HS Code/인코텀즈/적재이행등록·지재권/무역사기 차단·트라이빅/공공 B2B·범부처 5대 기관 지원사업·기간별 실행 일정까지, 소상공인·소기업이 쓸 수 있는 전략과 지원사업을 6가지로 정리했습니다. 계약·선적·대금 회수 같은 업무 순서는 ‘수출 6단계 로드맵’에서 점검하세요.' },
        'c-amazon':    { t: '아마존 입점전략 (아마존 통해서 첫 수출하기)', u: 'global-expansion.html#c-amazon', d: '아마존 글로벌 셀링 4단계 핵심 프로세스(계정 생성·카테고리 승인·FBA 물류 세팅·브랜드 레지스트리), 초기 비용·B2B 도약 전략과 정부 지원사업 연계를 정리했습니다.' },
        'gm-kosmes':   { t: '글로벌 쇼핑몰 판매지원(중진공·고비즈코리아)', u: 'global-mall.html', d: '아마존·쇼피 등 글로벌 쇼핑몰 입점과 마케팅을 수행기관을 통해 지원하는 중기부·중진공(고비즈코리아) 사업입니다(K-유망 소비재(뷰티·패션·식품·생활용품)를 생산·유통하는 중소기업 대상). 2026년 모집은 마감되었으니 다음 모집 시기는 공고 확인이 필요합니다.' },
        'c-perf':      { t: 'B2C 수출실적 인정받기 (목록통관 vs 간이수출신고)', u: 'global-expansion.html#c-perf', d: 'B2C 해외 배송을 정책자금·지원사업 신청 때 수출실적으로 인정받는 3가지 경로(관세청 정식 통관·간이수출신고 등)와 준비 순서를 정리했습니다. 일부 수치·제도는 공고 확인이 필요합니다.' },
        'op-semas':    { t: '해외 온라인 플랫폼 판로지원(소진공)', u: 'overseas-platform.html', d: '소상공인의 해외 온라인 플랫폼 입점·활용(마케팅)·물류를 단계별로 지원하는 중기부·소진공 사업입니다(소상공인 대상). 모집 시기·기업당 금액은 공고 확인이 필요합니다.' },
        'sba-ecommerce': { t: '서울경제진흥원(SBA) 해외 온라인 시장 진출 지원사업', u: 'global-expansion.html#c-sba', d: '자체 브랜드(상품)를 보유한 서울시 소재 중소기업(2026년 840개사 내외)을 대상으로 아마존·틱톡샵·큐텐재팬·라쿠텐·쇼피 등 9개 글로벌 채널 입점 교육·계정 세팅·기획전·광고·SNS 마케팅을 지원합니다(통상 3~4월 공고).' },
        'k-domestic':  { t: 'KOTRA 내수기업 수출기업화', u: 'global-expansion.html#k-domestic', d: '전년도 통관 실적 10만 달러 미만 내수·수출초보기업에 수출전문위원 1:1 멘토링, 수출전략보고서, 해외무역관 바이어 매칭, KOTRA 해외 마케팅 사업 우대를 지원하는 제도입니다(로컬 수취액은 실적에서 제외).' },
        'semas-innov': { t: '소진공 혁신성장촉진자금(혁신형)', u: 'policy-finance.html?org=semas#semas-direct', d: "'수출 소상공인'(최근 1년 이내 직·간접 수출실적 1,000달러 이상인 소상공인)이 대상인 정책자금입니다. 한도·금리·업종 등 세부 요건은 소진공 공고를 확인하세요." },
        'trade-stats': { t: '무역통계·HS코드 길잡이', u: 'https://www.littlestar.co.kr/lawsearch/trade/', ext: true, d: '품목(HS코드)별 수출 통계와 유망 시장을 찾아봅니다.' },
        'buyer':       { t: '바이어 발굴 안내', u: 'global-expansion.html#buyer', d: 'K-SIGHT·트라이빅·Trade Map·B2B 플랫폼 등 바이어 찾는 길을 모았습니다.' },
        'b2c':         { t: 'B2C 온라인 판매(역직구) 시작 순서', u: 'global-expansion.html#c-flow', d: '플랫폼 선택부터 물류·결제까지 7단계로 정리했습니다.' },
        'cert':        { t: '해외인증 조회 가이드', u: 'cert-guide.html', d: '수출 단계와 품목에 맞는 해외인증 공식 조회 포털을 안내합니다.' },
        'cert-medical':{ t: '의료기기·바이오 해외인증·인허가 안내', u: 'cert-guide.html#item-medical', d: '한국의료기기안전정보원(NIDS) 등 의료기기 등급 분류·인허가 조회 포털과 해외규격인증획득지원사업(지정 인증 최대 1억 5천만 원, 2026년 공고 기준)을 안내합니다.' },
        'cert-elec':   { t: '전기·전자·공산품 해외인증 안내(CE·FCC·UL 등)', u: 'cert-guide.html#item-industrial', d: 'CE·FCC·UL·PSE 등 전기·전자·IT기기·기계류 필수 규격인증 조회 경로와 트레이드내비 교차 검증 방법을 안내합니다.' },
        'ip-help':     { t: '해외지식재산센터(IP-DESK)·상표권·수출애로 상담', u: 'global-expansion.html#ip-help', d: '해외 상표·특허 출원, 위조품·지재권 분쟁 대응 상담(IP-DESK)과 무역 전문가 1:1 상담(TradePro)을 안내합니다.' },
        'ip-desk':     { t: '해외지식재산센터(IP-DESK) 공식 포털', u: 'https://www.ip-navi.or.kr', ext: true, d: '특허청·한국지식재산보호원이 운영하는 해외지식재산센터(IP-DESK)입니다. 해외 상표·디자인 출원 비용 지원과 현지 지재권 침해·위조품 대응 상담을 제공합니다.' },
        'voucher':     { t: '2027년 수출바우처', u: 'government-support.html#voucher', d: '2027년부터 두 갈래로 바뀝니다. 내수·수출 초보기업은 수출기반바우처(컨설팅·통번역·해외인증 등, 기업당 2천만 원 한도, 보조율 80%, 신속심사 1개월 이내 선정·6개월 단기 지원, 2027년 3월(1차)·6월(2차) 접수 예정, 만 39세 미만 청년창업기업 250개사 내외 별도 모집), 성장 단계 기업은 수출성장패키지(전시회·디자인개발 등 15개 분야, 단계별 0.5억~1.2억 원, 1차 2026.12.30~2027.1.15 17시 접수·2차 2027년 4월 예정, 지원 횟수는 2027년부터 산정, 수출 10만 달러 이상이면서 20% 이상 성장한 기업은 글로벌 스케일업 500(최대 2.4억 원)도 함께 신청 가능)를 봅니다. 단순 유통·무역상사는 제조 활동이 확인되어야 신청할 수 있습니다. 산업부 산업(패키지)·긴급대응바우처(중소·중견기업, 14개 분야)에도 동시에 신청할 수 있지만 최종 선정은 한 사업뿐이니, 이 페이지의 ‘중기부 vs 산업부’ 비교를 함께 보세요(차수별 모집 일정은 공고 확인). 세부 조건은 개별 공고를 확인하세요.' },
        // 2027 중기부 수출지원사업 통합공고 사업(2026-12-16 작가님) — 상세는 정부사업 매칭 '중소벤처기업부' 섹션
        'mss-1000plus': { t: '글로벌 강소기업 1,000+ 프로젝트 (중기부)', u: 'government-support.html#mss-3', d: '2026년 수출실적 10만 달러 이상 중소기업을 유망·성장·강소·강소+ 4단계로 지정해, 지정기간(2027~2028년) 중 1회 수출성장패키지 연계 지원(유망·성장 8천만 원, 강소·강소+ 1.2억 원 한도)과 무보·신보·기보·시중은행 등 22개 기관의 한도·보증료·금리 우대를 연계합니다. 강소·강소+는 중진공 수출기업글로벌화자금 정책우선도 평가 생략·한도 100억 원입니다. 2026.12.30~2027.1.15 17시 고비즈코리아 접수(공고 제2026-701호), 본점만 신청 가능하고 단순 유통·무역상사는 제외됩니다.' },
        'mss-consortium': { t: '수출컨소시엄 (중기부·중소기업중앙회)', u: 'government-support.html#mss-4', d: '업종별 협단체·수출유관기관이 주관단체가 되어 참여 중소기업을 모집하고, 해외전시회·수출상담회 등 공동 판로개척 비용을 지원합니다(과제별 수시 모집). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-winwin': { t: '대중소기업 동반진출 (중기부·협력재단)', u: 'government-support.html#mss-5-1', d: '대기업·공공기관 등 주관기업의 해외 네트워크를 활용해 중소기업의 해외 마케팅·현지화를 지원합니다. 주관기업 과제에 공모로 참여합니다(과제별 수시 접수). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-kstrategic': { t: 'K-수출전략품목 (중기부·중소벤처기업유통원)', u: 'government-support.html#mss-5-2', d: '뷰티·패션 등 글로벌 수요가 늘어나는 소비재 중소기업을 글로벌 유통사와 협업해 해외 홍보·마케팅을 지원합니다(2027년 2월, 판판대로). 대상 품목 범위는 공고 확인. 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-gbc': { t: '글로벌비즈니스센터(GBC) (중기부·중진공)', u: 'government-support.html#mss-8', d: '14개국 22개소 해외 거점에 사무공간과 법률·세무·시장조사 등 현지 정착 지원을 제공합니다(연중 수시 접수). 현지 진출을 준비하는 기업이 볼 만합니다. 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-sth': { t: '수출물류허브 스마트트레이드허브 (중기부·중진공)', u: 'government-support.html#mss-10', d: '중소기업의 항공 국제운송비 절감, 픽업·보관·포장·수출통관 풀필먼트, 물류 교육을 지원합니다(연중 수시 접수). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-startup-expo': { t: '스타트업 해외전시회 지원 (중기부·창업진흥원)', u: 'government-support.html#mss-12', d: '해외 주요 스타트업 전시회에 K-스타트업 통합관을 만들어 창업기업의 전시·바이어 매칭·홍보를 지원합니다(전시회별 수시 모집). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-aroundx': { t: '글로벌 기업 협업 프로그램 Around X (중기부·창업진흥원)', u: 'government-support.html#mss-13', d: '구글·엔비디아 등 글로벌 기업과 협업해 창업기업의 사업화 자금과 기술·마케팅·투자유치 서비스를 지원합니다(2027년 2월, 신산업 분야는 업력 10년 이내). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-accel': { t: '창업기업 글로벌 액셀러레이팅 (중기부·창업진흥원)', u: 'government-support.html#mss-14', d: '해외 진출을 희망하는 창업기업에 분야별 액셀러레이팅·멘토링(법인설립·투자유치 등)을 지원합니다(2027년 2월, K-Startup). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'mss-ksc': { t: '코리아스타트업센터 KSC·SVC (중기부)', u: 'government-support.html#mss-15', d: '투자유치 실적 또는 최근 3년 수출실적이 있는 창업기업에 해외 거점 사무공간·사업화·VC 매칭을 지원합니다(2027년 3월). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'sb27-all': { t: '2027 소상공인 지원사업 통합공고 (중기부·소진공, 25개 사업)', u: 'government-support.html#smallbiz-2027', d: '7개 분야 25개 사업(총 1조 311억 원)의 예산·규모·공고 시기를 한 표로 봅니다. 대부분 소상공인24에서 사업별 개별 공고로 신청합니다. 공고 안 요약표와 본문의 공고 달이 다른 사업이 있어 공고 확인이 필요합니다.' },
        'sb27-innov': { t: '유망로컬기업 성장지원 – 혁신 제품·서비스 트랙 (중기부·소진공)', u: 'government-support.html#sb27-3', d: 'F&B·뷰티·화장품·라이프 4개 소비재 분야 소상공인을 오디션으로 뽑아 홍보·마케팅·브랜딩·컨설팅과 기술협업 파트너 매칭을 지원합니다(285.6억 원 · 300개사 내외, 2027년 1~2월 공고 예정). 2027 소상공인 지원사업 통합공고(제2026-702호) 기준, 세부 조건은 개별 공고 확인.' },
        'sb27-lips': { t: '혁신 소상공인 투자연계 (중기부·소진공)', u: 'government-support.html#sb27-5', d: 'VC·창업기획자 등이 먼저 투자한 소상공인에게 투자금의 최대 3배(2억 원 한도)까지 사업화 자금을 지원합니다(332.6억 원 · 333개사 내외, 2027년 1~2월 공고 예정). 2027 소상공인 지원사업 통합공고(제2026-702호) 기준, 세부 조건은 개별 공고 확인.' },
        'sb27-brand': { t: '브랜드 소상공인 육성 (중기부·중소벤처기업유통원)', u: 'government-support.html#sb27-12', d: '국내 대표 민간 플랫폼과 협업해 데이터 기반 1:1 컨설팅 → 플랫폼별 판매 촉진 → 온·오프라인 판로 확산을 단계별로 지원합니다(240억 원 · 1단계 3,500개사, 판판대로 신청, 2027년 3월 공고 예정). 2027 소상공인 지원사업 통합공고(제2026-702호) 기준, 세부 조건은 개별 공고 확인.' },
        'sb27-smart-maker': { t: '소공인 스마트제조 지원 (중기부·소진공)', u: 'government-support.html#sb27-14', d: '상시근로자 10인 미만 제조업체(소공인)의 자동화기기·스마트기술(IoT·AI) 도입 비용을 지원합니다(500억 원 · 1,000개사 내외, 2027년 1~2월 공고·신청 예정). 2027 소상공인 지원사업 통합공고(제2026-702호) 기준, 세부 조건은 개별 공고 확인.' },
        'mss-smb-global': { t: '글로벌 소상공인 육성 (중기부·소진공)', u: 'government-support.html#mss-16', d: '수출 유망 소상공인의 소비재를 수출형 상품으로 바꾸고(제품·패키징·디자인), 박람회·현지 쇼핑몰 입점까지 패키지로 지원합니다(2027년 2월, 소상공인24). 2027 중기부 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'innovation-voucher': { t: '중소기업 혁신바우처', u: 'government-support.html#innovation-voucher', d: '「중소기업기본법」 제2조에 따른 제조업 중소기업에 컨설팅·기술지원·마케팅을 바우처로 최대 5,000만 원 지원하는 사업입니다. 일반바우처는 평균(3년) 매출 140억 원 이하 소기업, 중대재해예방·탄소중립 바우처는 140억 초과~1,800억 원 이하 중소기업까지 신청 가능합니다.' },
        'doc-builder': { t: '수출서류 작성기', u: 'doc-builder.html', d: '오퍼시트·PI·CI·P/L·선적통지 초안을 한 번의 입력으로 만듭니다.' },
        'contract':    { t: '계약서 작성기', u: 'contract-builder.html', d: '거래 조건에 맞는 매매계약서 초안과 추천 조항을 만듭니다.' },
        'export-docs': { t: '수출서류 점검·작성', u: 'export-docs.html', d: '샘플 계약서·체크리스트로 서류의 빠진 곳과 위험 조항을 점검합니다.' },
        'fraud':       { t: '무역사기(계좌변경) 주의', u: 'export-docs.html#fraud', d: '이메일 계좌변경 사기 예방 수칙과 계약서에 넣을 경고 문구입니다.' },
        'ksure-dplus': { t: '단기수출보험(다이렉트-중소Plus+)', u: 'trade-insurance.html#ksure-dplus', d: '소액 외상 수출의 대금 미회수에 대비하는 비대면 무역보험 상품입니다.' },
        'ksure-plus':  { t: '단기수출보험(중소중견Plus+)', u: 'trade-insurance.html#ksure-plus', d: '외상·추심 수출의 대금 미회수에 대비하는 무역보험 상품입니다(중계무역 포함).' },
        'credit':      { t: '국외기업 신용조사', u: 'trade-insurance.html#credit', d: '거래 전에 해외 바이어의 신용을 확인합니다.' },
        'ksure-postship': { t: '무보 수출신용보증(선적 후·매입·포괄매입)', u: 'trade-insurance.html#ksure-guarantee', d: '선적을 마친 수출채권을 금융기관에서 미리 현금화할 때 무보가 보증합니다. 선적후 보증은 단기수출보험과 연계해야 합니다.' },
        'ksure-after': { t: '무보 선적 후·대금 회수 상품 한눈에', u: 'policy-finance.html?org=ksure#ksure-after', d: '대금 미회수에 대비하는 보험과 채권 조기 현금화 보증을 함께 정리했습니다.' },
        'debt-collect':{ t: '한국무역보험공사(K-SURE) 해외채권 회수지원 서비스', u: 'trade-insurance.html#recovery', d: '무역보험에 가입하지 않은 수출기업의 해외 미수채권 회수를 지원합니다. 무료 회수컨설팅과 착수금 없는 성공불 조건의 해외채권 회수대행(40개국 110여 개 현지 추심기관), 수출바우처·하나은행·aT 성공수수료 지원사업과 이용 절차·유의사항을 안내합니다.' },
        'debt-writeoff':{ t: '해외채권 회수불능 확인 (법인세 손실 처리)', u: 'trade-claim.html#step4', d: '추심·협상 끝에도 끝내 회수하지 못하거나 감액 합의한 해외 미수채권에 대해 법인세법상 대손(손실) 처리 근거로 무보 회수불능 확인을 받는 절차를 안내합니다.' },
        'trade-claim': { t: '무역클레임 대응 가이드', u: 'trade-claim.html#matrix', d: '클레임 접수 직후의 무료 자문부터 알선·조정, 미수채권 추심, 회수불능 확인까지 상황별로 찾아갈 곳을 정리했습니다.' },
        'kcab':        { t: '대한상사중재원(중재·조정)', u: 'https://www.kcab.or.kr/', d: '무역클레임이 당사자 합의로 풀리지 않을 때 상사중재·조정을 신청하는 기관입니다. 절차·비용은 공식 사이트에서 확인하세요.', ext: true },
        'law-adr':     { t: '중재·분쟁해결 법령·규칙', u: 'export-docs.html#law-adr', d: '무역클레임이 분쟁으로 번질 때 참고할 중재법·국제 중재 규칙 링크를 모았습니다.' },
        'claim':       { t: '보상절차·면책사례', u: 'trade-insurance.html#claim', d: '무역보험 가입 건에서 연체·미수 사고가 났을 때의 사고 통지·보험금 청구 절차와 면책사례를 정리했습니다.' },
        'claim-exempt':{ t: '면책사례(중계무역 조달 차질 등)', u: 'trade-insurance.html#claim-exempt', d: '중계무역 등에서 자주 생기는 면책 사례를 정리했습니다.' },
        'kosmes-dom':  { t: '중진공 수출기업융자(내수기업 수출기업화, 구 신시장진출지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-export', d: '최근 1년 직·간접 수출실적 1달러~10만 달러 미만 수출 초보 중소기업(소상공인 포함) 대상 직접대출(운전 연 10억 원 이내). 세부 요건은 중진공 공고를 확인하세요.' },
        'kosmes-glb':  { t: '중진공 수출기업융자(수출기업 글로벌화, 구 신시장진출지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-export', d: '최근 1년 직·간접 수출실적 10만 달러 이상 수출 유망 중소기업(소상공인 포함) 대상 직접대출·이차보전(직접대출 연 30억 원 이내, 운전자금은 연 10억 원 이내, 수출 고성장기업은 연 60억 원 이내). 세부 요건은 중진공 공고를 확인하세요.' },
        'voucher-base-youth': { t: '수출기반바우처 청년창업기업 별도 모집 (중기부·중진공)', u: 'government-support.html#mss-1', d: '2027년 수출기반바우처는 만 39세 미만 창업자의 청년창업기업을 별도 모집 절차로 250개사 내외 뽑아 수출 준비 위주의 서비스(조사·일반컨설팅·통번역·해외인증 등)를 지원합니다. 기업당 2천만 원 한도·보조율 80%, 2027년 3월(1차)·6월(2차) 고비즈코리아 온라인 접수(고비즈코리아 안내 기준). 청년창업기업의 업력 기준 등 세부 자격은 공고 확인, 문의 중진공 수출바우처지원센터 055-752-8580.' },
        'kosmes-youth':{ t: '중진공 청년전용창업자금', u: 'policy-finance.html?org=kosmes#kosmes-startup', d: '대표자 만 39세 이하·업력 3년 미만(일부 우수기업 7년 미만) 청년창업기업 대상 직접대출. 고정금리 연 2.5%, 최대 1억 원(제조·중점 2억 원). 세부 요건은 중진공 공고를 확인하세요.' },
        'kosmes-startup':{ t: '중진공 혁신창업사업화자금(창업기반지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-startup', d: '업력 7년 미만(예비창업자 포함, 신산업 창업 분야 10년 이내) 창업 중소기업 대상. 직접·대리대출 정책자금 기준금리-0.3%p, 연 60억 원(운전 5억 원) 이내. 세부 요건은 중진공 공고를 확인하세요.' },
        'kosmes-devtech':{ t: '중진공 개발기술사업화자금', u: 'policy-finance.html?org=kosmes#kosmes-startup', d: '정부 R&D 성공 기술·특허·인증 기술·연구소 개발 기술 등을 사업화하려는 중소기업 대상 직접대출(연 30억 원·운전 5억 원 이내, 혁신성장분야 일부 유형은 연 60억 원·운전 10억 원 이내). 세부 요건은 중진공 공고를 확인하세요.' },
        'kosmes-growth':{ t: '중진공 신성장기반자금(혁신성장지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-growth', d: '업력 7년 이상 중소기업의 생산성 향상·고부가가치화를 돕는 자금(연 60억·운전 5억 원 이내, 협동화 연 100억·운전 15억 원, 스케일업금융 P-CBO 60~120억 원 포함). 세부 요건은 중진공 공고를 확인하세요.' },
        'kosmes-smart':{ t: '중진공 신성장기반자금(제조현장스마트화·Net-Zero)', u: 'policy-finance.html?org=kosmes#kosmes-growth', d: '스마트공장·ICT 자동화(연 100억 원 이내) 및 저탄소·친환경 전환 Net-Zero 유망기업(연 60억 원 이내) 자금입니다.' },
        'kosmes-restart':{ t: '중진공 재도약지원자금(재창업자금)', u: 'policy-finance.html?org=kosmes#kosmes-restart', d: '폐업 이력이 있는 성실 경영 재창업자 대상 운전·시설자금(성실경영 심층평가 통과 시 금리 -0.3%p 우대·운전 연 10억 원). 재도약지원자금 묶음에서 구조개선·사업전환·통상변화대응도 함께 확인할 수 있습니다.' },
        'kosmes-trade':{ t: '중진공 통상변화대응지원사업 (재도약지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-trade', d: 'FTA 등 통상조약·무역환경 변화로 영향을 받았거나 받을 우려가 있는 제조·서비스 중소기업에 연 2.0% 고정금리 융자(시설 10년·운전 6년, 운전 연 5억·우대 10억)와 기술·경영 혁신지원(연 2,000만 원)을 지원합니다.' },
        'kosmes-transition':{ t: '중진공 사업전환지원사업 (재도약지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-transition', d: '신규 업종 전환·추가를 승인받은 중소기업에 시설·운전자금(최대 100억 원, 운전 연 5억·우대 10억)을 지원하는 재도약 자금입니다.' },
        'kosmes-restructure':{ t: '중진공 구조개선전용·선제적 자율구조개선 (재도약지원자금)', u: 'policy-finance.html?org=kosmes#kosmes-restructure', d: '경영정상화 가능성이 있는 위기징후 중소기업의 구조개선전용자금(3년간 10억 운전)과 협약금융기관 연계 선제적 자율구조개선 프로그램(시설 60억·운전 15억, 고정 2.5%)을 정리했습니다.' },
        'kosmes-urgent':{ t: '중진공 긴급경영안정자금', u: 'policy-finance.html?org=kosmes#kosmes-urgent', d: '환율 피해·주요 거래처 도산·원자재 급등 등 일시적 경영애로(매출·영업이익 10% 이상 감소 등) 중소기업 대상 최대 10억 원.' },
        'semas-disabled':{ t: '소진공 장애인기업지원자금', u: 'policy-finance.html?org=semas#semas-proxy', d: '장애인기업확인서·장애인복지카드 소지 소상공인 대상 저금리 고정금리 자금(한도 1억 원, 7년·거치 2년). 최신 금리·요건은 소진공 공고를 확인하세요.' },
        'semas-youth': { t: '소진공 청년고용연계자금', u: 'policy-finance.html?org=semas#semas-proxy', d: '업력 3년 미만 만 39세 이하 청년 소상공인(또는 청년 고용 소상공인) 대상. 한도 7천만 원, 5년(거치 2년, 기준금리+0.0%p).' },
        'semas-general':{ t: '소진공 일반경영안정자금', u: 'policy-finance.html?org=semas#semas-proxy', d: '업력과 무관하게 모든 소상공인이 이용할 수 있는 대리대출. 한도 7천만 원, 5년(거치 2년, 기준금리+0.6%p).' },
        'semas-maker': { t: '소진공 소공인특화자금', u: 'policy-finance.html?org=semas#semas-proxy', d: '제조업을 영위하는 상시근로자 10인 미만 소공인 대상. 운전 1억 원·시설 5억 원 한도.' },
        'semas-retry': { t: '소진공 재도전특별자금', u: 'policy-finance.html?org=semas#semas-direct', d: '희망리턴패키지 수료·재창업 초기·성실상환 재도전 소상공인 대상 직접대출(일반형 7천만·희망형 1억·도약형 2억 원).' },
        'semas-online':{ t: '소진공 상생성장지원자금', u: 'policy-finance.html?org=semas#semas-direct', d: '온라인 플랫폼 입점·TOPS·브랜드 소상공인 대상 운전·시설 직접대출.' },
        'semas-temp':  { t: '소진공 일시적경영애로자금', u: 'policy-finance.html?org=semas#semas-direct', d: '연매출 1억 4백만 원 미만·업력 7년 미만 일시적 경영애로 소상공인 대상(한도 7천만 원, 기준금리+0.0%p).' },
        'policy-fund': { t: '정책자금 안내', u: 'policy-finance.html?org=kosmes', d: '기관별 정책자금의 대상·한도·금리를 정리했습니다.' },
        'pref-youth':  { t: '청년창업기업·청년기업 우대지원', u: 'policy-finance.html#pref-youth', d: '중진공 청년전용창업자금(고정 2.5%), 소진공 청년고용연계자금, 기보 청년창업기업 우대 프로그램·신보 청년희망드림보증(보증료 0.3% 고정) 등 청년 대표 기업의 금융·비금융 우대를 한 카드에 모았습니다.' },
        'pref-lab':    { t: '기업부설연구소·전담부서 우대지원', u: 'policy-finance.html#pref-lab', d: '중진공 개발기술사업화자금 연계, 기보 R&D보증, 연구인력 채용 지원, R&D 세액공제 등 기업부설연구소·연구개발전담부서 보유 기업의 금융·비금융 우대를 정리한 카드입니다.' },
        'pref-mfg':    { t: '제조업 · 수출 제조기업 우대지원', u: 'policy-finance.html#pref-mfg', d: '금융 우대조건의 제조업 탭(카드 3개)으로 바로 갑니다. 무보 수출패키지 우대금융(보증비율 95%·한도 최대 2배)·글로벌공급망 수입보험, 기보·신보·수출입은행 제조·수출기업 보증, 신보 밸류업·빌드업, 중진공 소부장·뿌리 중점지원·청년전용 제조업 2억, 소진공 소공인특화자금, 기보 스마트제조서비스보증 등을 모았습니다. 수치는 기관 공고를 확인하세요.' },
        'pref-local':  { t: '비수도권·지방 소재 기업 지역우대 혜택', u: 'policy-finance.html#pref-local', d: '서울·경기·인천 외 비수도권 기업에 적용되는 중진공 정책자금 일반 한도 확대(60억→70억), 신보 지역성장형 창업보증·이차보전, 중소기업 혁신바우처 지역 보조율 우대, TIPS 선투자 완화(1억), 지역특화 프로젝트(레전드 50+), 이노비즈·메인비즈 지방 세무조사 3년 유예 등을 정리했습니다.' },
        'pref-cond':   { t: '기업 금융 우대조건·지원제도 매칭', u: 'policy-finance.html#preferential-conditions', d: '창업·청년·여성·장애인·사회적기업·벤처·이노비즈·메인비즈·연구소 등 우대조건별 금리 인하·보증료 감면·한도 확대와 공공조달·세제·R&D 혜택을 한눈에 비교합니다.' },
        // 핵심 기업인증 · ISO 인증 (2026-11-26 작가님: 제조업에는 벤처·이노비즈·메인비즈 및 ISO 인증 추천, 비제조업에는 메인비즈 추천)
        'biz-cert':    { t: '벤처/이노비즈/메인비즈 기업인증 가이드', u: 'biz-cert.html', d: '제조·기술 중소기업이 세제 감면, 정책자금 한도·금리 우대, R&D·수출·공공입찰 가점을 확보하는 3대 핵심 기업인증(벤처·이노비즈·메인비즈)과 기업부설연구소 요건을 한눈에 비교합니다.' },
        'biz-cert-mainbiz': { t: '메인비즈(Main-Biz) 경영혁신형 중소기업 인증', u: 'biz-cert.html?tab=mainbiz#detail', d: '비제조업(유통·무역·서비스 등)도 기술 특허나 연구소 없이 마케팅·조직·경영혁신 역량으로 취득할 수 있는 인증입니다. 보증·금리 우대, 정기 세무조사 유예, 수출바우처·공공입찰 가점 혜택을 정리했습니다(업력 3년 이상 중소기업 대상).' },
        'iso-cert':    { t: 'ISO 인증 안내 및 정부 지원사업 연계', u: 'government-support.html#iso-certification', d: 'ISO 9001·14001·45001·22000·13485·37001 6대 핵심 경영시스템 규격, 5단계 취득 절차, 수출바우처·중진공 ESG 통합플랫폼 등 인증비 지원사업 연계 방법을 정리했습니다.' },
        'esg-guide':   { t: '수출 중소기업 ESG 대응 가이드', u: 'esg-guide.html', d: 'EU 공급망 실사 지침(CSDDD)·탄소국경조정제도(CBAM)·Scope 3 대응부터 EU·미국·일본·중국별 공급망 ESG 항목, 지속가능경영보고서 준비, 정부 지원사업과 3가지 액션 플랜을 정리했습니다.' },
        // 공공조달 우대지원 · 여성기업 글로벌 액셀러레이팅 (2026-11-26 작가님)
        'public-proc': { t: '공공조달 우대지원 (B2G 수의계약·우선구매)', u: 'government-support.html#public-procurement', d: '연간 약 200조 원 공공조달(B2G) 시장에서 여성·장애인·청년창업·사회적배려기업과 녹색·혁신·우수조달물품에 주어지는 수의계약 특례·우선구매·적격심사 가점을 정리했습니다.' },
        'pp-women':    { t: '공공조달 우대지원 (여성기업 특례)', u: 'government-support.html#public-procurement', d: '추정가격 5,000만 원 이하(부가세 포함 5,500만 원) 1인 견적 수의계약 특례, 공공기관 물품·용역 5%·공사 3% 이상 의무 구매, 적격심사 신인도 가점 등 여성기업 공공조달 우대 혜택을 정리했습니다.' },
        'pp-disabled': { t: '공공조달 우대지원 (장애인기업·중증장애인·표준사업장 특례)', u: 'government-support.html#public-procurement', d: '장애인기업 5,000만 원 이하 1인 견적 수의계약 및 1% 우선구매 목표, 중증장애인생산품(1.1% 강제 의무)·장애인 표준사업장 금액 제한 없는 직접 수의계약 혜택을 정리했습니다.' },
        'pp-social':   { t: '공공조달 우대지원 (사회적배려기업 특례)', u: 'government-support.html#public-procurement', d: '일정 요건 충족 시 5,000만 원 이하 1인 견적 수의계약 특례, 공공기관 우선구매 권장 대상 및 입찰 시 사회적 가치 기여도 평가 가점 혜택을 정리했습니다.' },
        'pp-youth':    { t: '공공조달 우대지원 (청년창업기업 특례 · 벤처나라)', u: 'government-support.html#public-procurement', d: '대표자 만 39세 이하·창업 7년 이내 청년창업기업에 5,000만 원 이하 1인 견적 수의계약 법정 특례와 조달청 벤처나라 등록·초기 납품 실적 확보 지원을 안내합니다.' },
        'pp-venture':  { t: '공공조달 벤처나라 (벤처·창업기업 전용 쇼핑몰)', u: 'government-support.html#public-procurement', d: '조달청 벤처나라(venture.g2b.go.kr) 등록을 통해 기술·품질이 우수한 벤처·창업기업이 전국 공공기관에 제품을 홍보하고 초기 공공 납품 실적을 확보할 수 있습니다(하단 벤처나라 공식 링크 연결).' },
        'pp-small':    { t: '공공조달 우대지원 (소기업·소상공인 우선조달 쿼터 · 수의계약 우대)', u: 'government-support.html#public-procurement', d: '추정가격 2,000만 원 초과 ~ 1억 원 이하 구간의 소액수의계약(2인 이상 전자견적)은 대기업·중견기업 참여가 제한되고 소기업·소상공인 간 경쟁으로만 진행되는 공공조달 우선조달 우대제도입니다.' },
        'pp-sme-mfg':  { t: '공공조달 우대지원 (중소기업자 간 경쟁제품 · 직접생산확인)', u: 'government-support.html#public-procurement', d: '대기업의 공공시장 독점을 막기 위해 지정된 품목(지정 유효기간 3년)은 직접생산확인증명서를 보유한 중소 제조기업만 입찰에 참여할 수 있는 공공조달 보호제도입니다.' },
        'pp-innov':    { t: '공공조달 우대지원 (혁신제품 — 3년 금액 제한 없는 수의계약 · 시범구매)', u: 'government-support.html#public-procurement', d: '혁신장터 등록 혁신제품은 지정 유효기간 3년 동안 금액 제한 없이 공공기관과 직접 수의계약이 가능하며, 조달청 예산으로 초기 납품 실적을 쌓는 혁신제품 시범구매 사업에 참여할 수 있습니다.' },
        'pp-green':    { t: '공공조달 우대지원 (녹색제품 — 공공기관 의무구매 · 수의계약)', u: 'government-support.html#public-procurement', d: '환경표지·GR인증·저탄소인증 등을 받은 녹색제품은 「녹색제품 구매촉진에 관한 법률」에 따라 공공기관 의무구매 대상이며, 조달 입찰 가점 및 수의계약 우대 혜택을 받습니다.' },
        'pp-excellent':{ t: '공공조달 우대지원 (우수조달물품 — 나라장터 종합쇼핑몰 직행 · 15% 의무구매)', u: 'government-support.html#public-procurement', d: '우수조달물품으로 지정되면 나라장터 종합쇼핑몰에 제3자 단가계약으로 직행 등록되어 별도 입찰 없이 수의계약 납품이 가능하며, 공공기관 기술개발제품 15% 의무구매 품목에 포함됩니다.' },
        'women-accel': { t: '여성기업 글로벌 액셀러레이팅 (여성기업종합지원센터)', u: 'government-support.html#women-accel', d: '창업 7년 미만 여성기업을 대상으로 수출 교육(5회차 이상 이수 필수)·전문가 컨설팅, 사업화 지원금(최대 1,000만 원, 20개사 내외) 또는 해외 전시회 공동관 참가(10개사 내외)를 지원하는 사업입니다.' },
        'guarantee':   { t: '무보 수출신용보증(선적 전)', u: 'policy-finance.html?org=ksure#ksure-presh', d: '수출 계약·신용장을 근거로 생산·선적 전 자금을 빌릴 때 무보가 보증합니다(모든 수출기업 대상). 보증 한도·요건은 무보 안내를 확인하세요.' },
        'fx':          { t: '환변동보험', u: 'trade-insurance.html#fx', d: '환율 하락으로 생기는 손실에 대비하는 무역보험 상품입니다.' },
        'qna-fx':      { t: '환변동보험 Q&A', u: 'trade-insurance.html#qna-fx', d: '로컬 수출만 하는 경우 가입 여부 등 자주 묻는 질문 15개입니다.' },
        'k-market':    { t: 'KOTRA 해외시장조사', u: 'global-expansion.html#k-market', d: '목표 시장의 바이어·경쟁 동향을 KOTRA 무역관이 조사해 줍니다.' },
        'k-branch':    { t: 'KOTRA 지사화사업', u: 'global-expansion.html#k-branch', d: '해외 무역관이 현지 지사 역할을 대신해 줍니다.' },
        'nationgrade': { t: '국가등급·국별인수방침', u: 'trade-insurance.html#nationgrade', d: '나라별 위험도와 무역보험 인수 방침을 확인합니다.' },
        'exim':        { t: '수출입은행 수출금융', u: 'policy-finance.html?org=exim', d: '수출 실적·계약을 바탕으로 한 수출입은행 대출을 정리했습니다.' },
        'exim-promo':  { t: '수출입은행 수출촉진자금', u: 'policy-finance.html?org=exim#exim-promo', d: '내수기업 수출 전환·수출 확대를 위한 시설투자·기술개발·해외시장개척 자금(소요자금 90% 이내, 해외시장개척 중소 30억 원 한도).' },
        'exim-growth': { t: '수출입은행 수출성장자금', u: 'policy-finance.html?org=exim#exim-growth', d: '과거 수출실적(또는 원부자재 공급실적) 범위 내 수출 운전자금 일괄 지원(중소 350억~500억, 중견 500억~800억 원 이내).' },
        'exim-perform':{ t: '수출입은행 수출이행자금', u: 'policy-finance.html?org=exim#exim-perform', d: '수출계약별 제작이행~대금회수 자금((계약금액-기수령액)×90% 이내). 대·중견·중소기업 모두 이용 가능.' },
        'lawsearch':   { t: '법령 길잡이', u: 'https://www.littlestar.co.kr/lawsearch/', ext: true, d: '대외무역법·관세법 등 수출 관련 법령을 쉽게 찾아봅니다.' },
        'export-calc': { t: '수출 단가 계산기 (FOB·CIF 견적)', u: 'export-tools.html#calc', d: '원가·마진·국내물류비·통관비·국제운임·적하보험료를 넣어 EXW·FCA·FOB·CFR·CPT·CIF·CIP 견적 단가를 자동 계산합니다.' },
        'export-mail': { t: '영문 바이어 메일 템플릿 5종', u: 'export-tools.html#mail', d: '첫 문의 답장·샘플 발송·PI 송부·선적 통지·대금 확인 요청 영문 메일과 국문 해석을 바로 복사해 쓰세요.' },
        'export-glossary': { t: '초보용 수출 용어사전 (33개 핵심 용어)', u: 'export-tools.html#glossary', d: 'L/C·D/A·D/P·FOB·CIF·적재이행·구매확인서·간이수출신고 등 초보 수출기업 필수 용어를 쉽게 풀었습니다.' },
        'customs':     { t: '통관·FTA·원산지증명(C/O)·전략물자 안내', u: 'global-expansion.html#customs', d: '관세청 유니패스(수출입 통관·HS코드 품목분류), FTA강국 KOREA(협정별 관세율·원산지증명 C/O 활용), Trade NAVI(품목별 관세·규제), uTradeHub·전략물자(YesTrade)를 안내합니다.' },
        'fta-portal':  { t: 'FTA강국 KOREA (협정별 관세혜택·원산지증명 C/O 안내)', u: 'https://www.fta.go.kr', ext: true, d: '정부 FTA 종합 포털입니다. 수출국별 체결 FTA 현황, HS코드별 협정관세율, 원산지 결정기준 및 원산지증명서(C/O) 발급·활용 절차를 확인할 수 있습니다.' },
        'trade-navi':  { t: 'Trade NAVI (국가·HS코드별 관세율·FTA·규제 조회)', u: 'https://www.kita.net/tradeNavi/tariffRegulation/main.do', ext: true, d: '한국무역협회 Trade NAVI에서 수출 대상국의 품목(HS코드)별 기본·FTA 협정 관세율, 원산지 기준과 통관·비관세 규제를 조회합니다.' },
        'rnd-early':   { t: '창진원 초기창업패키지', u: 'government-support.html#rnd-early', d: '창업 3년 이내 초기창업기업의 시제품 제작·마케팅·지재권 출원 등 사업화 자금(일반형·투자연계형 최대 1억 원, 딥테크 최대 1.5억 원)과 시장진입·초기 투자유치·실증검증 프로그램을 지원합니다(2026년도 기준, 최신 공고 확인).' },
        'rnd-leap':    { t: '창진원 창업도약패키지', u: 'government-support.html#rnd-leap', d: '창업 3년 초과~7년 이내 도약기 기업의 사업모델·제품 고도화 사업화 자금(최대 3억 원)과 후속투자 연계·글로벌 시장 확대 맞춤형 프로그램을 지원합니다(2026년도 기준, 최신 공고 확인).' },
        'rnd':         { t: '창업·R&D 지원사업 (디딤돌·TIPS·딥테크 팁스)', u: 'government-support.html#rnd-f', d: '창업 초기 기술기업의 연구개발비를 지원하는 디딤돌 R&D·TIPS·딥테크 팁스 등 창업·R&D 대표 사업을 비교했습니다(공고·한도 최신 확인).' },
        'hope':        { t: '소진공 희망리턴패키지', u: 'government-support.html#sb27-26', d: '폐업·재창업·재도전 소상공인의 재기·전환을 돕는 소진공 사업입니다(2027년 3,153억 원 · 10만 건 내외, 1~2월 공고·신청 예정). 2027 소상공인 지원사업 통합공고 기준, 세부 조건은 개별 공고 확인.' },
        'agri':        { t: '농산물 수출 지원', u: 'global-expansion.html#agri', d: '농식품 수출 지원사업과 기관을 정리했습니다.' },
        'ksure-agri':  { t: '농수산물 패키지 보험', u: 'trade-insurance.html#ksure-agri', d: '농수산물 수출에 특화된 단기수출보험입니다. 대금미회수·수입국 검역·무역클레임비용 위험을 보험증권 하나로 보장합니다.' },
        // 2026-11-26 작가님: 농식품기업에 aT 지원제도(수출보험료 지원 포함) 소개. 비율·대상 종목은 무보 보험료지원 게시판 2026년 aT 안내(i-671, ntt_sn=290)로 확인
        'at-ins':      { t: 'aT 농식품글로벌성장패키지(수출보험료 지원)', u: 'trade-insurance.html#support-at', d: 'aT 패키지 지원업체로 선정되어 약정한 농식품 수출 중소·중견기업에 단기수출보험(농수산물패키지 등)·환변동보험·수출신용보증 보험료(보증료)를 국고로 지원합니다(중소 90%·중견 80%, 무보 2026년 안내 기준). 모집 시기·한도는 공고 확인.' },
        // 2026-12-10 작가님: 농수산식품 선택 시 수산무역협회 보험료 지원도 추천. 내용은 무보 보험료지원 게시판 2026년 공고(i-671, ntt_sn=237)
        'kfta-ins':    { t: '한국수산무역협회 수출보험 지원사업', u: 'trade-insurance.html#support-kfta', d: '수산물 수출입 중소·중견기업의 단기수출보험·환변동보험·수출신용보증 보험료(보증료)를 지원합니다(2026년 공고: 종목별 90~100%, 업체당 7천만 원, 예산 소진 시 마감). 2027년 공고 확인.' },
        // 2026-12-10 작가님: 농수산식품 선택 시 aT 농식품글로벌성장패키지(패키지 안내)와 옵션형 환변동보험도 추천. 내용은 무역보험 페이지 기존 안내 그대로
        'at-pkg':      { t: 'aT 농식품글로벌성장패키지', u: 'trade-insurance.html#ksure-agri-at', d: '농식품 수출 중소·중견기업이 배정 한도 안에서 23개 수출지원 메뉴(수출보험 포함)를 골라 쓰는 aT 바우처형 사업입니다(국고 중소 90%·중견 80%). KOTRA·중진공 수출바우처와 중복 지원이 안 되니 비교해 고르세요. 모집 시기·한도는 공고 확인.' },
        'fx-option':   { t: '옵션형 환변동보험', u: 'trade-insurance.html#fx-option', d: '환율이 떨어지면 보상받고, 올라도 이익금을 내지 않는 환변동보험(부분보장·완전보장 옵션형)입니다. aT·한국수산무역협회 보험료 지원 종목에 들어 있어 보험료 부담을 덜 수 있습니다(공고 확인).' },
        'at':          { t: 'aT 농식품 수출자금', u: 'policy-finance.html?org=at', d: '농식품 수출업체용 운영·시설 자금입니다.' },
        'at-ops':      { t: 'aT 농식품 글로벌육성지원자금(운영자금)', u: 'policy-finance.html?org=at#at-ops', d: '농식품 수출용 원료·부자재 구입·저장·가공 운영자금. 고정금리 2.5%(농업경영체)·3.0%(일반) 또는 변동, 업체당 200억 원 이내(1년).' },
        'at-facility': { t: 'aT 농식품 글로벌육성지원자금(시설자금)', u: 'policy-finance.html?org=at#at-facility', d: '농식품 저장·가공·부대시설·물류장비 현대화 시설자금. 고정금리 2.0%(농업경영체)·3.0%(일반) 또는 변동, 30억 원 이내(10년·거치 3년).' },
        // '먼저 찾아볼 정보 사이트'(결과 맨 앞, 2026-11-24). 사이트에 이미 걸려 있는 주소만 쓴다.
        'kotra-ai':    { t: 'KOTRA AI수출정보 서비스', u: 'https://www.kotra.or.kr/mutugpt/export-assistant/main', ext: true, d: 'KOTRA의 AI수출정보 서비스에서 우리 품목의 수출 정보를 먼저 살펴보세요.' },
        'kati':        { t: 'AI 농산물 수출정보(KATI)', u: 'https://chati.kati.net/ChatWelcomeWrapperV2?chatbotCode=437751d0-09f4-4b6a-80ef-8cf150b285c6', ext: true, d: 'aT KATI의 AI 농산물 수출정보에서 농식품 수출 정보를 찾아보세요.' },
        'kocei':       { t: '화장품수출가이드북', u: 'https://www.kcii.re.kr/kocei/', ext: true, d: '대한화장품산업연구원의 화장품 수출 가이드북 사이트에서 수출 정보를 확인하세요.' },
        'kcii':        { t: '대한화장품산업연구원', u: 'https://www.kcii.re.kr/', ext: true, d: '대한화장품산업연구원 사이트로 연결됩니다.' },
        // 목표 시장(Q5)에서 지역(6개 동일)이나 '아직 미정'을 고르면 '먼저 찾아볼 정보 사이트'에 함께 보인다(2026-11-30 작가님)
        // 트라이빅 주소 끝 #search/… 는 빼도 사이트가 알아서 붙여 연다(작가님 확인)
        'tribig-mkt':  { t: '트라이빅 유망시장 찾기 (KOTRA)', u: 'https://www.kotra.or.kr/bigdata/bhrcMarket', ext: true, d: 'KOTRA 트라이빅에서 우리 품목의 유망 수출시장을 찾아보세요.' },
        'tribig-nation':{ t: '트라이빅 국가별 시장정보 (KOTRA)', u: 'https://www.kotra.or.kr/bigdata/marketAnalysis', ext: true, d: 'KOTRA 트라이빅에서 국가별 시장정보를 한눈에 확인하세요.' },
        'dream-nation':{ t: '해외경제정보드림 국가별 정보 (KOTRA)', u: 'https://dream.kotra.or.kr/kotranews/cms/com/index.do?MENU_ID=220', ext: true, d: 'KOTRA 해외경제정보드림에서 목표 국가의 시장·경제 정보를 확인하세요.' },
        'cosmetic':    { t: '화장품 수출 지원', u: 'global-expansion.html#cosmetic', d: '화장품 수출 규제·지원 기관을 정리했습니다.' },
        'ksure-service': { t: '무역보험공사 서비스수출보험(서비스종합보험·일시결제방식)', u: 'trade-insurance.html#ksure-service', d: '문화콘텐츠·SW·디자인·컨설팅·운송·관광 등 서비스 수출 대금 미회수에 대비하는 한국무역보험공사 보험입니다(결제기간 180일 이하, 부보율 중소 100%·중견 97.5%·대기업 95%).' },
        // 신용보증기금 상품별(2026-11-23)
        'kodit':       { t: '신용보증기금 보증', u: 'policy-finance.html?org=kodit#kodit-grow', d: '성장단계별 보증 중 수출중소기업 종합지원(희망·진입·확장·주력·스타 단계) 등 수출 우대 보증이 있습니다. 단계 기준·한도는 신보 공고를 확인하세요.' },
        'kodit-export':{ t: '신보 수출중소기업 종합지원보증', u: 'policy-finance.html?org=kodit#kodit-grow', d: '수출 역량 단계별(희망·진입·확장·주력·스타) 모든 수출 중소기업 우대 보증입니다. 세부 한도·요건은 신보 공고를 확인하세요.' },
        'kodit-startup':{ t: '신보 창업기업 대상 보증(창업단계 프로그램)', u: 'policy-finance.html?org=kodit#kodit-start', d: '예비창업(창업 전 6개월 이내)·창업 7년 이내(신산업은 10년) 기업 대상 지역성장형·고용확산형·전문·기술형 창업보증입니다(운전 최대 30억 원, 보증비율 90~100%, 보증료 0.2~0.7%p 차감).' },
        'kodit-youth': { t: '신보 청년희망드림보증', u: 'policy-finance.html?org=kodit#kodit-start', d: '창업 7년 이내·대표자 만 17~39세 청년창업기업 우대 보증(한도 3억 원, 보증비율 95%, 보증료 연 0.3% 고정, 신보 공고 확인).' },
        'kodit-senior':{ t: '신보 신중년행복드림보증', u: 'policy-finance.html?org=kodit#kodit-start', d: '창업 7년 이내·대표자 만 49세 이상 중장년 기업(제조업·유망창업 등) 대상 우대 보증(한도 3억 원, 보증비율 95%, 보증료 0.3%p 차감, 신보 공고 확인).' },
        'kodit-mature':{ t: '신보 성숙단계 지속성장 지원보증', u: 'policy-finance.html?org=kodit#kodit-mature', d: '성장 궤도에 오른 기업의 중견기업 도약·안정 고용을 지원하는 유동화회사보증·혁신리딩기업·고용의 질 우수기업 보증입니다.' },
        'kodit-retry': { t: '신보 재도전·재창업 지원보증', u: 'policy-finance.html?org=kodit#kodit-retry', d: '실패기업의 재도전지원 프로그램(회생지원·재기지원·법적 변제의무 종결, 보증비율 80~100%), 재창업지원 프로그램(다중채무·신복위 공동보증), 재창업지원특례보증(성실상환자) 3종 체계를 정리했습니다.' },
        'kodit-revive':{ t: '신보 경영애로기업 재도약 지원 (밸류업·빌드업 프로그램)', u: 'policy-finance.html?org=kodit#kodit-revive', d: '복합적 위기(밸류업)나 일시적 경영애로(빌드업)를 겪는 수출·제조·혁신·녹색성장 중소기업에 최대 50억 원 신규보증, 감액 없는 만기연장 등 보증 재조정과 컨설팅을 지원합니다.' },
        'kodit-service':{ t: '신보 유망서비스·신한류 해외진출 지원보증', u: 'policy-finance.html?org=kodit#kodit-grow', d: '유망·특화 서비스기업 보증 및 문화콘텐츠 해외진출(신한류) 지원 보증입니다.' },
        'kodit-esg':   { t: '신보 소부장·스마트공장 특화보증', u: 'policy-finance.html?org=kodit#kodit-grow', d: '소재·부품·장비 경쟁력 강화 보증, 스마트공장 특화지원 및 신성장동력산업 보증입니다.' },
        'kodit-mainbiz':{ t: '신보 경영혁신형(메인비즈) 우대보증', u: 'policy-finance.html?org=kodit#kodit-grow', d: '메인비즈 인증 기업 보증료율 0.1~0.2%p 차감·보증비율 85~90% 우대 및 매출채권보험 할인입니다.' },
        // 후순위 '더 찾아볼 곳' 및 기보·지역신보·무역협회·무보 다이렉트
        'kibo':        { t: '기술보증기금 수출기업보증', u: 'policy-finance.html?org=kibo#kibo-export', d: '수출예상·실적·주력·선정 기술혁신선도형기업 대상 보증비율 90~95%·보증료 0.2~0.4%p 감면 및 심사 완화 우대 보증입니다.' },
        'kibo-rnd':    { t: '기술보증기금 R&D보증', u: 'policy-finance.html?org=kibo#kibo-rnd', d: '아이디어·개발 단계(연구개발·디자인·시제품 등 개발완성자금)부터 사업화 단계(개발 종료 후 3년 이내 운전·시설자금)까지 전주기 R&D 금융을 지원하는 보증입니다.' },
        'kibo-retry':  { t: '기술보증기금 재기지원보증 (재도전·재창업·채무조정완료)', u: 'policy-finance.html?org=kibo#kibo-retry', d: '기술력을 갖춘 실패 경영자(기보 단독채무자)의 재도전 재기지원보증(최대 75~90% 채무조정+신규보증), 다중채무 실패기업인의 재창업 재기지원보증(신복위 협업), 채무조정완료자 보증 등 3종 재기지원 체계를 정리했습니다(기술평가료 무료).' },
        'kibo-pre':    { t: '기술보증기금 예비창업자 사전보증', u: 'policy-finance.html?org=kibo#kibo-pre', d: '교수·연구원·기술사·대중견기업 기술경력자 등 예비창업자를 창업 전에 기술평가해 보증 가능금액(등급별 3억·7억·10억 원)을 미리 정하고, 창업 후 100% 전액보증·보증료 0.4%p 감면으로 지원합니다.' },
        'kibo-youth':  { t: '기술보증기금 청년창업기업 우대 프로그램', u: 'policy-finance.html?org=kibo#kibo-youth', d: '창업 후 5년 이내·경영주 만 17~39세 이하 기술창업기업에 보증금액 3억 원 이내, 보증료 연 0.3% 고정, 보증비율 95%(창업 1년 이내 또는 1억 원 이하 100% 가능)로 지원합니다.' },
        'kibo-social': { t: '기술보증기금 소셜벤처 임팩트 보증', u: 'policy-finance.html?org=kibo#kibo-social', d: '소셜벤처 판별기준(사회성·혁신성장성 각 70점 이상)을 충족한 기업에 보증비율 100%, 보증료 0.5%p 감면으로 지원하는 기보 우대 보증입니다.' },
        'kibo-green':  { t: '기술보증기금 녹색 보증 (탄소가치평가·택소노미평가보증)', u: 'policy-finance.html?org=kibo#kibo-green', d: '온실가스 감축 성과·잠재력을 화폐가치로 평가하는 탄소가치평가보증과 한국형 녹색분류체계(K-택소노미) 적합 기업용 택소노미평가보증입니다. 정책자금 페이지 상단 기보 ESG 자가진단과 함께 검토하세요.' },
        'kibo-content':{ t: '기술보증기금 문화콘텐츠산업 보증', u: 'policy-finance.html?org=kibo#kibo-content', d: '문화콘텐츠 제작사의 기획·개발 단계(고부가서비스프로젝트보증 등)부터 제작·사업화까지 프로젝트 전 과정을 연계 지원하는 기보 보증입니다.' },
        'kibo-ip':     { t: '기술보증기금 지식재산(IP) 평가·인수보증', u: 'policy-finance.html?org=kibo#kibo-ip', d: '특허·실용신안·디자인·상표·저작권 등 지식재산 가치를 평가해 보증(보증비율 90~95%·보증료 0.3~0.5%p 감면)하거나 IP 인수·사업화 자금을 전단계 지원하는 보증입니다.' },
        'kibo-smart':  { t: '기술보증기금 스마트제조서비스보증', u: 'policy-finance.html?org=kibo#kibo-smart', d: '스마트공장 보급사업 참여·구축확인 도입기업 및 공급기업을 대상으로 보증비율 90~100%, 보증료 0.3~0.5%p 감면(또는 고정 0.5~0.7%)을 지원하는 보증입니다.' },
        'kibo-custom': { t: '기술보증기금 맞춤형 창업성장 프로그램', u: 'policy-finance.html?org=kibo#kibo-custom', d: '창업 7년 이내 지식문화창업·이공계챌린저·기술경력/뿌리창업(만 40~59세·동업계 10년 이상 제조업 경력) 등 맞춤형 기술창업 보증입니다.' },
        'kibo-star':   { t: '기술보증기금 Kibo-Star 밸리 보증', u: 'policy-finance.html?org=kibo#kibo-star', d: '벤처·이노비즈·혁신성장·초광역권 선도기업 등 우수기술기업을 성장단계별(Level 1~3) 사전한도로 집중 육성하는 보증입니다.' },
        'kibo-invest': { t: '기술보증기금 보증연계투자·투자연계보증', u: 'policy-finance.html?org=kibo#kibo-invest', d: '기보가 보증과 연계해 직접 투자하는 보증연계투자(설립 5년 이내 등)와 엔젤·VC 투자유치 기술기업의 스케일업을 돕는 투자연계보증입니다.' },
        'kibo-oneclick':{ t: '기술보증기금 원클릭보증 (비대면)', u: 'policy-finance.html?org=kibo#kibo-oneclick', d: '신보·지역신보 보증잔액이 없는 기업이 영업점 방문 없이 온라인으로 보증결과를 예측·신청하는 운전자금 보증입니다(건별 최대 1억·기업당 최대 3억 원, 보증료 0.3%p 감면).' },
        'kibo-factoring':{ t: '기술보증기금 중소기업 매출채권 팩토링 (국내 매출채권)', u: 'policy-finance.html?org=kibo#kibo-factoring', d: '우수기술 중소기업의 국내 매출채권을 기보가 상환청구권 없이 매입해 조기 현금화하는 단기금융상품입니다(수출채권 유동화는 무보 선적후 보증과 구분).' },
        'seoul-shinbo':{ t: '지역신용보증재단 보증 (전국 17개 재단)', u: 'policy-finance.html?org=seoul#shinbo-all', d: '전국 17개 시·도 지역신용보증재단별 주요 보증상품(일반보증·지자체 협약보증·특례보증·이차보전)과 비대면 신청(보증드림)을 한곳에 정리했습니다.' },
        'regional-agency': { t: '전국 시·도별 경제진흥원 안내 (17개 시·도)', u: 'regional-agency.html', d: '서울·경기·광역시·도·특별자치도별 대표 경제·기업진흥 기관의 공식 사이트, 주요 사업 및 수출지원 프로그램을 한눈에 정리했습니다. 지자체 사업은 본사·공장·사업장 소재지 기준이 적용되므로 신청 전 공고문을 확인하세요.' },
        'kita-fund':   { t: '무역협회 무역진흥자금', u: 'policy-finance.html?org=kita#kita-fund', d: '회비를 완납한 무역협회 회원사(전년도 수출실적 2천만 달러 이하) 대상 수출마케팅·수출이행 자금(최고 3억 원, 연 2.5~3.0% 고정금리 · 회비 납부기간별 차등).' },
        'ksure-direct':{ t: '무보 수출신용보증(다이렉트-선적전)', u: 'policy-finance.html?org=ksure#ksure-direct', d: '매출 1억~100억 원·직수출 1만~200만 달러 미만(1만 달러 미만 시 간접수출 인정) 수출초보 중소기업용 비대면 100% 보증(한도 5천만~1억 원).' },
        'trade-sure':  { t: '무역보험공사 TRADE-SURE 컨설팅(무료)', u: 'https://ksure.or.kr/rh-kr/cntnts/i-287/web.do', ext: true, d: '연간 수출실적 US$1천만 미만 수출(예정) 중소기업에 무역·법무·회계·관세 등 1:1 맞춤형 무료 컨설팅을 기업당 총 6회 제공합니다. 신청 절차는 무보 안내를 확인하세요.' },
        // 한국은행 무역금융(2026-11-26 작가님: 모든 수출기업에 기업은행보다 앞에서 추천, 로컬 수출기업에는 내국신용장·구매확인서 안내)
        'bok-tf':      { t: '한국은행 무역금융(시중은행 창구)', u: 'policy-finance.html?org=bok#bok-overview', d: '수출신용장·수출계약서·수출실적을 근거로 시중은행이 원자재 구매·생산·완제품 구매 자금을 저금리로 지원하는 선적 전 금융입니다. 2026.7.23 한국은행 개편으로 단계적 축소·폐지 예정(언론 보도 기준)이니 신규 지원 여부는 거래 은행에서 꼭 확인하세요.' },
        'bok-local':   { t: '무역금융 · 내국신용장(Local L/C)과 구매확인서', u: 'policy-finance.html?org=bok#bok-local', d: '국내 수출기업에 수출용 물품을 납품(간접수출)할 때 쓰는 내국신용장(은행 지급보증 있음)과 구매확인서(지급보증 없음)의 차이, 부가세 영세율·간접수출 실적 인정, 내국신용장 필수 기한 규정을 정리했습니다.' },
        'utradehub':   { t: 'KTNET uTradeHub (구매확인서·간접수출실적증명 발급)', u: 'https://www.utradehub.or.kr', ext: true, d: '한국무역정보통신(KTNET) 국가전자무역 플랫폼입니다. 국내 수출기업 납품(간접수출) 시 구매확인서·내국신용장 전자 발급, 부가세 영세율 적용 및 간접수출실적증명서 발급을 처리합니다.' },
        'kita-perf':   { t: '한국무역협회 수출입실적증명서 발급', u: 'https://membership.kita.net/cert/oncert/expImpResCertRequest.do', ext: true, d: '대외무역관리규정에 따라 직수출·용역/전자적무체물 등 수출입실적증명서를 온라인으로 발급받는 한국무역협회 멤버십서비스 경로입니다(정부 수출지원사업·무역진흥자금 신청 제출용).' },
        // IBK기업은행 기업대출(2026-11-23)
        'ibk-export':  { t: 'IBK기업은행 무역금융·관세피해 지원대출', u: 'policy-finance.html?org=ibk#ibk-export', d: '외화획득 단계별 무역금융, 통상환경 변화 대응 IBK관세피해기업 지원대출, 철강산업 수출공급 활성화 지원대출(무보 보증 연계) 등 수출기업 전용 대출입니다.' },
        'ibk-youth':   { t: 'IBK기업은행 IBK유망청년창업대출', u: 'policy-finance.html?org=ibk#ibk-innov', d: '신용보증기금·기술보증기금과 업무협약으로 유망 청년창업기업에 운전자금을 지원하는 전용 상품입니다(고정·변동·혼합).' },
        'ibk-startup': { t: 'IBK기업은행 창업·스타트업 대출(혁신창업·스텝업·스타트업)', u: 'policy-finance.html?org=ibk#ibk-innov', d: '신보·기보 보증서 협약 창업전용 대출(IBK혁신창업대출·IBK스텝업대출·IBK스타트업대출)입니다.' },
        'ibk-venture': { t: 'IBK기업은행 벤처·첨단혁신 대출', u: 'policy-finance.html?org=ibk#ibk-innov', d: 'IBK벤처기업대출·벤처투자매칭대출·첨단혁신 성장유망기업대출·AI 대전환 도약대출(운전·시설자금, 영업점)입니다.' },
        'ibk-esg':     { t: 'IBK기업은행 ESG경영 성공지원 시설자금 대출', u: 'policy-finance.html?org=ibk#ibk-innov', d: '환경(E)·사회(S)·지배구조(G) 우수 중소기업의 운전·시설자금을 지원하는 대출입니다(고정·변동·혼합).' },
        'ibk-smallbiz':{ t: 'IBK기업은행 소상공인 대출(가치성장·경영안정·희망Dream·골목상권)', u: 'policy-finance.html?org=ibk#ibk-smallbiz', d: '수출혁신·기술 소상공인 가치성장대출, 경영안정대출, 희망Dream대출, 골목상권 활성화 보증부대출(영업점)입니다.' },
        'ksight':      { t: 'K-SIGHT·트라이빅 바이어 검색', u: 'global-expansion.html#b-search', d: '무보 K-SIGHT와 KOTRA 트라이빅으로 해외 바이어 정보를 찾아봅니다.' },
        // 협력사(2026-12-02 작가님): '더 찾아볼 곳' 맨 아래에만, 문구는 협력사 화면(showcase.html) 카드 소개 그대로
        'p-tradeit':   { t: '(주)트레이드잇 (협력사)', u: 'showcase.html?tab=partner#partner-tradeit', d: '무역 데이터를 활용해 국내 기업의 제품을 수입할 가능성이 높은 해외 바이어를 찾고, 구매 담당자 접촉부터 문의·견적 후속 대응까지 함께하는 디지털 무역상사입니다.' },
        'p-globalep':  { t: '글로벌이피 (협력사)', u: 'showcase.html?tab=partner#partner-globalep', d: '글로벌 이커머스 실무 경험과 AI 기술을 결합해 B2C·B2B 플랫폼 입점·운영 지원, Accio Work 도입, 바이어 발굴 연계를 돕습니다.' },
        'b-data':      { t: '무역데이터로 바이어 찾기(Trade Map·트레이드잇)', u: 'global-expansion.html#b-data', d: '실제 수입 실적·수입국 통계로 바이어와 시장을 찾습니다.' },
        'b-b2b':       { t: '온라인 B2B 플랫폼', u: 'global-expansion.html#b-b2b', d: '해외 바이어를 만나는 온라인 B2B 플랫폼을 모았습니다.' },
        'buykorea':    { t: 'KOTRA 바이코리아', u: 'global-expansion.html#k-buykorea', d: '전 세계 바이어와 한국 수출업체를 연결하는 글로벌 B2B e-커머스 플랫폼입니다. 상품 해외홍보, 바이어 구매정보(인콰이어리) 검색·등록, 거래대금 온라인 결제, 국제 배송(EMS·DHL)까지 지원합니다.' },
        // 낮은 순위(후순위) B2B·B2C·소상공인·소기업·중소기업 수출 플랫폼·정보 포털(2026-11-24)
        'gobizkorea':  { t: '중진공 고비즈코리아 (영문 상품페이지·홍보 동영상 제작)', u: 'https://kr.gobizkorea.com', ext: true, d: '중진공 온라인 수출 플랫폼으로 영문 상품페이지·홍보 동영상 콘텐츠 제작, 해외 바이어 거래알선(BMS)·수출계약대응지원, 글로벌쇼핑몰 판매지원 및 온라인 수출 공동물류·물류할인을 지원합니다.' },
        'buykorea-portal': { t: '바이코리아 (www.buykorea.org)', u: 'https://www.buykorea.org', ext: true, d: '전 세계 바이어와 한국 수출업체를 연결하는 글로벌 B2B e-커머스 플랫폼입니다. 상품 해외홍보, 바이어 구매정보(인콰이어리) 검색 및 등록, 거래대금 온라인 결제, 국제 배송(EMS, DHL)까지 수출 거래 전 단계를 지원합니다.' },
        'tribig':      { t: '트라이빅 (www.kotra.or.kr/bigdata)', u: 'https://www.kotra.or.kr/bigdata', ext: true, d: '1.3억 건의 수출통계와 600만 해외기업 DB를 바탕으로 AI가 품목별 유망 시장과 잠재 파트너 리스트를 추천하고, 무역투자통계와 국가별 시장정보를 시각화된 자료로 제공합니다.' },
        'kotra-dream': { t: '해외경제정보Dream (dream.kotra.or.kr)', u: 'https://dream.kotra.or.kr/', ext: true, d: '각 부처와 기관에 흩어져 있는 해외 진출 정보를 시장별·단계별로 통합 제공하는 범정부 플랫폼입니다.' },
        'kita-portal': { t: '한국무역협회 무역정보포털 (www.kita.net)', u: 'https://www.kita.net', ext: true, d: '무역 통계, 수출 실무 가이드, 관련 법령 및 해외 인증 정보를 종합적으로 확인할 수 있습니다.' },
        'voucher-portal': { t: '수출바우처 포털 (www.exportvoucher.com)', u: 'https://www.exportvoucher.com', ext: true, d: '해외 진출 및 마케팅에 필요한 서비스를 지원하는 수출바우처 사업과 해외지사화 사업 등을 신청할 수 있습니다.' },
        'k-exhib':     { t: 'KOTRA 해외전시회', u: 'global-expansion.html#k-exhib', d: '해외전시회 참가 지원 사이트로 연결합니다. 모집 일정은 공고를 확인하세요.' },
        'akei':        { t: '한국전시산업진흥원', u: 'global-expansion.html#exhibit', d: '국내외 전시회 정보를 찾아봅니다.' },
        'b-potential': { t: 'KOTRA 잠재바이어 발굴', u: 'global-expansion.html#b-potential', d: 'KOTRA 해외무역관이 잠재 바이어를 대신 찾아 주는 유료 대행 서비스입니다.' },
        'k-bts':       { t: 'KOTRA 바이어 트래킹', u: 'global-expansion.html#k-bts', d: 'KOTRA로 알게 된 바이어와의 교신을 무역관이 대신 도와줍니다(KOTRA 기업 회원 대상).' },
        'k-aitc':      { t: 'KOTRA AI무역지원센터 (AITC · 무료 콘텐츠 제작)', u: 'global-expansion.html#k-aitc', d: '전국 20개 도시에서 무료로 운영하는 KOTRA 센터입니다. AI 활용 수출상품 콘텐츠 제작, 상품사진 촬영·보정, 상세설명 작성, 바이코리아 상품 등록, 수출 컨설팅과 공간 이용을 무료 지원합니다.' },
        'c-more':      { t: 'KOTRA 파워셀러 육성 · B2C 역직구 기관 추가 지원', u: 'global-expansion.html#c-more', d: 'KOTRA 이베이·쇼피 파워셀러 육성, 중국 역직구(콰징) 물류지원과 중진공·aT·지자체·민간의 해외 온라인몰 판매 지원을 모았습니다. 사업 내용은 해마다 공고를 확인하세요.' },
        'ksure-group': { t: '단기수출보험(단체보험)', u: 'trade-insurance.html#ksure-group', d: '지자체·협회 등이 단체로 가입하고 보험료를 대신 내 주는 수출대금 미회수 보험입니다. 가입 여부·보상 한도는 지자체마다 다릅니다.' },
        'ins-support': { t: '무역보험 보험료 지원사업', u: 'trade-insurance.html#support', d: '보험료 지원사업 공고는 무보 홈페이지 게시판에서 확인합니다.' },
        'kon':         { t: 'K-SURE ON(온라인 무역보험)', u: 'trade-insurance.html#kon', d: '무역보험 신청과 조회를 온라인으로 합니다.' },
        'qna-f':       { t: '단기수출보험 Q&A', u: 'trade-insurance.html#qna-f', d: '보험 한도·수출 통지 등 자주 묻는 질문입니다.' },
        'import-ins':  { t: '수입보험', u: 'trade-insurance.html#import', d: '주요 자원·시설재 등을 수입하며 선급금을 먼저 낼 때(수입자용)나 수입자금을 빌릴 때(금융기관용) 대비하는 무보 보험입니다. 대상 품목이 정해져 있으니 지원물품을 확인하세요.' },
        'logi-support':{ t: '수출 물류·배송비 지원사업 (우체국 EMS·특송 할인 · 온라인 수출 바우처 · 풀필먼트)', u: 'global-expansion.html#c-support', d: '중기부·우정사업본부 우체국 EMS 이용료 지원·최대 30% 할인(DHL·한진 등 특송 15~66% 할인), 온라인 수출 바우처(풀필먼트 한도 확대), 소진공 해외 온라인 플랫폼 물류지원 등 배송비 절감 지원사업을 정리했습니다.' },
        'op-semas-logi': { t: '소진공 해외 온라인 플랫폼 물류지원 (B2C 국제특송·B2B 국제운송·국내 풀필먼트)', u: 'overseas-platform.html#types', d: '해외 온라인 플랫폼에서 주문이 발생한 소상공인에게 국내·외 배송 물류비와 풀필먼트 전 과정 처리 서비스를 지원합니다(세부 자격·모집 일정은 최신 공고 확인).' },
        'c-logi':      { t: '수출 물류·배송·통관·결제 가이드', u: 'global-expansion.html#c-logi', d: '우체국 EMS·DHL/FedEx 특송·아마존 FBA·풀필먼트 선택과 간이수출신고(관세청 유니패스)·관세·부가세·정산 실무를 정리했습니다.' },
        'rate-fx':     { t: '금리·환율 조회 (정책금융 기준금리 · 하나은행 현재환율 PC/모바일)', u: 'policy-finance.html#pfRates', d: '소진공·중진공 정책자금 기준금리, 한국·미국 기준금리, 시중은행 금리 비교와 하나은행 현재환율(PC·모바일 분리)을 한곳에서 바로 조회할 수 있습니다.' },
        'fxinfo':      { t: '환율 정보 (무보 환변동보험)', u: 'trade-insurance.html#fxinfo', d: '무보 환변동보험 홈페이지의 환율 정보로 연결합니다.' },
        'roadmap':     { t: '수출 6단계 로드맵', u: 'export-roadmap.html', d: '' },
        'roadmap-must':{ t: '수출 6단계 로드맵 · 단계별 꼭 챙길 것', u: 'export-roadmap.html#must', d: '수출 역량 진단 → 해외시장 조사 → 수출 실무 준비 → 바이어 발굴 → 거래 진행 → 대금 회수 및 사후관리의 6단계마다 놓치면 안 되는 핵심을 업무 순서대로 짧게 모은 점검표입니다. 단계 제목을 누르면 자세한 방법과 기관·도구로 이어집니다.' },
        'notices':     { t: '핫뉴스(최신 공고·수출 소식)', u: 'notices.html', d: '' },
        'ins-cases':   { t: '무역보험 활용사례', u: 'trade-insurance.html#cases', d: '' },
        'k-cases':     { t: 'KOTRA 활용사례', u: 'global-expansion.html#k-cases', d: '' }
    };

    // 단계 × 서비스 표(PRD). 2 = 단계 기본 추천(●), 1 = 애로·조건과 겹칠 때 추천(○), 0 = 이 단계 기본 추천 없음
    // 'hard' 는 자격 기준이라 0 인 단계에서는 어떤 경우에도 띄우지 않는다.
    var STAGE_MAP = {
        'k-domestic':  { s: [2, 2, 2, 2, 0, 0, 0], hard: true },
        'semas-innov': { s: [0, 0, 2, 2, 2, 2, 2], hard: true, size: 'smallbiz' },
        'trade-stats': { s: [2, 2, 1, 1, 1, 1, 1] },
        'buyer':       { s: [2, 2, 2, 1, 1, 1, 1] },
        'b2c':         { s: [1, 1, 1, 1, 0, 0, 0] },
        'cert':        { s: [1, 1, 1, 1, 1, 1, 1] },
        'voucher':     { s: [1, 2, 2, 2, 1, 1, 1] },
        'doc-builder': { s: [1, 2, 2, 2, 1, 1, 1] },
        'fraud':       { s: [1, 2, 2, 2, 1, 1, 1] },
        'ksure-dplus': { s: [0, 1, 1, 1, 0, 0, 0] },
        'ksure-plus':  { s: [0, 0, 1, 2, 2, 2, 2] },
        'credit':      { s: [0, 0, 1, 1, 2, 2, 2] },
        'policy-fund': { s: [1, 1, 1, 1, 2, 2, 2] },
        'guarantee':   { s: [0, 0, 1, 1, 2, 2, 2] },
        'fx':          { s: [0, 0, 0, 1, 2, 2, 2] },
        'k-market':    { s: [1, 1, 1, 1, 2, 2, 2] },
        'k-branch':    { s: [0, 0, 1, 1, 2, 2, 2] },
        // 수은(exim)은 문턱이 높아 '먼저 볼 곳' 자동 가점에서 제외하고 PROGRAMS 맨 끝(pri: 5)에 배치한다
        'exim':        { s: [0, 0, 0, 0, 0, 0, 0] },
        'claim':       { s: [0, 0, 1, 1, 1, 1, 1] }
    };

    // 조건에 맞는 정책금융·지원사업 전체 매칭(2026-11-23 작가님):
    // 8가지 질문 중 어느 하나의 조건이라도 해당하면 지원 가능한 금융·지원사업을 빠짐없이 추천한다.
    // pri: 1 = 최우선 추천(먼저 볼 곳 상단 가점 + 최우선 배지), 2 = 조건 직접 해당, 3 = 함께 검토할 수출금융·지원, 4 = 한국은행 무역금융(기은보다 앞)·IBK기업은행, 5 = 한국수출입은행(문턱이 높아 기은 다음 맨 마지막)
    var PROGRAMS = [
        // ── 최우선 추천 (pri: 1) ──
        { id: 'debt-collect', pri: 1, match: function (c) {
            return c.hasAny(['overdue'])
                ? "'연체된 수출대금(미수금) 회수가 필요하다'를 골라서(최우선 추천 · 무역보험 미가입 미수채권 무료 컨설팅·성공불 추심대행)" : '';
        }},
        { id: 'semas-disabled', pri: 1, match: function (c) {
            return (c.disabled && !c.nonSmallSize)
                ? c.disLabel + '이라서(최우선 추천 · 장애인기업 대상 저금리 고정금리)' : '';
        }},
        { id: 'kosmes-youth', pri: 1, match: function (c) {
            return (c.youth && c.under7 && c.sme)
                ? '청년·창업기업이라서(최우선 추천 · 연 2.5% 고정금리)' : '';
        }},
        { id: 'kita-fund', pri: 2, match: function (c) {
            return c.sme
                ? '수출 2천만 달러 이하 무역협회 회원사 대상(회비 완납 필수 · 연 2.5~3.0% 고정금리, 회비 납부기간별 차등)' : '';
        }},

        // ── 소상공인시장진흥공단 (소진공) ──
        { id: 'semas-innov', pri: 2, match: function (c) {
            return (c.smallbiz && c.st >= 2) ? '최근 1년 수출실적 1천 달러 이상 소상공인이라서' : '';
        }},
        { id: 'semas-youth', pri: 1, match: function (c) {
            if (!(c.smallbiz && c.youth)) return '';
            return c.under3
                ? '청년·초기 소상공인이라서(최우선 추천 · 한도 7천만 원, 기준금리 + 0.0%p)'
                : '청년 소상공인이라서(최우선 추천 · 한도 7천만 원, 기준금리 + 0.0%p · 업력 3년 초과 시 청년 고용 요건 확인)';
        }},
        { id: 'semas-general', pri: 2, match: function (c) {
            if (c.smallbiz) return c.mfg ? '' : '소상공인(제조업 아님)이라서'; // 제조업 소상공인은 소공인특화자금(2026-11-25 작가님)
            return '';
        }},
        { id: 'semas-retry', pri: 2, match: function (c) {
            return (c.restart && (c.smallbiz || (!c.has2('small') && !c.has2('medium') && !c.has2('mid') && !c.has2('large'))))
                ? '재도전·재창업 소상공인이라서' : '';
        }},
        { id: 'hope', pri: 2, match: function (c) {
            if (c.smallbiz && c.restart) return '재도전·재창업 소상공인이라서';
            if (c.smallbiz && c.wantsFund) return '소상공인 경영위기·재기·전환 지원 참고 대상이라서';
            return '';
        }},
        { id: 'semas-online', pri: 2, match: function (c) {
            return (c.smallbiz && c.b2c) ? 'B2C 온라인 판매 소상공인이라서' : '';
        }},
        { id: 'semas-maker', pri: 3, match: function (c) {
            return (c.smallbiz && c.mfg) ? '제조업 소상공인(상시근로자 10인 미만 소공인)이라서' : '';
        }},
        { id: 'semas-temp', pri: 3, match: function (c) {
            return (c.smallbiz && c.under7 && !c.pre && c.wantsFund && (c.rev === 0 || c.rev <= 2))
                ? '업력 7년 미만 소상공인 경영애로 자금 검토 대상이라서' : '';
        }},

        // ── 중소벤처기업진흥공단 (중진공, 소상공인 포함 중소기업) ──
        { id: 'kosmes-dom', pri: 2, match: function (c) {
            return (c.st >= 1 && c.st <= 3 && c.sme) ? '수출실적 1달러~10만 달러 미만 중소기업(소상공인 포함)이라서' : '';
        }},
        { id: 'kosmes-glb', pri: 2, match: function (c) {
            return (c.st >= 4 && c.sme) ? '수출실적 10만 달러 이상 중소기업(소상공인 포함)이라서' : '';
        }},
        { id: 'kosmes-startup', pri: 2, match: function (c) {
            if (!c.under7 || !c.sme) return '';
            var loc = c.localBiz ? ' · 비수도권 일반 대출한도 70억 확대 우대' : '';
            return c.pre ? '예비창업자(창업기반지원자금' + loc + ') 대상이라서' : '창업 7년 미만 중소기업이라서' + (loc ? '(비수도권 일반 대출한도 60억→70억 확대 우대)' : '');
        }},
        { id: 'kosmes-devtech', pri: 2, match: function (c) {
            return ((c.lab || c.venture || c.innobiz) && c.sme) ? '기술·연구소·혁신인증 보유 중소기업이라서' : '';
        }},
        { id: 'kosmes-growth', pri: 2, match: function (c) {
            if (!(c.over7 && c.sme)) return '';
            return c.localBiz
                ? '창업 7년 이상 비수도권 중소기업이라서(일반 대출한도 60억→70억 확대 우대)'
                : '창업 7년 이상 중소기업이라서';
        }},
        { id: 'kosmes-smart', pri: 2, match: function (c) {
            if (!c.sme) return '';
            if (c.smart) return (c.fundUse === 'facility' || c.fundUse === 'both')
                ? '스마트공장(시설자금) 추진 중소기업이라서(연 100억 원 이내)'
                : '스마트공장(도입·고도화) 추진 중소기업이라서';
            return c.esg ? '소부장·스마트공장·ESG 우대조건이라서' : '';
        }},
        { id: 'kosmes-restart', pri: 2, match: function (c) {
            return (c.restart && c.sme) ? '재도전·재창업 중소기업이라서' : '';
        }},
        { id: 'kosmes-trade', pri: 3, match: function (c) {
            var hit = c.issues.indexOf('trouble') >= 0 || c.issues.indexOf('fx') >= 0 || c.wantsFund;
            return (hit && c.sme && (c.mfg || c.service) && c.st >= 1)
                ? '통상조약·관세·무역환경 변화 영향 검토 대상 제조·서비스 중소기업이라서(연 2.0% 고정금리 융자·혁신지원)' : '';
        }},
        { id: 'kosmes-urgent', pri: 3, match: function (c) {
            var hasTrouble = c.issues.indexOf('trouble') >= 0;
            if (!(c.sme && c.st >= 1 && (hasTrouble || c.issues.indexOf('fx') >= 0 || c.wantsFund))) return '';
            return hasTrouble
                ? '경영애로(매출 급감·관세·환율 피해·거래처 도산 등) 긴급경영안정자금 검토 대상이라서'
                : '환율 피해·일시적 경영애로 긴급자금 검토 대상이라서';
        }},

        // ── 기업 금융 우대조건 종합 매칭 ──
        { id: 'pref-local', pri: 2, match: function (c) {
            if (!c.localBiz) return '';
            var regTxt = (c.region && c.region.nonCapital) ? (c.region.label + ' 소재 비수도권 기업이라서') : '비수도권·지방 소재 기업이라서';
            return regTxt + '(중진공 한도 70억 확대 · 신보·기보 지역우대 · 혁신바우처 보조율 우대 · TIPS 선투자 1억 완화 · 레전드 50+ 등)';
        }},
        { id: 'pref-youth', pri: 2, match: function (c) {
            return c.youth ? "우대 조건('청년기업')을 골라서" : '';
        }},
        { id: 'pref-lab', pri: 2, match: function (c) {
            return c.lab ? "우대 조건('기업부설연구소·전담부서')을 골라서" : '';
        }},
        { id: 'pref-mfg', pri: 2, match: function (c) {
            return c.mfg ? "우대 조건('제조업')을 골라서" : '';
        }},
        { id: 'innovation-voucher', pri: 2, match: function (c) {
            if (!c.mfg || !c.sme) return '';
            var locNote = c.localBiz ? ' · 비수도권·인구감소지역 보조율 추가 우대' : '';
            if (c.hasAny(['promo'])) {
                return "제조업 중소기업 + '해외 마케팅·영문 홍보물이 없다'를 골라서(중진공 중소기업 혁신바우처 마케팅·홍보 분야 지원 · 최대 5,000만 원" + locNote + ')';
            }
            if (c.has2('medium') || c.rev === 5) {
                return '제조업 중소기업이라서(일반바우처는 평균 매출 140억 이하 소기업, 중대재해예방·탄소중립 바우처는 140억 초과~1,800억 원 이하 중소기업까지 신청 가능 · 최대 5,000만 원' + locNote + ')';
            }
            if (c.localBiz) {
                return '제조업 중소기업(비수도권·지방소재)이라서(컨설팅·기술지원·마케팅 바우처 최대 5,000만 원 · 비수도권·인구감소지역 보조율 추가 우대 적용 가능)';
            }
            return '제조업 중소기업이라서(일반바우처 평균 매출 140억 이하 소기업 · 탄소·중대재해 바우처 1,800억 이하 중소기업 · 최대 5,000만 원)';
        }},
        { id: 'pref-cond', pri: 2, match: function (c) {
            return c.pref.length ? "우대 조건('" + c.prefLabels + "')을 골라서" : '';
        }},

        // ── 핵심 기업인증 · ISO 인증 (2026-11-26 작가님) ──
        { id: 'biz-cert', pri: 2, match: function (c) {
            var taxNote = c.localBiz ? ' · 지방 소재 이노비즈·메인비즈 세무조사 3년 유예' : '';
            if (c.mfg && c.smeOrMid) return '제조업 기업이라서(벤처·이노비즈·메인비즈 3대 기업인증 및 기업부설연구소 추천' + taxNote + ')';
            if (c.procCert && c.smeOrMid) return '혁신·녹색·우수조달제품 기업이라서(벤처·이노비즈·기업부설연구소 등 기술인증 연계로 공공조달 가점 확대 추천' + taxNote + ')';
            return '';
        }},
        { id: 'iso-cert', pri: 2, match: function (c) {
            if (c.mfg && c.procCert) return '제조업 · 혁신·녹색·우수조달제품 기업이라서(ISO 9001 품질·ISO 14001 환경 등 인증으로 조달 평가 가점 및 정부 지원사업 연계 추천)';
            if (c.mfg) return '제조업 기업이라서(ISO 품질·환경·안전 등 경영시스템 인증 및 정부 지원사업 연계 추천)';
            if (c.procGreen) return '녹색제품 기업이라서(ISO 14001 환경경영시스템 등 인증 취득 및 정부 지원사업 연계 추천)';
            if (c.procCert) return '혁신·우수조달제품 기업이라서(ISO 9001 품질경영 등 경영시스템 인증으로 공공조달 가점 및 정부 지원사업 연계 추천)';
            return '';
        }},
        { id: 'biz-cert-mainbiz', pri: 2, match: function (c) {
            if (c.mfg || !c.sme) return '';
            var taxNote = c.localBiz ? ' · 지방 소재 정기 세무조사 3년 유예(수도권 2년)' : '';
            if (c.mainbiz) return '비제조업 중소기업(메인비즈 보유 · 연장 및 우대 혜택 확인' + taxNote + ')이라서';
            return c.under3
                ? '비제조업 중소기업이라서(경영혁신형 메인비즈 인증 추천 · 업력 3년 이상 취득 가능' + taxNote + ')'
                : '비제조업 중소기업이라서(경영혁신형 메인비즈 인증 추천' + taxNote + ')';
        }},

        // ── 공공조달 우대지원 · 여성기업 글로벌 액셀러레이팅 (2026-11-26 작가님) ──
        { id: 'women-accel', pri: 2, match: function (c) {
            return (c.women && !c.over7)
                ? '여성기업(창업 7년 미만)이라서(수출 교육·컨설팅·사업화 지원금 최대 1,000만 원 또는 해외 전시회 지원)' : '';
        }},
        { id: 'pp-women', pri: 2, match: function (c) {
            return c.women
                ? '여성기업이라서(공공조달 5,000만 원 이하 수의계약 · 의무구매 5%/3% · 신인도 가점)' : '';
        }},
        { id: 'pp-disabled', pri: 2, match: function (c) {
            return c.disabled
                ? c.disLabel + '이라서(장애인기업 공공조달 5,000만 원 이하 수의계약 · 우선구매 · 신인도 가점)' : '';
        }},
        { id: 'pp-social', pri: 2, match: function (c) {
            return c.social
                ? c.socLabel + '이라서(사회적기업 공공조달 5,000만 원 이하 수의계약 · 우선구매 권장 · 사회적 가치 가점)' : '';
        }},
        { id: 'pp-youth', pri: 2, match: function (c) {
            if (!c.youth) return '';
            return c.over7
                ? '청년기업이라서(공공조달 청년창업 특례는 창업 7년 이내 대상 · 세부 요건 확인)'
                : '청년기업이라서(공공조달 5,000만 원 이하 수의계약 특례 · 벤처나라 연계)';
        }},
        { id: 'pp-venture', pri: 2, match: function (c) {
            return c.venture
                ? '벤처기업이라서(조달청 공공조달 벤처나라 전용 쇼핑몰 등록 및 초기 판로 확보 추천)' : '';
        }},
        { id: 'pp-innov', pri: 2, match: function (c) {
            return c.procInnov
                ? '혁신제품 해당 기업이라서(공공조달 3년 금액 제한 없는 수의계약 · 조달청 혁신제품 시범구매 추천)' : '';
        }},
        { id: 'pp-green', pri: 2, match: function (c) {
            return c.procGreen
                ? '녹색제품(환경표지·GR·저탄소인증) 해당 기업이라서(공공기관 의무구매 · 조달 입찰 가점 · 수의계약 우대)' : '';
        }},
        { id: 'pp-excellent', pri: 2, match: function (c) {
            return c.procExcl
                ? '우수조달물품 해당 기업이라서(나라장터 종합쇼핑몰 제3자 단가계약 직행 · 기술개발제품 15% 의무구매)' : '';
        }},
        { id: 'pp-small', pri: 2, match: function (c) {
            if (c.smallbiz && c.mfg) return '소공인(제조업 소상공인)이라서(공공조달 2,000만 원 초과~1억 원 이하 소기업·소상공인 우선조달 수의계약 우대)';
            if (c.smallbiz) return '소상공인이라서(공공조달 2,000만 원 초과~1억 원 이하 소기업·소상공인 우선조달 수의계약 우대)';
            if (c.has2('small')) return '소기업이라서(공공조달 2,000만 원 초과~1억 원 이하 소기업·소상공인 우선조달 수의계약 우대)';
            return '';
        }},
        { id: 'pp-sme-mfg', pri: 2, match: function (c) {
            return (c.sme && c.mfg)
                ? '중소 제조기업이라서(공공조달 중소기업자 간 경쟁제품 · 직접생산확인증명서 기반 입찰 참여 추천)' : '';
        }},

        // ── 한국농수산식품유통공사 (aT) ──
        { id: 'at-ops', pri: 2, match: function (c) {
            return c.agri ? '농수산식품 수출(예정)기업이라서' : '';
        }},
        { id: 'at-facility', pri: 2, match: function (c) {
            return c.agri ? '농수산식품 수출(예정)기업이라서' : '';
        }},
        { id: 'at-ins', pri: 2, match: function (c) {
            // 중소·중견기업 대상 제도
            return (c.agri && c.smeOrMid) ? '농수산식품 수출(예정) 중소·중견기업이라서' : '';
        }},
        { id: 'at-pkg', pri: 2, match: function (c) {
            return (c.agri && c.smeOrMid) ? '농수산식품 수출(예정) 중소·중견기업이라서(aT 바우처형 수출지원)' : '';
        }},
        { id: 'kfta-ins', pri: 2, match: function (c) {
            // 수산물 수출입 중소·중견기업 대상. 품목 선택지에 수산이 따로 없어 '농수산·가공식품'으로 판단
            return (c.agri && c.smeOrMid) ? '농수산식품(수산물 포함) 수출(예정) 중소·중견기업이라서' : '';
        }},
        { id: 'fx-option', pri: 2, match: function (c) {
            return c.agri ? '농수산식품 수출(예정)기업이라서(환율 하락 대비, 이익금 납부 없는 옵션형)' : '';
        }},
        { id: 'ksure-agri', pri: 2, match: function (c) {
            // 중소·중견기업 대상 제도
            if (!(c.agri && c.smeOrMid)) return '';
            return c.dealFund
                ? '농수산식품 수출(예정) 중소·중견기업이라서(첫 계약 확정·선적 전 대금미회수·검역위험 가입 검토)'
                : '농수산식품 수출(예정) 중소·중견기업이라서';
        }},

        // ── 한국무역보험공사 (무보) ──
        { id: 'ksure-service', pri: 2, match: function (c) {
            return c.service
                ? '서비스·SW·콘텐츠 수출(예정)기업이라서(문화콘텐츠·SW·용역 등 서비스 수출대금 미회수 보장)' : '';
        }},
        { id: 'guarantee', pri: 2, match: function (c) {
            if (c.rev === 4) return '매출 20억~100억 원 미만 본격 성장 중소기업(무보 선적 전 신용보증)이라서';
            return '모든 수출기업 대상(선적 전 제작·조달 자금 보증)이라서';
        }},
        { id: 'ksure-postship', pri: 2, match: function (c) {
            if (c.rev === 5) return '매출 100억 원 이상 중기업·강소기업(포괄보증·선적 후 보증) 대상이라서';
            return '모든 수출기업 대상(선적 후 수출채권 조기 현금화·포괄매입 보증)이라서';
        }},
        { id: 'ksure-direct', pri: 2, match: function (c) {
            return (c.st >= 3 && c.st <= 5 && c.sme && (c.rev === 0 || (c.rev >= 2 && c.rev <= 4)))
                ? '매출 1억~100억 원·수출실적 1만~200만 달러 미만 수출초보 중소기업 대상이라서' : '';
        }},
        { id: 'ksure-dplus', pri: 2, match: function (c) {
            // 다이렉트-중소Plus+는 중소기업 전용(K-SURE ON 비대면) — 수출실적 0·첫 계약 전에도 검토 가능
            var hasLc = c.pays && c.pays.indexOf('lc') >= 0;
            var hit = c.unpaidRisk || c.hasAny(['collect']) || (c.buyerExport && (c.st === 0 || hasLc));
            if (!(c.sme && hit)) return '';
            var base;
            if (c.unpaidRisk) {
                base = '선수금·신용장 외 결제 방식(' + c.unpaidRisk + ')이 있어 대금 미회수 위험을 담보하는 무보 비대면 보험(중소기업 전용)';
            } else if (c.hasAny(['collect'])) {
                base = "'대금을 못 받을까 걱정된다'를 골라서(수입자 신용조사 없이 비대면 간편 가입)";
            } else if (hasLc) {
                base = '신용장(L/C) 거래나 향후 외상·분할결제 요구에도 대비할 수 있는 무보 비대면 단기수출보험(중소기업 전용)';
            } else {
                base = '수출실적이 아직 없어도 첫 수출 계약·선적 전부터 대금 미회수에 대비해 검토할 수 있는 무보 비대면 단기수출보험(중소기업 전용)';
            }
            return c.dealFund ? base + '(첫 계약 확정·선적 전 가입 검토)' : base + '이라서';
        }},
        { id: 'ksure-group', pri: 2, match: function (c) {
            var hasLc = c.pays && c.pays.indexOf('lc') >= 0;
            var hit = c.unpaidRisk || c.hasAny(['collect']) || (c.buyerExport && (c.st === 0 || hasLc));
            if (!(c.sme && c.st <= 3 && hit)) return '';
            var regTxt = c.region ? c.region.short + ' 지자체·유관기관' : '지자체·유관기관';
            return regTxt + '이 보험료를 대신 지원하는 단체보험 대상이라서(수출실적 없어도 검토 가능 · 수입자 신용조사 생략 · 연초 예산 조기 소진 주의' + (c.dealFund ? ' · 첫 계약 전 가입 검토' : '') + ')';
        }},
        { id: 'ksure-plus', pri: 2, match: function (c) {
            // 2026-11-26 작가님 + 2026-12-06 보강: 대금 미회수 담보 보험(중소·중견기업 대상, 수출실적 0·신용장 포함)
            var hasLc = c.pays && c.pays.indexOf('lc') >= 0;
            if (c.unpaidRisk && c.smeOrMid) {
                return '선수금·신용장 외 결제 방식(' + c.unpaidRisk + ')이 있어 대금 미회수 위험을 담보하는 무보 보험' + (c.dealFund ? '(첫 계약 확정·선적 전 가입 검토)' : '이라서');
            }
            if (c.hasAny(['collect']) && c.smeOrMid) {
                return "'대금을 못 받을까 걱정된다'를 골라서(외상·추심·신용장 수출대금 미회수 보장" + (c.dealFund ? ' · 첫 계약 확정·선적 전 가입 검토' : '') + ')';
            }
            if (c.buyerExport && c.smeOrMid && (c.st === 0 || hasLc)) {
                return (c.st === 0
                    ? '수출실적이 아직 없어도 첫 계약·선적 전부터 대금 미회수(외상·분할결제·신용장 등)에 대비해 검토할 수 있는 무보 단기수출보험이라서'
                    : '신용장(L/C) 거래의 개설은행 신용위험 등에 대비할 수 있는 무보 단기수출보험이라서');
            }
            return (c.rev === 4 && c.smeOrMid) ? '매출 20억~100억 원 미만 본격 성장 중소기업(단기수출보험)이라서' : '';
        }},
        { id: 'fx', pri: 2, match: function (c) {
            return (c.rev === 5) ? '매출 100억 원 이상 중기업·강소기업(환변동보험 설계)이라서' : '';
        }},
        { id: 'trade-sure', pri: 2, match: function (c) {
            if (!(c.st <= 5 && c.sme)) return '';
            return c.dealFund
                ? '수출실적이 아직 없는 계약·협상 중소기업도 이용 가능(무보 무료 1:1 컨설팅 총 6회)이라서'
                : '연간 수출실적 1천만 달러 미만 수출(예정) 중소기업 대상(무료 1:1 컨설팅 총 6회)이라서';
        }},
        { id: 'credit', pri: 2, match: function (c) {
            if (c.hasAny(['importer'])) return "'수입자 신용조사가 필요하다'를 골라서(계약·선적 전 해외 바이어 신용도·재무상태 사전 확인)";
            if (c.dealFund && c.buyerExport) return '수출실적이 없어도 계약·협상 바이어의 신용도·재무상태를 미리 확인할 수 있는 무보 서비스라서';
            if (c.st === 0 && c.buyerExport) return '수출실적이 아직 없어도 첫 바이어와 거래하기 전에 상대방 신용도를 미리 확인할 수 있는 무보 서비스라서';
            if (c.hasAny(['collect', 'fraud']) || c.unpaidRisk || c.b2b || c.forms.indexOf('relay') >= 0) {
                return '외상·추심·B2B 수출 거래 전 해외 바이어의 신용도와 대금 결제 능력을 미리 확인할 수 있는 무보 서비스라서';
            }
            return '';
        }},
        { id: 'ksight', pri: 2, match: function (c) {
            if (c.dealFund) return '수출실적이 없어도 바이어·거래처 정보를 조회할 수 있는 무보 K-SIGHT·트라이빅이라서';
            if ((c.st === 0 && c.buyerExport) || c.hasAny(['buyer', 'importer'])) {
                return '수출실적이 없어도 해외 바이어·거래처 신용·무역정보를 조회할 수 있는 무보 K-SIGHT·트라이빅이라서';
            }
            return '';
        }},

        // ── 신용보증기금 (신보) ──
        { id: 'kodit-export', pri: 2, match: function (c) {
            return c.sme ? '모든 수출 중소기업 대상(수출 역량 단계별 종합지원)이라서' : '';
        }},
        { id: 'kodit-startup', pri: 2, match: function (c) {
            if (!c.under7 || !c.sme) return '';
            if (c.localBiz) {
                return c.pre
                    ? '비수도권 예비창업자라서(신보 예비창업·지역성장형 창업보증 보증비율 90~95% · 보증료 0.2~0.3%p 인하)'
                    : '비수도권 창업 7년 미만 중소기업이라서(신보 지역성장형: 지역정착·지역확장·지역활력 창업보증 보증비율 90~95% · 보증료 0.2~0.3%p 인하)';
            }
            return c.pre ? '예비창업자(예비창업·창업단계 보증) 대상이라서' : '창업 7년 미만 중소기업이라서';
        }},
        { id: 'kodit-youth', pri: 1, match: function (c) {
            return (c.youth && c.under7 && c.sme) ? '청년·창업 7년 이내 기업이라서(최우선 추천 · 보증료 0.3% 고정)' : '';
        }},
        { id: 'kodit-senior', pri: 2, match: function (c) {
            if (c.senior && c.sme) return '중장년기업이라서';
            if (c.restart && c.sme) return '재도전·재창업 기업이라서';
            if (!c.youth && c.under7 && !c.pre && c.sme) return '청년 외 창업 7년 이내 기업(대표자 만 49세 이상 시) 검토 대상이라서';
            if (c.over7 && c.sme) return '창업 7년 이상·중장년 기업 검토 대상이라서';
            return '';
        }},
        { id: 'kodit-retry', pri: 2, match: function (c) {
            return (c.restart && c.sme) ? '재도전·재창업 중소기업이라서' : '';
        }},
        { id: 'kodit-mainbiz', pri: 2, match: function (c) {
            return (c.mainbiz && c.sme) ? '메인비즈 인증 중소기업이라서' : '';
        }},
        { id: 'kodit-service', pri: 2, match: function (c) {
            return (c.service && c.sme) ? '서비스·콘텐츠 수출기업이라서' : '';
        }},
        { id: 'kodit-esg', pri: 2, match: function (c) {
            if (c.esg && c.sme) return '소부장·스마트공장·ESG 우대조건이라서';
            if ((c.industrial || c.electronics || c.medical) && c.sme) return '기계·장비·소재·부품·화학·전기전자·의료기기 중소기업이라서';
            return '';
        }},
        { id: 'kodit-mature', pri: 3, match: function (c) {
            if (c.rev === 5 && c.smeOrMid) return '매출 100억 원 이상 중기업·강소기업 지속성장·중견 도약 보증 대상이라서';
            return ((c.over7 || c.st >= 5 || c.has2('mid')) && c.smeOrMid)
                ? '업력 7년 이상·100만 달러 이상·중견 도약 기업이라서' : '';
        }},
        { id: 'kodit-revive', pri: 3, match: function (c) {
            return ((c.issues.indexOf('fx') >= 0 || c.wantsFund) && c.sme && c.st >= 1)
                ? '일시적 경영애로·환율 변동 대응 수출·제조 중소기업(신보 밸류업·빌드업 보증) 참고 대상이라서' : '';
        }},

        // ── 기술보증기금 (기보) ──
        { id: 'kibo', pri: 2, match: function (c) {
            if (c.venture || c.innobiz || c.lab) return '벤처·이노비즈·연구소 보유 기술수출기업이라서';
            if (c.rev === 3 && c.sme) return '매출 5억~20억 원 미만 성장 초입 소기업(기보 진입·수출기업보증)이라서';
            return '모든 수출(예정)기업 대상(기보 수출기업보증)이라서';
        }},
        { id: 'kibo-rnd', pri: 2, match: function (c) {
            if ((c.lab || c.venture || c.innobiz) && c.sme) return '기업부설연구소·벤처·이노비즈 보유 중소기업(기보 R&D보증)이라서';
            if (c.rev === 3 && c.sme) return '매출 5억~20억 원 미만 성장 초입 소기업(기보 R&D 개발·사업화 보증)이라서';
            if (c.under3 && c.sme && (c.industrial || c.electronics || c.medical || c.service)) return '초기 창업 기술·개발기업(기보 R&D 개발·사업화 보증)이라서';
            return '';
        }},
        { id: 'kibo-retry', pri: 2, match: function (c) {
            return (c.restart && c.sme) ? '재도전·재창업 중소기업(기보 재기지원보증 3종: 단독채무·다중채무·채무조정완료)이라서' : '';
        }},
        { id: 'kibo-pre', pri: 2, match: function (c) {
            return (c.pre && c.sme) ? '예비창업자(기보 예비창업자 사전보증)라서' : '';
        }},
        { id: 'kibo-youth', pri: 1, match: function (c) {
            return (c.youth && c.under7 && c.sme) ? '청년 기술창업기업이라서(최우선 추천 · 창업 5년 이내 대상, 보증료 연 0.3% 고정)' : '';
        }},
        { id: 'kibo-social', pri: 2, match: function (c) {
            return (c.social && c.sme) ? '사회적기업·소셜벤처 우대조건(기보 소셜벤처 임팩트 보증)이라서' : '';
        }},
        { id: 'kibo-green', pri: 2, match: function (c) {
            return (c.esgNeed && c.smeOrMid)
                ? 'ESG 대응·녹색·탄소감축 우대조건이라서(기보 탄소가치평가보증·택소노미평가보증 · 기보 ESG 자가진단 연계)' : '';
        }},
        { id: 'kibo-content', pri: 2, match: function (c) {
            return (c.service && c.sme)
                ? '서비스·SW·콘텐츠 수출(예정) 중소기업이라서(기보 문화콘텐츠 제작 기획~사업화 연계보증)' : '';
        }},
        { id: 'kibo-ip', pri: 2, match: function (c) {
            if (!c.sme) return '';
            if (c.hasAny(['ip'])) return "'해외 상표권·특허(IP) 보호'를 골라서(특허·상표 등 지식재산 가치평가·인수 보증)";
            if ((c.venture || c.innobiz || c.lab) && c.wantsFund) return '벤처·이노비즈·연구소 보유 기술기업 자금 확보(기보 지식재산 IP 평가·인수보증)라서';
            return '';
        }},
        { id: 'kibo-smart', pri: 2, match: function (c) {
            if (!c.sme) return '';
            if (c.smart) return '스마트공장(도입·고도화) 추진 기업(기보 스마트제조서비스보증)이라서';
            return (c.mfg && c.esg)
                ? '제조업 + 스마트공장·소부장·ESG 우대조건(기보 스마트제조서비스보증)이라서' : '';
        }},
        { id: 'kibo-custom', pri: 3, match: function (c) {
            return (c.under7 && !c.pre && c.sme && (c.mfg || c.service || c.senior))
                ? '창업 7년 이내 제조·지식문화·기술경력 기업(기보 맞춤형 창업성장 프로그램) 참고 대상이라서' : '';
        }},
        { id: 'kibo-star', pri: 3, match: function (c) {
            return ((c.venture || c.innobiz) && c.under7 && c.sme)
                ? '벤처·이노비즈 보유 우수기술기업(기보 Kibo-Star 밸리 사전한도 보증) 참고 대상이라서' : '';
        }},
        { id: 'kibo-invest', pri: 3, match: function (c) {
            return ((c.venture || c.lab) && c.under7 && c.sme && c.wantsFund)
                ? '기술혁신형 창업·벤처기업 투자·보증 연계(기보 보증연계투자·투자연계보증) 참고 대상이라서' : '';
        }},
        { id: 'kibo-oneclick', pri: 3, match: function (c) {
            return (c.wantsFund && c.sme && c.rev <= 2 && !c.pre)
                ? '신보·지역신보 보증잔액이 없는 초기 기업 비대면 운전자금(기보 원클릭보증) 참고 대상이라서' : '';
        }},

        // ── 지역신용보증재단 (전국 17개 지역신보 · 지역별 우대·특례보증 및 소상공인·소기업 앞쪽 우선 추천) ──
        { id: 'seoul-shinbo', pri: 2, match: function (c) {
            if (!c.sme) return '';
            var rm = c.region ? matchRegionalShinbo(c.region, c) : null;
            if (rm && rm.hasQ2Pref) {
                var q2List = rm.q2Names.slice(0, 2).join(', ');
                return c.region.label + ' 소재 ' + rm.q2Tags.slice(0, 2).join('·') + ' 우대 해당이라서(' +
                    c.region.shinbo + ' ' + q2List + ' 우선 확인)';
            }
            if (rm && rm.names.length && (c.smallbiz || c.has2('small') || c.region.nonCapital)) {
                return c.region.label + ' 소재 기업이라서(' + c.region.shinbo + ' ' + rm.names.slice(0, 2).join(', ') + ' 우선 확인)';
            }
            var regNonCap = c.region && c.region.nonCapital;
            if (regNonCap && (c.smallbiz || c.disabled || c.social || c.has2('small') || c.under7 || c.esgNeed || (c.rev === 2 && c.sme))) {
                return c.region.label + ' 소재 비수도권 기업이라서(' + c.region.shinbo + ' 지자체 협약보증·이차보전·특례보증 우선 확인)';
            }
            if (c.smallbiz || c.has2('small')) {
                var sizeTxt = c.smallbiz ? '소상공인' : '소기업';
                return c.region
                    ? (c.region.label + ' 소재 ' + sizeTxt + '이라서(' + c.region.shinbo + ' 일반보증·협약보증·특례보증 우선 확인)')
                    : (sizeTxt + '이 가장 먼저 활용할 수 있는 관할 지역신용보증재단 보증 대상이라서');
            }
            if (c.disabled || c.social) {
                return c.region
                    ? (c.region.label + ' 소재 ' + c.disLabel + '이라서(' + c.region.shinbo + ' 장애인·사회적기업 특례보증 운영 여부 확인)')
                    : '장애인·사회적기업 지역신용보증 대상이라서';
            }
            if (c.rev === 2 && c.sme) return '매출 1억~5억 원 미만 소상공인·소기업 지역신용보증 대상이라서';
            if (c.under7 || c.esgNeed) return '창업·ESG 기업 지역신용보증 검토 대상이라서';
            return '';
        }},

        // ── 지자체 경제진흥원 (사업장 소재지·지역신보 선택 시 해당 지역 경제진흥원 함께 추천) ──
        { id: 'regional-agency', pri: 2, match: function (c) {
            if (!c.region || !c.region.agency) return '';
            var ag = c.region.agency;
            return "사업장 소재지로 '" + c.region.label + " (" + c.region.shinbo + ")'를 골라서(" +
                ag.name + ' — ' + ag.exportSupport + ')';
        }},

        // ── 비금융 수출·창업·애로 대응 지원사업 ──
        { id: 'claim', pri: 2, match: function (c) {
            return c.hasAny(['overdue'])
                ? "'연체된 수출대금(미수금) 회수가 필요하다'를 골라서(무역보험 가입 건 사고 통지·보험금 청구 절차 확인)" : '';
        }},
        { id: 'debt-writeoff', pri: 2, match: function (c) {
            return c.hasAny(['overdue'])
                ? "'연체된 수출대금(미수금) 회수가 필요하다'를 골라서(최종 회수 포기·감액 합의 시 법인세 손실 처리 근거)" : '';
        }},
        { id: 'gm-kosmes', pri: 2, match: function (c) {
            if (c.pureB2b || !c.sme) return '';
            if (c.hasAny(['mall']) && c.hasAny(['promo'])) return "'해외 온라인 쇼핑몰 입점'·'해외 마케팅·영문 홍보물' 어려움을 골라서(중진공·고비즈코리아 글로벌쇼핑몰 입점·마케팅·상품페이지/영상 제작 지원 · 공고 확인)";
            if (c.hasAny(['mall'])) return "'해외 온라인 쇼핑몰 입점이 어렵다'를 골라서(중진공·고비즈코리아 글로벌쇼핑몰 입점·마케팅 지원 · 모집 시기 공고 확인)";
            if (c.hasAny(['promo'])) return "'해외 마케팅·영문 홍보물이 없다'를 골라서(중진공·고비즈코리아 글로벌쇼핑몰 마케팅·상품페이지/썸네일/영상 제작 지원 · 공고 확인)";
            return '';
        }},
        { id: 'op-semas', pri: 2, match: function (c) {
            if (c.nonSmallSize) return '';
            if (c.hasAny(['promo'])) {
                if (c.smallbiz) return "소상공인 + '해외 마케팅·영문 홍보물이 없다'를 골라서(소진공 해외 온라인 플랫폼 콘텐츠 제작·직접/간접 홍보 마케팅 지원 · 공고 확인)";
                if (!c.pureB2b && c.sme) return "'해외 마케팅·영문 홍보물이 없다'를 골라서(소진공 해외 온라인 플랫폼 콘텐츠 제작·홍보 마케팅 지원 · 소상공인 대상, 공고 확인)";
            }
            if (c.pureB2b || !c.hasAny(['mall'])) return '';
            if (c.smallbiz) return "소상공인 + '해외 온라인 쇼핑몰 입점이 어렵다'를 골라서(소진공 해외 온라인 플랫폼 입점·활용·물류 지원 · 공고 확인)";
            if (c.b2c && c.sme) return "B2C + '해외 온라인 쇼핑몰 입점이 어렵다'를 골라서(소진공 해외 온라인 플랫폼 판로지원 · 소상공인 대상, 공고 확인)";
            return '';
        }},
        { id: 'sba-ecommerce', pri: 2, match: function (c) {
            if (!(c.region && c.region.v === 'seoul') || !c.sme) return '';
            if (c.b2c || c.hasAny(['mall', 'promo'])) {
                return '서울 소재 중소기업 + 해외 온라인·B2C 진출 조건이라서(SBA 해외 온라인 시장 진출 지원사업 · 아마존·쇼피·큐텐·틱톡샵 등 9개 글로벌 채널 입점·마케팅 지원, 통상 3~4월 공고)';
            }
            return "사업장 소재지로 '서울특별시'를 골라서(서울 소재 중소기업 전용 SBA 해외 온라인 시장 진출 지원사업 · 9개 글로벌 이커머스 채널 입점·마케팅 지원, 통상 3~4월 공고)";
        }},
        { id: 'c-amazon', pri: 2, match: function (c) {
            return (!c.pureB2b && c.hasAny(['mall']))
                ? "'해외 온라인 쇼핑몰 입점이 어렵다'를 골라서(아마존 글로벌 셀링 4단계 입점전략 · FBA 물류 가이드)" : '';
        }},
        { id: 'ip-help', pri: 2, match: function (c) {
            return c.hasAny(['ip'])
                ? "'해외 상표권·특허(IP) 보호가 필요하다'를 골라서(해외지식재산센터 IP-DESK 출원 지원·지재권 분쟁 대응 안내)" : '';
        }},
        { id: 'ip-desk', pri: 2, match: function (c) {
            return c.hasAny(['ip'])
                ? "'해외 상표권·특허(IP) 보호가 필요하다'를 골라서(특허청 IP-DESK 해외 상표·디자인 출원비 지원 및 현지 침해 대응)" : '';
        }},
        { id: 'k-aitc', pri: 2, match: function (c) {
            if (c.hasAny(['promo'])) return "'해외 마케팅·영문 홍보물이 없다'를 골라서(KOTRA AI무역지원센터 상품사진 촬영·보정 및 AI 수출상품 콘텐츠 무료 제작)";
            if (c.rev !== 1) return '';
            return c.noRev ? '매출 없음 초기 기업(KOTRA AI무역지원센터 무료 지원)이라서' : '매출 1억 원 미만 초기 기업(KOTRA AI무역지원센터 무료 지원)이라서';
        }},
        { id: 'gobizkorea', pri: 2, match: function (c) {
            return c.hasAny(['promo'])
                ? "'해외 마케팅·영문 홍보물이 없다'를 골라서(중진공 고비즈코리아 영문 상품페이지·홍보 동영상 제작 지원)" : '';
        }},
        { id: 'esg-guide', pri: 2, match: function (c) {
            if (c.hasAny(['esg'])) {
                return "'ESG 대응'을 골라서(EU CSDDD·CBAM·Scope 3, 주요 수출국별 ESG 항목, 지속가능경영보고서·정부 지원사업·3가지 액션 플랜)";
            }
            if (c.esg) {
                return '녹색·ESG 우대조건을 골라서(EU·미국·일본·중국 공급망 ESG 규제, 지속가능경영보고서·정부 지원사업 대응)';
            }
            if (c.mkEu) {
                return '목표 시장으로 유럽(EU)을 골라서(EU 공급망 실사 지침 CSDDD·탄소국경조정제도 CBAM·Scope 3 대응 필수 참고)';
            }
            return '';
        }},
        { id: 'utradehub', pri: 2, match: function (c) {
            if (c.hasAny(['indirect'])) return "'구매확인서·부가세 영세율·수출실적 인정' 어려움을 골라서(KTNET uTradeHub 구매확인서·간접수출실적증명 발급)";
            if (c.hasAny(['form:local'])) return '로컬 수출(간접수출) 기업이라서(KTNET uTradeHub 구매확인서·간접수출실적증명 발급)';
            return '';
        }},
        { id: 'kita-perf', pri: 2, match: function (c) {
            return c.hasAny(['indirect'])
                ? "'구매확인서·부가세 영세율·수출실적 인정' 어려움을 골라서(한국무역협회 직수출·용역/무체물 수출입실적증명서 온라인 발급)" : '';
        }},
        { id: 'customs', pri: 2, match: function (c) {
            return c.hasAny(['hs'])
                ? "'HS코드·관세·통관·FTA를 모른다'를 골라서(관세청 유니패스·FTA강국 KOREA·Trade NAVI·원산지증명 C/O 안내)" : '';
        }},
        { id: 'fta-portal', pri: 2, match: function (c) {
            return c.hasAny(['hs'])
                ? "'HS코드·관세·통관·FTA를 모른다'를 골라서(협정별 FTA 관세율·원산지 결정기준·원산지증명서 C/O 발급 안내)" : '';
        }},
        { id: 'k-domestic', pri: 2, match: function (c) {
            if (c.st > 3 || !c.smeOrMid) return '';
            var importOnly = c.forms.length === 1 && c.forms[0] === 'import' && !c.hasAny(['buyer', 'market', 'support', 'mall', 'need:market', 'need:fund']);
            if (importOnly) return '';
            // B2C 문구는 거래 형태로 'B2C 온라인 판매'를 고른 경우만. 쇼핑몰 애로만 고른 B2B 기업은 B2B 문구로(2026-12-15 작가님)
            var isB2c = c.b2c;
            var isB2b = c.forms.indexOf('b2b') >= 0;
            if (c.hasAny(['buyer']) && isB2c) {
                return "수출실적 10만 달러 미만 + '바이어를 못 찾겠다'·B2C 추진 기업이라서(KOTRA 수출전문위원 1:1 멘토링·해외무역관 바이어 매칭·해외 마케팅 우대)";
            }
            if (c.hasAny(['buyer'])) {
                return "'바이어를 못 찾겠다'를 골라서(수출실적 10만 달러 미만 대상 · KOTRA 수출전문위원 1:1 멘토링 및 131개 해외무역관 바이어 인콰이어리 매칭)";
            }
            if (isB2c) {
                return '수출실적 10만 달러 미만 B2C 추진 기업이라서(KOTRA 수출전문위원 1:1 멘토링·수출전략보고서·해외 마케팅 사업 우대)';
            }
            if (c.hasAny(['mall'])) {
                return isB2b
                    ? '수출실적 10만 달러 미만 일반수출·B2B 기업이라서(KOTRA 수출전문위원 1:1 멘토링·해외무역관 바이어 매칭·수출전략보고서)'
                    : "수출실적 10만 달러 미만 + '해외 온라인 쇼핑몰 입점이 어렵다'를 골라서(KOTRA 수출전문위원 1:1 멘토링·해외 마케팅 사업 우대)";
            }
            if (c.hasAny(['market', 'support', 'need:market', 'need:fund', 'form:local'])) {
                return c.whyTags(['market', 'support', 'need:market', 'need:fund', 'form:local']) + '(수출실적 10만 달러 미만 대상 · 수출전문위원 1:1 멘토링·바이어 매칭·유관기관 연계)';
            }
            if (c.a && c.a.q1b === 'prep') {
                return c.st === 0
                    ? '수출실적 없음 · 아직 바이어 발굴·거래 진행 전이라서(KOTRA 수출전문위원 1:1 멘토링·바이어 매칭·수출전략보고서)'
                    : '수출실적 10만 달러 미만 · 새 바이어 발굴·거래 준비 단계라서(KOTRA 수출전문위원 1:1 멘토링·바이어 매칭)';
            }
            if (c.st >= 1) {
                return '최근 1년(전년도) 수출실적 10만 달러 미만 수출초보기업 대상이라서(KOTRA 수출전문위원 1:1 멘토링·해외무역관 바이어 매칭·마케팅 우대)';
            }
            if (c.rev === 1) return c.noRev ? '매출 없음 초기 기업(KOTRA 수출전문위원 1:1 멘토링·첫 수출 지원)이라서' : '매출 1억 원 미만 초기 기업(KOTRA 수출전문위원 1:1 멘토링·첫 수출 지원)이라서';
            return '수출실적 없음(내수기업) 대상이라서(KOTRA 수출전문위원 1:1 멘토링·수출전략보고서·바이어 매칭·유관기관 연계)';
        }},
        // ── 2027 중기부 수출지원사업 통합공고(2026-12-16 작가님) ──
        // 공모·주관단체 참여 또는 질문으로 대상 판별이 어려운 사업(컨소시엄·동반진출·GBC·Around X·KSC)은 '참고' 칸(isRefTier)
        { id: 'mss-1000plus', pri: 2, match: function (c) {
            return (c.sme && c.st >= 4) ? '수출실적 10만 달러 이상 중소기업이라서(지정 시 수출성장패키지 연계 지원·금융 우대)' : '';
        }},
        { id: 'mss-kstrategic', pri: 2, match: function (c) {
            if (!c.sme) return '';
            var it = ['cosmetic', 'fashion', 'living'].filter(function (v) { return c.hasItem(v); });
            return it.length ? '화장품·패션·생활소비재 등 소비재 중소기업이라서(대상 품목 범위 공고 확인)' : '';
        }},
        { id: 'mss-sth', pri: 2, match: function (c) {
            return (c.sme && c.hasAny(['logistics'])) ? "'물류·배송이 어렵거나 비용이 부담된다'를 골라서(항공 운송비 절감·풀필먼트)" : '';
        }},
        { id: 'mss-startup-expo', pri: 2, match: function (c) {
            return (c.sme && c.startupCo && (c.hasAny(['buyer']) || c.mkRegion)) ? '창업 7년 이내 기업이라서(해외 스타트업 전시회 K-스타트업 통합관)' : '';
        }},
        { id: 'mss-accel', pri: 2, match: function (c) {
            return (c.sme && c.startupCo) ? '창업 7년 이내 기업이라서(해외 진출 액셀러레이팅·멘토링)' : '';
        }},
        { id: 'mss-smb-global', pri: 2, match: function (c) {
            if (!c.smallbiz) return '';
            var it = ['cosmetic', 'agri', 'fashion', 'living'].filter(function (v) { return c.hasItem(v); });
            return it.length ? '소비재를 만드는 소상공인이라서(수출형 상품화·박람회·쇼핑몰 입점 패키지)' : '';
        }},
        // ── 2027 소상공인 지원사업 통합공고(제2026-702호, 2026-12-29 작가님) ──
        { id: 'sb27-innov', pri: 2, match: function (c) {
            if (!c.smallbiz) return '';
            var it = ['cosmetic', 'agri', 'fashion', 'living'].filter(function (v) { return c.hasItem(v); });
            return it.length ? '소비재(F&B·뷰티·라이프 등) 소상공인이라서(브랜딩·마케팅·기술협업 매칭, 대상 분야 공고 확인)' : '';
        }},
        { id: 'sb27-brand', pri: 2, match: function (c) {
            if (!c.smallbiz) return '';
            if (c.b2c) return 'B2C 온라인 판매 소상공인이라서(국내 플랫폼 판매 실적을 먼저 쌓는 단계)';
            return c.hasAny(['mall', 'promo']) ? c.whyTags(['mall', 'promo']) : '';
        }},
        { id: 'sb27-smart-maker', pri: 3, match: function (c) {
            return (c.smallbiz && c.mfg) ? '제조업 소상공인(10인 미만 소공인)이라서(생산 자동화·스마트기술 도입 비용)' : '';
        }},
        { id: 'sb27-lips', pri: 3, match: function (c) {
            return (c.smallbiz && (c.venture || c.innobiz || c.lab)) ? '벤처·이노비즈·연구소를 갖춘 소상공인이라서(투자 유치 시 사업화 자금 연계)' : '';
        }},
        { id: 'sb27-all', pri: 3, match: function (c) {
            return c.smallbiz ? '소상공인이라서(2027 소상공인 지원사업 25개 전체 현황)' : '';
        }},
        { id: 'mss-consortium', pri: 3, match: function (c) {
            return (c.sme && c.hasAny(['buyer'])) ? "'바이어를 못 찾겠다'를 골라서(주관단체 모집에 참여하는 공동 해외전시·상담회)" : '';
        }},
        { id: 'mss-winwin', pri: 3, match: function (c) {
            return (c.sme && (c.hasAny(['buyer']) || c.b2b)) ? '대기업·공공기관 해외 네트워크를 활용할 수 있어서(주관기업 과제에 공모 참여)' : '';
        }},
        { id: 'mss-gbc', pri: 3, match: function (c) {
            return (c.sme && c.st >= 3 && (c.b2b || c.forms.indexOf('relay') >= 0)) ? '수출실적이 있는 B2B·중계무역 기업이라서(해외 현지 거점 사무공간)' : '';
        }},
        { id: 'mss-aroundx', pri: 3, match: function (c) {
            return (c.sme && c.startupCo && (c.venture || c.lab)) ? '창업기업이면서 벤처·연구소 기업이라서(신산업 분야 해당 여부 공고 확인)' : '';
        }},
        { id: 'mss-ksc', pri: 3, match: function (c) {
            return (c.sme && c.startupCo && c.st >= 1) ? '수출실적이 있는 창업기업이라서(해외 거점 입주·VC 매칭)' : '';
        }},
        { id: 'voucher', pri: 2, match: function (c) {
            var menus = [];
            if (c.hasAny(['ip'])) menus.push('특허/지재권/시험');
            if (c.hasAny(['promo'])) menus.push('홍보/광고·디자인 개발·홍보 동영상');
            if (c.hasAny(['logistics'])) menus.push('국제운송·해외물류비');
            if (menus.length) return '고른 어려움에 맞춰 수출바우처(' + menus.join(', ') + ') 메뉴 활용 추천';
            if (c.hasAny(['support', 'buyer', 'market', 'cert', 'need:market', 'need:fund']))
                return c.whyTags(['support', 'buyer', 'market', 'cert', 'need:market', 'need:fund']);
            if (c.rev === 2) return '매출 1억~5억 원 미만 초보 기업이라 2027년 수출기반바우처 대상이 될 수 있어서';
            return '';
        }},
        // 2026-12-26 작가님: 청년기업에게 수출기반바우처 청년창업기업 별도 모집을 추천(고비즈코리아 안내: 만 39세 미만 창업자, 250개사 내외)
        { id: 'voucher-base-youth', pri: 2, match: function (c) {
            if (!(c.youth && c.sme) || c.pre) return '';
            return "우대 조건 '청년기업'을 골라서(수출기반바우처 청년창업기업 별도 모집 · 만 39세 미만 창업자 대상, 세부 자격은 공고 확인)";
        }},
        { id: 'logi-support', pri: 2, match: function (c) {
            return c.hasAny(['logistics'])
                ? "'물류·배송' 어려움을 골라서(우체국 EMS·특송 할인 · 온라인 수출 바우처 · 풀필먼트 등 물류·배송비 지원정책)" : '';
        }},
        { id: 'op-semas-logi', pri: 2, match: function (c) {
            if (c.nonSmallSize || !c.hasAny(['logistics'])) return '';
            if (c.smallbiz) return "소상공인 + '물류·배송' 어려움을 골라서(소진공 B2C 국제특송·B2B 국제운송·국내 풀필먼트 물류지원)";
            if (c.b2c && c.sme) return "B2C + '물류·배송' 어려움을 골라서(소진공 해외 온라인 플랫폼 물류지원 — 소상공인 대상, 공고 확인)";
            return '';
        }},
        { id: 'c-logi', pri: 2, match: function (c) {
            return c.hasAny(['logistics'])
                ? "'물류·배송' 어려움을 골라서(우체국 EMS·특송·FBA·풀필먼트 및 간이수출신고·관세 실무 가이드)" : '';
        }},
        { id: 'c-more', pri: 2, match: function (c) {
            if (!c.pureB2b && c.hasAny(['mall'])) return "'해외 온라인 쇼핑몰 입점이 어렵다'를 골라서(KOTRA 파워셀러 육성 · 기관·민간 B2C 역직구 지원)";
            return (c.b2c && c.hasAny(['logistics']))
                ? "'물류·배송' 어려움을 골라서(KOTRA 콰징 원스톱 물류지원 · 우체국 EMS · 지자체 수출 물류비 지원)" : '';
        }},
        { id: 'k-market', pri: 3, match: function (c) {
            if (c.hasAny(['buyer', 'market', 'need:market'])) return c.whyTags(['buyer', 'market', 'need:market']);
            if (c.rev === 3) return '매출 5억~20억 원 미만 본격 바이어 발굴·시장조사 대상이라서';
            return '';
        }},
        { id: 'k-branch', pri: 3, match: function (c) {
            if (c.hasAny(['buyer', 'market', 'need:market'])) return c.whyTags(['buyer', 'market', 'need:market']);
            if (c.rev === 4) return '매출 20억~100억 원 미만 본격 성장 중소기업(KOTRA 지사화사업)이라서';
            return '';
        }},
        { id: 'rnd-early', pri: 2, match: function (c) {
            return (c.has2('startup') && c.sme)
                ? '창업 3년 이내 초기창업기업이라서(창진원 초기창업패키지 일반·투자연계형 최대 1억 · 딥테크 최대 1.5억 원)' : '';
        }},
        { id: 'rnd-leap', pri: 2, match: function (c) {
            return (c.has2('y7') && c.sme)
                ? '창업 3년 초과~7년 이내 도약기 기업이라서(창진원 창업도약패키지 최대 3억 원 · 글로벌 시장 확대 특화 프로그램)' : '';
        }},
        { id: 'rnd', pri: 2, match: function (c) {
            var tipsNote = c.localBiz ? ' · TIPS 비수도권 선투자 요건 완화(수도권 2억→1억 이상) 및 R&D 우대 가점' : '';
            if (c.rev === 3 && c.sme) return '매출 5억~20억 원 미만 성장 초입 소기업(디딤돌 R&D 자격 구간' + tipsNote + ')이라서';
            if (!c.under7) return '';
            if (c.localBiz && c.sme) return '비수도권 창업 7년 이내 중소기업이라서(TIPS 선투자 1억 이상 완화 · 비수도권 R&D·연구인력 우대 가점)';
            if (c.rev === 1 && c.sme) return (c.noRev ? '매출 없음 초기 기업(디딤돌·TIPS R&D' : '매출 1억 원 미만 초기 기업(디딤돌·TIPS R&D') + tipsNote + ')이라서';
            if (c.hasAny(['support', 'fund', 'need:fund'])) return c.whyTags(['support', 'fund', 'need:fund']);
            if (c.venture || c.lab || c.youth) return '창업 7년 이내·기술/청년 기업(디딤돌·TIPS R&D)이라서';
            return '';
        }},

        // ── 한국은행 무역금융 (pri: 4, 기업은행보다 앞 · 2026-11-26 작가님) ──
        { id: 'bok-tf', pri: 4, match: function () {
            return '모든 수출기업 대상(한국은행 무역금융 · 개편 예정, 은행 확인)이라서';
        }},
        { id: 'bok-local', pri: 4, match: function (c) {
            if (c.hasAny(['indirect'])) return "'구매확인서·부가세 영세율·수출실적 인정' 어려움을 골라서(내국신용장·구매확인서 차이, 영세율·간접수출 실적 인정)";
            return c.hasAny(['form:local']) ? '로컬 수출(국내 수출기업 납품) 기업이라서(내국신용장·구매확인서)' : '';
        }},

        // ── IBK기업은행 (pri: 4) ──
        { id: 'ibk-export', pri: 4, match: function () {
            return '모든 수출기업 대상(IBK 무역금융·관세피해 지원대출)이라서';
        }},
        { id: 'ibk-youth', pri: 4, match: function (c) {
            return (c.youth && c.under7 && c.sme) ? '청년·창업기업 대상(IBK유망청년창업대출)이라서' : '';
        }},
        { id: 'ibk-startup', pri: 4, match: function (c) {
            return (c.under7 && c.sme) ? '창업 7년 미만 중소기업 대상(IBK혁신창업·스텝업·스타트업대출)이라서' : '';
        }},
        { id: 'ibk-venture', pri: 4, match: function (c) {
            return ((c.venture || c.innobiz || c.lab) && c.sme) ? '벤처·이노비즈·연구소 보유 중소기업 대상(IBK벤처·첨단혁신 대출)이라서' : '';
        }},
        { id: 'ibk-esg', pri: 4, match: function (c) {
            return (c.esgNeed && c.sme) ? 'ESG 대응·소부장 우대조건(IBK ESG경영 성공지원 대출)이라서' : '';
        }},
        { id: 'ibk-smallbiz', pri: 4, match: function (c) {
            return c.smallbiz ? '소상공인 대상(가치성장·경영안정·희망Dream·골목상권 대출)이라서' : '';
        }},

        // ── 한국수출입은행 (수은 · 문턱이 높아 기은 다음 맨 마지막 · pri: 5) ──
        { id: 'exim-growth', pri: 5, match: function (c) {
            return (c.st >= 1 && c.smeOrMid) ? '수출실적 보유 중소·중견기업 운전자금 대상이라서' : '';
        }},
        { id: 'exim-perform', pri: 5, match: function (c) {
            return (c.st >= 1 || (c.st === 0 && c.a.q1b === 'order')) ? '수출계약 이행 자금 대상이라서' : '';
        }},
        { id: 'exim-promo', pri: 5, match: function (c) {
            if (c.rev === 5) return '매출 100억 원 이상 중기업·강소기업(해외투자·중장기 수출금융) 대상이라서';
            return (c.smeOrMid || c.service || c.esg) ? '수출 전환·확대 설비·기술개발·시장개척 자금 대상이라서' : '';
        }}
    ];

    // ── 수출실적 0 + 수출계약 보유(협상 중 포함) 기업 전용 자금 안내 (2026-11-24 작가님: 가장 중요한 고객, 친절하고 자세하게) ──
    // 대상: Q1 수출실적 '없음'(s0) + 진행 거래 '협상·샘플 진행 중'(nego) 또는 '첫 주문을 받았음'(order).
    // 계약금액 10만 달러 미만(d1~d3)이 정확히 맞는 구간이고, 10만 달러 이상(d4·d5)은 같은 안내에 '한도가 달라질 수 있음' 문구를 덧붙인다.
    // 이 구간에서는 무보(한국무역보험공사) 금융·보험 상품을 추천에서 뺀다(작가님 지시: 실무상 승인 문턱이 높음). excludeIds·excludeUrl 참고.
    // pts 의 chk: true 는 최신 공고 원문으로 다시 확인하지 못한 내용 → 화면에 '공고 확인' 표시. 수치를 고치면 출처도 함께 확인한다.
    // 확인 출처(2026-11-24): 사이트 policy-finance.html 의 신보·기보·중진공·소진공·수은·IBK 안내(기관 원문을 옮긴 것),
    //   광주신용보증재단 '수출유망 중소기업 지원 특례보증' 공고(일반 수출기업 트랙 = 당기 또는 최근 1년 이내 수출실적 보유),
    //   신보 울산영업본부 2017 공지(수출희망 = 수출을 희망 또는 준비 중인 기업, 평가 점수 80점 이상), 중기부 2024 지원사업 책자 수은 편(수출초보 60점·신용등급평가 생략·최대 0.3%p).
    var DEAL_FUND = {
        when: function (a) { return a.q1 === 's0' && (a.q1b === 'nego' || a.q1b === 'order'); },
        bigDeal: ['d4', 'd5'],
        title: '수출계약을 준비 중인 기업을 위한 자금·무역보험 안내',
        // 위 안내와 겹쳐서 아래 '조건에 맞는 정책금융' 등에서 빼는 항목
        coveredIds: ['kodit-export', 'kodit', 'kibo', 'kosmes-dom', 'kosmes-startup', 'kosmes-growth', 'semas-general', 'semas-maker', 'semas-youth', 'semas-innov', 'seoul-shinbo', 'exim-perform', 'ibk-export'],
        // 무보 '수출신용보증(대출 보증)' 상품만 이 구간에서 추천 제외(2026-12-05 수정: 단기수출보험·단체보험·다이렉트-중소Plus+·농수산물패키지 등 대금 미회수 보험과
        // TRADE-SURE 무료 컨설팅·K-SIGHT·국외기업 신용조사는 첫 계약·선적 전부터 검토할 수 있도록 제외 목록에서 풀었다).
        excludeIds: ['guarantee', 'ksure-direct', 'ksure-postship', 'ksure-after'],
        excludeUrl: ['trade-insurance.html#ksure-guarantee', 'org=ksure'],
        statusLabel: { ok: '가능', cond: '조건부 가능', alt: '수출 전용은 아직 불가 · 일반자금', deal: '계약서가 있으면' },
        rows: [
            { org: '한국무역보험공사(무보)', st: 'ok', stText: '보험·신용조사 가능', product: '단기수출보험(다이렉트-중소Plus+·단체보험·중소중견Plus+) · 국외기업 신용조사', link: 'ksure-dplus', linkLabel: '단기수출보험 보기', subLink: 'credit', subLinkLabel: '국외기업 신용조사 보기', ins: true, directOnly: true,
              pts: [
                  { t: '대출용 수출신용보증은 수출실적 근거로 한도가 산출되어 실적이 쌓인 뒤 검토하는 것이 일반적입니다.' },
                  { t: '반면 단기수출보험(다이렉트-중소Plus+·지자체 단체보험·중소중견Plus+)은 수출실적이 없어도 첫 계약·선적 전부터 대금 미회수 위험에 대비해 가입을 검토할 수 있습니다.' },
                  { t: '계약·선적 전 국외기업 신용조사로 바이어의 신용도·재무상태를 미리 확인하고, 연간 수출실적 1천만 달러 미만 중소기업은 TRADE-SURE 무료 1:1 컨설팅(총 6회)도 함께 활용할 수 있습니다.' }
              ],
              where: 'K-SURE ON(비대면) · 지자체 단체보험(연초 공고) · 가까운 무보 지사' },
            { org: '신용보증기금(신보)', st: 'ok', product: '수출중소기업 종합지원보증 — 수출희망 단계', link: 'kodit-export',
              pts: [
                  { t: '수출을 희망하거나 준비 중인 중소기업이 들어가는 첫 단계입니다. 수출실적이 아직 없어도 이 단계로 상담을 시작할 수 있습니다.', chk: true },
                  { t: '수출 단계별로 보증비율 90~100%, 보증료 0.2~0.3%p 차감 우대가 있습니다(신보 안내 기준).' },
                  { t: '희망 단계는 별도 평가(평가 점수 80점 이상)를 거친다고 안내된 적이 있습니다.', chk: true }
              ],
              where: '가까운 신보 영업점 상담 → 보증 심사 → 보증서를 받아 은행 대출' },
            { org: '기술보증기금(기보)', st: 'ok', stText: '가능(기술기업)', product: '수출기업보증 — 수출예상기업', link: 'kibo', tech: true,
              pts: [
                  { t: '향후 수출이 생길 것으로 예상되는 기술혁신선도형기업(수출실적이 당기매출액 등의 10% 미만인 기업 포함)이 대상입니다. 수출계약서·주문서처럼 수출이 예상된다는 근거를 함께 내면 설명하기 쉽습니다.' },
                  { t: '보증비율 85% → 90~95%로 올려 주고, 보증료 0.2~0.4%p 감면과 심사 완화가 있습니다(기보 안내 기준).' },
                  { t: '수출바우처·신규수출기업화사업·K-Global 300 등에 선정되면 \'수출선정기업\'으로 구분됩니다.' }
              ],
              where: '가까운 기보 영업점 상담 → 기술평가 → 보증서를 받아 은행 대출' },
            { org: '중소벤처기업진흥공단(중진공)', st: 'cond', product: '수출기업융자(내수기업 수출기업화, 구 신시장진출지원자금)', link: 'kosmes-dom',
              pts: [
                  { t: '원칙은 최근 1년 수출실적 1달러~10만 달러 미만 기업이지만, 실적이 없어도 ① 정부·지자체 수출지원사업 참여기업(수출 관련 지정제도 선정기업 포함)이나 ② 기술 수출 실적 또는 계약을 가진 기업이면 대상이 됩니다(중진공 융자계획 기준).' },
                  { t: '어떤 수출지원사업(수출바우처 등)이 인정되는지는 그해 공고로 확인하세요.', chk: true },
                  { t: '직접대출로 운전자금 연 10억 원 이내, 최대 5년(거치 2년)입니다.' },
                  { t: '위 조건에 해당하지 않으면 일반 자금을 씁니다: 업력 7년 미만은 혁신창업사업화자금(창업기반지원자금, 운전 5억 원 이내), 7년 이상은 신성장기반자금(혁신성장지원자금, 운전 5억 원 이내).', age: true },
                  { t: '소상공인도 수출기업융자(구 신시장진출지원자금)는 업종·분야와 무관하게 신청할 수 있지만, 그 밖의 중진공 자금은 적용 예외 요건(제조업·혁신성장·초격차·신산업 분야 영위, 사회적경제기업 등, 소상공인 유예기업, 마일스톤자금 신청 기업) 중 하나에 해당해야 합니다.', chk: true, small: true }
              ],
              where: '중진공 누리집 온라인 신청 → 지역본부 상담·평가 → 직접대출' },
            { org: '소상공인시장진흥공단(소진공)', st: 'alt', product: '소공인특화자금 · 일반경영안정자금', link: 'semas-general', small: true,
              pts: [
                  { t: '수출 소상공인 전용인 혁신성장촉진자금(혁신형)은 최근 1년 이내 직·간접 수출실적 1,000달러 이상이 있어야 합니다. 첫 수출 뒤에 다시 확인하세요.' },
                  { t: '제조업 상시근로자 10인 미만 소공인: 소공인특화자금(운전 1억 원·시설 5억 원 한도).' },
                  { t: '그 밖의 소상공인: 일반경영안정자금(한도 7천만 원, 5년·거치 2년, 기준금리+0.6%p).' },
                  { t: '청년 대표이거나 청년을 고용했다면 청년고용연계자금(한도 7천만 원)도 볼 수 있습니다.', youth: true }
              ],
              where: '소상공인정책자금 누리집 신청 → 대리대출은 은행 창구' },
            { org: '지역신용보증재단(전국 17개 재단)', st: 'alt', stText: '수출 특례는 지역별 확인 · 일반보증', product: '일반 신용보증 · 소기업·소상공인 협약보증', link: 'seoul-shinbo', regional: true,
              pts: [
                  { t: '지역별 수출유망 중소기업 특례보증은 지자체·재단마다 당기 또는 최근 1년 이내 수출실적 요건이 다릅니다.' },
                  { t: '수출실적이 아직 없다면 사업장 소재지 관할 지역신용보증재단의 일반 신용보증이나 지자체 협약보증으로 운전자금을 마련하세요(비대면 신청: 보증드림).', chk: true }
              ],
              where: '사업장 소재지 관할 지역신용보증재단 지점 또는 보증드림 앱' },
            { org: '시중은행', st: 'deal', product: '무역금융(수출신용장·수출계약서 기준)', link: 'ibk-export', contract: true,
              pts: [
                  { t: '수출신용장이나 수출계약서를 근거로 원자재 구매, 제조·가공, 완제품 구매에 드는 자금을 단계별로 빌리는 은행 대출입니다.' },
                  { t: '과거 실적이 아니라 계약서를 기준으로 신청할 수 있고, 한국은행 지원과 연계돼 금리 부담이 낮은 편입니다. 금리·한도는 은행마다 다릅니다.', chk: true },
                  { t: '담보가 부족하면 신보·기보·지역신보 보증서를 붙여 쓰는 경우가 많습니다. 그래서 보증기관 상담을 먼저 권합니다.' }
              ],
              where: '거래 은행 기업금융 창구' },
            { org: '한국수출입은행(수은)', st: 'deal', product: '수출이행자금 대출', link: 'exim-perform', contract: true,
              pts: [
                  { t: '수출계약 한 건의 제작부터 대금 회수까지 드는 자금입니다. (수출계약금액 − 이미 받은 금액) × 90% 이내, 최종 수출대금 결제기일에 30일을 더한 기간 이내로 빌립니다(수은 안내 기준).' },
                  { t: '수출초보 중소기업은 수출거래 안전성 평가 기준 완화(60점 이상)·신용등급평가 생략·우대금리(최대 0.3%p)가 안내된 적이 있습니다.', chk: true },
                  { t: '지원 대상 물품과 계약 조건은 수은 지점에서 먼저 확인하세요.' }
              ],
              where: '수은 본점·지점 상담' }
        ],
        // 추천 순서(왜 이 순서인지). 일반 중소기업 / 소상공인
        paths: {
            sme: {
                t: '일반 중소기업이라면 이 순서를 권합니다',
                steps: [
                    { h: '신보(수출희망) 또는 기보(수출예상) 보증 상담부터', why: '실적이 없어도 열려 있는 \'수출 전용\' 보증이 이 두 곳입니다. 보증서가 있어야 은행이 담보 없이 빌려 주기 쉽습니다. 특허·기술력이 강점이면 기보, 아니면 신보를 먼저 찾아가세요. 두 곳을 동시에 쓰기는 어려울 수 있으니 한 곳을 정해 상담하세요.' },
                    { h: '선적 전 무보 국외기업 신용조사 · 단기수출보험 가입 검토', why: '대출용 무보 수출신용보증은 실적이 쌓인 뒤 검토하더라도, 계약·선적 전 바이어 신용조사와 단기수출보험(다이렉트-중소Plus+·지자체 단체보험·중소중견Plus+)은 실적 없이도 대금 미회수 위험을 막아 줍니다.' },
                    { h: '계약서(또는 신용장)를 들고 은행 무역금융 신청', why: '이번 계약 건의 원자재·생산 자금에 딱 맞춘 대출이고, 1단계 보증서를 붙이면 금리와 담보 부담이 줄어듭니다.', contract: true },
                    { h: '계약 금액이 크거나 제작 기간이 길면 수은 수출이행자금도 검토', why: '계약 한 건을 기준으로 받은 돈을 뺀 금액의 90%까지 볼 수 있어, 큰 계약이나 긴 제작 기간에 맞습니다.', contract: true },
                    { h: '수출바우처 등 수출지원사업에 미리 신청해 두기', why: '선정되면 중진공 수출기업융자(내수기업 수출기업화, 구 신시장진출지원자금)의 대상이 되고, 해외 마케팅 비용도 지원받습니다. 다음 해 자금까지 미리 준비하는 셈입니다.' }
                ]
            },
            small: {
                t: '소상공인이라면 이 순서를 권합니다',
                steps: [
                    { h: '급한 운전자금은 지역신보 일반보증이나 소진공 자금으로', why: '수출 전용 상품은 아직 실적이 필요하지만, 지역신보 일반보증·협약보증과 소진공 일반경영안정자금·소공인특화자금은 실적 없이도 소상공인이 바로 쓸 수 있습니다.' },
                    { h: '선적 전 무보 국외기업 신용조사 · 지자체 단체보험(단기수출보험) 확인', why: '소상공인도 수출실적 없이 바이어 신용조사와 지자체·유관기관이 보험료를 대신 지원하는 단기수출보험(단체보험·다이렉트-중소Plus+)을 선적 전에 챙겨 두면 외상·추심 거래의 미수 위험을 줄일 수 있습니다.' },
                    { h: '계약서가 있으면 은행 무역금융도 함께 상담', why: '지역신보 보증서를 붙여 계약 건의 생산 자금을 마련할 수 있습니다.', contract: true },
                    { h: '수출바우처(내수기업 트랙) 등 수출지원사업 신청', why: '선정되면 중진공 수출기업융자(구 신시장진출지원자금)의 예외 조건이 열리고, 해외 마케팅 비용도 지원받습니다.' },
                    { h: '선정 뒤 중진공 수출기업융자(내수기업 수출기업화, 구 신시장진출지원자금)로', why: '운전자금 연 10억 원 이내 직접대출이라, 소진공·지역신보보다 큰 수출 자금을 마련할 수 있습니다.' },
                    { h: '첫 수출 실적(1,000달러 이상)이 생기면 수출 전용 상품으로', why: '소진공 혁신성장촉진자금과 지역신보 수출유망 특례보증이 그때부터 열립니다.' }
                ]
            }
        },
        docs: [
            { t: '수출계약서(또는 서명한 PO·PI, 신용장)', nego: '협상 중이면 견적서·PI·바이어와 주고받은 이메일 등 진행 자료' },
            { t: '사업자등록증, 최근 재무제표(없으면 부가가치세 과세표준증명)' },
            { t: '국세·지방세 납세증명서' },
            { t: '회사·제품 소개서와 바이어 정보(나라·회사명·거래 조건)' },
            { t: '(있으면) 수출바우처 등 선정 확인서, 특허·벤처·이노비즈 등 기술 서류' }
        ],
        ksureNote: '무역보험공사(무보) 수출신용보증(대출 보증)은 기본적으로 수출실적 근거로 보증한도가 산출되니 실적이 쌓인 뒤 검토하세요. 반면 단기수출보험(다이렉트-중소Plus+·단체보험·중소중견Plus+·농수산물패키지 등 대금 미회수 보험)과 TRADE-SURE 무료 컨설팅·K-SIGHT·국외기업 신용조사는 첫 계약·선적 전부터 검토할 수 있어 아래 기관별 안내와 추천에 함께 포함했습니다.',
        bigNote: '이번 건 계약금액이 10만 달러 이상이면 기관마다 한도·심사 방식이 달라질 수 있습니다. 아래 안내를 출발점으로 보시고, 금액에 맞춘 조합은 상담에서 함께 짜 드립니다.',
        negoNote: '아직 계약 전이라면, ‘계약서가 있으면’ 표시가 붙은 자금지원은 양 당사자의 서명이 완료된 뒤 신청할 수 있습니다. 보증 상담과 무역보험·바이어 신용조사 검토는 지금 바로 시작하셔도 됩니다.',
        disclaimer: '이 안내는 각 기관이 공개한 자료를 바탕으로 정리한 참고용이며, 보증·대출 승인을 보장하지 않습니다. \'공고 확인\' 표시가 붙은 내용은 최신 공고 원문으로 아직 확인하지 못한 것이니, 신청 전에 해당 기관에 꼭 확인하세요.'
    };

    // 후순위 '더 찾아볼 곳'(2026-11-22 작가님): 묶음의 on 과 고른 항목이 겹치면 묶음 안 기관을 모두 아래쪽에 보여 준다(위에서 이미 나온 곳은 뺀다).
    // 항목별 on 이 있으면 그 항목은 그 조건일 때만, st 가 있으면 그 수출실적 단계에서만, skipIf 가 있으면 해당 세부 상품이 이미 노출됐을 때 생략한다.
    var EXTRA = [
        { t: '자금·보증 기관', on: ['fund', 'need:fund'],
          items: [
              { id: 'policy-fund' }, { id: 'seoul-shinbo' }, { id: 'rate-fx' }, { id: 'guarantee' },
              { id: 'kodit', skipIf: ['kodit-export', 'kodit-startup', 'kodit-youth', 'kodit-senior', 'kodit-retry', 'kodit-revive'] },
              { id: 'kibo', skipIf: ['kibo-rnd', 'kibo-retry', 'kibo-pre', 'kibo-youth', 'kibo-social', 'kibo-green', 'kibo-content', 'kibo-ip', 'kibo-smart', 'kibo-custom', 'kibo-star', 'kibo-invest', 'kibo-oneclick'] }, { id: 'kita-fund' },
              { id: 'ksure-direct', st: [3, 4, 5] },
              { id: 'exim', skipIf: ['exim-promo', 'exim-growth', 'exim-perform'] }
          ] },
        { t: '바이어 발굴·판로', on: ['buyer', 'market', 'mall', 'need:market', 'form:b2b', 'form:b2c'],
          items: [
              { id: 'k-domestic', when: function (c) { return c.st <= 3 && c.smeOrMid; } },
              { id: 'buyer', on: ['form:b2b', 'buyer'] },
              { id: 'ksight', on: ['form:b2b', 'buyer'] },
              { id: 'b-data', on: ['form:b2b', 'buyer', 'market', 'need:market'] },
              { id: 'k-exhib', on: ['form:b2b', 'buyer'] },
              { id: 'akei', on: ['form:b2b', 'buyer'] },
              { id: 'b-b2b', on: ['form:b2b', 'buyer'] },
              { id: 'b-potential', on: ['form:b2b', 'buyer'] },
              { id: 'k-bts', on: ['form:b2b', 'buyer'] },
              { id: 'k-aitc' },
              { id: 'c-amazon', when: function (c) { return c.b2c || (!c.pureB2b && c.issues.indexOf('mall') >= 0); } },
              { id: 'gm-kosmes', when: function (c) { return c.sme && (c.b2c || (!c.pureB2b && c.issues.indexOf('mall') >= 0)); } },
              { id: 'op-semas', when: function (c) { return !c.nonSmallSize && (c.b2c || (!c.pureB2b && c.issues.indexOf('mall') >= 0)); } },
              { id: 'sba-ecommerce', when: function (c) { return !!(c.region && c.region.v === 'seoul' && c.sme); } },
              { id: 'b2c', when: function (c) { return c.b2c || (!c.pureB2b && c.issues.indexOf('mall') >= 0); } },
              { id: 'c-more', when: function (c) { return c.b2c || (!c.pureB2b && c.issues.indexOf('mall') >= 0); } }
          ] },
        { t: '미수채권 회수·사후 대응', on: ['overdue', 'tclaim'],
          items: [{ id: 'debt-collect' }, { id: 'claim' }, { id: 'debt-writeoff' }, { id: 'trade-claim' }, { id: 'kcab' }, { id: 'trade-sure' }] },
        { t: '지재권·상표권 보호', on: ['ip'],
          items: [{ id: 'ip-help' }, { id: 'ip-desk' }, { id: 'kibo-ip' }, { id: 'voucher' }, { id: 'trade-sure' }] },
        { t: '해외 마케팅·영문 홍보물 제작', on: ['promo'],
          items: [
              { id: 'k-aitc' },
              { id: 'voucher' },
              { id: 'gobizkorea' },
              { id: 'gm-kosmes', when: function (c) { return !c.pureB2b && c.sme; } },
              { id: 'op-semas', when: function (c) { return c.smallbiz || (!c.nonSmallSize && !c.pureB2b && c.sme); } },
              { id: 'innovation-voucher', when: function (c) { return c.mfg && c.sme; } },
              { id: 'buykorea' },
              { id: 'voucher-portal' }
          ] },
        { t: 'ESG 대응·공급망 규제·지속가능경영', on: ['esg'],
          items: [{ id: 'esg-guide' }, { id: 'kibo-green' }, { id: 'iso-cert' }, { id: 'ibk-esg' }] },
        { t: '간접수출·구매확인서·수출실적 인정', on: ['indirect', 'form:local'],
          items: [{ id: 'utradehub' }, { id: 'bok-local' }, { id: 'kita-perf' }, { id: 'customs' }, { id: 'qna-fx' }] },
        { t: '통관·HS코드·FTA·원산지증명(C/O)', on: ['hs', 'form:import'],
          items: [{ id: 'customs' }, { id: 'fta-portal' }, { id: 'trade-navi' }, { id: 'trade-stats' }, { id: 'lawsearch' }] },
        { t: '무역보험 이용', on: ['collect', 'overdue', 'importer', 'factoring', 'tclaim', 'need:fund', 'pay:deferred', 'pay:collection', 'pay:unknown', 'pay:other', 'pay:lc', 'form:b2b', 'form:b2c', 'form:relay', 'form:import'],
          items: [{ id: 'ksure-dplus', st: [0, 1, 2, 3] }, { id: 'ksure-group', st: [0, 1, 2, 3] }, { id: 'credit' }, { id: 'ins-support' }, { id: 'kon' }, { id: 'qna-f' }, { id: 'import-ins', on: ['form:relay', 'form:import'] }] },
        { t: '금리·환율 조회', on: ['fx', 'fund', 'need:fund'], items: [{ id: 'rate-fx' }, { id: 'fxinfo' }] },
        // 낮은 순위(후순위) B2B·B2C·소상공인·소기업·중소기업 대상 주요 수출 플랫폼·정보·바우처 포털(2026-11-24)
        { t: function (c) {
            if (c.b2b && !c.b2c) return '바이어 매칭·온라인 수출 플랫폼 (B2B)';
            if (c.b2c && !c.b2b) return '온라인 수출 플랫폼 (B2C)';
            return '바이어 매칭·온라인 수출 플랫폼 (B2B·B2C)';
          },
          on: ['buyer', 'market', 'need:market', 'form:b2b', 'form:b2c', 'size:smallbiz', 'size:small', 'size:medium', 'size:sme'],
          items: [
              { id: 'gobizkorea' },
              { id: 'buykorea-portal', skipIf: ['buykorea'], when: function (c) { return !c.b2c || c.b2b || c.issues.indexOf('buyer') >= 0; } }
          ] },
        { t: '시장 분석·수출 정보 포털', on: ['form:b2b', 'form:b2c', 'size:smallbiz', 'size:small', 'size:medium', 'size:sme'],
          // 목표 시장을 고르면(지역·미정) 위 정보 사이트 상자에 트라이빅·드림(세부 화면)이 나오므로 여기서는 뺀다(중복 방지)
          items: [{ id: 'tribig', when: function (c) { return !c.mkAny; } }, { id: 'kotra-dream', when: function (c) { return !c.mkAny; } }, { id: 'kita-portal' }] },
        { t: '수출 지원사업·바우처 포털', on: ['form:b2b', 'form:b2c', 'size:smallbiz', 'size:small', 'size:medium', 'size:sme'],
          items: [{ id: 'voucher-portal' }, { id: 'regional-agency' }] },
        // 협력사(2026-12-02 작가님): 맨 아래 낮은 순위. 트레이드잇=바이어 발굴(B2B), 글로벌이피=B2C 온라인 판매·쇼핑몰 입점 + B2B(온라인 B2B 플랫폼).
        // Q4에 '온라인 B2B' 보기가 따로 없어 글로벌이피는 '일반수출(B2B)'을 골라도 나온다.
        { t: '협력사', on: ['form:b2b', 'buyer', 'form:b2c', 'mall'],
          items: [
              { id: 'p-tradeit', on: ['form:b2b', 'buyer'] },
              { id: 'p-globalep', on: ['form:b2c', 'mall', 'form:b2b'] }
          ] }
    ];
    // 결과 맨 아래 고정 줄
    var FOOT_LINKS = ['roadmap', 'notices', 'ins-cases', 'k-cases'];

    // 수출 6단계 로드맵(export-roadmap.html) 연결 (2026-11-22 5단계로 시작, 2026-12-10 작가님 지시로 6단계로 재정리)
    // 실적 구간은 '규모', 로드맵 단계는 '거래 순서'라 1:1이 아니다. 먼저 볼 단계만 추천하고, 고른 어려움의 단계를 함께 보여 준다.
    var ROADMAP = {
        url: 'export-roadmap.html',
        names: ['', '수출 역량 진단', '해외시장 조사', '수출 실무 준비', '바이어 발굴', '거래 진행', '대금 회수 및 사후관리'],
        // 실적 구간 → 먼저 볼 단계. s0 은 진행 거래(q1b)가 협상·첫 주문이면 5단계(거래 진행)
        // 6단계 전환(2026-12-10): 옛 2단계 바이어→4, 옛 3단계 거래조건→5, 옛 4단계 금융·보험→6(무역보험·환리스크)
        stage: { s0: 1, s1: 4, s2: 4, s3: 5, s4: 6, s5: 6, s6: 6 },
        s0Deal: { nego: 5, order: 5 },
        // 어려운 점(Q6) → 관련 단계
        issue: { promo: 1, market: 2, cert: 3, hs: 3, support: 3, ip: 3, esg: 3, logistics: 3, buyer: 4, mall: 4, importer: 4, docs: 5, fraud: 5, fund: 5, tclaim: 6, collect: 6, factoring: 6, fx: 6, overdue: 6, indirect: 6 }
    };

    // 결과 맨 앞 '먼저 찾아볼 정보 사이트'(2026-11-24 작가님). 조건은 '또는', 이 순서대로 보인다.
    // c: { st(실적 구간 번호 0~6), item(품목 코드) }
    // 수출경험이 많지 않음 = 최근 1년 수출실적 10만 달러 미만(s0~s3, KOTRA 내수기업 수출기업화 기준과 같음)
    function mkWhy(c) { return c.mkRegion ? '목표 시장(' + c.mkLabels + ')을 골라서' : '목표 시장이 아직 미정이라서'; }
    var AI_PICKS = [
        // 옛 Q8 '전문가 상담' 조건은 질문 삭제(2026-11-24)로 뺐다
        { id: 'kotra-ai', when: function (c) { return c.st <= 3; },
          why: function () { return '수출을 시작하거나 경험을 쌓는 단계라서'; } },
        { id: 'kati', when: function (c) { return c.item('agri'); }, why: function () { return '농수산식품 수출(예정)기업이라서'; } },
        { id: 'kocei', when: function (c) { return c.item('cosmetic'); }, why: function () { return '화장품 수출(예정)기업이라서'; } },
        { id: 'kcii', when: function (c) { return c.item('cosmetic'); }, why: function () { return '화장품 수출(예정)기업이라서'; } },
        // Q5 목표 시장: 지역(6개 모두 동일)이나 '아직 미정'을 고르면(2026-11-30 작가님)
        { id: 'tribig-mkt', when: function (c) { return c.mkAny; }, why: mkWhy },
        { id: 'dream-nation', when: function (c) { return c.mkAny; }, why: mkWhy },
        { id: 'tribig-nation', when: function (c) { return c.mkAny; }, why: mkWhy }
    ];

    // 수출 형태별 참고(결과 화면 아래 작은 묶음)
    var FORM_LINKS = {
        local: ['bok-local', 'utradehub', 'kita-perf', 'k-domestic', 'qna-fx'],
        b2c:   ['c-amazon', 'gm-kosmes', 'op-semas', 'b2c', 'c-perf', 'k-domestic'],
        b2b:   ['buyer', 'doc-builder', 'k-domestic'],
        relay: ['ksure-plus', 'claim-exempt'],
        import: ['import-ins', 'customs', 'trade-stats'],
        other: []
    };

    var SHORT = {
        q2: { pre: '예비창업', startup: '창업 3년 이내', y7: '창업 3년 초과~7년 이내', y7p: '창업 7년 초과', youth: '청년', women: '여성', dis_social: '장애인·사회적', disabled: '장애인', social: '사회적', venture: '벤처', innobiz: '이노비즈', mainbiz: '메인비즈', lab: '연구소 보유', mfg: '제조업', restart: '재창업', smart: '스마트공장', senior: '중장년', proc_cert: '혁신·녹색·우수조달제품', pref_etc: '', esg_local: '소부장·ESG·비수도권', smallbiz: '소상공인', small: '소기업(소상공인 제외)', medium: '중기업', mid: '중견기업', large: '대기업', etc: '' },
        q1b: { prep: '준비 중', nego: '협상·샘플 진행 중', order: '첫 주문 받음' }
    };

    // 품목별 핵심 체크·추천 기관·교차 조건 안내(2026-11-24 8개 품목 세분화, 2026-11-30 10개로 확대)
    // 복수 품목 선택 시 결과 화면(#egItemGuide)에서 URL 기준으로 중복 제거한다.
    // 지원 비율·한도 등 해마다 바뀌는 수치는 최신 공고 확인 안내를 함께 적는다.
    var ITEM_GUIDES = {
        cosmetic: {
            priorityTip: 'EU CPNP(현지 책임자 RP·PIF 준비), 미국 FDA, 중국 NMPA 등 국가별 화장품 등록 및 라벨링 규제를 먼저 확인하세요.',
            programs: [
                { name: '해외규격인증획득지원센터', url: 'https://www.smes.go.kr/globalcerti/main.do', ext: true, desc: 'CPNP·할랄(패스트트랙) 및 NMPA 등 화장품 해외인증 비용 지원(지원 비율·한도는 최신 공고 확인)' },
                { name: '해외지식재산센터 (IP-DESK)', url: 'https://www.ip-navi.or.kr', ext: true, desc: '해외 상표 출원 비용 지원 및 K-뷰티 브랜드 무단선점·위조품 대응' },
                { name: 'KOTRA 한류박람회·유통망 협력', url: 'https://www.kotra.or.kr', ext: true, desc: 'K-뷰티 특화 해외 판촉전 및 현지 온·오프라인 유통망 입점 연계' }
            ],
            crossRule: { issues: ['cert', 'hs', 'ip'], pinTop: ['해외규격인증획득지원센터', '해외지식재산센터 (IP-DESK)'] }
        },
        agri: {
            priorityTip: '수출국 검역·성분규제·라벨링 현지화가 핵심입니다. aT 농식품글로벌성장패키지는 수출바우처와 중복 불가하므로 유리한 쪽을 선택하세요.',
            programs: [
                { name: 'aT 수출종합지원시스템', url: 'https://global.at.or.kr', ext: true, desc: '농식품글로벌성장패키지 및 현지화(라벨링·FDA·할랄 등) 지원(지원 비율·한도는 최신 공고 확인)' },
                { name: '수산물 수출정보포털 (K-Seafood)', url: 'https://www.kfishinfo.co.kr', ext: true, desc: '수산가공식품 수출 통계, 해외시장 정보 및 수산물 특화 수출지원사업' },
                { name: '해외규격인증획득지원센터', url: 'https://www.smes.go.kr/globalcerti/main.do', ext: true, desc: '할랄(패스트트랙) 및 식품 안전·규격 해외인증 비용 지원(지원 비율·한도는 최신 공고 확인)' }
            ],
            crossRule: { issues: ['support', 'buyer', 'market'], tip: '농식품 해외 판로 개척 시 aT 해외지사화·K-Food Fair·국제식품박람회 지원과 KOTRA 해외시장조사·바이어 매칭 일정을 함께 비교해 보세요.' }
        },
        consumer: {
            priorityTip: 'B2C 역직구(아마존·쇼피 등)나 해외 유통망 입점 전에 진출국 상표권 출원(IP-DESK)을 먼저 챙기세요.',
            priorityTipNonB2c: '해외 유통망 입점이나 바이어 납품 전에 진출국 상표권·디자인권 출원(IP-DESK)과 국가별 라벨링·안전 규제를 먼저 챙기세요.',
            programs: [
                { name: 'KOTRA 파워셀러·1무역관 1유통망', url: 'https://www.kotra.or.kr', ext: true, b2cOnly: true, desc: '글로벌 이커머스 파워셀러 육성 및 해외 현지 유력 유통망 입점·판촉 지원' },
                { name: 'KOTRA 해외유통망 입점·1무역관 1유통망', url: 'https://www.kotra.or.kr', ext: true, nonB2cOnly: true, desc: '해외 현지 유력 온·오프라인 유통망 및 바이어 입점·판촉 연계 지원' },
                { name: '고비즈코리아 (글로벌쇼핑몰 지원)', url: 'https://kr.gobizkorea.com', ext: true, b2cOnly: true, desc: '아마존·쇼피·큐텐 등 글로벌쇼핑몰 입점·마케팅(상품 페이지 제작·광고 등) 지원' },
                { name: '해외지식재산센터 (IP-DESK)', url: 'https://www.ip-navi.or.kr', ext: true, desc: '해외 상표·디자인 출원 비용 지원 및 현지 지재권 침해 예방' }
            ],
            crossRule: { issues: ['buyer', 'market', 'mall'], pinTop: ['KOTRA 파워셀러·1무역관 1유통망', 'KOTRA 해외유통망 입점·1무역관 1유통망', '고비즈코리아 (글로벌쇼핑몰 지원)'] }
        },
        medical: {
            priorityTip: '수출국 인허가(FDA·CE·PMDA) 및 품질인증 요건 확인이 최우선입니다. 인허가 기간과 비용을 고려해 지원사업을 먼저 확보하세요.',
            programs: [
                { name: '해외규격인증획득지원센터', url: 'https://www.smes.go.kr/globalcerti/main.do', ext: true, desc: 'CE·ISO 13485 등 시험·인증·컨설팅비 지원(세부 비율·한도는 최신 공고 확인)' },
                { name: '해외인증정보시스템 (KTL)', url: 'https://www.certinfo.kr/index.do', ext: true, desc: '국가별 강제·임의 시험인증제도 사전 조회 및 상담' },
                { name: '수출바우처 포털', url: 'https://www.exportvoucher.com', ext: true, desc: '해외규격인증 신규 취득 및 기존 인증 갱신비·연회비 바우처 활용' }
            ],
            crossRule: { stageZero: true, alert: '인허가 완료 전 선적·계약 리스크 주의 — 1:1 사전 상담을 권장합니다.' }
        },
        electronics: {
            priorityTip: '국가별 안전·전파 강제인증(CE·UL·PSE 등)과 전략물자 사전 판정, HS코드 확정을 선적 전에 반드시 마쳐야 합니다.',
            programs: [
                { name: '해외규격인증획득지원센터', url: 'https://www.smes.go.kr/globalcerti/main.do', ext: true, desc: 'EU CE, 미국 NRTL(UL) 등 500여 개 해외인증 비용 지원(세부 비율·한도는 최신 공고 확인)' },
                { name: '전략물자관리시스템 (YesTrade)', url: 'https://www.yestrade.go.kr', ext: true, desc: '전략물자 온라인 자가판정·전문판정, 수출허가 및 부적격거래자 사전 검색' },
                { name: '해외기술규제포털 (KnowTBT)', url: 'https://www.knowtbt.kr/', ext: true, desc: '국가별 전기·전자 기술규제(TBT) 동향 및 강제인증 변화 모니터링' },
                { name: '관세청 UNI-PASS', url: 'https://unipass.customs.go.kr/csp/index.do', ext: true, desc: '복합 전자기기 HS코드 품목분류 사전심사 및 수출신고필증 조회' }
            ],
            // 2026-12-02 작가님: 리튬전지 내장 제품 운송 요건 한 줄(세부 규정은 단정하지 않고 '규정 확인' 표시)
            subTip: '리튬전지가 들어간 제품은 운송 시 별도 서류·포장 요건이 있을 수 있으니 운송사·포워더에 확인하세요.',
            subChk: '규정 확인',
            crossRule: { issues: ['cert', 'hs'], pinTop: ['해외규격인증획득지원센터', '전략물자관리시스템 (YesTrade)'] }
        },
        industrial: {
            priorityTip: 'B2B 거래 특성상 전략물자 여부, FTA 원산지 기준, 간접수출 시 구매확인서 발급과 선적전 금융·보증 설계가 중요합니다.',
            programs: [
                { name: 'KOTRA 글로벌 파트너링 (GP)', url: 'https://www.kotra.or.kr', ext: true, desc: '글로벌 제조 대기업 조달 수요 맞춤 1:1 수출상담 및 공급망 진입 지원' },
                { name: '전략물자관리시스템 (YesTrade)', url: 'https://www.yestrade.go.kr', ext: true, desc: '기계·소재·부품의 전략물자 해당 여부 사전 판정 및 수출통제 대응' },
                { name: 'KTNET uTradeHub', url: 'https://www.utradehub.or.kr', ext: true, desc: '간접수출 시 구매확인서·내국신용장 발급 및 간접수출실적증명 처리' },
                { name: 'Trade NAVI', url: 'https://www.kita.net/tradeNavi/tariffRegulation/main.do', ext: true, desc: '국가·품목별 관세율, FTA 원산지 결정기준 및 비관세장벽 통합 조회' }
            ],
            // 2026-12-15 평가서: 기계·소재 문구를 나누고(아래 machinery·materials), 수출실적 0 + 계약 구간(수출신용보증 제외)에서는 tipDeal을 쓴다
            crossRule: { issues: ['fund', 'collect', 'factoring'],
                tip: '기계·장비 등 고액·장기 제작 건은 선적전 수출신용보증과 단계별 대금결제 조건을 함께 설계하세요.',
                tipDeal: '기계·장비 등 고액·장기 제작 건은 선금·중도금 등 단계별 대금결제 조건을 먼저 정하고, 단기수출보험을 함께 검토하세요.' }
        },
        service: {
            priorityTip: '무형 서비스는 일반 통관(수출신고필증)이 없으므로 용역 계약서와 외화입금증명 등 무체물 수출실적 인정 절차를 챙겨야 합니다.',
            programs: [
                { name: '무역보험공사 서비스수출보험 (서비스종합보험·일시결제방식)', url: 'trade-insurance.html#ksure-service', ext: false, desc: '문화콘텐츠·SW·디자인·컨설팅·용역 등 서비스 수출대금 미회수에 대비하는 한국무역보험공사 보험(결제기간 180일 이하, 부보율 중소 100%·중견 97.5%·대기업 95%)' },
                { name: '콘텐츠수출플랫폼 (WelCon)', url: 'https://welcon.kocca.kr', ext: true, desc: '한국콘텐츠진흥원 운영, 캐릭터·SW·콘텐츠 등 무형 서비스 해외 진출 지원' },
                { name: 'KOTRA 서비스 거점 지원', url: 'https://www.kotra.or.kr', ext: true, desc: '콘텐츠·SW·프랜차이즈 등 서비스업 해외 거점 및 브랜드 마케팅 지원' },
                { name: '무역협회 TradePro', url: 'https://kita.net/tradePro/tradeProMain/tradeProMain.do', ext: true, desc: '용역 계약·세무·무체물 수출실적 인정 등 분야별 전문가 온라인 무료 상담' }
            ],
            crossRule: {
                issues: ['docs'],
                extraPrograms: [{ name: '계약서 작성기', url: 'contract-builder.html', ext: false, desc: '서비스·용역 거래 조건에 맞는 계약서 초안과 추천 조항을 만듭니다.' }],
                pinTop: ['계약서 작성기', '무역협회 TradePro']
            }
        },
        etc: {
            priorityTip: '품목의 정확한 HS코드 확정과 수출국 규제 여부를 먼저 확인한 뒤 맞춤 지원사업을 매칭하는 것이 안전합니다.',
            programs: [
                { name: '수출플러스지원단', url: 'https://www.export119.go.kr', ext: true, desc: '통관·물류·금융·인증 등 범부처 수출 현장 애로사항 원스톱 접수 및 해결' },
                { name: '무역협회 TradePro', url: 'https://kita.net/tradePro/tradeProMain/tradeProMain.do', ext: true, desc: '관세·물류·계약·마케팅 등 무역 현장 전문가 온라인 무료 상담' },
                { name: '오주현 경영지도사 1:1 수출 컨설팅', url: 'index.html#contact', ext: false, desc: '품목·수출단계·자금 상황에 맞춘 1:1 무료 맞춤 설계 상담 신청' }
            ]
        }
    };
    // 2026-11-30 10개 세분화: 새 품목은 옛 묶음의 안내·추천 기관을 그대로 이어받는다(새 추천 추가 없음).
    ITEM_GUIDES.fashion = ITEM_GUIDES.consumer;
    ITEM_GUIDES.living = ITEM_GUIDES.consumer;
    ITEM_GUIDES.machinery = ITEM_GUIDES.industrial;
    // 소재·부품은 기계 문구('고액·장기 제작')가 맞지 않아 교차 조건 문구만 따로 둔다(2026-12-15 평가서). 나머지는 같다
    ITEM_GUIDES.materials = {
        priorityTip: ITEM_GUIDES.industrial.priorityTip,
        programs: ITEM_GUIDES.industrial.programs,
        crossRule: { issues: ['fund', 'collect', 'factoring'],
            tip: '소재·부품 공급 계약은 결제 조건과 선적 전 자금·보증을 함께 설계하세요.',
            tipDeal: '소재·부품 공급 계약은 결제 조건(선금 비율 등)을 먼저 정하고, 단기수출보험을 함께 검토하세요.' }
    };

    // 품목·목표 시장이 함께 맞을 때 '품목별 핵심 체크·추천 기관' 맨 위에 붙이는 협력사(2026-12-02 작가님).
    // items·markets는 각각 하나라도 고르면 해당(둘 다 맞아야 표시). 중국은 Q5 '중국·일본'(cnjp) 보기로 판단한다.
    // 2026-12-02 작가님: 비엔알무역은 가이드 추천에서 뺐다(협력사 화면 카드는 그대로). 지금은 비어 있다.
    // 형식 예: { items: ['machinery'], markets: ['cnjp'], badge: '협력사', name, url, ext: false, desc }
    var PARTNER_PICKS = [];

    // 실무 체크 포인트(결과 화면 #egPractice, 2026-12-02 작가님). Q6 어려운 점(issues)이나 Q7 결제(pays) 중 하나라도 맞으면 표시.
    // 추천 순위·기관 목록에는 영향을 주지 않는 안내 문구만 둔다. insure는 무보 안내 한 줄로, 수출실적 0 + 계약 보유 구간(무보 제외)에서는 뺀다.
    var PRACTICE_TIPS = [
        { issues: ['cert'], label: '견적 전 확인',
          text: '견적 전에 목표국의 인증·규제와 운송 조건을 확인하고, 관련 비용과 기간을 견적에 반영하세요.' },
        { issues: ['buyer'], label: '자료 준비',
          text: '바이어 문의에 바로 답할 수 있도록 영문 제품 자료와 가격을 미리 준비해 두세요.' },
        { issues: ['buyer'], label: '바이어 발굴',
          text: '관심 있을 만한 바이어를 찾아 먼저 연락해 보세요.' },
        { issues: ['buyer'], pays: ['deferred', 'collection'], label: '가격 협상',
          text: '가격 조정 요청을 받으면 단가와 함께 주문 수량, 결제조건도 같이 협의해 보세요.',
          insure: { text: '외상 거래라면 무역보험도 검토하세요.', t: '단기수출보험 안내', u: 'trade-insurance.html#short' } }
    ];

    // 로드맵 1단계 '수출 역량 진단' 체크리스트(export-roadmap.html#self-check, 2026-12-10 작가님 10문항) 결과 반영.
    // 이 기기 localStorage 'rmSelfCheck'에 체크 결과가 있으면 '아직' 항목마다 아래 링크에 작은 점수(pts)를 더한다.
    // 링크는 작가님 원문 '다음 행동' 3묶음(가격·단가·서류 / 인증·규제·통계 / 자금·무역보험·우대)에 맞춘 사이트 안 기존 링크만 쓴다.
    var SELF_CHECK = {
        key: 'rmSelfCheck',
        url: 'export-roadmap.html#self-check',
        names: ['', '제품·스펙 자료', '수출 견적 기준', 'HS코드 확인', '해외인증·규제 점검', '물류·수출신고',
            '판매·고객 응대', '시장·판매 채널', '제작·운영 자금', '대금·환리스크 대비', '우대·지원제도 확인'],
        recs: {
            1: [['export-mail', 2], ['doc-builder', 2]],
            2: [['export-calc', 3]],
            3: [['trade-stats', 2], ['customs', 2]],
            4: [['cert', 3]],
            // 2026-12-25 작가님: 5번 물류·수출신고, 6번 판매·고객 응대로 바꾸고 무역사기는 9번으로 옮김
            5: [['c-logi', 2], ['customs', 2]],
            6: [['export-mail', 2], ['trade-claim', 2]],
            // 2026-12-15 평가서: 7번(시장)은 유망시장·해외시장조사, 8번(자금)은 정책자금 안내도 함께 올린다
            7: [['trade-stats', 2], ['k-market', 2]],
            8: [['policy-fund', 2], ['pref-cond', 2]],
            9: [['credit', 2], ['fx', 2], ['$ins', 2], ['fraud', 2]],
            10: [['pref-cond', 3], ['voucher', 2]]
        }
    };

    window.EG_MAP = {
        version: MAP_VERSION,
        stages: STAGES,
        revenues: REVENUES,
        deals: DEALS,
        regions: REGIONS,
        matchRegionalShinbo: matchRegionalShinbo,
        calendarHints: CALENDAR_HINTS,
        mssLinks: MSS_LINKS,
        issues: ISSUES,
        issueOrder: ISSUE_ORDER,
        issueHelp: ISSUE_HELP,
        prefVals: PREF_VALS.concat(LEGACY_PREF_VALS),
        questions: QUESTIONS,
        links: LINKS,
        programs: PROGRAMS,
        // 소기업(소상공인 제외)에게 소진공 자금을 맨 뒤 참고로 보여 줄 때 붙이는 단서(2026-12-09 작가님 원문)
        smallSemasNote: '예외적으로 검토할 수 있는 경우 — 소상공인 유예기업 및 성장 연계: 소상공인 기준을 초과했더라도 법령상 소상공인 유예기업에 해당하거나, 소진공 지원사업(혁신성장촉진자금 졸업후보기업, 강한 소상공인, LIPSⅠ·Ⅱ 등)을 거쳐 소기업 규모로 성장한 기업은 중진공 마일스톤자금 등 연계 자금을 검토할 수 있습니다.',
        etcKeywords: ETC_KEYWORDS,
        q2ProcOpts: Q2_PROC_OPTS,
        q2EtcKeywords: Q2_ETC_KEYWORDS,
        extra: EXTRA,
        footLinks: FOOT_LINKS,
        aiPicks: AI_PICKS,
        roadmap: ROADMAP,
        stageMap: STAGE_MAP,
        formLinks: FORM_LINKS,
        dealFund: DEAL_FUND,
        itemGuides: ITEM_GUIDES,
        partnerPicks: PARTNER_PICKS,
        practiceTips: PRACTICE_TIPS,
        selfCheck: SELF_CHECK,
        itemAlias: ITEM_ALIAS,
        short: SHORT
    };
})();
