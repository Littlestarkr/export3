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

// 셀프체크·수출 가이드·90일 실행계획 결과 첨부(PDF + TXT)용 헬퍼 (2026-12-05, 2026-12-14 통합 확장)
var MAX_REPORT = 150000;
var MAX_SUB_REPORT = 50000;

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

function bundleTitle_(sc, rep, pl) {
  var cnt = (sc ? 1 : 0) + (rep ? 1 : 0) + (pl ? 1 : 0);
  if (cnt >= 2) return '리틀스타 수출진단·실행계획 종합 결과';
  if (rep) return '리틀스타 초보수출기업 수출 가이드 — 전체 추천 결과';
  if (pl) return '리틀스타 90일 수출 실행계획';
  if (sc) return '리틀스타 1단계 수출 역량 셀프체크 결과';
  return '리틀스타 상담 참고 결과';
}

function bundleLabel_(sc, rep, pl) {
  var parts = [];
  if (sc) parts.push('셀프체크');
  if (rep) parts.push('수출가이드');
  if (pl) parts.push('90일계획');
  return parts.join('·');
}

function appendSelfCheckTxt_(L, sc, sub) {
  if (!sc) return;
  L.push('');
  L.push(sub);
  L.push('■ 1단계 수출 역량 셀프체크 (10문항)');
  L.push(sub);
  var meta = [];
  if (sc.at || sc.t) meta.push('체크일: ' + (sc.at || sc.t));
  if (sc.tally) meta.push('결과: ' + sc.tally);
  if (meta.length) L.push(meta.join('  |  '));
  if (sc.focus && sc.focus.name) L.push('우선 문의 항목: ' + sc.focus.n + '번(' + sc.focus.name + ')');
  if ((sc.items || []).length) {
    L.push('');
    sc.items.forEach(function (it) {
      var st = it.val === 'y' ? '[예]' : '[아직]';
      L.push('  ' + it.n + '. ' + st + ' ' + (it.name || ''));
      if (it.val !== 'y' && it.guide) L.push('     → ' + it.guide);
    });
  } else if (sc.summary) {
    L.push('');
    L.push(String(sc.summary));
  }
}

function appendPlanTxt_(L, pl, sub) {
  if (!pl) return;
  L.push('');
  L.push(sub);
  L.push('■ 90일 수출 실행계획' + (pl.alias ? ' — ' + pl.alias : '') + (pl.rev ? ' (수정본 ' + pl.rev + ')' : ''));
  L.push(sub);
  var meta = [];
  if (pl.no) meta.push('계획번호: ' + pl.no);
  if (pl.start) meta.push('시작일: ' + pl.start + (pl.dayText ? ' (' + pl.dayText + ')' : ''));
  if (pl.total != null) meta.push('진행률: ' + (pl.pct || 0) + '% (' + (pl.done || 0) + '/' + pl.total + ')');
  if (meta.length) L.push(meta.join('  |  '));
  if (pl.basis) L.push(pl.basis);
  if (pl.cm) {
    L.push('');
    L.push('[오주현 경영지도사 메모]');
    L.push(pl.cm);
  }
  if ((pl.windows || []).length) {
    pl.windows.forEach(function (w) {
      L.push('');
      L.push('● ' + w.label + ' (' + (w.done || 0) + '/' + (w.total || 0) + ')');
      (w.tasks || []).forEach(function (t) {
        var mark = t.status === 'done' ? '[완료]' : t.status === 'na' ? '[해당 없음]' : '[ ]';
        var line = '  ' + mark + (t.confirmed ? ' [확인됨]' : '') + (t.custom ? ' [직접 추가]' : '') + ' ' + t.title;
        if (t.doneAt && t.status === 'done') line += ' (완료 ' + t.doneAt + ')';
        L.push(line);
        if (t.memo) L.push('     메모: ' + t.memo);
      });
    });
  } else if (pl.summary) {
    L.push('');
    L.push(String(pl.summary));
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
  return /^https?:\/\//i.test(u) ? u : '';
}

function safeFilePart_(s) {
  return String(s || '')
    .replace(/[\r\n\t\u0000-\u001f\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

function buildReportTxt_(rep, p, nowStr, sc, pl) {
  var L = [];
  var hr = '============================================================';
  var sub = '------------------------------------------------------------';
  L.push(hr);
  L.push(bundleTitle_(sc, rep, pl));
  L.push(hr);
  L.push('접수시각: ' + nowStr + (rep && rep.id ? '  |  가이드 접수번호: ' + rep.id : '') + (pl && pl.no ? '  |  계획번호: ' + pl.no : ''));
  if (p && (p.company || p.name)) {
    L.push('신청 기업: ' + (p.company || '-') + '  |  담당자: ' + (p.name || '-'));
    L.push('연락처: ' + (p.phone || '-') + '  |  이메일: ' + (p.email || '-'));
  }

  appendSelfCheckTxt_(L, sc, sub);

  if (rep) {
    if (sc || pl) {
      L.push('');
      L.push(hr);
      L.push('■ 맞춤형 수출 가이드 — 전체 추천 결과');
      L.push(hr);
    }
    L.push('');
    L.push('[한 줄 요약]');
    L.push(rep.oneLine || '');
    L.push('');
    L.push('[입력 현황]');
    L.push(rep.summary || '');

    if (rep.roadmap && rep.roadmap.text) {
      L.push('');
      L.push('[수출 6단계 로드맵 안내]');
      L.push(rep.roadmap.text);
      if (rep.roadmap.url) L.push('바로가기: ' + rep.roadmap.url);
    }
  } else {
    rep = {};
  }
  if (rep.urgent && rep.urgentMsg) {
    L.push('');
    L.push('[! 긴급 안내 — 연체·미수금 사후 대응]');
    L.push(rep.urgentMsg);
  }
  if (rep.etcNoMatch) {
    L.push('');
    L.push('[안내] "기타"에 적은 내용에 꼭 맞는 안내가 사이트에 없어 직접 상담이 필요합니다.');
  }

  if (rep.dealFund) {
    var df = rep.dealFund;
    L.push('');
    L.push(sub);
    L.push('■ ' + (df.title || '수출계약 보유 기업 자금 안내'));
    L.push(sub);
    if (df.intro) L.push(df.intro);
    (df.notes || []).forEach(function (n) { L.push('  * ' + n); });
    if ((df.rows || []).length) {
      L.push('');
      L.push('① 기관별로 한눈에 보기');
      df.rows.forEach(function (r, idx) {
        L.push('  ' + (idx + 1) + '. ' + r.org + ' [' + r.status + '] — ' + r.product);
        (r.fits || []).forEach(function (f) { L.push('     - 맞춤: ' + f); });
        (r.pts || []).forEach(function (pt) { L.push('     - ' + pt); });
        if (r.where) L.push('     - 신청: ' + r.where);
        if (r.url) L.push('     - URL: ' + r.url);
        if (r.subUrl) L.push('     - 추가 URL: ' + r.subUrl);
      });
    }
    if (df.mainPath && (df.mainPath.steps || []).length) {
      L.push('');
      L.push('② ' + df.mainPath.title);
      df.mainPath.steps.forEach(function (s, idx) {
        L.push('  ' + (idx + 1) + ') ' + s.h + (s.wait ? ' [계약 후]' : ''));
        if (s.why) L.push('     ' + s.why);
      });
    }
    if (df.otherPath && (df.otherPath.steps || []).length) {
      L.push('');
      L.push('②-참고 ' + df.otherPath.title);
      df.otherPath.steps.forEach(function (s, idx) {
        L.push('  ' + (idx + 1) + ') ' + s.h + (s.wait ? ' [계약 후]' : ''));
        if (s.why) L.push('     ' + s.why);
      });
    }
    if ((df.docs || []).length) {
      L.push('');
      L.push('③ 미리 준비하면 좋은 서류');
      df.docs.forEach(function (d) { L.push('  - ' + d); });
    }
    if (df.disclaimer) { L.push(''); L.push('※ ' + df.disclaimer); }
  }

  if ((rep.top || []).length) {
    L.push('');
    L.push(sub);
    L.push('■ 먼저 볼 곳 (' + rep.top.length + '건)');
    L.push(sub);
    rep.top.forEach(function (item, idx) {
      L.push((idx + 1) + '. ' + (item.badge ? '[' + item.badge + '] ' : '') + item.title);
      if (item.why) L.push('   추천 이유: ' + item.why);
      if (item.desc) L.push('   설명: ' + item.desc);
      if (item.url) L.push('   URL: ' + item.url);
    });
  }

  if ((rep.aiPicks || []).length) {
    L.push('');
    L.push(sub);
    L.push('■ 먼저 찾아볼 정보 사이트');
    L.push(sub);
    rep.aiPicks.forEach(function (ai) {
      L.push('- ' + ai.title + (ai.why ? ' — ' + ai.why : ''));
      if (ai.desc) L.push('  설명: ' + ai.desc);
      if (ai.url) L.push('  URL: ' + ai.url);
      (ai.chips || []).forEach(function (c) {
        L.push('  · ' + c.title + ': ' + c.url);
      });
    });
  }

  if (rep.itemGuide) {
    var ig = rep.itemGuide;
    L.push('');
    L.push(sub);
    L.push('■ 품목별 핵심 체크·추천 기관');
    L.push(sub);
    (ig.alerts || []).forEach(function (t) { L.push('[주의] ' + t); });
    (ig.tips || []).forEach(function (t) { L.push('[팁] ' + t); });
    (ig.priTips || []).forEach(function (pt) {
      L.push('- [' + pt.label + '] ' + pt.text + (pt.chk ? ' (' + pt.chk + ')' : ''));
    });
    if ((ig.progs || []).length) {
      L.push('');
      L.push('추천 기관·사업:');
      ig.progs.forEach(function (pr) {
        L.push('- ' + (pr.badge ? '[' + pr.badge + '] ' : '') + pr.name);
        if (pr.desc) L.push('  설명: ' + pr.desc);
        if (pr.url) L.push('  URL: ' + pr.url);
      });
    }
  }

  if ((rep.practice || []).length) {
    L.push('');
    L.push(sub);
    L.push('■ 실무 체크 포인트');
    L.push(sub);
    rep.practice.forEach(function (t) {
      var line = '- [' + t.label + '] ' + t.text;
      if (t.insure) line += ' ' + t.insure.text + ' (' + t.insure.title + ': ' + t.insure.url + ')';
      L.push(line);
    });
  }

  if (rep.localBenefit && (rep.localBenefit.items || []).length) {
    var lb = rep.localBenefit;
    L.push('');
    L.push(sub);
    L.push('■ ' + (lb.title || '비수도권 지역우대 혜택'));
    L.push(sub);
    if (lb.intro) L.push(lb.intro);
    lb.items.forEach(function (it, idx) {
      L.push((idx + 1) + '. ' + it.name);
      if (it.desc) L.push('   내용: ' + it.desc);
      if (it.url) L.push('   URL: ' + it.url);
    });
  }

  if (rep.progs) {
    var cList = rep.progs.core || [], sList = rep.progs.sub || [], rList = rep.progs.ref || [];
    var totalP = cList.length + sList.length + rList.length;
    if (totalP) {
      L.push('');
      L.push(sub);
      L.push('■ 조건에 맞는 정책금융·무역보험·지원사업 (총 ' + totalP + '건)');
      L.push(sub);
      var pushTier = function (title, list) {
        if (!list.length) return;
        L.push('');
        L.push('[' + title + ' (' + list.length + '건)]');
        list.forEach(function (pr, idx) {
          L.push((idx + 1) + '. ' + (pr.badge ? '[' + pr.badge + '] ' : '') + pr.title);
          if (pr.why) L.push('   추천 이유: ' + pr.why);
          if (pr.desc) L.push('   설명: ' + pr.desc);
          if (pr.url) L.push('   URL: ' + pr.url);
        });
      };
      pushTier('핵심 추천 — 지금 바로 검토할 주요 제도', cList);
      pushTier('추가 검토 — 함께 검토할 보증·금융·지원사업', sList);
      pushTier('참고 — 특수 조건·향후 성장 시 참고할 제도', rList);
    }
  }

  if ((rep.more || []).length) {
    L.push('');
    L.push(sub);
    L.push('■ 함께 보면 좋은 곳 (' + rep.more.length + '건)');
    L.push(sub);
    rep.more.forEach(function (m, idx) {
      L.push((idx + 1) + '. ' + m.title + (m.why ? ' — ' + m.why : ''));
      if (m.desc) L.push('   설명: ' + m.desc);
      if (m.url) L.push('   URL: ' + m.url);
    });
  }

  if ((rep.extra || []).length) {
    var exCnt = 0;
    rep.extra.forEach(function (g) { exCnt += (g.items || []).length; });
    if (exCnt) {
      L.push('');
      L.push(sub);
      L.push('■ 더 찾아볼 곳 — 관련 기관·포털 전체 (' + exCnt + '건)');
      L.push(sub);
      rep.extra.forEach(function (g) {
        L.push('');
        L.push('[' + g.group + ']');
        (g.items || []).forEach(function (x) {
          L.push('- ' + x.title + (x.desc ? ' — ' + x.desc : ''));
          if (x.url) L.push('  URL: ' + x.url);
        });
      });
    }
  }

  if ((rep.forms || []).length) {
    L.push('');
    L.push(sub);
    L.push('■ 거래 형태별 참고');
    L.push(sub);
    rep.forms.forEach(function (f) {
      L.push('- ' + f.form + ':');
      (f.items || []).forEach(function (x) {
        L.push('  · ' + x.title + ' (' + x.url + ')');
      });
    });
    if (rep.localNote) L.push('※ ' + rep.localNote);
  }

  appendPlanTxt_(L, pl, sub);

  if (p && p.message) {
    L.push('');
    L.push(sub);
    L.push('■ 신청자 문의 내용 원문');
    L.push(sub);
    L.push(String(p.message));
  }

  L.push('');
  L.push(hr);
  L.push('[면책 안내] 이 결과는 규칙 기반 일반 안내이며, 지원 대상·한도·일정은 각 기관 최신 공고를 확인하세요.');
  L.push('오주현 경영지도사 / 리틀스타 https://www.littlestar.co.kr/');
  L.push(hr);
  return L.join('\n');
}

function appendSelfCheckHtml_(h, sc) {
  if (!sc) return;
  h.push('<h2>1단계 수출 역량 셀프체크 (10문항)</h2>');
  var meta = [];
  if (sc.at || sc.t) meta.push('체크일: ' + esc_(sc.at || sc.t));
  if (sc.tally) meta.push('결과: <strong>' + esc_(sc.tally) + '</strong>');
  if (sc.focus && sc.focus.name) meta.push('우선 문의: ' + esc_(sc.focus.n + '번(' + sc.focus.name + ')'));
  if (meta.length) h.push('<div class="box summary">' + meta.join(' &nbsp;|&nbsp; ') + '</div>');
  if ((sc.items || []).length) {
    h.push('<table class="meta"><tr><th style="width:8%">번호</th><th style="width:12%">상태</th><th style="width:28%">항목</th><th style="width:52%">실무 안내</th></tr>');
    sc.items.forEach(function (it) {
      var isYes = it.val === 'y';
      var stBadge = isYes
        ? '<span class="badge" style="background:#17665e">예</span>'
        : '<span class="badge urgent">아직</span>';
      h.push('<tr><td>' + esc_(it.n) + '</td><td>' + stBadge + '</td><td><strong>' + esc_(it.name || '') + '</strong></td><td>' + esc_(isYes ? '준비됨' : (it.guide || '확인 필요')) + '</td></tr>');
    });
    h.push('</table>');
  } else if (sc.summary) {
    h.push('<div class="box"><pre class="ans">' + esc_(sc.summary) + '</pre></div>');
  }
}

function appendPlanHtml_(h, pl) {
  if (!pl) return;
  h.push('<h2>90일 수출 실행계획' + (pl.alias ? ' — ' + esc_(pl.alias) : '') + (pl.rev ? ' (수정본 ' + esc_(pl.rev) + ')' : '') + '</h2>');
  var meta = [];
  if (pl.no) meta.push('계획번호: <strong>' + esc_(pl.no) + '</strong>');
  if (pl.start) meta.push('시작일: ' + esc_(pl.start) + (pl.dayText ? ' (' + esc_(pl.dayText) + ')' : ''));
  if (pl.total != null) meta.push('진행률: <strong>' + esc_((pl.pct || 0) + '% (' + (pl.done || 0) + '/' + pl.total + ')') + '</strong>');
  if (meta.length) h.push('<div class="box summary">' + meta.join(' &nbsp;|&nbsp; ') + '</div>');
  if (pl.basis) h.push('<div class="box">' + esc_(pl.basis) + '</div>');
  if (pl.cm) h.push('<div class="box gold"><strong>[오주현 경영지도사 메모]</strong><pre class="ans">' + esc_(pl.cm) + '</pre></div>');
  if ((pl.windows || []).length) {
    pl.windows.forEach(function (w) {
      h.push('<h3>' + esc_(w.label) + ' (' + esc_((w.done || 0) + '/' + (w.total || 0)) + ')</h3>');
      h.push('<ul>');
      (w.tasks || []).forEach(function (t) {
        var stBadge = t.status === 'done'
          ? '<span class="badge" style="background:#17665e">완료</span> '
          : t.status === 'na'
          ? '<span class="badge" style="background:#64748b">해당 없음</span> '
          : '<span class="badge sub">진행 중</span> ';
        var extras = (t.confirmed ? '<span class="badge" style="background:#155b60">확인됨</span> ' : '') +
                     (t.custom ? '<span class="badge">직접 추가</span> ' : '');
        var doneTxt = (t.doneAt && t.status === 'done') ? ' <span class="item-desc">(완료 ' + esc_(t.doneAt) + ')</span>' : '';
        h.push('<li>' + stBadge + extras + '<strong>' + esc_(t.title) + '</strong>' + doneTxt +
               (t.memo ? '<div class="item-why">메모: ' + esc_(t.memo) + '</div>' : '') + '</li>');
      });
      h.push('</ul>');
    });
  } else if (pl.summary) {
    h.push('<div class="box"><pre class="ans">' + esc_(pl.summary) + '</pre></div>');
  }
}

function buildReportHtml_(rep, p, nowStr, sc, pl) {
  function urlLine(url) {
    var u = safeUrl_(url);
    return u ? '<div class="item-url">' + esc_(u) + '</div>' : '';
  }
  function linkHtml(title, url) {
    var u = safeUrl_(url);
    if (!u) return '<strong>' + esc_(title) + '</strong>';
    return '<a href="' + esc_(u) + '">' + esc_(title) + '</a>';
  }
  function badgeHtml(b) {
    if (!b) return '';
    var cls = b === '지금 필수' ? 'badge urgent' : 'badge';
    return '<span class="' + cls + '">' + esc_(b) + '</span> ';
  }

  var h = [];
  h.push('<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><style>');
  h.push('@page{size:A4;margin:14mm 13mm;}');
  h.push('body{font-family:"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;font-size:9.5pt;line-height:1.55;color:#1e293b;margin:0;padding:0;}');
  h.push('.hdr{background:#102d3e;color:#fff;padding:14px 18px;border-bottom:4px solid #d8b45c;margin-bottom:14px;}');
  h.push('.hdr h1{margin:0 0 4px;font-size:14pt;font-weight:700;letter-spacing:-0.2px;}');
  h.push('.hdr p{margin:0;font-size:8.5pt;color:#dbe4f3;}');
  h.push('table.meta{width:100%;border-collapse:collapse;margin-bottom:12px;font-size:9pt;}');
  h.push('table.meta th{background:#f1f5f9;color:#102d3e;text-align:left;padding:5px 8px;border:1px solid #cbd5e1;width:15%;font-weight:700;}');
  h.push('table.meta td{padding:5px 8px;border:1px solid #cbd5e1;width:35%;}');
  h.push('.box{border:1px solid #cbd5e1;background:#f8fafc;border-radius:4px;padding:10px 12px;margin-bottom:10px;}');
  h.push('.box.summary{background:#eef5f3;border-left:4px solid #155b60;font-weight:700;color:#102d3e;}');
  h.push('.box.urgent{background:#fdecec;border:1px solid #e5a9a9;border-left:4px solid #c0392b;color:#7f1d1d;}');
  h.push('.box.gold{background:#fff8e6;border:1px solid #e8d49c;border-left:4px solid #d8b45c;color:#4a3b14;}');
  h.push('pre.ans{white-space:pre-wrap;font-family:inherit;font-size:8.8pt;margin:0;color:#334155;line-height:1.55;}');
  h.push('h2{font-size:11pt;color:#102d3e;border-bottom:2px solid #155b60;padding-bottom:3px;margin:16px 0 8px;page-break-after:avoid;}');
  h.push('h3{font-size:9.8pt;color:#155b60;margin:10px 0 5px;page-break-after:avoid;}');
  h.push('.item{border:1px solid #e2e8f0;border-radius:4px;padding:7px 10px;margin-bottom:6px;page-break-inside:avoid;}');
  h.push('.item.top{border-left:3px solid #d8b45c;}');
  h.push('.item-title{font-weight:700;color:#102d3e;margin:0 0 2px;}');
  h.push('.item-why{color:#155b60;font-size:8.8pt;margin:2px 0;}');
  h.push('.item-desc{color:#475569;font-size:8.6pt;margin:2px 0;}');
  h.push('.item-url{color:#64748b;font-size:7.8pt;word-break:break-all;margin:2px 0 0;}');
  h.push('a{color:#155b60;text-decoration:none;}');
  h.push('.badge{display:inline-block;background:#102d3e;color:#fff;font-size:7.5pt;font-weight:700;padding:1px 5px;border-radius:3px;vertical-align:middle;}');
  h.push('.badge.urgent{background:#c0392b;}');
  h.push('.badge.sub{background:#b8892f;}');
  h.push('ul,ol{margin:4px 0 8px 18px;padding:0;}');
  h.push('li{margin-bottom:4px;page-break-inside:avoid;}');
  h.push('.foot{margin-top:16px;padding-top:8px;border-top:1px solid #cbd5e1;font-size:8pt;color:#64748b;}');
  h.push('</style></head><body>');

  h.push('<div class="hdr"><h1>' + esc_(bundleTitle_(sc, rep, pl)) + '</h1>');
  h.push('<p>초보수출기업 컨설팅 포털 리틀스타 · 오주현 경영지도사 | 생성: ' + esc_(nowStr) +
         (rep && rep.id ? ' | 가이드 접수번호: ' + esc_(rep.id) : '') +
         (pl && pl.no ? ' | 계획번호: ' + esc_(pl.no) : '') + '</p></div>');

  if (p && (p.company || p.name)) {
    h.push('<table class="meta"><tr><th>기업명</th><td>' + esc_(p.company || '-') + '</td><th>담당자</th><td>' + esc_(p.name || '-') + '</td></tr>');
    h.push('<tr><th>연락처</th><td>' + esc_(p.phone || '-') + '</td><th>이메일</th><td>' + esc_(p.email || '-') + '</td></tr></table>');
  }

  appendSelfCheckHtml_(h, sc);

  if (rep) {
    if (sc || pl) h.push('<h2>맞춤형 수출 가이드 — 전체 추천 결과</h2>');
    if (rep.oneLine) h.push('<div class="box summary">' + esc_(rep.oneLine) + '</div>');
    if (rep.urgent && rep.urgentMsg) h.push('<div class="box urgent"><strong>[긴급 안내]</strong> ' + esc_(rep.urgentMsg) + '</div>');
    if (rep.etcNoMatch) h.push('<div class="box gold"><strong>[직접 상담 필요]</strong> "기타"에 입력한 내용에 꼭 맞는 안내가 사이트에 없어 직접 확인이 필요합니다.</div>');
    if (rep.summary) h.push('<div class="box"><pre class="ans">' + esc_(rep.summary) + '</pre></div>');
    if (rep.roadmap && rep.roadmap.text) {
      var rmUrl = safeUrl_(rep.roadmap.url);
      h.push('<div class="box gold">' + esc_(rep.roadmap.text) + (rmUrl ? '<div class="item-url">' + linkHtml(rmUrl, rmUrl) + '</div>' : '') + '</div>');
    }
  } else {
    rep = {};
  }

  if (rep.dealFund) {
    var df = rep.dealFund;
    h.push('<h2>' + esc_(df.title || '수출계약 보유 기업 자금 안내') + '</h2>');
    if (df.intro) h.push('<p>' + esc_(df.intro) + '</p>');
    if ((df.notes || []).length) {
      h.push('<ul>');
      df.notes.forEach(function (n) { h.push('<li>' + esc_(n) + '</li>'); });
      h.push('</ul>');
    }
    if ((df.rows || []).length) {
      h.push('<h3>① 기관별로 한눈에 보기</h3>');
      df.rows.forEach(function (r) {
        h.push('<div class="item"><div class="item-title">' + esc_(r.org) + ' <span class="badge sub">' + esc_(r.status) + '</span> — ' + esc_(r.product) + '</div>');
        (r.fits || []).forEach(function (f) { h.push('<div class="item-why">• ' + esc_(f) + '</div>'); });
        if ((r.pts || []).length) {
          h.push('<ul>');
          r.pts.forEach(function (pt) { h.push('<li>' + esc_(pt) + '</li>'); });
          h.push('</ul>');
        }
        if (r.where) h.push('<div class="item-desc">신청: ' + esc_(r.where) + '</div>');
        var rSafe = safeUrl_(r.url);
        if (rSafe) h.push('<div class="item-url">' + linkHtml(rSafe, rSafe) + '</div>');
        var rSubSafe = safeUrl_(r.subUrl);
        if (rSubSafe) h.push('<div class="item-url">추가: ' + linkHtml(rSubSafe, rSubSafe) + '</div>');
        h.push('</div>');
      });
    }
    if (df.mainPath && (df.mainPath.steps || []).length) {
      h.push('<h3>② ' + esc_(df.mainPath.title) + '</h3><ol>');
      df.mainPath.steps.forEach(function (s) {
        h.push('<li><strong>' + esc_(s.h) + '</strong>' + (s.wait ? ' <span class="badge sub">계약 후</span>' : '') + (s.why ? '<br>' + esc_(s.why) : '') + '</li>');
      });
      h.push('</ol>');
    }
    if (df.otherPath && (df.otherPath.steps || []).length) {
      h.push('<h3>②-참고 ' + esc_(df.otherPath.title) + '</h3><ol>');
      df.otherPath.steps.forEach(function (s) {
        h.push('<li><strong>' + esc_(s.h) + '</strong>' + (s.wait ? ' <span class="badge sub">계약 후</span>' : '') + (s.why ? '<br>' + esc_(s.why) : '') + '</li>');
      });
      h.push('</ol>');
    }
    if ((df.docs || []).length) {
      h.push('<h3>③ 미리 준비하면 좋은 서류</h3><ul>');
      df.docs.forEach(function (d) { h.push('<li>' + esc_(d) + '</li>'); });
      h.push('</ul>');
    }
  }

  if ((rep.top || []).length) {
    h.push('<h2>먼저 볼 곳 (' + rep.top.length + '건)</h2>');
    rep.top.forEach(function (item, idx) {
      h.push('<div class="item top"><div class="item-title">' + (idx + 1) + '. ' + badgeHtml(item.badge) + linkHtml(item.title, item.url) + '</div>');
      if (item.why) h.push('<div class="item-why">추천 이유: ' + esc_(item.why) + '</div>');
      if (item.desc) h.push('<div class="item-desc">' + esc_(item.desc) + '</div>');
      h.push(urlLine(item.url));
      h.push('</div>');
    });
  }

  if ((rep.aiPicks || []).length) {
    h.push('<h2>먼저 찾아볼 정보 사이트</h2>');
    rep.aiPicks.forEach(function (ai) {
      h.push('<div class="item"><div class="item-title">' + linkHtml(ai.title, ai.url) + '</div>');
      if (ai.why) h.push('<div class="item-why">' + esc_(ai.why) + '</div>');
      if (ai.desc) h.push('<div class="item-desc">' + esc_(ai.desc) + '</div>');
      if ((ai.chips || []).length) {
        h.push('<ul>');
        ai.chips.forEach(function (c) {
          var cu = safeUrl_(c.url);
          h.push('<li>' + linkHtml(c.title, cu) + (cu ? ' <span class="item-url">(' + esc_(cu) + ')</span>' : '') + '</li>');
        });
        h.push('</ul>');
      } else {
        h.push(urlLine(ai.url));
      }
      h.push('</div>');
    });
  }

  if (rep.itemGuide) {
    var ig = rep.itemGuide;
    h.push('<h2>품목별 핵심 체크·추천 기관</h2>');
    (ig.alerts || []).forEach(function (t) { h.push('<div class="box urgent"><strong>[주의]</strong> ' + esc_(t) + '</div>'); });
    (ig.tips || []).forEach(function (t) { h.push('<div class="box gold"><strong>[팁]</strong> ' + esc_(t) + '</div>'); });
    if ((ig.priTips || []).length) {
      h.push('<ul>');
      ig.priTips.forEach(function (pt) {
        h.push('<li><span class="badge">' + esc_(pt.label) + '</span> ' + esc_(pt.text) + (pt.chk ? ' <em>(' + esc_(pt.chk) + ')</em>' : '') + '</li>');
      });
      h.push('</ul>');
    }
    if ((ig.progs || []).length) {
      h.push('<h3>추천 기관·사업</h3><ul>');
      ig.progs.forEach(function (pr) {
        h.push('<li>' + badgeHtml(pr.badge) + linkHtml(pr.name, pr.url) + (pr.desc ? '<div class="item-desc">' + esc_(pr.desc) + '</div>' : '') + urlLine(pr.url) + '</li>');
      });
      h.push('</ul>');
    }
  }

  if ((rep.practice || []).length) {
    h.push('<h2>실무 체크 포인트</h2><ul>');
    rep.practice.forEach(function (t) {
      var extra = t.insure ? ' ' + esc_(t.insure.text) + ' ' + linkHtml(t.insure.title, t.insure.url) : '';
      h.push('<li><span class="badge">' + esc_(t.label) + '</span> ' + esc_(t.text) + extra + '</li>');
    });
    h.push('</ul>');
  }

  if (rep.localBenefit && (rep.localBenefit.items || []).length) {
    var lb = rep.localBenefit;
    h.push('<h2>' + esc_(lb.title || '비수도권 지역우대 혜택') + '</h2>');
    if (lb.intro) h.push('<p>' + esc_(lb.intro) + '</p>');
    lb.items.forEach(function (it, idx) {
      h.push('<div class="item"><div class="item-title">' + (idx + 1) + '. ' + linkHtml(it.name, it.url) + '</div>');
      if (it.desc) h.push('<div class="item-desc">' + esc_(it.desc) + '</div>');
      h.push(urlLine(it.url));
      h.push('</div>');
    });
  }

  if (rep.progs) {
    var cList = rep.progs.core || [], sList = rep.progs.sub || [], rList = rep.progs.ref || [];
    var totalP = cList.length + sList.length + rList.length;
    if (totalP) {
      h.push('<h2>조건에 맞는 정책금융·무역보험·지원사업 (총 ' + totalP + '건)</h2>');
      var renderTier = function (title, list) {
        if (!list.length) return;
        h.push('<h3>' + esc_(title) + ' (' + list.length + '건)</h3>');
        list.forEach(function (pr, idx) {
          h.push('<div class="item"><div class="item-title">' + (idx + 1) + '. ' + badgeHtml(pr.badge) + linkHtml(pr.title, pr.url) + '</div>');
          if (pr.why) h.push('<div class="item-why">추천 이유: ' + esc_(pr.why) + '</div>');
          if (pr.desc) h.push('<div class="item-desc">' + esc_(pr.desc) + '</div>');
          h.push(urlLine(pr.url));
          h.push('</div>');
        });
      };
      renderTier('핵심 추천 — 지금 바로 검토할 주요 제도', cList);
      renderTier('추가 검토 — 함께 검토할 보증·금융·지원사업', sList);
      renderTier('참고 — 특수 조건·향후 성장 시 참고할 제도', rList);
    }
  }

  if ((rep.more || []).length) {
    h.push('<h2>함께 보면 좋은 곳 (' + rep.more.length + '건)</h2><ul>');
    rep.more.forEach(function (m) {
      h.push('<li>' + linkHtml(m.title, m.url) + (m.why ? ' — ' + esc_(m.why) : '') + (m.desc ? '<div class="item-desc">' + esc_(m.desc) + '</div>' : '') + urlLine(m.url) + '</li>');
    });
    h.push('</ul>');
  }

  if ((rep.extra || []).length) {
    var exCnt = 0;
    rep.extra.forEach(function (g) { exCnt += (g.items || []).length; });
    if (exCnt) {
      h.push('<h2>더 찾아볼 곳 — 관련 기관·포털 전체 (' + exCnt + '건)</h2>');
      rep.extra.forEach(function (g) {
        h.push('<h3>' + esc_(g.group) + '</h3><ul>');
        (g.items || []).forEach(function (x) {
          h.push('<li>' + linkHtml(x.title, x.url) + (x.desc ? ' — ' + esc_(x.desc) : '') + urlLine(x.url) + '</li>');
        });
        h.push('</ul>');
      });
    }
  }

  if ((rep.forms || []).length) {
    h.push('<h2>거래 형태별 참고</h2><ul>');
    rep.forms.forEach(function (f) {
      var links = (f.items || []).map(function (x) { return linkHtml(x.title, x.url); }).join(' · ');
      h.push('<li><strong>' + esc_(f.form) + ':</strong> ' + links + '</li>');
    });
    h.push('</ul>');
    if (rep.localNote) h.push('<p class="item-desc">※ ' + esc_(rep.localNote) + '</p>');
  }

  appendPlanHtml_(h, pl);

  if (p && p.message) {
    h.push('<h2>신청자 문의 내용 원문</h2><div class="box"><pre class="ans">' + esc_(p.message) + '</pre></div>');
  }

  h.push('<div class="foot">이 결과는 고르신 답을 미리 정한 규칙에 맞춰 연결한 일반 안내이며, 기업별 진단이나 법률·세무·금융 자문이 아닙니다. 지원 대상·한도·일정은 기관 사정에 따라 수시로 바뀌므로 신청 전 반드시 최신 공고를 확인하세요.<br>오주현 경영지도사 / Happy Oh Consulting · 리틀스타 (https://www.littlestar.co.kr/)</div>');
  h.push('</body></html>');
  return h.join('');
}

function buildConsultBundle_(p) {
  var sc = parseJson_(p && p.selfcheck_report, MAX_SUB_REPORT);
  var rep = parseJson_(p && p.guide_report, MAX_REPORT);
  var pl = parseJson_(p && p.plan_report, MAX_SUB_REPORT);
  if (!sc && !rep && !pl) return { attachments: [], label: '', summaryText: '' };

  try {
    var tz = Session.getScriptTimeZone() || 'Asia/Seoul';
    var now = new Date();
    var nowStr = Utilities.formatDate(now, tz, 'yyyy-MM-dd HH:mm');
    var datePart = Utilities.formatDate(now, tz, 'yyyyMMdd');
    var namePart = safeFilePart_(p.company) || safeFilePart_(rep && rep.id) || safeFilePart_(pl && pl.no) || '신청기업';
    var cnt = (sc ? 1 : 0) + (rep ? 1 : 0) + (pl ? 1 : 0);
    var prefix = cnt >= 2 ? '리틀스타_수출진단_실행계획_'
      : rep ? '수출가이드_결과_'
      : pl ? '90일_수출실행계획_'
      : '수출역량_셀프체크_';
    var baseName = prefix + namePart + '_' + datePart;

    var attachments = [];
    var html = buildReportHtml_(rep, p, nowStr, sc, pl);
    try {
      var pdfBlob = Utilities.newBlob(html, 'text/html; charset=utf-8', baseName + '.html')
        .getAs('application/pdf')
        .setName(baseName + '.pdf');
      attachments.push(pdfBlob);
    } catch (pdfErr) {
      // PDF 변환 실패 시 HTML 파일로 대체 첨부
      attachments.push(Utilities.newBlob(html, 'text/html; charset=utf-8', baseName + '.html'));
    }

    var txt = buildReportTxt_(rep, p, nowStr, sc, pl);
    var txtBlob = Utilities.newBlob('\uFEFF' + txt, 'text/plain; charset=utf-8', baseName + '.txt');
    attachments.push(txtBlob);

    var sumLines = [];
    if (sc) sumLines.push('- 1단계 수출 역량 셀프체크: ' + (sc.tally || '완료') + (sc.t ? ' (' + sc.t + ')' : ''));
    if (rep) sumLines.push('- 수출 가이드 전체 추천 결과: ' + (rep.oneLine || '완료') + (rep.id ? ' (접수번호 ' + rep.id + ')' : ''));
    if (pl) sumLines.push('- 90일 수출 실행계획: ' + (pl.alias ? pl.alias + ' · ' : '') + '진행률 ' + (pl.pct || 0) + '% (' + (pl.done || 0) + '/' + (pl.total || 0) + ')' + (pl.no ? ' · 계획번호 ' + pl.no : ''));

    return {
      attachments: attachments,
      label: bundleLabel_(sc, rep, pl),
      summaryText: sumLines.join('\n')
    };
  } catch (err) {
    return { attachments: [], label: '', summaryText: '' };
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
      var ownerMail = {
        to: OWNER_EMAIL,
        subject: '[홈페이지 상담 신청] ' + p.company + ' ' + p.name + (attachments.length ? ' (' + partLabel + ' 첨부)' : ''),
        body: '기업명: ' + p.company + '\n' +
              '성함: ' + p.name + '\n' +
              '연락처: ' + p.phone + '\n' +
              '이메일: ' + p.email + '\n\n' +
              (bundle.summaryText ? '[함께 전달된 완료 결과]\n' + bundle.summaryText + '\n\n' : '') +
              '문의 내용:\n' + (p.message || '') +
              (attachments.length ? '\n\n[첨부] ' + partLabel + ' 전체 결과 (PDF + TXT)' : '')
      };
      if (attachments.length) ownerMail.attachments = attachments;
      MailApp.sendEmail(ownerMail);
      // 신청자에게 접수 확인 메일 (완료한 셀프체크·수출 가이드·90일 실행계획 결과 PDF+TXT도 함께 첨부, 실패해도 신청 접수는 유지)
      try {
        if (p.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
          var applicantMail = {
            to: p.email,
            subject: '[리틀스타] 상담 신청이 접수되었습니다' + (attachments.length ? ' (' + partLabel + ' 첨부)' : ''),
            name: '리틀스타 · 오주현 경영지도사',
            replyTo: OWNER_EMAIL,
            body: p.name + '님, 안녕하세요.\n\n' +
                  '상담 신청이 정상적으로 접수되었습니다.\n' +
                  '내용을 확인한 뒤 영업일 기준 1~2일 안에 연락드리겠습니다.\n\n' +
                  '[접수 내용]\n' +
                  '기업명: ' + p.company + '\n' +
                  '연락처: ' + p.phone + '\n' +
                  '문의 내용: ' + (p.message || '') + '\n' +
                  (attachments.length
                    ? '\n[함께 보내드리는 결과]\n' + bundle.summaryText + '\n완료하신 ' + partLabel + ' 전체 결과를 PDF와 텍스트(TXT) 파일로 함께 첨부해 드렸습니다.\n'
                    : '') +
                  '\n급한 문의는 카카오톡 오픈채팅(https://open.kakao.com/o/sYyKojDh)으로 남겨 주세요.\n\n' +
                  '오주현 경영지도사 / Happy Oh Consulting\n리틀스타 https://www.littlestar.co.kr/'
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

// 편집기에서 PDF + TXT 첨부 메일 모양을 바로 시험해 볼 수 있는 함수(시트에는 기록하지 않음)
function testReportMail() {
  var sample = {
    company: '테스트무역(주)',
    name: '홍길동',
    phone: '010-0000-0000',
    email: OWNER_EMAIL,
    message: '[수출 가이드 결과] 접수번호 EG-261205-TEST\n수출실적: 없음\n(상담 요청 추가 내용): 첫 수출 바이어 발굴 및 수출바우처 문의드립니다.',
    guide_report: JSON.stringify({
      v: '1',
      id: 'EG-261205-TEST',
      date: '2026-12-05',
      oneLine: '수출실적이 아직 없고 준비 중인 단계의 창업 3년 이내 중소기업(화장품·뷰티)이고, 가장 큰 어려움은 바이어 발굴 / 해외인증·규제입니다.',
      summary: '[수출 가이드 결과] 접수번호 EG-261205-TEST\n수출실적: 없음\n품목: 화장품·뷰티\n어려운 점: 바이어 발굴, 해외인증·규제',
      roadmap: { text: '수출 5단계 로드맵에서는 1단계 수출 준비부터 보세요', url: 'https://www.littlestar.co.kr/export-roadmap.html#step1' },
      top: [{ badge: '우선 검토', title: '수출바우처 (내수기업 트랙)', why: '수출 초보·바이어 발굴·해외인증에 폭넓게 활용 가능', desc: '정부 보조금으로 인증·마케팅·전시회 비용 지원', url: 'https://www.littlestar.co.kr/government-support.html' }],
      progs: { core: [{ badge: '우선 검토', title: 'KOTRA 내수기업 수출기업화', why: '수출 무실적 기업 1:1 멘토링', desc: '수출전문위원 매칭', url: 'https://www.littlestar.co.kr/global-expansion.html' }], sub: [], ref: [] }
    })
  };
  var atts = buildReportAttachments_(sample);
  MailApp.sendEmail({
    to: OWNER_EMAIL,
    subject: '[시험 발송] 수출가이드 PDF+TXT 첨부 확인',
    body: '수출 가이드 추천 결과 PDF + TXT 첨부 테스트입니다.\n첨부 개수: ' + atts.length,
    attachments: atts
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
