/**
 * 수출 가이드 도구 (export-guide.html) 응답 저장용 Google Apps Script
 *
 * [설치]
 * 1) 새 구글 시트를 만든다(이름 예: "수출 가이드 응답"). 시트 탭 'Responses'는 이 스크립트가 자동으로 만든다.
 * 2) 시트 메뉴 확장 프로그램 > Apps Script 에 이 파일 내용을 통째로 붙여 넣고 저장한다.
 * 3) 배포 > 새 배포 > 유형: 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포 후 나오는 웹 앱 URL(…/exec)을 복사한다.
 * 4) export-guide.js 맨 위의 GUIDE_URL 에 그 URL을 넣고 올린다.
 *    (비어 있으면 페이지는 저장 동의 상자를 숨기고 결과만 보여 준다.)
 * 5) 이 파일을 고치면 배포 관리에서 새 버전으로 다시 배포해야 반영된다.
 * (상담 신청·방명록·핫이슈 스크립트와는 별도 스크립트·별도 시트로 쓴다.)
 *
 * [성격] 쓰기 전용이다. doGet 이 없으므로 웹에서 시트 내용을 읽을 길이 없다.
 *   이름·연락처·이메일은 받지 않는다. 방문자는 동의했을 때만 익명 응답과 접수번호를 보낸다.
 *   '내 이전 결과'는 방문자 브라우저(localStorage)에만 있다.
 *
 * [열] 접수번호 / 저장시각 / 수출실적(Q1) / 진행 거래(2번 질문, 2026-11-24부터 모두에게) / 창업 연차·규모(Q2, 복수) / 품목(Q3, 복수) / 수출형태(Q4) /
 *      시장(Q5) / 어려운 점(Q6) / 결제방식(Q7) / 필요(Q8) / 추천(먼저 볼 곳 id) / 매핑버전 / 상담이동 / 상태 / 어려운점_기타(Q6 '기타'에 적은 글, 100자) /
 *      매출실적(Q1, 17열 Q) / 이번건_계약금액(진행 거래가 협상·주문일 때 그 한 건의 금액, 18열 R) /
 *      소재지(17개 시·도, 19열 S) / 수출준비도(구버전 호환, 20열 T) / 우대조건_기타(Q2 '기타 우대조건'에 적은 글, 21열 U) /
 *      역량진단_아직(로드맵 1단계 체크리스트에서 '아직'인 항목, 이 기기에 체크 결과가 있을 때만, 22열 V, 2026-12-10)
 *   상담이동: 결과 화면에서 '상담 신청서로' 누르면 form, '카카오톡' 누르면 kakao 가 적힌다.
 *   상태: 정상 / 검토대기(1분에 30건 넘게 몰릴 때 자동) — 통계 낼 때 검토대기 행은 걸러 본다.
 * [삭제 요청] 방문자가 접수번호로 삭제를 요청하면 해당 행을 지운다(처리방침 안내).
 * [보유 기간] 3년. 저장시각이 3년 지난 행은 작가님이 정리한다.
 *
 * [홈 사이트 검색어 익명 집계] (2026-11-30 추가, 같은 웹 앱 주소·같은 시트의 'Searches' 탭, 자동 생성)
 *   홈 검색창(js/site-search.js)이 action=search 로 검색어 한 건을 보낸다. 동의 상자는 없고 검색창 아래에 안내한다.
 *   열: 저장시각 / 검색어(60자, 전화번호·이메일 모양은 [가림]) / 결과수 / 누른결과(결과 제목) / 상태
 *   쓰임: 자주 찾는데 결과가 0건이거나 엉뚱한 표현을 data/site-search.json 키워드에 보강한다.
 *   보유 기간 1년. 저장시각이 1년 지난 행은 작가님이 정리한다.
 *
 * [로드맵 1단계 수출 역량 진단 체크리스트] (2026-12-10 추가, 같은 웹 앱 주소·같은 시트의 'SelfCheck' 탭, 자동 생성)
 *   export-roadmap.js 가 방문자가 저장에 동의(선택, 기본 꺼짐)했을 때만 action=selfcheck 로 10문항 예/아직을 보낸다. 이름·연락처는 받지 않는다.
 *   열: 저장시각 / 아직_개수 / 아직_항목 / 응답(1~10번, 예/아직) / 상태(1분에 30건 넘게 몰리면 검토대기)
 *   보유 기간 3년(수출 가이드 응답과 같음).
 *
 * [90일 수출 실행계획] (2026-12-10 추가, 같은 웹 앱 주소·같은 시트의 'Plans' 탭, 자동 생성)
 *   export-plan.js 가 방문자가 '컨설턴트와 함께 관리(시트 저장)'에 동의(선택, 기본 꺼짐)하고 비밀번호를 정했을 때만
 *   action=plan_save 로 계획을 저장하고, action=plan_load 로 계획번호+비밀번호로 다시 연다. 기업명·이름·연락처 칸은 없다.
 *   열: 계획번호 / 만든시각 / 마지막수정 / 계획별칭 / 가이드요약 / 진행률 / 완료·전체 / 다음목표일 / 미완료과제 / 고객메모 /
 *       컨설턴트메모(작가님이 시트에 직접 적는 칸, 고객 화면에 읽기 전용으로 보인다. 스크립트는 이 칸을 덮어쓰지 않는다) /
 *       데이터(계획 전체 JSON) / 비밀번호해시 / 동의 / 상태
 *   비밀번호는 해시만 저장한다(소금값은 스크립트 속성 XP_SALT, 처음 저장할 때 자동 생성). 비밀번호를 연속으로 틀리면 10분 동안 막는다.
 *   보유 기간 3년(마지막 수정 기준). 계획번호로 삭제를 요청하면 행을 지운다.
 *
 * [홈 상담 신청] (2026-11-30 추가, 옛 상담 전용 스크립트·시트를 대신한다. 같은 시트의 'Consultations' 탭, 자동 생성)
 *   홈 상담 양식(script.js)이 action=consult 로 보낸다. 수출 가이드의 '상담 신청하기'도 같은 홈 양식을 거친다.
 *   열: 접수시각 / 기업명 / 성함 / 연락처 / 이메일 / 상담요청내용 / 동의 / 메일발송
 *   옛 스크립트와 같게: 행을 먼저 저장하고, 숨은 칸(website)이 비어 있을 때만 작가님 알림 메일과 신청자 접수 확인 메일을 보낸 뒤
 *   '메일발송' 열에 Y 를 적는다(접수 확인 메일은 실패해도 접수는 유지).
 *   상담 신청 시 완료한 셀프체크·수출 가이드·90일 수출 실행계획(selfcheck_report·guide_report·plan_report)이 함께 오면
 *   통합 결과 PDF + TXT 파일로 만들어 운영자 알림 메일과 신청자 접수 확인 메일 양쪽에 모두 첨부한다(2026-12-14).
 *   메일 발송 권한이 필요하므로, 처음 붙여 넣은 뒤 편집기에서 testMail(또는 testReportMail)을 한 번 실행해 확인하고 '새 버전'으로 배포한다.
 *   보유 기간: 상담 완료 후 3년(개인정보 처리방침).
 */

var SHEET_NAME = 'Responses';
var HEAD = ['접수번호', '저장시각', '수출실적', '진행거래', '연차·규모', '품목', '수출형태', '시장', '어려운점', '결제방식', '필요', '추천', '매핑버전', '상담이동', '상태', '어려운점_기타', '매출실적', '이번건_계약금액', '소재지', '수출준비도', '우대조건_기타', '역량진단_아직'];
var COL_CONTACT = 14;
var COL_ETC = 16;   // 2026-11-22 맨 끝에 추가: 기존 열(상담이동 14·상태 15) 위치는 그대로
var COL_REV = 17;   // 2026-11-23 맨 끝에 추가: 전년도 매출실적 5단계(기존 열 위치 유지)
var COL_DEAL = 18;  // 2026-11-24 맨 끝(R열)에 추가: 진행 거래 계약금액 5구간. 그 전 행은 빈칸
var COL_REG = 19;   // 2026-12-05 맨 끝(S열)에 추가: 사업장 소재지(17개 시·도, 선택). 그 전 행은 빈칸
var COL_READY = 20; // 2026-12-06 맨 끝(T열)에 추가: 수출 준비도(구버전 호환). 그 전 행은 빈칸
var COL_Q2ETC = 21; // 2026-12-07 맨 끝(U열)에 추가: Q2 기타 우대조건 직접 입력(100자). 그 전 행은 빈칸
var COL_SC = 22;    // 2026-12-10 맨 끝(V열)에 추가: 로드맵 1단계 수출 역량 진단 체크에서 '아직'인 항목(체크하지 않았으면 빈칸)
var MAX_TOTAL = 2000;
var BURST = 30;   // 1분 동안 이보다 많이 들어오면 '검토대기'

var SEARCH_SHEET = 'Searches';
var SEARCH_HEAD = ['저장시각', '검색어', '결과수', '누른결과', '상태'];
var SEARCH_BURST = 60;   // 1분 동안 검색어가 이보다 많이 들어오면 '검토대기'

// 로드맵 1단계 수출 역량 진단 체크리스트(export-roadmap.html#self-check, 2026-12-10) 익명 저장. 같은 시트의 'SelfCheck' 탭(자동 생성)
var SC_SHEET = 'SelfCheck';
var SC_HEAD = ['저장시각', '아직_개수', '아직_항목', '응답(1~10번, 예/아직)', '상태'];
var SC_NAMES = ['', '제품·스펙 자료', '수출 견적 기준', 'HS코드 확인', '해외인증·규제 점검', '법령·거래 리스크',
  '수출·외환 인프라', '시장·판매 채널', '제작·운영 자금', '대금·환리스크 대비', '우대·지원제도 확인'];
var SC_BURST = 30;

var CONSULT_SHEET = 'Consultations';
var CONSULT_HEAD = ['접수시각', '기업명', '성함', '연락처', '이메일', '상담요청내용', '동의', '메일발송'];
var OWNER_EMAIL = 'happyojh@gmail.com';

// 페이지(export-guide-map.js)의 코드 → 시트에 적을 한글. 여기 없는 코드는 버린다.
var L = {
  q1: { s0: '없음', s1: '1천 달러 미만', s2: '1천~1만 달러', s3: '1만~10만 달러', s4: '10만~100만 달러', s5: '100만~1천만 달러', s6: '1천만 달러 이상' },
  q1r: { r0: '매출 없음', r1: '1억 원 미만', r2: '1억~5억 원 미만', r3: '5억~20억 원 미만', r4: '20억~100억 원 미만', r5: '100억 원 이상' },
  q1b: { prep: '진행 거래 없음(준비 중)', nego: '협상·샘플 진행', order: '주문(계약) 받음' },
  q1c: { d1: '1천 달러 미만', d2: '1천~1만 달러 미만', d3: '1만~10만 달러 미만', d4: '10만~50만 달러 미만', d5: '50만 달러 이상' },
  q2: { pre: '예비창업자', startup: '창업 3년 이내', y7: '3년 초과~7년 이내', y7p: '7년 초과', youth: '청년기업(만 39세 이하)', women: '여성기업', dis_social: '장애인·사회적기업', disabled: '장애인기업', social: '사회적기업', venture: '벤처기업', innobiz: '이노비즈', mainbiz: '메인비즈', lab: '기업부설연구소·전담부서', mfg: '제조업', restart: '재창업기업', senior: '중장년기업', proc_cert: '혁신·녹색·우수조달제품', pref_etc: '우대조건 기타', esg_local: '소부장·ESG·비수도권 등', smallbiz: '소상공인', small: '소기업(소상공인 제외)', medium: '중기업', mid: '중견기업', large: '대기업', etc: '기타' },
  q2reg: { seoul: '서울', gyeonggi: '경기', incheon: '인천', busan: '부산', daegu: '대구', gwangju: '광주', daejeon: '대전', ulsan: '울산', sejong: '세종', gangwon: '강원', chungbuk: '충북', chungnam: '충남', jeonbuk: '전북', jeonnam: '전남', gyeongbuk: '경북', gyeongnam: '경남', jeju: '제주' },
  q2ready: { cat: '영문 카탈로그·소개서', lang: '외국어 응대', hs: 'HS코드 확정', cert: '수출국 인증 보유' },
  q3: { cosmetic: '화장품·뷰티', agri: '농수산·가공식품', fashion: '패션·의류·섬유', living: '생활·리빙·일반소비재', medical: '의료기기·바이오·헬스케어', electronics: '전기·전자·IT기기', machinery: '기계·장비·산업설비', materials: '소재·부품·화학', service: '서비스·SW·콘텐츠', etc: '기타', consumer: '생활·패션·일반소비재', industrial: '기계·장비·소재·부품' },
  q4: { local: '로컬 수출', b2c: 'B2C 온라인 판매', b2b: '일반수출(B2B)', relay: '중계무역', import: '수입', other: '기타' },
  q5: { undecided: '미정', cnjp: '중국·일본', sea: '동남아', na: '미국·캐나다', eu: '유럽', mea: '중동·아프리카', other: '그 밖의 지역' },
  q6: { buyer: '바이어 발굴', docs: '서류·계약서', collect: '대금 미회수', importer: '수입자 신용조사', factoring: '수출채권 유동화', tclaim: '무역클레임', fx: '환율', fund: '자금', cert: '해외인증·규제', hs: 'HS코드·관세·통관·FTA', support: '정부지원사업', fraud: '무역사기', market: '시장 선택', logistics: '물류·배송', overdue: '연체·미수금 회수', mall: '해외 온라인 쇼핑몰 입점', ip: '해외 상표권·특허(IP)', promo: '해외 마케팅·영문 홍보물', esg: 'ESG 대응', indirect: '구매확인서·영세율·수출실적', etc: '기타' },
  q7: { prepay: '선수금', lc: '신용장(L/C)', collection: '추심(D/P, D/A)', deferred: '외상거래', other: '기타', unknown: '아직 모름' },
  q8: { info: '자료·도구', market: '시장·바이어', fund: '자금·보험·지원사업', consult: '상담', tool: '자료·도구' }
};

// '아직' 번호 목록(예: '2,4,9' 또는 'none') → 항목 이름. 잘못된 값은 버린다
function scList_(v) {
  v = String(v || '');
  if (v === 'none') return '없음(모두 예)';
  var out = [];
  v.split(',').slice(0, 10).forEach(function (n) {
    n = Number(n);
    if (n >= 1 && n <= 10 && out.indexOf(SC_NAMES[n]) < 0) out.push(SC_NAMES[n]);
  });
  return out.join(', ');
}

// 체크리스트 한 건 저장: sc = 10글자(y 예 / n 아직 / - 빈칸)
function saveSelfCheck_(p) {
  var sc = String(p.sc || '');
  if (!/^[yn-]{10}$/.test(sc)) return json_({ result: 'error', message: 'bad sc' });
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (err) { return json_({ result: 'error', message: 'busy' }); }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(SC_SHEET);
    if (!sh) {
      sh = ss.insertSheet(SC_SHEET);
      sh.appendRow(SC_HEAD);
      sh.setFrozenRows(1);
    }
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get('sc_burst') || 0) + 1;
    cache.put('sc_burst', String(n), 60);
    var no = [], ans = [];
    for (var i = 0; i < 10; i++) {
      var c = sc.charAt(i);
      if (c === 'n') no.push(SC_NAMES[i + 1]);
      ans.push((i + 1) + (c === 'y' ? ' 예' : c === 'n' ? ' 아직' : ' -'));
    }
    var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    sh.appendRow([Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'), no.length, no.join(', ') || '없음(모두 예)', ans.join(' / '), n > SC_BURST ? '검토대기' : '정상']);
    return json_({ result: 'success' });
  } finally {
    lock.releaseLock();
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange('B:B').setNumberFormat('@');
  }
  if (!sh.getRange(1, COL_ETC).getValue()) sh.getRange(1, COL_ETC).setValue(HEAD[COL_ETC - 1]);   // 예전 시트에도 새 열 제목을 붙인다
  if (!sh.getRange(1, COL_REV).getValue()) sh.getRange(1, COL_REV).setValue(HEAD[COL_REV - 1]);
  if (!sh.getRange(1, COL_DEAL).getValue()) sh.getRange(1, COL_DEAL).setValue(HEAD[COL_DEAL - 1]);
  if (!sh.getRange(1, COL_REG).getValue()) sh.getRange(1, COL_REG).setValue(HEAD[COL_REG - 1]);
  if (!sh.getRange(1, COL_READY).getValue()) sh.getRange(1, COL_READY).setValue(HEAD[COL_READY - 1]);
  if (!sh.getRange(1, COL_Q2ETC).getValue()) sh.getRange(1, COL_Q2ETC).setValue(HEAD[COL_Q2ETC - 1]);
  if (!sh.getRange(1, COL_SC).getValue()) sh.getRange(1, COL_SC).setValue(HEAD[COL_SC - 1]);
  return sh;
}

function one_(key, v) {
  v = String(v || '');
  return L[key][v] || '';
}

function many_(key, v) {
  var out = [];
  String(v || '').split(',').slice(0, 30).forEach(function (c) {
    var t = L[key][c];
    if (t && out.indexOf(t) < 0) out.push(t);
  });
  return out.join(', ');
}

// '기타'에 적은 글: 한 줄·100자로 자르고, 수식으로 읽히지 않게 = + - @ 로 시작하면 앞에 ' 를 붙인다
function text_(v) {
  var t = String(v || '').replace(/[\r\n\t\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

function ids_(v) {
  return String(v || '').split(',').slice(0, 12).filter(function (c) {
    return /^[a-z0-9-]{1,30}$/.test(c);
  }).join(', ');
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var hit = sh.getRange(2, 1, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return hit ? hit.getRow() : 0;
}

// 검색어: 한 줄·60자, 전화번호·이메일처럼 보이는 부분은 [가림], 수식으로 읽히지 않게 앞에 ' 를 붙인다
function query_(v) {
  var t = String(v || '').replace(/[\r\n\t\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  t = t.replace(/[^\s@]+@[^\s@]+/g, '[가림]').replace(/0\d{1,2}[\s\-.]?\d{3,4}[\s\-.]?\d{4}/g, '[가림]');  // 전화번호 모양(HS코드 6자리 등은 남긴다)
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

function saveSearch_(p) {
  var q = query_(p.q);
  if (!q) return json_({ result: 'error', message: 'empty' });
  var count = Math.max(0, Math.min(999, parseInt(p.n, 10) || 0));
  var picked = text_(p.pick).slice(0, 60);
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (err) { return json_({ result: 'error', message: 'busy' }); }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(SEARCH_SHEET);
    if (!sh) {
      sh = ss.insertSheet(SEARCH_SHEET);
      sh.appendRow(SEARCH_HEAD);
      sh.setFrozenRows(1);
      sh.getRange('A:B').setNumberFormat('@');
    }
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get('ss_burst') || 0) + 1;
    cache.put('ss_burst', String(n), 60);
    var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    sh.appendRow([Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'), q, count, picked, n > SEARCH_BURST ? '검토대기' : '정상']);
    return json_({ result: 'success' });
  } finally {
    lock.releaseLock();
  }
}

// 상담 칸: 수식으로 읽히지 않게 = + - @ 로 시작하면 앞에 ' 를 붙인다(화면에는 그대로 보인다)
function cell_(v, max) {
  var t = String(v || '').slice(0, max);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

// 셀프체크·수출 가이드·90일 실행계획 통합 보고서(PDF + TXT) 생성 헬퍼 (2026-12-14 고객친화 4단 요약 개편)
var MAX_REPORT = 150000;
var MAX_SUB_REPORT = 50000;
var SITE_ORIGIN_ = 'https://www.littlestar.co.kr/';
var GUIDE_FALLBACK_URL_ = SITE_ORIGIN_ + 'export-guide.html';
var PLAN_PAGE_URL_ = SITE_ORIGIN_ + 'export-plan.html';
var CONTACT_URL_ = SITE_ORIGIN_ + 'index.html#contact';
var KAKAO_URL_ = 'https://open.kakao.com/o/sYyKojDh';

function parseJson_(raw, maxLen) {
  var s = String(raw || '').slice(0, maxLen || MAX_REPORT);
  if (!s) return null;
  try {
    var o = JSON.parse(s);
    return (o && typeof o === 'object') ? o : null;
  } catch (e) {
    return null;
  }
}

function esc_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl_(u) {
  u = String(u || '').trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[a-z0-9-]+\.html([?#].*)?$/i.test(u)) return SITE_ORIGIN_ + u;
  return '';
}

function safeFilePart_(s) {
  return String(s || '')
    .replace(/[\r\n\t\u0000-\u001f\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

function keepUnits_(s) {
  return String(s == null ? '' : s)
    .replace(/(\d+(?:[.,]\d+)?(?:천|만|억)?)\s+(원|달러|건|개|일째|개월|년)/g, '$1\u00a0$2')
    .replace(/(오늘)\s+(\d+일째)/g, '$1\u00a0$2');
}

function cleanUrgentMsg_(s) {
  var t = String(s || '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^\[?긴급\s*안내(?:\s*[\(（—\-][^\)）\]]*[\)）\]])?\s*:?\s*/i, '');
  t = t.replace(/아래\s*버튼으로\s*긴급\s*1:1\s*상담을\s*신청해\s*주시면/, '리틀스타 긴급 1:1 상담을 신청해 주시면');
  return t.trim();
}

function stripBoilerplate_(t) {
  return t
    .replace(/(^|\.\s+)(?:세부\s*(?:요건|조건|내용|사항|기준|절차|일정)|모집\s*시기|일부\s*수치·제도|한도·금리·업종\s*등\s*세부)[^.]*?(?:공고를\s*확인하세요|확인이\s*필요합니다|확인하세요)\.?\s*$/g, function (_, p1) {
      return p1 === '' ? '' : '.';
    })
    .replace(/\s*,\s*(?:신보|기보|중진공|소진공|관할\s*재단|개별)\s*공고\s*확인\)/g, ')')
    .replace(/\.{2,}$/, '.')
    .trim();
}

function shortDesc_(s, maxLen) {
  var t = stripBoilerplate_(String(s || '').replace(/\s+/g, ' ').trim());
  var lim = maxLen || 145;
  if (t.length <= lim) return t;

  var depth = 0, lastSent = -1, lastClause = -1, lastTopSpace = -1;
  var minSent = Math.floor(lim * 0.45);
  for (var i = 0; i < t.length && i < lim; i++) {
    var ch = t.charAt(i);
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    if (depth === 0) {
      if (ch === '.') {
        var prev = i > 0 ? t.charAt(i - 1) : '';
        var next = i + 1 < t.length ? t.charAt(i + 1) : '';
        var isDec = /\d/.test(prev) && /\d/.test(next);
        var isDom = /[a-z0-9]/i.test(prev) && /[a-z0-9]/i.test(next);
        if (!isDec && !isDom && (next === '' || next === ' ') && i >= minSent) lastSent = i;
      } else if (ch === ')' && i >= lim * 0.48) {
        lastClause = i;
      } else if ((ch === ',' || ch === '·') && i >= lim * 0.52) {
        lastClause = i - 1;
      } else if (ch === ' ') {
        lastTopSpace = i;
      }
    }
  }
  if (lastSent >= minSent) return t.slice(0, lastSent + 1).trim();

  var d2 = 0;
  for (var j = 0; j < t.length && j < lim + 30; j++) {
    var c2 = t.charAt(j);
    if (c2 === '(') d2++;
    else if (c2 === ')' && d2 > 0) d2--;
    if (j >= lim && d2 === 0 && c2 === '.') {
      var p2 = j > 0 ? t.charAt(j - 1) : '';
      var n2 = j + 1 < t.length ? t.charAt(j + 1) : '';
      if (!(/\d/.test(p2) && /\d/.test(n2)) && !(/[a-z0-9]/i.test(p2) && /[a-z0-9]/i.test(n2)) && (n2 === '' || n2 === ' ')) {
        return t.slice(0, j + 1).trim();
      }
    }
  }

  var cutIdx = lastClause >= lim * 0.48 ? lastClause + 1 : (lastTopSpace >= lim * 0.5 ? lastTopSpace : lim);
  var out = t.slice(0, cutIdx).replace(/[\s,·:\-/(]+$/, '').trim();
  var openP = out.lastIndexOf('('), closeP = out.lastIndexOf(')');
  if (openP > closeP) out = out.slice(0, openP).replace(/[\s,·:\-/]+$/, '').trim();
  return out ? (out + '…') : (t.slice(0, lim) + '…');
}

function guideResultUrl_(rep) {
  var u = safeUrl_(rep && rep.resultUrl);
  return u || GUIDE_FALLBACK_URL_;
}

function planPageUrl_(pl) {
  var u = safeUrl_(pl && pl.planUrl);
  return u || PLAN_PAGE_URL_;
}

// 상담 요청 내용에서 자동 붙여넣기 요약을 제외하고 신청자가 직접 적은 추가 문의만 추출
function extractUserNote_(msg) {
  var s = String(msg || '').trim();
  if (!s) return '';
  var marker = '(상담 요청 추가 내용):';
  var idx = s.indexOf(marker);
  if (idx >= 0) {
    return s.slice(idx + marker.length).trim();
  }
  if (/^\[(함께 전달되는 결과|수출 가이드 결과|90일 수출 실행계획|1단계 수출 역량 체크)/.test(s)) {
    return '';
  }
  return s;
}

function bundleTitle_(sc, rep, pl, p) {
  var co = p && p.company ? String(p.company).trim() : '';
  var prefix = co ? (co + ' ') : '리틀스타 ';
  if (rep && pl) return prefix + '수출 가이드 및 90일 실행계획 보고서';
  if (rep && sc) return prefix + '수출 역량 진단 및 수출 가이드 보고서';
  if (rep) return prefix + '맞춤 수출 가이드 보고서';
  if (pl) return prefix + '90일 수출 실행계획 보고서';
  if (sc) return prefix + '1단계 수출 역량 셀프체크 보고서';
  return prefix + '수출 상담 참고 보고서';
}

function bundleLabel_(sc, rep, pl) {
  var parts = [];
  if (sc) parts.push('셀프체크');
  if (rep) parts.push('수출가이드');
  if (pl) parts.push('90일계획');
  return parts.join('·');
}

// 구버전(v1) summary 텍스트에서도 1-1 구조화 프로필을 복원할 수 있는 폴백 파서
function inferProfile_(rep) {
  if (rep && rep.profile && typeof rep.profile === 'object') return rep.profile;
  var p = {
    exportPerf: '', stageCode: '', dealState: '', dealCode: '', revenue: '', dealAmount: '',
    region: '', regionShort: '', nonCapital: false, companyAttr: '', q2Codes: [],
    items: '', markets: '', marketCodes: [], channels: '', channelCodes: [],
    payments: '', paymentCodes: [], issues: '', issueCodes: [], issueEtc: ''
  };
  var sum = String((rep && rep.summary) || '');
  if (!sum) return p;
  sum.split('\n').forEach(function (line) {
    line = line.trim();
    if (line.indexOf('수출실적') === 0) {
      var parts = line.split(' / ');
      parts.forEach(function (pt) {
        if (pt.indexOf('수출실적') === 0) p.exportPerf = pt.replace(/^수출실적[^:]*:\s*/, '');
        else if (pt.indexOf('진행 거래:') === 0) p.dealState = pt.replace(/^진행 거래:\s*/, '');
        else if (pt.indexOf('이번 건 계약금액:') === 0) p.dealAmount = pt.replace(/^이번 건 계약금액:\s*/, '');
      });
    } else if (line.indexOf('매출실적') === 0) {
      p.revenue = line.replace(/^매출실적[^:]*:\s*/, '');
    } else if (line.indexOf('사업장 소재지:') === 0) {
      var regRaw = line.replace(/^사업장 소재지:\s*/, '');
      p.region = regRaw.replace(/\s*\([^)]*\)\s*$/, '').trim();
      p.nonCapital = regRaw.indexOf('비수도권') >= 0;
    } else if (line.indexOf('거래 형태') === 0) {
      p.channels = line.replace(/^거래 형태[^:]*:\s*/, '');
    } else if (line.indexOf('창업 연차') === 0) {
      var segs = line.split(' / ');
      segs.forEach(function (sg) {
        if (sg.indexOf('창업 연차') === 0) p.companyAttr = sg.replace(/^창업 연차[^:]*:\s*/, '');
        else if (sg.indexOf('품목:') === 0) p.items = sg.replace(/^품목:\s*/, '');
        else if (sg.indexOf('시장:') === 0) p.markets = sg.replace(/^시장:\s*/, '');
      });
    } else if (line.indexOf('어려운 점:') === 0) {
      p.issues = line.replace(/^어려운 점:\s*/, '');
    } else if (line.indexOf('기타(찾는 서비스):') === 0) {
      p.issueEtc = line.replace(/^기타\(찾는 서비스\):\s*/, '');
    } else if (line.indexOf('결제 방식:') === 0) {
      p.payments = line.replace(/^결제 방식:\s*/, '').split(' / ')[0];
    }
  });
  return p;
}

function itemCat_(it) {
  if (!it) return 'glb';
  if (it.cat) return it.cat;
  var u = String(it.url || '');
  if (/policy-finance\.html/i.test(u)) return 'fin';
  if (/trade-insurance\.html|ksure\.or\.kr/i.test(u)) return 'ins';
  if (/government-support\.html|biz-cert\.html|regional-agency\.html|exportvoucher\.com/i.test(u)) return 'gov';
  return 'glb';
}

function remainBucketOf_(it) {
  var cat = itemCat_(it);
  if (cat === 'fin') return 'fin';
  var u = String((it && it.url) || '');
  var t = String((it && it.title) || '');
  if (cat === 'ins' || /trade-claim\.html|esg-guide\.html|lawsearch|kcab\.or\.kr|fxinfo|환율|리스크|클레임|중재|법령|보험|회수/i.test(u + ' ' + t)) {
    return 'ins';
  }
  return 'sup';
}

function shortWhy_(w) {
  var t = String(w || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  var mPref = t.match(/우대\s*조건\s*\(?\s*['‘]([^'’]+)['’]\s*\)?/);
  if (mPref) return mPref[1] + ' 우대';
  // 괄호 안 보충 설명은 안쪽 괄호부터 통째로 지운다(괄호가 겹쳐도 조각이 남지 않게, 2026-12-15)
  var prev;
  do { prev = t; t = t.replace(/\s*\([^()]*\)/g, ''); } while (t !== prev);
  var openAt = t.indexOf('(');
  if (openAt >= 0) t = t.slice(0, openAt);
  t = t.replace(/\)/g, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/(?:을|를)\s*골라서$/g, '').replace(/(?:이)?라서$/g, '').replace(/\s*추천$/g, '').trim();
  t = t.replace(/^사업장 소재지로 /, '사업장 소재지 ');
  // 문장 중간에서 자르지 않는다. 아주 긴 경우만 낱말 묶음(· , —) 경계에서 줄인다.
  var LIM = 80;
  if (t.length > LIM) {
    var head = t.slice(0, LIM);
    var cut = Math.max(head.lastIndexOf(' · '), head.lastIndexOf(', '), head.lastIndexOf(' — '));
    t = cut > 30 ? t.slice(0, cut).trim() + ' 등' : head.slice(0, head.lastIndexOf(' ')).replace(/[,·:\-\s]+$/, '') + '…';
  }
  return t;
}

// 원문 대조 전 수치(사이트에서 '공고 확인'으로 두는 것)는 보고서에서도 지우지 않고 '공고 확인' 표시를 붙인다(2026-12-15 작가님)
var UNVERIFIED_ = [/60억\s*(?:→|->)\s*70억/, /한도\s*(?:확대\s*)?70억/, /TIPS\s*선투자[^.]{0,12}1억/, /선투자\s*완화\s*\(?\s*1억/];
function needChk_() {
  var t = Array.prototype.slice.call(arguments).join(' ');
  return UNVERIFIED_.some(function (r) { return r.test(t); });
}
function chkHtml_() { return needChk_.apply(null, arguments) ? ' <span class="badge chk">공고 확인</span>' : ''; }
function chkTxt_() { return needChk_.apply(null, arguments) ? ' [공고 확인]' : ''; }

function tagTier_(list, tier) {
  return (list || []).map(function (it) {
    if (!it || typeof it !== 'object') return it;
    var copy = {};
    Object.keys(it).forEach(function (k) { copy[k] = it[k]; });
    copy._tier = tier;
    return copy;
  });
}

// 수출 가이드 전체 추천(44건 등)을 고객친화적 3개 소제목(2-1, 2-2, 2-3) + 나머지 추천 부록(제목+링크)으로 분류
function classifyGuide_(rep) {
  var out = {
    topCount: 0, progsCount: 0, extraCount: 0, coreTotal: 0, totalUnique: 0,
    strategy: [], finance: [], support: [], insurance: [], checkpoints: [],
    remaining: { fin: [], sup: [], ins: [], total: 0 },
    hasEuEsg: false, esgUrl: ''
  };
  if (!rep) return out;
  var topList = tagTier_(rep.top || [], 'core');
  var coreList = tagTier_((rep.progs && rep.progs.core) || [], 'core');
  var subList = tagTier_((rep.progs && rep.progs.sub) || [], 'sub');
  var refList = tagTier_((rep.progs && rep.progs.ref) || [], 'ref');
  var moreList = tagTier_(rep.more || [], 'ref');
  var extraItems = [];
  (rep.extra || []).forEach(function (g) {
    (g.items || []).forEach(function (it) { extraItems.push(it); });
  });
  out.topCount = topList.length;
  out.progsCount = coreList.length + subList.length + refList.length;
  out.extraCount = extraItems.length;

  var seen = {};
  var seenTitles = {};
  function keyOf(it) { return String((it && (it.id || it.title)) || '').trim(); }
  function titleKeyOf(it) { return String((it && it.title) || '').replace(/\s+/g, ' ').trim(); }
  function mark(it) {
    var k = keyOf(it), tk = titleKeyOf(it);
    if (!k || seen[k] || (tk && seenTitles[tk])) return false;
    seen[k] = 1;
    if (tk) seenTitles[tk] = 1;
    return true;
  }

  function isStrategyTop(it) {
    var cat = itemCat_(it);
    var t = String(it.title || '');
    var u = String(it.url || '');
    if (cat === 'fin' || cat === 'ins') return false;
    if (/글로벌 쇼핑몰 판매지원|해외 온라인 플랫폼 판로지원|서울경제진흥원|SBA|경제진흥원|기업진흥원|경제통상진흥원|일자리경제진흥원|투자경제진흥원|테크노파크/i.test(t)) return false;
    if (/export-roadmap\.html|smb-export|c-amazon|c-perf|k-domestic|voucher|b-search|c-flow/i.test(u)) return true;
    return cat === 'glb';
  }

  // 2-1. 지금 먼저 볼 전략·로드맵·채널 안내 (최대 5건)
  topList.forEach(function (it) {
    if (out.strategy.length >= 5) return;
    if (isStrategyTop(it) && mark(it)) out.strategy.push(it);
  });
  if (!out.strategy.length && topList.length) {
    topList.slice(0, 4).forEach(function (it) {
      if (itemCat_(it) !== 'fin' && itemCat_(it) !== 'ins' && mark(it)) out.strategy.push(it);
    });
  }

  // 2-2-a. 정책자금·보증 핵심 (최대 5건): top의 지역신보·자금 + core + sub 순
  var allPool = topList.concat(coreList).concat(subList);
  allPool.forEach(function (it) {
    if (out.finance.length >= 5) return;
    if (itemCat_(it) === 'fin' && mark(it)) out.finance.push(it);
  });

  // 2-3-a. 무역보험·신용조사 핵심 (최대 4건)
  allPool.forEach(function (it) {
    if (out.insurance.length >= 4) return;
    if (itemCat_(it) === 'ins' && mark(it)) out.insurance.push(it);
  });

  // EU ESG 체크 여부 확인
  allPool.concat(refList).forEach(function (it) {
    if (!out.hasEuEsg && /esg-guide\.html/i.test(String(it.url || ''))) {
      out.hasEuEsg = true;
      out.esgUrl = safeUrl_(it.url);
    }
  });

  // 2-2-b. 판로·마케팅·특화 지원사업 핵심 (최대 5건): top 미배치 항목 + core + 주요 sub
  topList.concat(coreList).concat(subList).forEach(function (it) {
    if (out.support.length >= 5) return;
    var cat = itemCat_(it);
    var u = String(it.url || '');
    if (cat === 'fin' || cat === 'ins') return;
    if (/esg-guide\.html/i.test(u)) return;
    if (mark(it)) out.support.push(it);
  });

  // 부록: 본문 핵심 선별 외 나머지 추천 항목(제목 + 링크) 분야별 수집
  var restPool = topList.concat(coreList).concat(subList).concat(refList).concat(moreList).concat(extraItems);
  restPool.forEach(function (it) {
    if (!it || !it.title) return;
    if (!mark(it)) return;
    var b = remainBucketOf_(it);
    out.remaining[b].push({ title: it.title, url: safeUrl_(it.url) });
  });
  out.remaining.total = out.remaining.fin.length + out.remaining.sup.length + out.remaining.ins.length;
  out.coreTotal = out.strategy.length + out.finance.length + out.support.length + out.insurance.length;
  out.totalUnique = out.coreTotal + out.remaining.total;

  // 2-3-b. 품목·시장·실무 체크포인트
  if (rep.itemGuide) {
    var ig = rep.itemGuide;
    var hasAgriDup = false;
    (ig.alerts || []).forEach(function (t) { out.checkpoints.push({ label: '주의', text: t, url: '' }); });
    (ig.priTips || []).forEach(function (pt) {
      var txt = pt.text + (pt.chk ? ' (' + pt.chk + ')' : '');
      if (/농식품글로벌성장패키지/.test(txt) && /수출바우처/.test(txt) && /중복/.test(txt)) hasAgriDup = true;
      out.checkpoints.push({ label: pt.label || '품목 체크', text: txt, url: '' });
    });
    (ig.tips || []).slice(0, 2).forEach(function (t) {
      if (hasAgriDup && /농식품글로벌성장패키지/.test(t) && /수출바우처/.test(t) && /중복/.test(t)) return;
      out.checkpoints.push({ label: '품목 팁', text: t, url: '' });
    });
  }
  if (out.hasEuEsg) {
    out.checkpoints.push({
      label: '유럽(EU) 규제',
      text: '유럽 수출 시 공급망 실사(CSDDD)·탄소국경조정제도(CBAM) 등 ESG 대응 가이드를 사전 참고하세요.',
      url: out.esgUrl
    });
  }
  if (!out.checkpoints.length && (rep.practice || []).length) {
    rep.practice.slice(0, 3).forEach(function (pr) {
      out.checkpoints.push({ label: pr.label || '실무 체크', text: pr.text, url: pr.insure ? safeUrl_(pr.insure.url) : '' });
    });
  }
  return out;
}

// 90일 실행계획 4구간(30일 이내 / 31~60일 / 61~90일 / 91일 이상)을 항상 유지
function normalizePlanWindows_(pl) {
  var labels = ['30일 이내', '31~60일', '61~90일', '91일 이상'];
  var subs = ['권장 출발선 · 디폴트', '권장 출발선 · 디폴트', '권장 출발선 · 디폴트', '중장기·후속 과제 수동 이동 영역'];
  var byIdx = [{}, {}, {}, {}];
  var raw = (pl && pl.windows) || [];
  for (var i = 0; i < 4; i++) {
    byIdx[i] = { w: i, label: labels[i], sub: subs[i], done: 0, total: 0, tasks: [] };
  }
  raw.forEach(function (wObj, idx) {
    var wi = typeof wObj.w === 'number' && wObj.w >= 0 && wObj.w <= 3
      ? wObj.w
      : labels.indexOf(wObj.label) >= 0 ? labels.indexOf(wObj.label) : Math.min(idx, 3);
    byIdx[wi].done = wObj.done || 0;
    byIdx[wi].total = wObj.total != null ? wObj.total : (wObj.tasks || []).length;
    byIdx[wi].tasks = wObj.tasks || [];
  });
  return byIdx;
}

// 1단계 셀프체크 상태 한 줄 요약
function buildSelfCheckSummary_(sc) {
  if (!sc) return '';
  var items = sc.items || [];
  var noItems = items.filter(function (it) { return it.val !== 'y'; });
  var yesItems = items.filter(function (it) { return it.val === 'y'; });
  if (items.length && noItems.length === items.length) {
    return (items.length === 10 ? '10개' : '해당 ' + items.length + '개') + ' 항목 모두 ‘아직’ 단계로, 초기 기초 세팅부터 차근히 밟아갈 시점입니다.';
  }
  if (items.length && noItems.length === 0) {
    return (items.length === 10 ? '10개' : '해당 ' + items.length + '개') + ' 항목 모두 ‘예’로 기초 준비가 갖춰진 상태이며, 본격적인 바이어·거래 실행과 고도화에 집중하실 수 있습니다.';
  }
  if (items.length) {
    var noNames = noItems.map(function (it) { return it.name; }).slice(0, 5).join(', ') + (noItems.length > 5 ? ' 외 ' + (noItems.length - 5) + '건' : '');
    return '준비됨 ' + yesItems.length + '개 / 보완 필요 ' + noItems.length + '개(' + noNames + ')로, 미준비 항목부터 순차 보완하시면 안전합니다.';
  }
  return sc.tally ? (sc.tally + ' (점수·등급 없는 간편 역량 점검)') : '';
}

// 4. 오주현 경영지도사 의견 자동 생성 (기업 속성·수출 단계·셀프체크·결제·채널 조합 + 시트 컨설턴트 메모)
function buildHappyOhOpinion_(sc, rep, pl, prof) {
  var attrBits = [];
  if (prof.region) attrBits.push(prof.region + ' 소재');
  if (prof.companyAttr) attrBits.push(prof.companyAttr.replace(/,\s*/g, ' · '));
  var lead = attrBits.length ? (attrBits.join(' ') + ' 기업으로, ') : '';

  var stageCode = prof.stageCode || (prof.exportPerf === '없음' ? 's0' : '');
  var dealCode = prof.dealCode || (/협상|샘플/.test(prof.dealState) ? 'nego' : /주문|계약/.test(prof.dealState) ? 'order' : 'prep');
  var isCredit = /외상|추심/.test(prof.payments || '') || (prof.paymentCodes || []).some(function (c) { return c === 'deferred' || c === 'collection'; });
  var hasB2c = /B2C/.test(prof.channels || '') || (prof.channelCodes || []).indexOf('b2c') >= 0;
  var hasB2b = /B2B|일반수출/.test(prof.channels || '') || (prof.channelCodes || []).indexOf('b2b') >= 0;

  var stateDesc = '';
  if (rep && rep.urgent) {
    stateDesc = '현재 연체·미수금 사후 대응이 최우선으로 필요한 상황입니다.';
  } else if (stageCode === 's0' && (dealCode === 'nego' || dealCode === 'order')) {
    stateDesc = '수출실적은 아직 없지만 실제 거래(' + (prof.dealState || '협상·계약') + ')가 진행 중인 중요한 시점입니다.';
  } else if (stageCode === 's0' || (!rep && sc)) {
    stateDesc = '수출 준비 단계에서 ';
    if (sc && sc.items && sc.items.length) {
      var noCnt = sc.items.filter(function (it) { return it.val !== 'y'; }).length;
      if (noCnt === sc.items.length) stateDesc += '체크리스트 ' + (sc.items.length === 10 ? '10개 항목을' : '해당 ' + sc.items.length + '개 항목을') + ' 모두 ‘아직’으로 점검하신 상태입니다.';
      else if (noCnt === 0) stateDesc += '체크리스트 ' + (sc.items.length === 10 ? '10개 항목을' : '해당 ' + sc.items.length + '개 항목을') + ' 모두 ‘예’로 점검하신 상태입니다.';
      else stateDesc += '체크리스트 10개 중 ' + noCnt + '개 항목이 보완 필요한 상태입니다.';
    } else {
      stateDesc += '기초 준비와 맞춤 지원사업 매칭을 함께 세팅할 시점입니다.';
    }
  } else {
    stateDesc = '기존 수출 경험(' + (prof.exportPerf || '실적 보유') + ')을 바탕으로 거래 확대와 리스크 관리 고도화를 함께 추진할 단계입니다.';
  }

  var stepFlow = '';
  var finInsPart = isCredit ? '맞춤 정책자금·보증 및 단기수출보험/신용조사 세팅' : '맞춤 정책자금·보증 및 결제·환리스크 안전망 세팅';
  var chanPart = (hasB2c && hasB2b) ? '영문 자료 등록 및 바이어 발굴·해외 온라인 채널 실행'
    : hasB2c ? '영문 상품 콘텐츠 준비 및 해외 온라인 쇼핑몰 입점·물류 실행'
    : '영문 제품 자료 등록 및 타깃 바이어 발굴·제안 실행';

  if (rep && rep.urgent) {
    stepFlow = '우선 ① 연체·미수금 채권 보전 및 무역보험·법률 사후 대응 → ② 기존 계약·결제 조건 재점검 → ③ 향후 거래 전 국외기업 신용조사·단기수출보험 체계화 순서로 대응하시기 바랍니다.';
  } else if (stageCode === 's0' && (dealCode === 'nego' || dealCode === 'order')) {
    stepFlow = '초기 계약 건은 ① 바이어 실재 검증 및 HS코드·필수 인증·수출 견적(EXW·FOB·CIF) 확정 → ② ' + finInsPart + ' → ③ 계약 이행·선적 서류 점검 및 대금 회수 관리의 흐름으로 챙기시면 안전합니다.';
  } else if (stageCode === 's0' || !prof.exportPerf) {
    stepFlow = '초기에는 항목이 많아 보여도 ① 1차 타깃 국가·채널 압축 및 제품/HS코드·해외인증 확인 → ② ' + finInsPart + ' → ③ ' + chanPart + '의 흐름으로 우선순위를 두면 무리 없이 준비할 수 있습니다.';
  } else {
    stepFlow = '① 기존 거래의 인증·결제·환리스크 점검 → ② 수출바우처·정책금융·우대보증을 활용한 자금·마케팅 효율화 → ③ ' + chanPart + '의 순서로 확장하시면 효과적입니다.';
  }

  var summaryOpinion = lead + stateDesc + ' ' + stepFlow;

  var tipParts = [];
  if (pl) {
    tipParts.push('제시된 30/60/90일 배치는 강제 정답이 아닌 ‘권장 출발선’입니다. 기업 준비 속도·인증 기간·현장 상황에 맞춰 90일 실행계획 화면에서 항목별 일정을 자유롭게 조정하시고, 전시회·추가 채널 확장·차기 지원사업·사후 반복 운영처럼 90일 이후로 가져갈 과제는 ‘91일 이상’으로 옮겨 실행 부담을 조절해 보시기 바랍니다.');
  }
  if (rep) {
    tipParts.push('본문은 핵심 항목을 우선 선별했으므로, ‘수출 가이드 결과 원문 링크’와 보고서 하단 ‘부록(나머지 추천 항목 제목·링크)’에서 관심 있는 제도의 상세 요건과 최신 공고를 함께 확인하시는 것을 권장합니다.');
  }
  tipParts.push('세부 자금 구조·지원사업 매칭·거래 조건 점검은 1:1 상담에서 함께 구체화해 드리겠습니다.');

  return {
    summary: summaryOpinion,
    tip: tipParts.join(' '),
    consultantMemo: (pl && pl.cm) ? String(pl.cm).trim() : ''
  };
}

function buildReportTxt_(rep, p, nowStr, sc, pl) {
  var L = [];
  var hr = '============================================================';
  var sub = '------------------------------------------------------------';
  var diagDate = String(nowStr || '').trim() || '';
  var coName = (p && p.company) ? String(p.company).trim() : '신청기업';
  var userName = (p && p.name) ? String(p.name).trim() : '-';
  var prof = inferProfile_(rep);
  var cls = classifyGuide_(rep);
  var userNote = extractUserNote_(p && p.message);
  var opinion = buildHappyOhOpinion_(sc, rep, pl, prof);
  var resUrl = guideResultUrl_(rep);
  var planUrl = planPageUrl_(pl);

  // 헤더
  L.push(hr);
  L.push(bundleTitle_(sc, rep, pl, p));
  L.push(hr);
  L.push('• 상호명: ' + coName + ' (담당자: ' + userName + ')');
  var refBits = [];
  if (rep && rep.id) refBits.push('가이드 접수번호: ' + rep.id);
  if (pl && pl.no) refBits.push('계획번호: ' + pl.no);
  L.push('• 진단일시: ' + diagDate + (refBits.length ? ' (' + refBits.join(' / ') + ')' : ''));
  if (p && (p.phone || p.email)) {
    L.push('• 연락처: ' + (p.phone || '-') + '  |  이메일: ' + (p.email || '-'));
  }
  L.push('• 작성: 리틀스타 · 오주현 경영지도사 / Happy Oh Consulting');

  if (rep && rep.urgent && rep.urgentMsg) {
    L.push('');
    L.push('[! 긴급 안내 — 연체·미수금 사후 대응 최우선]');
    L.push('• ' + cleanUrgentMsg_(rep.urgentMsg));
    L.push('  → 긴급 1:1 상담 신청: ' + CONTACT_URL_);
  }

  // 1. 셀프체크 및 수출 가이드 요약
  L.push('');
  L.push(sub);
  L.push('1. 셀프체크 및 수출 가이드 요약');
  L.push(sub);

  if (rep) {
    L.push('[1-1. 기업 현황 및 주요 애로사항 요약]');
    var perfBits = [];
    if (prof.exportPerf) perfBits.push('수출실적 ' + prof.exportPerf);
    if (prof.dealState) perfBits.push('진행 거래 ' + prof.dealState);
    if (prof.dealAmount) perfBits.push('계약금액 ' + prof.dealAmount);
    if (prof.revenue) perfBits.push('연매출 ' + prof.revenue);
    if (perfBits.length) L.push('• 실적 및 진행 상태: ' + perfBits.join(' / '));

    var attrBits = [];
    if (prof.region) attrBits.push(prof.region + ' 소재');
    if (prof.companyAttr) attrBits.push(prof.companyAttr.replace(/,\s*/g, ' · '));
    if (attrBits.length) L.push('• 기업 속성·소재지: ' + attrBits.join(' · '));

    var bizBits = [];
    if (prof.items) bizBits.push(prof.items);
    if (prof.markets) bizBits.push(prof.markets);
    if (prof.channels) bizBits.push(prof.channels);
    if (prof.payments) bizBits.push(prof.payments);
    if (bizBits.length) L.push('• 품목·시장·채널·결제: ' + bizBits.join(' / '));

    if (prof.issues) L.push('• 주요 어려움: ' + prof.issues + (prof.issueEtc ? ' (기타: ' + prof.issueEtc + ')' : ''));
    if (userNote) L.push('• 신청자 추가 문의: ' + userNote);
  } else if (userNote || (pl && pl.basis)) {
    L.push('[1-1. 기업 현황 및 문의 내용]');
    if (pl && pl.basis) L.push('• ' + pl.basis);
    if (userNote) L.push('• 신청자 추가 문의: ' + userNote);
  }

  if (sc) {
    L.push('');
    L.push('[1-2. 1단계 수출 역량 셀프체크 결과]');
    L.push('• 진단 결과: ' + (sc.tally || '완료') + ' (점수·등급 없는 간편 역량 점검' + (sc.t ? ' · 체크일 ' + sc.t : '') + ')');
    var scSum = buildSelfCheckSummary_(sc);
    if (scSum) L.push('• 현재 상태 요약: ' + scSum);
    if (sc.focus && sc.focus.name) L.push('• 우선 문의 항목: ' + sc.focus.n + '번(' + sc.focus.name + ')');
    if ((sc.items || []).length) {
      var yesNames = sc.items.filter(function (it) { return it.val === 'y'; }).map(function (it) { return it.name; });
      var noNames = sc.items.filter(function (it) { return it.val !== 'y'; }).map(function (it) { return it.name; });
      if (yesNames.length) L.push('• 준비됨(예): ' + yesNames.join(', '));
      if (noNames.length) L.push('• 보완 필요(아직): ' + noNames.join(', '));
    }
  }

  // 2. 수출 가이드 결과 (요약 정리)
  if (rep) {
    L.push('');
    L.push(sub);
    L.push('2. 수출 가이드 결과 (요약 정리)');
    L.push(sub);
    L.push('※ 전체 추천 ' + cls.totalUnique + '건(중복 제외) 중 ' + coName + ' 조건에 우선 검토할 핵심 ' + cls.coreTotal + '건을 본문에 선별 정리했습니다. (지원 한도·비율·모집 일정·법령은 각 기관 최신 공고 확인 필요)');
    L.push('※ 아래 원문 링크를 누르시면 리틀스타에서 추천된 모든 사업의 상세 페이지로 이동하며, 나머지 ' + cls.remaining.total + '건은 하단 [부록]에서도 바로 확인하실 수 있습니다.');
    L.push('   → 내 맞춤 수출 가이드 원문 보기: ' + resUrl);

    if (rep.dealFund && (rep.dealFund.rows || []).length) {
      L.push('');
      L.push('[수출계약 보유 기업 우선 자금 경로]');
      rep.dealFund.rows.slice(0, 4).forEach(function (r) {
        L.push('• ' + r.org + ' [' + r.status + '] — ' + r.product + (r.url ? ' (' + r.url + ')' : ''));
      });
    }

    if (cls.strategy.length) {
      L.push('');
      L.push('[2-1. 지금 먼저 볼 전략·로드맵·채널 안내]');
      cls.strategy.forEach(function (it) {
        var w = shortWhy_(it.why);
        L.push('• ' + (it.badge ? '[' + it.badge + '] ' : '') + it.title + (w ? ' [근거: ' + w + ']' : '') + (it.desc ? ' — ' + shortDesc_(it.desc, 190) : '') + chkTxt_(it.title, it.why, it.desc));
        if (it.url) L.push('  바로가기: ' + it.url);
      });
    }

    if (cls.finance.length || cls.support.length) {
      L.push('');
      L.push('[2-2. 맞춤 정책금융·보증 및 지원사업 (핵심 선별)]');
      if (cls.finance.length) {
        L.push('• 정책자금·보증:');
        cls.finance.forEach(function (it) {
          var tLbl = it._tier === 'sub' ? '[추가 검토] ' : '[우선 추천] ';
          var w = shortWhy_(it.why);
          L.push('  - ' + tLbl + it.title + (w ? ' [근거: ' + w + ']' : '') + (it.desc ? ' (' + shortDesc_(it.desc, 145) + ')' : '') + chkTxt_(it.title, it.why, it.desc) + (it.url ? ' | ' + it.url : ''));
        });
      }
      if (cls.support.length) {
        L.push('• 판로·마케팅·특화 지원사업:');
        cls.support.forEach(function (it) {
          var tLbl = it._tier === 'sub' ? '[추가 검토] ' : '[우선 추천] ';
          var w = shortWhy_(it.why);
          L.push('  - ' + tLbl + it.title + (w ? ' [근거: ' + w + ']' : '') + (it.desc ? ' (' + shortDesc_(it.desc, 145) + ')' : '') + chkTxt_(it.title, it.why, it.desc) + (it.url ? ' | ' + it.url : ''));
        });
      }
    }

    if (rep.localBenefit && (rep.localBenefit.items || []).length) {
      L.push('');
      L.push('[' + (rep.localBenefit.title || '비수도권 지역우대 혜택') + ']');
      rep.localBenefit.items.slice(0, 4).forEach(function (it) {
        L.push('• ' + it.name + chkTxt_(it.name, it.desc) + (it.url ? ' | ' + it.url : ''));
      });
    }

    if (cls.insurance.length || cls.checkpoints.length) {
      L.push('');
      L.push('[2-3. 외상거래·리스크 방어 및 품목 체크포인트]');
      if (cls.insurance.length) {
        L.push('• 무역보험·신용조사: ' + cls.insurance.map(function (it) { return it.title; }).join(', '));
        cls.insurance.forEach(function (it) {
          var w = shortWhy_(it.why);
          if (it.url) L.push('  - ' + (it._tier === 'sub' ? '[추가 검토] ' : '[우선 추천] ') + it.title + (w ? ' [근거: ' + w + ']' : '') + chkTxt_(it.title, it.why, it.desc) + ': ' + it.url);
        });
      }
      cls.checkpoints.forEach(function (cp) {
        L.push('• [' + cp.label + '] ' + cp.text + (cp.url ? ' (' + cp.url + ')' : ''));
      });
    }
  }

  // 3. 90일 실행 계획
  if (pl) {
    L.push('');
    L.push(sub);
    L.push('3. 90일 실행 계획' + (pl.alias ? ' — ' + pl.alias : ''));
    L.push(sub);
    L.push('• 운영 기준 (권장 출발선 + 건별 수동 조정): 디폴트 일정은 강제 정답이 아닌 권장 출발선이며, 90일 실행계획 화면(' + planUrl + ')에서 항목별로 30일 이내 / 31~60일 / 61~90일 / 91일 이상 중 자유롭게 조정할 수 있습니다.');
    L.push('• ‘91일 이상’ 활용 기준: 전시회·추가 시장/채널 확장·차기 지원사업 준비 등 중장기 과제, 초도 거래 이후 사후·반복 운영 과제, 당장 급하지 않은 후속 과제를 담아 관리합니다.');
    var plMeta = [];
    if (pl.no) plMeta.push('계획번호: ' + pl.no);
    if (pl.start) plMeta.push('시작일: ' + pl.start + (pl.dayText ? ' (' + pl.dayText + ')' : ''));
    if (pl.total != null) plMeta.push('진행률: ' + (pl.pct || 0) + '% (' + (pl.done || 0) + '/' + pl.total + ')');
    if (plMeta.length) L.push('• ' + plMeta.join('  |  '));

    var wins = normalizePlanWindows_(pl);
    var hasUrgentTaskTxt = wins.some(function (w) {
      return (w.tasks || []).some(function (t) {
        return t.urgent || /긴급|미수|연체|회수/.test(String(t.title || ''));
      });
    });
    if (rep && rep.urgent && !hasUrgentTaskTxt) {
      L.push('• [! 긴급 실행과제 연동 안내] 최신 수출 가이드에서 연체·미수금 사후 대응이 최우선 진단되었으나 기존 계획에 긴급 과제가 없습니다. 30일 이내에 ① 미수채권 만기·무역보험 사고 통지 기한 점검 ② 계약·인보이스·B/L·독촉 증빙 확보 ③ K-SURE 해외채권 회수지원(추심) 상담을 최우선 추가하세요.');
    }
    wins.forEach(function (w) {
      L.push('');
      L.push('● ' + w.label + ' [' + (w.done || 0) + '/' + (w.total || 0) + '건] (' + w.sub + ')');
      if (!(w.tasks || []).length) {
        L.push(w.w === 3
          ? '  (전시회·추가 확장·차기 지원사업·사후 반복 운영 등 고객이 ‘91일 이상’으로 이동한 과제가 이곳에 표시됩니다)'
          : '  (이 구간에 배치된 과제가 없습니다)');
      } else {
        w.tasks.forEach(function (t) {
          var mark = t.status === 'done' ? '[완료]' : t.status === 'na' ? '[해당 없음]' : '[ ]';
          var isUrg = !!(t.urgent || /^\[긴급\]\s*/.test(String(t.title || '')));
          var cleanTitle = String(t.title || '').replace(/^\[긴급\]\s*/, '');
          var line = '  ' + mark + (isUrg ? ' [긴급]' : '') + (t.custom ? ' [직접 추가]' : '') + ' ' + cleanTitle;
          if (t.doneAt && t.status === 'done') line += ' (완료 ' + t.doneAt + ')';
          L.push(line);
          if (t.memo) L.push('     메모: ' + t.memo);
          if (t.cal) L.push('     수출캘린더 ' + t.cal + (t.calUrl && /#m-\d+$/.test(t.calUrl) ? ' | ' + t.calUrl : ''));
        });
      }
    });
  }

  // 4. 오주현 경영지도사 의견 (자동 진단 의견 vs 담당 경영지도사 검토 의견)
  var hasExpertTxt = !!opinion.consultantMemo;
  L.push('');
  L.push(sub);
  L.push('4. 오주현 경영지도사 의견');
  L.push(sub);
  L.push('[자동 진단 의견 — 리틀스타 시스템 생성]');
  L.push('• 전체 요약 의견: ' + opinion.summary);
  L.push('• 일정 수동 조정 팁: ' + opinion.tip);
  L.push('');
  L.push('[담당 경영지도사 검토 의견 (오주현 경영지도사) — ' + (hasExpertTxt ? '전문가 검토 완료' : '전문가 검토 전') + ']');
  if (opinion.consultantMemo) {
    L.push(opinion.consultantMemo);
  } else {
    L.push('• 현재 보고서는 입력 조건에 따라 자동 생성된 1차 사전진단 결과입니다. 1:1 상담(' + CONTACT_URL_ + ') 또는 카카오톡 오픈채팅(' + KAKAO_URL_ + ')을 통해 오주현 경영지도사의 개별 검토 의견이 반영됩니다.');
  }

  // 부록: 나머지 추천 항목 제목 + 링크
  if (rep && cls.remaining && cls.remaining.total > 0) {
    L.push('');
    L.push(sub);
    L.push('[부록] 나머지 추천 항목 한눈에 보기 (분야별 제목 + 링크 · ' + cls.remaining.total + '건)');
    L.push(sub);
    var remGroups = [
      { key: 'fin', label: '정책자금·보증' },
      { key: 'sup', label: '지원사업·마케팅·판로' },
      { key: 'ins', label: '무역보험·리스크·기타' }
    ];
    remGroups.forEach(function (g) {
      var arr = cls.remaining[g.key] || [];
      if (!arr.length) return;
      L.push('• ' + g.label + ' (' + arr.length + '건):');
      arr.forEach(function (it) {
        L.push('  - ' + it.title + (it.url ? ' | ' + it.url : ''));
      });
    });
  }

  L.push('');
  L.push(hr);
  L.push('[면책 안내] 본 보고서는 입력하신 조건을 규칙에 맞춰 정리한 1차 진단·실행 안내이며, 지원사업의 한도·비율·모집 일정 및 법령·규정은 기관 공고에 따라 바뀔 수 있으므로 최신 공고를 반드시 확인하세요.');
  L.push('오주현 경영지도사 / Happy Oh Consulting · 리틀스타 ' + SITE_ORIGIN_);
  L.push(hr);
  return L.join('\n');
}

function buildReportHtml_(rep, p, nowStr, sc, pl) {
  function linkHtml(title, url, clsName) {
    var u = safeUrl_(url);
    if (!u) return '<strong>' + esc_(title) + '</strong>';
    var ca = clsName ? (' class="' + esc_(clsName) + '"') : '';
    return '<a' + ca + ' href="' + esc_(u) + '">' + esc_(title) + '</a>';
  }
  function badgeHtml(b) {
    if (!b) return '';
    var cls = b === '지금 필수' ? 'badge urgent' : 'badge';
    return '<span class="' + cls + '">' + esc_(b) + '</span> ';
  }
  function fitTagHtml(it) {
    var tier = it && it._tier;
    var fit = tier === 'sub'
      ? '<span class="fit sub">추가 검토</span> '
      : '<span class="fit high">우선 추천</span> ';
    var w = shortWhy_(it && it.why);
    var whySpan = w ? ' <span class="why-tag">근거: ' + esc_(w) + '</span>' : '';
    return { fit: fit, why: whySpan };
  }

  var diagDate = String(nowStr || '').trim() || '';
  var coName = (p && p.company) ? String(p.company).trim() : '신청기업';
  var userName = (p && p.name) ? String(p.name).trim() : '-';
  var prof = inferProfile_(rep);
  var cls = classifyGuide_(rep);
  var userNote = extractUserNote_(p && p.message);
  var opinion = buildHappyOhOpinion_(sc, rep, pl, prof);
  var resUrl = guideResultUrl_(rep);
  var planUrl = planPageUrl_(pl);

  var h = [];
  h.push('<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><style>');
  h.push('@page{size:A4;margin:13mm 12mm;}');
  h.push('body{font-family:"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;font-size:9.1pt;line-height:1.56;color:#1e293b;margin:0;padding:0;word-break:keep-all;overflow-wrap:break-word;}');
  h.push('.hdr{background:#102d3e;color:#fff;padding:15px 18px 13px;border-bottom:4px solid #d8b45c;margin-bottom:13px;}');
  h.push('.hdr-kicker{font-size:7.5pt;letter-spacing:0.8px;color:#e8cf86;font-weight:700;margin:0 0 3px;}');
  h.push('.hdr h1{margin:0 0 8px;font-size:13.8pt;font-weight:700;letter-spacing:-0.2px;}');
  h.push('.hdr-meta{border-top:1px solid rgba(255,255,255,0.2);padding-top:7px;font-size:8.3pt;color:#dbe4f3;line-height:1.52;}');
  h.push('.hdr-meta strong{color:#fff;}');
  h.push('h2.sec{font-size:10.8pt;color:#102d3e;border-bottom:2px solid #155b60;padding-bottom:4px;margin:16px 0 8px;page-break-after:avoid;}');
  h.push('.sec-num{display:inline-block;background:#102d3e;color:#fff;font-size:8.2pt;font-weight:700;padding:1px 6px;border-radius:3px;margin-right:6px;vertical-align:middle;}');
  h.push('.sec-num.app{background:#155b60;font-size:7.8pt;}');
  h.push('h3.sub{font-size:9.4pt;color:#155b60;margin:10px 0 5px;page-break-after:avoid;}');
  h.push('table.tbl{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:8.7pt;table-layout:fixed;}');
  h.push('table.tbl tr{page-break-inside:avoid;}');
  h.push('table.tbl th{background:#f1f5f9;color:#102d3e;text-align:left;padding:6px 8px;border:1px solid #cbd5e1;width:20%;font-weight:700;vertical-align:top;word-break:keep-all;}');
  h.push('table.tbl td{padding:6px 9px;border:1px solid #cbd5e1;color:#334155;vertical-align:top;word-break:keep-all;overflow-wrap:break-word;}');
  h.push('.box{border:1px solid #cbd5e1;background:#f8fafc;border-radius:4px;padding:9px 12px;margin-bottom:9px;font-size:8.7pt;page-break-inside:avoid;}');
  h.push('.box.teal{background:#eef6f5;border-color:#b7d7d4;border-left:4px solid #155b60;}');
  h.push('.box.gold{background:#fffaf0;border-color:#e6d19a;border-left:4px solid #d8b45c;}');
  h.push('.box.urgent{background:#fdecec;border-color:#e5a9a9;border-left:4px solid #c0392b;color:#7f1d1d;}');
  h.push('.sc-tbl{width:100%;border-collapse:collapse;margin-top:6px;font-size:8.3pt;table-layout:fixed;}');
  h.push('.sc-tbl tr{page-break-inside:avoid;}');
  h.push('.sc-tbl td{background:#fff;border:1px solid #e2e8f0;padding:4px 6px;vertical-align:middle;}');
  h.push('.sc-tbl td.sc-name{width:39%;border-right:none;}');
  h.push('.sc-tbl td.sc-st{width:11%;text-align:right;border-left:none;white-space:nowrap;}');
  h.push('.st-yes{display:inline-block;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:7.4pt;font-weight:700;padding:0 5px;border-radius:8px;}');
  h.push('.st-no{display:inline-block;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:7.4pt;font-weight:700;padding:0 5px;border-radius:8px;}');
  h.push('.g-item{border:1px solid #e2e8f0;border-left:3px solid #d8b45c;border-radius:4px;padding:6px 10px;margin-bottom:5px;page-break-inside:avoid;}');
  h.push('.g-title{font-weight:700;color:#102d3e;margin-bottom:2px;}');
  h.push('.g-desc{color:#475569;font-size:8.3pt;line-height:1.5;}');
  h.push('.line-item{margin:0 0 5px;padding-left:10px;text-indent:-10px;line-height:1.52;}');
  h.push('.line-item:last-child{margin-bottom:0;}');
  h.push('.rem-group{border:1px solid #cbd5e1;border-radius:4px;margin-bottom:9px;}');
  h.push('.rem-hdr{background:#f1f5f9;color:#102d3e;font-weight:700;font-size:8.7pt;padding:5px 10px;border-bottom:1px solid #cbd5e1;page-break-after:avoid;}');
  h.push('.rem-cnt{color:#155b60;font-weight:600;font-size:8pt;margin-left:6px;}');
  h.push('.rem-tbl{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.1pt;}');
  h.push('.rem-tbl tr{page-break-inside:avoid;}');
  h.push('.rem-tbl td{width:50%;padding:4px 9px;border-bottom:1px dotted #e2e8f0;vertical-align:top;word-break:keep-all;line-height:1.45;}');
  h.push('.rem-dot{color:#155b60;font-weight:700;margin-right:4px;}');
  h.push('.badge{display:inline-block;background:#102d3e;color:#fff;font-size:7.2pt;font-weight:700;padding:1px 5px;border-radius:3px;vertical-align:middle;white-space:nowrap;}');
  h.push('.badge.urgent{background:#c0392b;}');
  h.push('.badge.sub{background:#64748b;}');
  h.push('.badge.chk{background:#b08425;margin-left:4px;}');
  h.push('.badge.ok{background:#17665e;}');
  h.push('.fit{display:inline-block;font-size:7pt;font-weight:700;padding:0 4px;border-radius:3px;vertical-align:middle;white-space:nowrap;}');
  h.push('.fit.high{background:#e4f0eb;color:#155b60;border:1px solid #b7d7d4;}');
  h.push('.fit.sub{background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;}');
  h.push('.why-tag{display:inline-block;font-size:7.4pt;color:#155b60;background:#f0f7f6;border:1px solid #d1e7e4;border-radius:3px;padding:0 4px;vertical-align:middle;}');
  h.push('.op-tag{display:inline-block;font-size:7.2pt;font-weight:700;padding:1px 6px;border-radius:8px;margin-left:6px;vertical-align:middle;white-space:nowrap;}');
  h.push('.op-tag.sys{background:#e2e8f0;color:#334155;}');
  h.push('.op-tag.done{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;}');
  h.push('.op-tag.wait{background:#fef3c7;color:#92400e;border:1px solid #fcd34d;}');
  h.push('a{color:#102d3e;text-decoration:none;font-weight:700;}');
  h.push('a.rem-link{color:#155b60;text-decoration:underline;font-weight:600;}');
  h.push('.cta-link{color:#155b60;text-decoration:underline;font-weight:700;}');
  h.push('.url-hint{font-size:7.6pt;color:#64748b;margin-top:3px;}');
  h.push('.bucket{border:1px solid #cbd5e1;border-radius:4px;margin-bottom:8px;}');
  h.push('.bucket-hdr{background:#f1f5f9;color:#102d3e;font-weight:700;font-size:8.8pt;padding:5px 10px;border-bottom:1px solid #cbd5e1;page-break-after:avoid;}');
  h.push('.bucket-hdr.later{background:#f8fafc;color:#475569;}');
  h.push('.bucket-cnt{display:inline-block;background:#e4f0eb;color:#155b60;border:1px solid #b7d7d4;border-radius:8px;padding:0 6px;font-size:8pt;font-weight:700;margin:0 6px;vertical-align:middle;white-space:nowrap;}');
  h.push('.bucket-sub{font-weight:400;color:#64748b;font-size:8pt;}');
  h.push('.task-list{list-style:none;margin:0;padding:4px 10px;}');
  h.push('.task-list li{padding:4px 0;border-bottom:1px dashed #e2e8f0;font-size:8.6pt;page-break-inside:avoid;}');
  h.push('.task-list li:last-child{border-bottom:none;}');
  h.push('.task-empty{color:#64748b;font-style:italic;}');
  h.push('.task-memo{color:#155b60;font-size:8.1pt;margin-left:16px;margin-top:1px;}');
  h.push('.task-cal{color:#8a6a1c;font-size:8.1pt;margin-left:16px;margin-top:1px;}');
  h.push('.foot{margin-top:14px;padding-top:8px;border-top:1px solid #cbd5e1;font-size:7.7pt;color:#64748b;line-height:1.5;page-break-inside:avoid;}');
  h.push('</style></head><body>');

  // 헤더
  h.push('<div class="hdr"><div class="hdr-kicker">LITTLESTAR · HAPPY OH CONSULTING REPORT</div>');
  h.push('<h1>' + esc_(bundleTitle_(sc, rep, pl, p)) + '</h1>');
  var metaLine1 = '<strong>상호명:</strong> ' + esc_(coName) + ' (담당자: ' + esc_(userName) + ')' +
                  ' &nbsp;|&nbsp; <strong>진단일시:</strong> ' + esc_(diagDate) +
                  ' &nbsp;|&nbsp; <strong>작성:</strong> 리틀스타 · 오주현 경영지도사 / Happy Oh Consulting';
  var metaLine2Parts = [];
  if (rep && rep.id) metaLine2Parts.push('가이드 접수번호: ' + esc_(rep.id));
  if (pl && pl.no) metaLine2Parts.push('계획번호: ' + esc_(pl.no));
  if (p && p.phone) metaLine2Parts.push('연락처: ' + esc_(p.phone));
  if (p && p.email) metaLine2Parts.push('이메일: ' + esc_(p.email));
  h.push('<div class="hdr-meta">' + metaLine1 + (metaLine2Parts.length ? '<br>' + metaLine2Parts.join(' &nbsp;|&nbsp; ') : '') + '</div></div>');

  // 긴급 안내(연체·미수금 등)는 상단 초반에 최우선 부각 (중복 접두사 제거)
  if (rep && rep.urgent && rep.urgentMsg) {
    h.push('<div class="box urgent"><strong>[긴급 안내 — 연체·미수금 사후 대응 최우선]</strong> ' + esc_(cleanUrgentMsg_(rep.urgentMsg)) +
           ' <a class="cta-link" style="color:#991b1b;" href="' + esc_(CONTACT_URL_) + '">긴급 1:1 상담 신청 →</a></div>');
  }

  // 1. 셀프체크 및 수출 가이드 요약
  h.push('<h2 class="sec"><span class="sec-num">1</span>셀프체크 및 수출 가이드 요약</h2>');
  if (rep) {
    h.push('<h3 class="sub">1-1. 기업 현황 및 주요 애로사항 요약</h3>');
    h.push('<table class="tbl">');
    var perfBits = [];
    if (prof.exportPerf) perfBits.push('수출실적 ' + prof.exportPerf);
    if (prof.dealState) perfBits.push('진행 거래 ' + prof.dealState);
    if (prof.dealAmount) perfBits.push('계약금액 ' + prof.dealAmount);
    if (prof.revenue) perfBits.push('연매출 ' + prof.revenue);
    if (perfBits.length) h.push('<tr><th>실적 및 진행 상태</th><td>' + esc_(keepUnits_(perfBits.join(' / '))) + '</td></tr>');

    var attrBits = [];
    if (prof.region) attrBits.push(prof.region + ' 소재');
    if (prof.companyAttr) attrBits.push(prof.companyAttr.replace(/,\s*/g, ' · '));
    if (attrBits.length) h.push('<tr><th>기업 속성·소재지</th><td>' + esc_(attrBits.join(' · ')) + '</td></tr>');

    var bizBits = [];
    if (prof.items) bizBits.push(prof.items);
    if (prof.markets) bizBits.push(prof.markets);
    if (prof.channels) bizBits.push(prof.channels);
    if (prof.payments) bizBits.push(prof.payments);
    if (bizBits.length) h.push('<tr><th>품목·시장·채널·결제</th><td>' + esc_(bizBits.join(' / ')) + '</td></tr>');

    if (prof.issues) h.push('<tr><th>주요 어려움</th><td>' + esc_(prof.issues + (prof.issueEtc ? ' (기타: ' + prof.issueEtc + ')' : '')) + '</td></tr>');
    if (userNote) h.push('<tr><th>신청자 추가 문의</th><td>' + esc_(userNote) + '</td></tr>');
    h.push('</table>');
  } else if (userNote || (pl && pl.basis)) {
    h.push('<div class="box">');
    if (pl && pl.basis) h.push('<div>' + esc_(pl.basis) + '</div>');
    if (userNote) h.push('<div style="margin-top:4px;"><strong>신청자 추가 문의:</strong> ' + esc_(userNote) + '</div>');
    h.push('</div>');
  }

  if (sc) {
    h.push('<h3 class="sub">1-2. 1단계 수출 역량 셀프체크 결과</h3>');
    h.push('<div class="box teal">');
    h.push('<div><strong>진단 결과: ' + esc_(sc.tally || '완료') + '</strong> <span style="color:#475569;font-size:8.1pt;">(' + (sc.t ? '체크일 ' + esc_(sc.t) + ' · ' : '') + '점수·등급 없는 간편 역량 점검)</span></div>');
    var scSumHtml = buildSelfCheckSummary_(sc);
    if (scSumHtml) h.push('<div style="margin-top:3px;color:#334155;">' + esc_(scSumHtml) + '</div>');
    if (sc.focus && sc.focus.name) h.push('<div style="margin-top:3px;"><strong>우선 문의 항목:</strong> ' + esc_(sc.focus.n + '번(' + sc.focus.name + ')') + '</div>');
    if ((sc.items || []).length) {
      h.push('<table class="sc-tbl">');
      for (var si = 0; si < sc.items.length; si += 2) {
        var it1 = sc.items[si], it2 = sc.items[si + 1];
        h.push('<tr>');
        h.push('<td class="sc-name">' + esc_(it1.n + '. ' + (it1.name || '')) + '</td><td class="sc-st"><span class="' + (it1.val === 'y' ? 'st-yes' : 'st-no') + '">' + (it1.val === 'y' ? '예' : '아직') + '</span></td>');
        if (it2) {
          h.push('<td class="sc-name">' + esc_(it2.n + '. ' + (it2.name || '')) + '</td><td class="sc-st"><span class="' + (it2.val === 'y' ? 'st-yes' : 'st-no') + '">' + (it2.val === 'y' ? '예' : '아직') + '</span></td>');
        } else {
          h.push('<td colspan="2" style="border:none;background:transparent;"></td>');
        }
        h.push('</tr>');
      }
      h.push('</table>');
    }
    h.push('</div>');
  }

  // 2. 수출 가이드 결과 (요약 정리)
  if (rep) {
    h.push('<h2 class="sec"><span class="sec-num">2</span>수출 가이드 결과 (요약 정리)</h2>');
    var coreBreak = [
      cls.strategy.length ? ('전략·로드맵 ' + cls.strategy.length) : '',
      cls.finance.length ? ('정책금융 ' + cls.finance.length) : '',
      cls.support.length ? ('지원사업 ' + cls.support.length) : '',
      cls.insurance.length ? ('무역보험 ' + cls.insurance.length) : ''
    ].filter(Boolean).join(' · ');
    h.push('<div class="box">전체 추천 <strong>' + cls.totalUnique + '건</strong>(중복 제외) 중 <strong>' + esc_(coName) + '</strong> 조건에 우선 검토할 핵심 <strong>' + cls.coreTotal + '건</strong>' +
           (coreBreak ? ' (' + coreBreak + ')' : '') + '을 본문에 선별 정리했습니다. 각 항목 제목을 누르거나 원문 링크·하단 <strong>부록(' + cls.remaining.total + '건)</strong>에서 전체 추천 사업별 상세 페이지를 바로 확인하실 수 있습니다. <span style="color:#64748b;">(지원 대상·한도·비율·모집 일정·법령은 각 기관 최신 공고 기준 확인 필요)</span></div>');

    if (rep.dealFund && (rep.dealFund.rows || []).length) {
      h.push('<div class="box gold"><strong>[수출계약 보유 기업 우선 자금 경로]</strong>');
      rep.dealFund.rows.slice(0, 4).forEach(function (r) {
        h.push('<div class="line-item">• ' + esc_(r.org) + ' <span class="badge">' + esc_(r.status) + '</span> — ' + linkHtml(r.product, r.url) + '</div>');
      });
      h.push('</div>');
    }

    if (cls.strategy.length) {
      h.push('<h3 class="sub">2-1. 지금 먼저 볼 전략·로드맵·채널 안내</h3>');
      cls.strategy.forEach(function (it) {
        var wStr = shortWhy_(it.why);
        h.push('<div class="g-item"><div class="g-title">' + badgeHtml(it.badge) + linkHtml(it.title, it.url) + (wStr ? ' <span class="why-tag">근거: ' + esc_(wStr) + '</span>' : '') + '</div>');
        if (it.desc) h.push('<div class="g-desc">' + esc_(shortDesc_(it.desc, 190)) + chkHtml_(it.title, it.why, it.desc) + '</div>');
        h.push('</div>');
      });
    }

    if (cls.finance.length || cls.support.length) {
      h.push('<h3 class="sub">2-2. 맞춤 정책금융·보증 및 지원사업 (핵심 선별)</h3>');
      h.push('<table class="tbl">');
      if (cls.finance.length) {
        h.push('<tr><th>정책자금·보증</th><td>');
        cls.finance.forEach(function (it) {
          var fw = fitTagHtml(it);
          h.push('<div class="line-item">• ' + fw.fit + linkHtml(it.title, it.url) + fw.why + (it.desc ? ' — <span style="color:#475569;">' + esc_(shortDesc_(it.desc, 145)) + '</span>' : '') + chkHtml_(it.title, it.why, it.desc) + '</div>');
        });
        h.push('</td></tr>');
      }
      if (cls.support.length) {
        h.push('<tr><th>판로·마케팅·특화 지원사업</th><td>');
        cls.support.forEach(function (it) {
          var fw = fitTagHtml(it);
          h.push('<div class="line-item">• ' + fw.fit + linkHtml(it.title, it.url) + fw.why + (it.desc ? ' — <span style="color:#475569;">' + esc_(shortDesc_(it.desc, 145)) + '</span>' : '') + chkHtml_(it.title, it.why, it.desc) + '</div>');
        });
        h.push('</td></tr>');
      }
      h.push('</table>');
    }

    if (rep.localBenefit && (rep.localBenefit.items || []).length) {
      h.push('<div class="box teal"><strong>[' + esc_(rep.localBenefit.title || '비수도권 지역우대 혜택') + ']</strong>');
      rep.localBenefit.items.slice(0, 4).forEach(function (it) {
        h.push('<div class="line-item">• ' + linkHtml(it.name, it.url) + chkHtml_(it.name, it.desc) + '</div>');
      });
      h.push('</div>');
    }

    if (cls.insurance.length || cls.checkpoints.length) {
      h.push('<h3 class="sub">2-3. 외상거래·리스크 방어 및 품목 체크포인트</h3>');
      h.push('<table class="tbl">');
      if (cls.insurance.length) {
        h.push('<tr><th>무역보험·신용조사</th><td>');
        cls.insurance.forEach(function (it) {
          var fw = fitTagHtml(it);
          h.push('<div class="line-item">• ' + fw.fit + linkHtml(it.title, it.url) + fw.why + (it.desc ? ' — <span style="color:#475569;">' + esc_(shortDesc_(it.desc, 145)) + '</span>' : '') + chkHtml_(it.title, it.why, it.desc) + '</div>');
        });
        h.push('</td></tr>');
      }
      if (cls.checkpoints.length) {
        h.push('<tr><th>품목·시장 체크</th><td>');
        cls.checkpoints.forEach(function (cp) {
          h.push('<div class="line-item">• <strong>[' + esc_(cp.label) + ']</strong> ' + esc_(cp.text) + (cp.url ? ' (' + linkHtml('안내 바로가기', cp.url, 'cta-link') + ')' : '') + '</div>');
        });
        h.push('</td></tr>');
      }
      h.push('</table>');
    }

    h.push('<div class="box gold"><strong>리틀스타에서 전체 추천 사업 직접 둘러보기:</strong> ' +
           '<a class="cta-link" href="' + esc_(resUrl) + '">내 맞춤 수출 가이드 전체 결과 원문 열기 →</a>' +
           '<div class="url-hint">littlestar.co.kr/export-guide.html · 클릭 시 입력하신 조건 그대로 전체 추천 ' + cls.totalUnique + '건 및 유관 기관 페이지가 열립니다.' +
           (cls.remaining.total ? ' 본문 핵심 ' + cls.coreTotal + '건 외 나머지 ' + cls.remaining.total + '건의 제목·링크는 보고서 하단 부록에서도 바로 확인하실 수 있습니다.' : '') + '</div></div>');
  }

  // 3. 90일 실행 계획
  if (pl) {
    h.push('<h2 class="sec"><span class="sec-num">3</span>90일 실행 계획' + (pl.alias ? ' — ' + esc_(pl.alias) : '') + '</h2>');
    var plMetaBits = [];
    if (pl.start) plMetaBits.push('시작일 ' + esc_(pl.start) + (pl.dayText ? ' (' + esc_(keepUnits_(pl.dayText)) + ')' : ''));
    if (pl.total != null) plMetaBits.push('진행률 ' + esc_((pl.pct || 0) + '% (' + (pl.done || 0) + '/' + pl.total + ')'));
    if (pl.no) plMetaBits.push('계획번호 ' + esc_(pl.no));
    h.push('<div class="box teal"><strong>운영 기준 (권장 출발선 + 건별 수동 조정):</strong> 디폴트 일정은 강제 정답이 아닌 권장 출발선이며, <a class="cta-link" href="' + esc_(planUrl) + '">90일 실행계획 화면</a>에서 기업 준비 속도·인증 기간·현장 상황에 맞춰 항목별로 <strong>30일 이내 / 31~60일 / 61~90일 / 91일 이상</strong> 중 자유롭게 조정할 수 있습니다.' +
           '<div style="margin-top:3px;color:#334155;">• <strong>‘91일 이상’ 활용 기준:</strong> 전시회·추가 시장/채널 확장·차기 지원사업 준비 등 중장기 과제, 초도 거래 이후 사후·반복 운영 과제, 당장 급하지 않은 후속 과제를 담아 관리합니다.</div>' +
           (plMetaBits.length ? '<div style="margin-top:4px;font-weight:700;color:#102d3e;">' + plMetaBits.join(' &nbsp;·&nbsp; ') + '</div>' : '') + '</div>');

    var wins = normalizePlanWindows_(pl);
    var hasUrgentTask = wins.some(function (w) {
      return (w.tasks || []).some(function (t) {
        return t.urgent || /긴급|미수|연체|회수/.test(String(t.title || ''));
      });
    });
    if (rep && rep.urgent && !hasUrgentTask) {
      h.push('<div class="box urgent"><strong>[긴급 실행과제 연동 안내]</strong> 최신 수출 가이드에서 <strong>연체·미수금 사후 대응</strong>이 최우선 진단되었으나, 기존 저장 계획에 긴급 과제가 아직 없습니다. <a class="cta-link" style="color:#991b1b;" href="' + esc_(planUrl) + '">90일 실행계획 화면</a>에서 최신 가이드 조건으로 새 계획을 만들거나 <strong>30일 이내</strong>에 ① 미수채권 만기·무역보험 사고 통지 기한 점검 ② 계약·인보이스·B/L·독촉 증빙 확보 ③ K-SURE 해외채권 회수지원(추심) 상담을 최우선 추가하세요.</div>');
    }

    wins.forEach(function (w) {
      h.push('<div class="bucket">');
      h.push('<div class="bucket-hdr' + (w.w === 3 ? ' later' : '') + '"><span>' + esc_(w.label) + '</span><span class="bucket-cnt">' + esc_((w.done || 0) + '/' + (w.total || 0) + '건') + '</span><span class="bucket-sub">' + esc_(w.sub) + '</span></div>');
      h.push('<ul class="task-list">');
      if (!(w.tasks || []).length) {
        h.push('<li class="task-empty">' + (w.w === 3 ? '(전시회·추가 확장·차기 지원사업·사후 반복 운영 등 고객이 ‘91일 이상’으로 이동한 과제가 이곳에 표시됩니다)' : '(이 구간에 배치된 과제가 없습니다)') + '</li>');
      } else {
        w.tasks.forEach(function (t) {
          var mark = t.status === 'done'
            ? '<span class="badge ok">완료</span> '
            : t.status === 'na'
            ? '<span class="badge sub">해당 없음</span> '
            : '☐ ';
          var isUrg = !!(t.urgent || /^\[긴급\]\s*/.test(String(t.title || '')));
          var cleanTitle = String(t.title || '').replace(/^\[긴급\]\s*/, '');
          var urgTag = isUrg ? '<span class="badge urgent">긴급</span> ' : '';
          var customTag = t.custom ? '<span class="badge">직접 추가</span> ' : '';
          var doneAt = (t.doneAt && t.status === 'done') ? ' <span style="color:#64748b;font-size:8pt;">(완료 ' + esc_(t.doneAt) + ')</span>' : '';
          h.push('<li>' + mark + urgTag + customTag + esc_(cleanTitle) + doneAt + (t.memo ? '<div class="task-memo">메모: ' + esc_(t.memo) + '</div>' : '') + (t.cal ? '<div class="task-cal">수출캘린더 ' + esc_(t.cal) + (t.calUrl && /#m-\d+$/.test(t.calUrl) ? ' ' + linkHtml('캘린더 보기', t.calUrl, 'cta-link') : '') + '</div>' : '') + '</li>');
        });
      }
      h.push('</ul></div>');
    });
  }

  // 4. 오주현 경영지도사 의견 (자동 진단 의견 vs 담당 경영지도사 검토 의견 2단 분리)
  var hasExpertHtml = !!opinion.consultantMemo;
  h.push('<h2 class="sec"><span class="sec-num">4</span>오주현 경영지도사 의견</h2>');
  h.push('<div class="box gold">');
  h.push('<div style="margin-bottom:8px;"><strong>■ 자동 진단 의견</strong><span class="op-tag sys">리틀스타 시스템 생성</span><div style="margin-top:4px;">' + esc_(opinion.summary) + '</div>' +
         '<div style="margin-top:5px;color:#475569;font-size:8.2pt;"><strong>• 일정 수동 조정 팁:</strong> ' + esc_(opinion.tip) + '</div></div>');
  h.push('<div style="padding-top:8px;border-top:1px dashed #d8b45c;"><strong>■ 담당 경영지도사 검토 의견 (오주현 경영지도사)</strong>' +
         (hasExpertHtml ? '<span class="op-tag done">전문가 검토 완료</span>' : '<span class="op-tag wait">전문가 검토 전</span>'));
  if (opinion.consultantMemo) {
    h.push('<div style="margin-top:4px;">' + esc_(opinion.consultantMemo).replace(/\n/g, '<br>') + '</div>');
  } else {
    h.push('<div style="margin-top:4px;color:#475569;">현재 보고서는 입력 조건에 따라 자동 생성된 <strong>1차 사전진단 결과</strong>입니다. 상담 진행 시 오주현 경영지도사가 기업별 재무·인증·거래조건을 심층 검토하여 맞춤형 전문가 의견과 조정된 실행계획을 반영해 드립니다. <a class="cta-link" href="' + esc_(CONTACT_URL_) + '">1:1 상담 신청 →</a> &nbsp;·&nbsp; <a class="cta-link" href="' + esc_(KAKAO_URL_) + '">카카오톡 오픈채팅 →</a></div>');
  }
  h.push('</div></div>');

  // 부록: 나머지 추천 항목 제목 + 링크 (2단 표 레이아웃 · 항목별 개별 클릭 링크)
  if (rep && cls.remaining && cls.remaining.total > 0) {
    h.push('<h2 class="sec"><span class="sec-num app">부록</span>나머지 추천 항목 한눈에 보기 (분야별 제목 + 바로가기 · ' + cls.remaining.total + '건)</h2>');
    h.push('<div class="box">본문 핵심 선별에 포함되지 않은 나머지 추천 제도·기관을 분야별로 묶어 정리했습니다. 밑줄이 표시된 각 제목을 클릭하시면 해당 안내 페이지로 바로 이동합니다.</div>');
    var remGroups = [
      { key: 'fin', label: '정책자금·보증' },
      { key: 'sup', label: '지원사업·마케팅·판로' },
      { key: 'ins', label: '무역보험·리스크·기타' }
    ];
    remGroups.forEach(function (g) {
      var arr = cls.remaining[g.key] || [];
      if (!arr.length) return;
      h.push('<div class="rem-group">');
      h.push('<div class="rem-hdr">' + esc_(g.label) + '<span class="rem-cnt">(' + arr.length + '건)</span></div>');
      h.push('<table class="rem-tbl">');
      for (var ri = 0; ri < arr.length; ri += 2) {
        var r1 = arr[ri], r2 = arr[ri + 1];
        h.push('<tr>');
        h.push('<td><span class="rem-dot">•</span>' + linkHtml(r1.title, r1.url, 'rem-link') + '</td>');
        if (r2) {
          h.push('<td><span class="rem-dot">•</span>' + linkHtml(r2.title, r2.url, 'rem-link') + '</td>');
        } else {
          h.push('<td></td>');
        }
        h.push('</tr>');
      }
      h.push('</table></div>');
    });
  }

  h.push('<div class="foot">※ 본 보고서는 입력하신 조건을 규칙에 맞춰 정리한 1차 진단·실행 안내이며, 개별 법률·세무·금융 자문이 아닙니다. 지원사업의 한도·비율·모집 일정 및 법령·규정은 기관 공고에 따라 바뀔 수 있으므로 신청 전 반드시 최신 공고를 확인하세요.<br><strong>리틀스타 · 오주현 경영지도사 / Happy Oh Consulting</strong> &nbsp;|&nbsp; <a class="cta-link" href="' + esc_(SITE_ORIGIN_) + '">www.littlestar.co.kr</a> &nbsp;|&nbsp; 카카오톡 오픈채팅 <a class="cta-link" href="' + esc_(KAKAO_URL_) + '">바로 문의하기</a></div>');
  h.push('</body></html>');
  return h.join('');
}

function buildConsultBundle_(p) {
  var sc = parseJson_(p && p.selfcheck_report, MAX_SUB_REPORT);
  var rep = parseJson_(p && p.guide_report, MAX_REPORT);
  var pl = parseJson_(p && p.plan_report, MAX_SUB_REPORT);
  if (!sc && !rep && !pl) return { attachments: [], label: '', summaryText: '', guideUrl: '', planUrl: '', reportTitle: '' };

  try {
    var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    var now = new Date();
    var nowStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm');
    var datePart = Utilities.formatDate(now, tz, 'yyyyMMdd');
    var namePart = safeFilePart_(p.company) || safeFilePart_(rep && rep.id) || safeFilePart_(pl && pl.no) || '신청기업';
    var cnt = (sc ? 1 : 0) + (rep ? 1 : 0) + (pl ? 1 : 0);
    var prefix = cnt >= 2 ? '리틀스타_수출가이드_실행계획_보고서_'
      : rep ? '리틀스타_수출가이드_보고서_'
      : pl ? '리틀스타_90일_실행계획_보고서_'
      : '리틀스타_수출역량_셀프체크_보고서_';
    var baseName = prefix + namePart + '_' + datePart;

    var attachments = [];
    var html = buildReportHtml_(rep, p, nowStr, sc, pl);
    try {
      var pdfBlob = Utilities.newBlob(html, 'text/html; charset=utf-8', baseName + '.html')
        .getAs('application/pdf')
        .setName(baseName + '.pdf');
      attachments.push(pdfBlob);
    } catch (pdfErr) {
      attachments.push(Utilities.newBlob(html, 'text/html; charset=utf-8', baseName + '.html'));
    }

    var txt = buildReportTxt_(rep, p, nowStr, sc, pl);
    var txtBlob = Utilities.newBlob('\uFEFF' + txt, 'text/plain; charset=utf-8', baseName + '.txt');
    attachments.push(txtBlob);

    var sumLines = [];
    if (sc) sumLines.push('- 1단계 수출 역량 셀프체크: ' + (sc.tally || '완료') + (sc.t ? ' (' + sc.t + ')' : ''));
    if (rep) {
      var cls = classifyGuide_(rep);
      sumLines.push('- 수출 가이드 요약: 먼저 볼 곳 ' + cls.topCount + '건 · 정책금융/지원사업 ' + cls.progsCount + '건 중 핵심 선별' + (rep.id ? ' (접수번호 ' + rep.id + ')' : ''));
    }
    if (pl) sumLines.push('- 90일 수출 실행계획: ' + (pl.alias ? pl.alias + ' · ' : '') + '진행률 ' + (pl.pct || 0) + '% (' + (pl.done || 0) + '/' + (pl.total || 0) + ')' + (pl.no ? ' · 계획번호 ' + pl.no : ''));

    return {
      attachments: attachments,
      label: bundleLabel_(sc, rep, pl),
      summaryText: sumLines.join('\n'),
      guideUrl: rep ? guideResultUrl_(rep) : '',
      planUrl: pl ? planPageUrl_(pl) : '',
      reportTitle: bundleTitle_(sc, rep, pl, p)
    };
  } catch (err) {
    return { attachments: [], label: '', summaryText: '', guideUrl: '', planUrl: '', reportTitle: '' };
  }
}

function buildReportAttachments_(p) {
  return buildConsultBundle_(p).attachments;
}

function saveConsult_(p) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (err) { return json_({ result: 'error', error: 'busy' }); }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(CONSULT_SHEET);
    if (!sh) {
      sh = ss.insertSheet(CONSULT_SHEET);
      sh.appendRow(CONSULT_HEAD);
      sh.setFrozenRows(1);
      sh.getRange('D:D').setNumberFormat('@');   // 연락처 앞자리 0 유지
    }
    sh.appendRow([
      new Date(),
      cell_(p.company, 200),
      cell_(p.name, 100),
      cell_(p.phone, 50),
      cell_(p.email, 200),
      cell_(p.message, 5000),
      p.privacy_agreement === 'Y' ? 'Y' : ''
    ]);
    var row = sh.getLastRow();

    if (!p.website) {  // 스팸 방지용 숨은 칸이 비어 있을 때만 (옛 상담 스크립트와 같음)
      var bundle = buildConsultBundle_(p);
      var attachments = bundle.attachments;
      var partLabel = bundle.label || '진단 결과';
      var userNote = extractUserNote_(p.message);
      var linkBlock = [];
      if (bundle.guideUrl) {
        linkBlock.push('- 수출 가이드 전체 결과 원문(추천 사업별 링크 바로 둘러보기):\n  ' + bundle.guideUrl);
      }
      if (bundle.planUrl) {
        linkBlock.push('- 90일 수출 실행계획(항목별 일정 30일/60일/90일/91일 이상 조정):\n  ' + bundle.planUrl);
      }
      var linksText = linkBlock.length
        ? '\n[리틀스타 원문 바로 보기]\n' + linkBlock.join('\n') +
          (bundle.guideUrl ? '\n※ 첨부 보고서는 핵심 항목만 요약했습니다. 위 수출 가이드 원문 링크를 누르시면 리틀스타에서 추천 사업별 상세 안내와 기관 링크를 직접 눌러 둘러보실 수 있습니다.\n' : '\n')
        : '';

      var ownerMail = {
        to: OWNER_EMAIL,
        subject: '[홈페이지 상담 신청] ' + p.company + ' ' + p.name + (attachments.length ? ' (' + partLabel + ' 보고서 첨부)' : ''),
        body: '기업명: ' + p.company + '\n' +
              '성함: ' + p.name + '\n' +
              '연락처: ' + p.phone + '\n' +
              '이메일: ' + p.email + '\n\n' +
              (bundle.summaryText ? '[완료 결과 요약]\n' + bundle.summaryText + '\n' : '') +
              linksText +
              (userNote ? '\n[신청자 추가 문의]\n' + userNote + '\n' : '') +
              (!attachments.length && p.message ? '\n문의 내용:\n' + p.message + '\n' : '') +
              (attachments.length ? '\n[첨부] ' + bundle.reportTitle + ' (PDF + TXT)' : '')
      };
      if (attachments.length) ownerMail.attachments = attachments;
      MailApp.sendEmail(ownerMail);

      // 신청자에게 접수 확인 메일 (고객친화 요약 보고서 PDF+TXT 및 가이드 결과 원문 링크 함께 발송)
      try {
        if (p.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
          var applicantMail = {
            to: p.email,
            subject: attachments.length
              ? '[리틀스타] 상담 신청 접수 및 ' + bundle.reportTitle
              : '[리틀스타] 상담 신청이 접수되었습니다',
            name: '리틀스타 · 오주현 경영지도사',
            replyTo: OWNER_EMAIL,
            body: p.name + '님, 안녕하세요.\n\n' +
                  '상담 신청이 정상적으로 접수되었습니다.\n' +
                  '내용을 확인한 뒤 영업일 기준 1~2일 안에 연락드리겠습니다.\n\n' +
                  '[접수 내용]\n' +
                  '기업명: ' + p.company + '\n' +
                  '연락처: ' + p.phone + '\n' +
                  (userNote ? '추가 문의: ' + userNote + '\n' : '') +
                  (!attachments.length && p.message ? '문의 내용: ' + p.message + '\n' : '') +
                  (attachments.length
                    ? '\n[함께 보내드리는 보고서]\n' + bundle.summaryText +
                      '\n완료하신 내용을 한눈에 보실 수 있도록 정리한 「' + bundle.reportTitle + '」를 PDF와 TXT 파일로 첨부해 드렸습니다.\n'
                    : '') +
                  linksText +
                  '\n급한 문의는 카카오톡 오픈채팅(' + KAKAO_URL_ + ')으로 남겨 주세요.\n\n' +
                  '오주현 경영지도사 / Happy Oh Consulting\n리틀스타 ' + SITE_ORIGIN_
          };
          if (attachments.length) applicantMail.attachments = attachments;
          MailApp.sendEmail(applicantMail);
        }
      } catch (mailErr) {}
      sh.getRange(row, 8).setValue('Y');
    }
    return json_({ result: 'success', row: row });
  } catch (err) {
    return json_({ result: 'error', error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// 처음 한 번 편집기에서 실행해 메일 발송 권한을 승인한다(작가님께 시험 메일 1통)
function testMail() {
  MailApp.sendEmail(OWNER_EMAIL, '테스트', '연결 확인');
}

// 편집기에서 고객친화 4단 요약 보고서(PDF + TXT) + 원문 링크 메일 모양을 바로 시험해 볼 수 있는 함수(시트에는 기록하지 않음)
function testReportMail() {
  var sample = {
    company: '리틀스타',
    name: '오주현',
    phone: '010-7294-7015',
    email: OWNER_EMAIL,
    message: '[함께 전달되는 결과: 1단계 셀프체크 · 수출 가이드 전체 결과 · 90일 수출 실행계획]\n(상담 요청 추가 내용): 첫 수출 준비 순서와 지원사업 매칭 문의드립니다.',
    selfcheck_report: JSON.stringify({
      v: '1', t: '2026-12-14', tally: '‘예’ 0 / 전체 10문항',
      items: [
        { n: 1, name: '제품·스펙 자료', val: 'n' }, { n: 2, name: '수출 견적 기준', val: 'n' },
        { n: 3, name: 'HS코드 확인', val: 'n' }, { n: 4, name: '해외인증·규제 점검', val: 'n' },
        { n: 5, name: '법령·거래 리스크', val: 'n' }, { n: 6, name: '수출·외환 인프라', val: 'n' },
        { n: 7, name: '시장·판매 채널', val: 'n' }, { n: 8, name: '제작·운영 자금', val: 'n' },
        { n: 9, name: '대금·환리스크 대비', val: 'n' }, { n: 10, name: '우대·지원제도 확인', val: 'n' }
      ]
    }),
    guide_report: JSON.stringify({
      v: '2', id: 'EG-261214-TEST', date: '2026-12-14',
      resultUrl: 'https://www.littlestar.co.kr/export-guide.html?q1=s0&q1b=prep&q1r=r1&q2=startup,women,youth,smallbiz&q2reg=seoul&q3=living&q4=b2c,b2b&q5=na,eu&q6=buyer,market,support,collect,fund,logistics,mall,promo&q7=deferred&sc=1,2,3,4,5,6,7,8,9,10&id=EG-261214-TEST',
      profile: {
        exportPerf: '없음', stageCode: 's0', dealState: '준비 중', dealCode: 'prep', revenue: '1억 원 미만',
        region: '서울특별시', companyAttr: '창업 3년 이내, 여성기업, 청년기업(만 39세 이하), 소상공인',
        items: '생활·리빙·일반소비재', markets: '미국·캐나다, 유럽', channels: 'B2C 온라인 판매, 일반수출(B2B)',
        channelCodes: ['b2c', 'b2b'], payments: '외상거래(선적 후 결제)', paymentCodes: ['deferred'],
        issues: '바이어 발굴, 타깃 국가 선정, 정부지원사업 정보 부족, 대금 미회수 우려'
      },
      top: [
        { id: 'smb-export', cat: 'glb', badge: '지금 필수', title: '소상공인·소기업 첫수출 6가지 전략', desc: '소상공인 맞춤 진출 전략, 통관·인코텀즈·지재권 예방 및 지원사업 활용법', url: 'https://www.littlestar.co.kr/global-expansion.html#smb-export-lecture' },
        { id: 'roadmap', cat: 'glb', badge: '우선 검토', title: '수출 6단계 로드맵', desc: '역량 진단부터 대금 회수·사후관리까지 단계별 필수 점검표', url: 'https://www.littlestar.co.kr/export-roadmap.html#step1' },
        { id: 'seoul-shinbo', cat: 'fin', badge: '우선 검토', title: '서울신용보증재단 (창업 우대)', desc: '서울 소재 창업·소상공인 창업자금 특별보증·창업기업 보증', url: 'https://www.littlestar.co.kr/policy-finance.html?org=seoul#seoul-products' }
      ],
      progs: {
        core: [
          { id: 'semas-youth', cat: 'fin', badge: '우선 검토', title: '소진공 청년고용연계자금', desc: '업력 3년 미만 만 39세 이하 청년 소상공인 한도 7천만 원', url: 'https://www.littlestar.co.kr/policy-finance.html?org=semas#semas-proxy' },
          { id: 'ksure-dplus', cat: 'ins', badge: '', title: '단기수출보험(다이렉트-중소Plus+)', desc: '소액 외상 수출 대금 미회수 대비 비대면 보험', url: 'https://www.littlestar.co.kr/trade-insurance.html#ksure-dplus' }
        ],
        sub: [], ref: []
      }
    }),
    plan_report: JSON.stringify({
      v: '2', no: 'XP-261214-TEST', start: '2026-12-14', dayText: '오늘 1일째', pct: 0, done: 0, total: 3,
      planUrl: 'https://www.littlestar.co.kr/export-plan.html',
      windows: [
        { w: 0, label: '30일 이내', done: 0, total: 1, tasks: [{ title: '소상공인 첫수출 6가지 전략 읽기', status: 'open' }] },
        { w: 1, label: '31~60일', done: 0, total: 1, tasks: [{ title: '초도 제작·운영·선적 전 수출자금 신청 검토', status: 'open' }] },
        { w: 2, label: '61~90일', done: 0, total: 1, tasks: [{ title: '해외 쇼핑몰 입점 준비와 입점 지원사업 확인', status: 'open' }] },
        { w: 3, label: '91일 이상', done: 0, total: 0, tasks: [] }
      ]
    })
  };
  var bundle = buildConsultBundle_(sample);
  MailApp.sendEmail({
    to: OWNER_EMAIL,
    subject: '[시험 발송] ' + bundle.reportTitle,
    body: '신규 4단 요약 보고서(PDF + TXT) 및 가이드 원문 링크 테스트입니다.\n\n수출 가이드 원문 링크:\n' + bundle.guideUrl + '\n\n첨부 개수: ' + bundle.attachments.length,
    attachments: bundle.attachments
  });
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'consult') return saveConsult_(p);       // 홈 상담 신청 (2026-11-30). 숨은 칸 처리는 안에서
  if (p.website) return json_({ result: 'success' });      // 허니팟: 조용히 버린다
  if (p.action === 'search') {                              // 홈 사이트 검색어 (2026-11-30)
    var len = 0;
    for (var key in p) len += String(p[key]).length;
    if (len > 400) return json_({ result: 'error', message: 'too long' });
    return saveSearch_(p);
  }
  if (p.action === 'plan_save') return savePlan_(p);       // 90일 수출 실행계획 저장 (2026-12-10)
  if (p.action === 'plan_load') return loadPlan_(p);       // 90일 수출 실행계획 불러오기 (2026-12-10)
  if (p.action === 'selfcheck') {                           // 로드맵 1단계 수출 역량 진단 체크 (2026-12-10)
    if (String(p.sc || '').length > 20) return json_({ result: 'error', message: 'too long' });
    return saveSelfCheck_(p);
  }
  var id = String(p.id || '');
  if (!/^EG-\d{6}-[A-Z0-9]{4}$/.test(id)) return json_({ result: 'error', message: 'bad id' });

  var total = 0;
  for (var k in p) total += String(p[k]).length;
  if (total > MAX_TOTAL) return json_({ result: 'error', message: 'too long' });

  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (err) { return json_({ result: 'error', message: 'busy' }); }
  try {
    var sh = sheet_();
    var row = findRow_(sh, id);

    if (p.action === 'contact') {
      var via = p.via === 'kakao' ? 'kakao' : 'form';
      if (row) {
        var cell = sh.getRange(row, COL_CONTACT);
        var cur = String(cell.getValue() || '');
        if (cur.indexOf(via) < 0) cell.setValue(cur ? cur + ', ' + via : via);
      }
      return json_({ result: 'success' });
    }

    if (p.action !== 'save') return json_({ result: 'error', message: 'bad action' });
    if (row) return json_({ result: 'success', dup: true });   // 같은 접수번호는 한 번만
    if (!L.q1[p.q1]) return json_({ result: 'error', message: 'bad q1' });

    var cache = CacheService.getScriptCache();
    var n = Number(cache.get('eg_burst') || 0) + 1;
    cache.put('eg_burst', String(n), 60);
    var status = n > BURST ? '검토대기' : '정상';

    var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    sh.appendRow([
      id,
      Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'),
      one_('q1', p.q1),
      one_('q1b', p.q1b),   // 2026-11-24: 실적과 상관없이 모두에게 묻는다
      many_('q2', p.q2),
      many_('q3', p.q3),
      many_('q4', p.q4),
      many_('q5', p.q5),
      many_('q6', p.q6),
      many_('q7', p.q7),
      many_('q8', p.q8),
      ids_(p.rec),
      String(p.v || '').replace(/[^0-9.]/g, '').slice(0, 6),
      '',
      status,
      String(p.q6 || '').split(',').indexOf('etc') >= 0 ? text_(p.q6etc) : '',
      one_('q1r', p.q1r),
      (p.q1b === 'nego' || p.q1b === 'order') ? one_('q1c', p.q1c) : '',
      one_('q2reg', p.q2reg),
      many_('q2ready', p.q2ready),
      String(p.q2 || '').split(',').indexOf('pref_etc') >= 0 ? text_(p.q2etc) : '',
      scList_(p.sc)
    ]);
    return json_({ result: 'success' });
  } finally {
    lock.releaseLock();
  }
}


/* ---------- 90일 수출 실행계획 (export-plan.html, 2026-12-10) ---------- */
var PLAN_SHEET = 'Plans';
var PLAN_HEAD = ['계획번호', '만든시각', '마지막수정', '계획별칭', '가이드요약', '진행률', '완료·전체', '다음목표일', '미완료과제', '고객메모', '컨설턴트메모', '데이터', '비밀번호해시', '동의', '상태'];
var PC = { no: 1, created: 2, updated: 3, alias: 4, sum: 5, prog: 6, done: 7, due: 8, open: 9, memo: 10, cmemo: 11, data: 12, pw: 13, agree: 14, status: 15 };
var PLAN_MAX_DATA = 30000;
var PLAN_BURST = 30;

function planSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(PLAN_SHEET);
  if (!sh) {
    sh = ss.insertSheet(PLAN_SHEET);
    sh.appendRow(PLAN_HEAD);
    sh.setFrozenRows(1);
  }
  return sh;
}

function planSalt_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('XP_SALT');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('XP_SALT', s);
  }
  return s;
}

function planHex_(str) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}
function planPwHash_(no, pw) { return planHex_(planSalt_() + '|pw|' + no + '|' + pw); }
function planToken_(no, pwHash) { return planHex_(planSalt_() + '|tok|' + no + '|' + pwHash); }

function planNewNo_(sh) {
  var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
  var ymd = Utilities.formatDate(new Date(), tz, 'yyMMdd');
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (var i = 0; i < 20; i++) {
    var r = '';
    for (var j = 0; j < 4; j++) r += abc.charAt(Math.floor(Math.random() * abc.length));
    var no = 'XP-' + ymd + '-' + r;
    if (!findRow_(sh, no)) return no;
  }
  return '';
}

// 한 줄 칸(글자 수 제한, 수식 방지)
function planText_(v, max) {
  var t = String(v || '').replace(/[\r\t\u0000-\u001f]/g, ' ').replace(/[ ]+/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}

// 비밀번호를 연속으로 틀리면 10분 동안 그 계획번호를 막는다
function planFailKey_(no) { return 'xpfail_' + no; }
function planBlocked_(no) { return Number(CacheService.getScriptCache().get(planFailKey_(no)) || 0) >= 5; }
function planFail_(no) {
  var c = CacheService.getScriptCache();
  c.put(planFailKey_(no), String(Number(c.get(planFailKey_(no)) || 0) + 1), 600);
}

function savePlan_(p) {
  var data = String(p.data || '');
  if (!data || data.length > PLAN_MAX_DATA) return json_({ result: 'error', message: 'bad data' });
  try { var o = JSON.parse(data); if (!o || o.v !== 1 || !Array.isArray(o.tasks)) throw new Error('x'); }
  catch (err) { return json_({ result: 'error', message: 'bad data' }); }
  if (p.agree !== 'Y') return json_({ result: 'error', message: 'no consent' });
  var no = String(p.no || '');
  var pw = String(p.pw || '');
  var tok = String(p.tok || '');
  if (no && !/^XP-\d{6}-[A-Z0-9]{4}$/.test(no)) return json_({ result: 'error', message: 'bad no' });
  if (!no && (pw.length < 4 || pw.length > 30)) return json_({ result: 'error', message: 'bad pw' });

  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (err) { return json_({ result: 'error', message: 'busy' }); }
  try {
    var sh = planSheet_();
    var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    var now = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss');
    var vals = [
      planText_(p.alias, 40), planText_(p.sum, 300), planText_(p.prog, 10), planText_(p.done, 20),
      planText_(p.due, 10), planText_(p.open, 1500), String(p.memo || '').slice(0, 3000).replace(/^([=+\-@])/, "'$1")
    ];
    if (!no) {
      var cache = CacheService.getScriptCache();
      var n = Number(cache.get('xp_burst') || 0) + 1;
      cache.put('xp_burst', String(n), 60);
      no = planNewNo_(sh);
      if (!no) return json_({ result: 'error', message: 'busy' });
      var h = planPwHash_(no, pw);
      sh.appendRow([no, now, now, vals[0], vals[1], vals[2], vals[3], vals[4], vals[5], vals[6], '', data, h, 'Y', n > PLAN_BURST ? '검토대기' : '정상']);
      return json_({ result: 'success', no: no, tok: planToken_(no, h), cm: '' });
    }
    if (planBlocked_(no)) return json_({ result: 'error', message: 'blocked' });
    var row = findRow_(sh, no);
    if (!row) return json_({ result: 'error', message: 'not found' });
    var cur = sh.getRange(row, 1, 1, PLAN_HEAD.length).getValues()[0];
    var hash = String(cur[PC.pw - 1] || '');
    if (!tok || tok !== planToken_(no, hash)) { planFail_(no); return json_({ result: 'error', message: 'denied' }); }
    sh.getRange(row, PC.updated, 1, 1).setValue(now);
    sh.getRange(row, PC.alias, 1, 7).setValues([vals]);
    sh.getRange(row, PC.data, 1, 1).setValue(data);
    return json_({ result: 'success', no: no, tok: tok, cm: String(cur[PC.cmemo - 1] || '') });
  } finally {
    lock.releaseLock();
  }
}

function loadPlan_(p) {
  var no = String(p.no || '').trim().toUpperCase();
  var pw = String(p.pw || '');
  var tok = String(p.tok || '');
  if (!/^XP-\d{6}-[A-Z0-9]{4}$/.test(no)) return json_({ result: 'error', message: 'bad no' });
  if (planBlocked_(no)) return json_({ result: 'error', message: 'blocked' });
  var sh = planSheet_();
  var row = findRow_(sh, no);
  if (!row) { planFail_(no); return json_({ result: 'error', message: 'denied' }); }
  var cur = sh.getRange(row, 1, 1, PLAN_HEAD.length).getValues()[0];
  var hash = String(cur[PC.pw - 1] || '');
  var ok = (pw && planPwHash_(no, pw) === hash) || (tok && tok === planToken_(no, hash));
  if (!ok) { planFail_(no); return json_({ result: 'error', message: 'denied' }); }
  return json_({ result: 'success', no: no, tok: planToken_(no, hash), data: String(cur[PC.data - 1] || ''), cm: String(cur[PC.cmemo - 1] || '') });
}
