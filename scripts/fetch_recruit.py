#!/usr/bin/env python3
"""수출·소상공인·공공기관 모집 공고(컨설턴트·전문위원·자문위원·평가위원·멘토·수행기관·용역입찰)를
매일 자동 수집해 data/recruit-notices.json 으로 저장한다.

- 표준 라이브러리만 사용(외부 패키지 불필요).
- API 키는 GitHub Actions Secrets(환경변수)에서만 읽는다:
  - BIZINFO_API_KEY (선택/이미 연동됨): 기업마당 API
  - NAVER_CLIENT_ID, NAVER_CLIENT_SECRET (선택): 네이버 웹문서 검색 API (전국 기관 게시판 발굴)
  - DATA_GO_KR_API_KEY (선택): 조달청 나라장터 용역 입찰공고·발주계획 API
- 개별 기관/API가 실패해도 나머지 소스는 계속 수집하며, 전체 0건이면 기존 JSON을 보존한다.

실행: python3 scripts/fetch_recruit.py [저장 경로]
"""
import hashlib
import html as html_lib
import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'recruit-notices.json'
)

BIZINFO_API_URL = 'https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService'
BIZINFO_HOME = 'https://www.bizinfo.go.kr'
# 2026-07-31부터 네이버 개발자센터 검색 API 신규 신청 중단 → 네이버 클라우드 NAVER API HUB로 이관(주소·인증 헤더 변경)
# 공식 문서: https://api.ncloud-docs.com/docs/naver-api-hub-search-webkr
NAVER_WEB_API = 'https://naverapihub.apigw.ntruss.com/search/v1/webkr'
G2B_BID_API = 'https://apis.data.go.kr/1230000/ad/BidPublicInfoService/getBidPblancListInfoServc'
G2B_PLAN_API = 'https://apis.data.go.kr/1230000/ao/OrderPlanSttusService/getOrderPlanSttusListServc'
SARAMIN_API_URL = 'https://oapi.saramin.co.kr/job-search'

URGENT_DAYS = 7
NEW_DAYS = 7
UNKNOWN_MAX_AGE_DAYS = 21
MAX_ITEMS = 300

# ---- 분류 규칙 ----
ROLE_RULES = [
    ('평가위원', ['평가위원', '심사위원', '선정위원', '심의위원', '제안서 평가', '제안서평가', '기술평가']),
    ('자문위원', ['자문위원', '기술자문', '경영자문', '수출자문', '자문단', '법률자문']),
    ('전문위원', ['전문위원', '수출전문위원', '현장전문위원', '글로벌전문위원', '전문인력 모집', '전문인력 위촉', '전문인력 채용', '위원 후보자', '위촉전문']),
    ('컨설턴트', ['컨설턴트', '경영지도사', '진단위원', '지도위원', '상담사', '코디네이터']),
    ('멘토', ['멘토단', '멘토기관', '채움멘토', '멘토 모집', '멘토모집', '멘토 위촉', '멘토 선발', '멘토', '코치', '액셀러레이터']),
    ('강사·교육', ['강사', '강의', '교수', '튜터', '퍼실리테이터', '위촉강사']),
    ('수행기관', ['수행기관', '운영기관', '전담기관', '주관기관', '협력기관', '지원기관', '위탁기관', '수탁기관', '협력물류사', '바우처 수행', '위탁사업자']),
    ('용역입찰', ['용역', '입찰', '발주계획', '제안요청', '협상에 의한 계약', '위탁운영', '연구용역']),
]

# 지원사업 수혜기업·참가기업·포상 후보자 등 전문가/위원 모집이 아닌 제목 패턴
NON_EXPERT_TITLE_RE = re.compile(
    r'수요\s*기업|참여\s*기업|참가\s*기업|수혜\s*기업|지원\s*기업|대상\s*기업'
    r'|참여\s*업체|참가\s*업체|참여\s*농가|참여기업ㆍ팀|대상자\s*모집'
    r'|지원사업|컨설팅\s*사업|멘토링\s*사업|신청\s*공고|접수\s*공고|운영\s*공고|수행기업'
    r'|유공\s*포상|포상\s*후보자|표창\s*후보자|수상\s*후보자'
)

# 명확한 전문가/위원 직접 모집 표현 (NON_EXPERT_TITLE_RE보다 우선)
STRONG_EXPERT_TITLE_RE = re.compile(
    r'평가위원|심사위원|선정위원|심의위원|자문위원|전문위원|위원\s*후보자|위원\s*모집'
    r'|컨설턴트|경영지도사|진단위원|지도위원|상담사|코디네이터'
    r'|멘토단|멘토기관|채움멘토|멘토\s*모집|멘토\s*위촉|멘토\s*선발'
    r'|위촉강사|강사\s*모집|전문강사|튜터|퍼실리테이터'
)

# 서비스명(컨설팅/멘토링/경영지도)은 제목에 수혜기업·지원사업 패턴이 없을 때만 전문가 역할로 추정
AMBIGUOUS_ROLE_RULES = [
    ('컨설턴트', ['컨설팅', '경영지도']),
    ('멘토', ['멘토링']),
]


FIELD_RULES = [
    ('수출·무역', ['수출', '무역', '해외', '글로벌', '바이어', 'FTA', 'fta', '관세', '통상', '전시회', '수출바우처', '무역보험', '환변동', '코트라', 'KOTRA', 'KITA', 'K-SURE', '비관세']),
    ('소상공인', ['소상공인', '전통시장', '자영업', '골목상권', '재기', '희망리턴', '희리패', '폐업', '점포', '상인', '소공인']),
    ('정책자금·보증', ['신용보증', '보증', '융자', '정책자금', '금융', '기금', '구상권', '채권', '재무', '회계', '세무', '투자']),
    ('창업·사업화', ['창업', '스타트업', '보육', '사업화', '재도전', '로컬', '스케일업', '초기창업']),
    ('마케팅·판로', ['마케팅', '판로', '홍보', '브랜드', '온라인', '커머스', '입점', '디자인', '공공구매']),
    ('디지털·AI', ['디지털', 'AI', '인공지능', '스마트공장', '데이터', 'DX', '정보화', '플랫폼', 'SW', '소프트웨어']),
    ('전략·경영', ['전략', '로드맵', '경영', '인사', '조직', '노무', '생산', '품질', 'ESG', '탄소', '인증', '특허', 'IP']),
]

REGION_RULES = [
    ('서울', ['서울']),
    ('부산', ['부산']),
    ('대구', ['대구']),
    ('인천', ['인천']),
    ('광주', ['광주']),
    ('대전', ['대전']),
    ('울산', ['울산']),
    ('세종', ['세종']),
    ('경기', ['경기', '수원', '성남', '용인', '고양', '화성', '안산', '남양주']),
    ('강원', ['강원', '춘천', '원주', '강릉']),
    ('충북', ['충북', '충청북', '청주']),
    ('충남', ['충남', '충청남', '천안', '아산']),
    ('전북', ['전북', '전라북', '전주']),
    ('전남', ['전남', '전라남', '여수', '순천', '목포']),
    ('경북', ['경북', '경상북', '포항', '구미', '경주', '안동']),
    ('경남', ['경남', '경상남', '창원', '김해', '진주']),
    ('제주', ['제주']),
]

RECRUIT_POSITIVE_WORDS = [
    '모집', '공고', '선정', '위촉', '등록', '후보자', '채용', '입찰', '발주', '용역',
    '컨설턴트', '전문위원', '자문위원', '평가위원', '심사위원', '멘토', '강사', '수행기관',
    '지원사업', '신청', '바우처', '수출', '무역', '해외', '소상공인', '컨설팅', '경영지도',
]

NOISE_EXCLUDE_WORDS = [
    '무역아카데미', '원데이 클래스', '고용부환급', '고용부 환급', '드론쇼', '드론 라이트쇼', '홍보영상', 'quiz 이벤트', '[event]',
    '사칭', '주의 안내', '개인정보처리방침', '개인정보의 제 3자', '제3자 제공', '시스템 점검', '이용약관', '약관 일부 변경',
    '종합청렴도', '청렴도 평가', '마일리지 적립 종료', '서명운동', '기부제', '설문조사',
    '최종합격자', '합격자 발표', '응모결과', '선정결과', '운영 결과', '결과 발표', '명단 안내', '통근버스', '수능', '재난문자',
    '서비스 순단', '순단현상', '금고 지정 결과', '휴무 안내', '연휴 안내', '만족도 조사',
    '서류반환', '성적공개', '필기시험 안내', '인성 및 ncs', '채용 일정안내', '채용 사전공고',
]

# 주요 기관 + 전국 17개 지역신용보증재단 공식 바로가기 목록
INSTITUTIONS = [
    # 수출·무역·공공 핵심 기관
    {'name': 'KOTRA 공지사항 (무역투자24)', 'group': '수출·무역', 'region': '전국', 'url': 'https://www.kotra.or.kr/subList/41000022001'},
    {'name': 'KOTRA 채용 공고 (무역투자24)', 'group': '수출·무역', 'region': '전국', 'url': 'https://www.kotra.or.kr/subList/20000005817'},
    {'name': '한국무역협회 (KITA)', 'group': '수출·무역', 'region': '전국', 'url': 'https://www.kita.net/board/notice/noticeList.do'},
    {'name': '한국무역보험공사 (K-SURE)', 'group': '수출·무역', 'region': '전국', 'url': 'https://www.ksure.or.kr/rh-kr/bbs/i-412/list.do'},
    {'name': '한국농수산식품유통공사 (aT)', 'group': '수출·무역', 'region': '전국', 'url': 'https://www.at.or.kr/article/apko361000/list.action'},
    {'name': '중소벤처기업부 사업공고', 'group': '공공기관', 'region': '전국', 'url': 'https://www.mss.go.kr/site/smba/ex/bbs/List.do?cbIdx=310'},
    {'name': '중기부 비즈니스지원단', 'group': '공공기관', 'region': '전국', 'url': 'https://www.bizinfo.go.kr/web/lay1/bbs/S1T122C128/AS/74/list.do'},
    {'name': '중소벤처기업진흥공단 (KOSME)', 'group': '공공기관', 'region': '전국', 'url': 'https://www.kosmes.or.kr/'},
    {'name': '소상공인시장진흥공단 (SEMAS)', 'group': '소상공인', 'region': '전국', 'url': 'https://www.semas.or.kr/web/board/webBoardList.kmdc?bCd=1&pNm=BOA0101'},
    {'name': '신용보증기금 (KODIT)', 'group': '정책자금·보증', 'region': '전국', 'url': 'https://www.kodit.co.kr/'},
    {'name': '서민금융진흥원 (KINFA)', 'group': '정책자금·보증', 'region': '전국', 'url': 'https://www.kinfa.or.kr/'},
    {'name': '서민금융진흥원 금융교육포털', 'group': '정책자금·보증', 'region': '전국', 'url': 'https://edu.kinfa.or.kr/fnncEduInfo/notice/noticeList.do'},
    {'name': '신용회복위원회 (CCRS)', 'group': '정책자금·보증', 'region': '전국', 'url': 'https://www.ccrs.or.kr/'},
    {'name': '부산경제진흥원 (BEPA)', 'group': '지역진흥원', 'region': '부산', 'url': 'https://www.bepa.kr/kor/view.do?no=1508'},
    {'name': '기업마당 지원사업', 'group': '통합포털', 'region': '전국', 'url': 'https://www.bizinfo.go.kr/'},
    {'name': '나라장터 (G2B)', 'group': '통합포털', 'region': '전국', 'url': 'https://www.g2b.go.kr/'},
    {'name': '잡알리오 (공공기관 전문위원·채용)', 'group': '통합포털', 'region': '전국', 'url': 'https://job.alio.go.kr/recruit.do?keyword=%EC%A0%84%EB%AC%B8%EC%9C%84%EC%9B%90&ing=2'},
    {'name': '잡코리아 (수출전문위원 검색)', 'group': '통합포털', 'region': '전국', 'url': 'https://www.jobkorea.co.kr/Search/?stext=%EC%88%98%EC%B6%9C%EC%A0%84%EB%AC%B8%EC%9C%84%EC%9B%90'},
    {'name': '사람인 (수출전문위원 검색)', 'group': '통합포털', 'region': '전국', 'url': 'https://www.saramin.co.kr/zf_user/search?searchword=%EC%88%98%EC%B6%9C%EC%A0%84%EB%AC%B8%EC%9C%84%EC%9B%90'},
    # 신용보증재단중앙회 및 전국 지역신용보증재단
    {'name': '신용보증재단중앙회 (보증드림)', 'group': '지역신보', 'region': '전국', 'url': 'https://untact.koreg.or.kr/web/lay1/bbs/S1T19C20/J/25/list.do'},
    {'name': '서울신용보증재단', 'group': '지역신보', 'region': '서울', 'url': 'https://www.seoulshinbo.co.kr/'},
    {'name': '경기신용보증재단', 'group': '지역신보', 'region': '경기', 'url': 'https://www.gcgf.or.kr/gcgf/pt/pst/selectPstList.do?mi=1024&bbsId=1002'},
    {'name': '부산신용보증재단', 'group': '지역신보', 'region': '부산', 'url': 'https://www.busansinbo.or.kr/portal/board/post/list.do?bcIdx=565&mid=0301010000'},
    {'name': '인천신용보증재단 (성장대로)', 'group': '지역신보', 'region': '인천', 'url': 'https://www.icsp.or.kr/main/pst/list.do?pst_id=notice'},
    {'name': '대구신용보증재단', 'group': '지역신보', 'region': '대구', 'url': 'https://www.ttg.co.kr/'},
    {'name': '경남신용보증재단', 'group': '지역신보', 'region': '경남', 'url': 'https://www.gnsinbo.or.kr/'},
    {'name': '경북신용보증재단', 'group': '지역신보', 'region': '경북', 'url': 'https://www.gbsinbo.or.kr/'},
    {'name': '광주신용보증재단', 'group': '지역신보', 'region': '광주', 'url': 'https://www.gjsinbo.or.kr/'},
    {'name': '대전신용보증재단', 'group': '지역신보', 'region': '대전', 'url': 'https://www.sinbo.or.kr/'},
    {'name': '울산신용보증재단', 'group': '지역신보', 'region': '울산', 'url': 'https://www.ulsanshinbo.co.kr/'},
    {'name': '세종신용보증재단', 'group': '지역신보', 'region': '세종', 'url': 'https://www.sjsinbo.or.kr/'},
    {'name': '강원신용보증재단', 'group': '지역신보', 'region': '강원', 'url': 'https://www.gwsinbo.or.kr/'},
    {'name': '충북신용보증재단', 'group': '지역신보', 'region': '충북', 'url': 'https://www.cbsinbo.or.kr/'},
    {'name': '충남신용보증재단', 'group': '지역신보', 'region': '충남', 'url': 'https://www.cnsinbo.co.kr/'},
    {'name': '전북신용보증재단', 'group': '지역신보', 'region': '전북', 'url': 'https://www.jbcredit.or.kr/'},
    {'name': '전남신용보증재단', 'group': '지역신보', 'region': '전남', 'url': 'https://www.jnsinbo.or.kr/'},
    {'name': '제주신용보증재단', 'group': '지역신보', 'region': '제주', 'url': 'https://www.jjsinbo.or.kr/'},
]


def log(msg):
    print(msg, flush=True)


def make_ssl_ctx():
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    try:
        ctx.set_ciphers('DEFAULT:@SECLEVEL=1')
    except Exception:
        pass
    return ctx


SSL_CTX = make_ssl_ctx()


def http_get(url, headers=None, timeout=15):
    hdrs = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.5',
    }
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as r:
        raw = r.read()
        for enc in ('utf-8', 'cp949', 'euc-kr'):
            try:
                return raw.decode(enc)
            except UnicodeDecodeError:
                continue
        return raw.decode('utf-8', errors='replace')


def http_post(url, form_data, headers=None, timeout=15):
    hdrs = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.5',
        'X-Requested-With': 'XMLHttpRequest',
    }
    if headers:
        hdrs.update(headers)
    body = urllib.parse.urlencode(form_data).encode('utf-8')
    req = urllib.request.Request(url, data=body, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as r:
        raw = r.read()
        for enc in ('utf-8', 'cp949', 'euc-kr'):
            try:
                return raw.decode(enc)
            except UnicodeDecodeError:
                continue
        return raw.decode('utf-8', errors='replace')


def clean_text(s):
    s = html_lib.unescape(re.sub(r'<[^>]+>', ' ', str(s or '')))
    return re.sub(r'\s+', ' ', s).strip()


DATE_RE = re.compile(r'(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})')
SHORT_DATE_RE = re.compile(r'(?<!\d)(\d{1,2})\s*[./]\s*(\d{1,2})(?!\d)')


def extract_dates(text):
    out = []
    for y, m, d in DATE_RE.findall(text or ''):
        try:
            out.append(datetime(int(y), int(m), int(d)).date())
        except ValueError:
            pass
    return out


def normalize_date_str(s):
    ds = extract_dates(s)
    return ds[0].isoformat() if ds else ''


def is_noise_title(title):
    t = title.lower()
    if len(t) < 6:
        return True
    return any(w.lower() in t for w in NOISE_EXCLUDE_WORDS)


def is_relevant_notice(title, extra='', strict=False):
    if is_noise_title(title):
        return False
    hay = (title + ' ' + extra).lower()
    if strict:
        role_hit = any(any(kw.lower() in hay for kw in kws) for _, kws in ROLE_RULES)
        export_hit = any(kw.lower() in hay for kw in FIELD_RULES[0][1])
        small_hit = any(kw.lower() in hay for kw in FIELD_RULES[1][1])
        return role_hit or ((export_hit or small_hit) and ('모집' in hay or '공고' in hay or '지원' in hay))
    return any(w.lower() in hay for w in RECRUIT_POSITIVE_WORDS)


def classify_item(raw, today):
    title = clean_text(raw.get('title', ''))
    agency = clean_text(raw.get('agency', '')) or '공공기관'
    extra = clean_text(raw.get('extra', ''))
    hay = title + ' ' + agency + ' ' + extra

    roles = []
    source_id = raw.get('sourceId') or ''
    # 기업마당 API는 hashtags/분야/대상 메타데이터에 '컨설팅·멘토링' 등이 범용으로 붙어
    # 지원사업(참여기업 모집)이 컨설턴트·멘토로 오분류되므로 역할 판별은 제목 기준으로 제한한다.
    role_hay = title if source_id == 'bizinfo' else hay
    role_hay_low = role_hay.lower()
    # '멘토링'은 별도 애매 키워드로 처리하므로 '멘토' 부분문자열 오탐을 막는다.
    role_hay_no_mentoring = role_hay_low.replace('멘토링', '')
    is_non_expert_title = bool(NON_EXPERT_TITLE_RE.search(title)) and not bool(STRONG_EXPERT_TITLE_RE.search(title))

    for label, kws in ROLE_RULES:
        target_hay = role_hay_no_mentoring if label == '멘토' else role_hay_low
        if any(k.lower() in target_hay for k in kws):
            roles.append(label)

    if not is_non_expert_title:
        title_low = title.lower()
        for label, kws in AMBIGUOUS_ROLE_RULES:
            if label not in roles and any(k.lower() in title_low for k in kws):
                roles.append(label)

    fields = []
    for label, kws in FIELD_RULES:
        if any(k.lower() in hay.lower() for k in kws):
            fields.append(label)
    if not fields:
        fields = ['기타']

    # 공고 대유형 (BRIF 브리핑 탭 구조)
    if any(r in roles for r in ('평가위원', '자문위원', '전문위원', '컨설턴트', '멘토', '강사·교육')):
        notice_type = '위원·전문가'
    elif '수행기관' in roles:
        notice_type = '수행기관 등록'
    elif '용역입찰' in roles or raw.get('sourceId') in ('g2b_bid', 'g2b_plan'):
        notice_type = '용역 입찰'
    else:
        notice_type = '지원사업·모집'

    # 지원자 유형 추정
    if any(w in hay for w in ('평가위원', '자문위원', '전문위원', '컨설턴트', '멘토', '강사', '상담사', '코디네이터', '후보자', '개인')):
        applicant_type = '개인 지원 가능'
    elif any(w in hay for w in ('수행기관', '운영기관', '입찰', '용역', '사업단', '협력물류사', '기업', '업체', '법인')):
        applicant_type = '기관·기업'
    else:
        applicant_type = '공통'

    # 지역 판별
    region = raw.get('region') or '전국'
    if region == '전국':
        for rname, kws in REGION_RULES:
            if any(k in (agency + ' ' + title) for k in kws):
                region = rname
                break

    reg_at = normalize_date_str(raw.get('registeredAt', ''))
    start_date = normalize_date_str(raw.get('startDate', ''))
    deadline = normalize_date_str(raw.get('deadline', ''))
    period = clean_text(raw.get('period', ''))

    # 제목/기간 텍스트에서 마감일 보강 추출
    if not deadline:
        ds = extract_dates(period or title)
        if len(ds) >= 2:
            if not start_date:
                start_date = ds[0].isoformat()
            deadline = ds[-1].isoformat()
        elif len(ds) == 1 and ('~' in (period or title) or '까지' in (period or title) or '마감' in (period or title)):
            deadline = ds[0].isoformat()
    if not deadline and '~' in title:
        tail = title.split('~', 1)[1]
        m = SHORT_DATE_RE.search(tail)
        if m:
            try:
                yr = today.year
                dt = datetime(yr, int(m.group(1)), int(m.group(2))).date()
                if (today - dt).days > 180:
                    dt = datetime(yr + 1, int(m.group(1)), int(m.group(2))).date()
                deadline = dt.isoformat()
            except ValueError:
                pass

    rolling = any(w in (period + ' ' + title) for w in ('상시', '수시', '연중', '예산 소진', '소진시', '선착순'))

    # 상태 계산
    status = 'unknown'
    if deadline:
        d_obj = datetime.strptime(deadline, '%Y-%m-%d').date()
        diff = (d_obj - today).days
        if diff < 0:
            status = 'closed'
        elif start_date and start_date > today.isoformat():
            status = 'upcoming'
        elif diff <= URGENT_DAYS:
            status = 'urgent'
        else:
            status = 'open'
    elif rolling:
        status = 'rolling'
    elif raw.get('hintClosed'):
        status = 'closed'
    elif raw.get('hintOpen'):
        status = 'open'

    is_new = False
    if reg_at:
        try:
            rd = datetime.strptime(reg_at, '%Y-%m-%d').date()
            is_new = 0 <= (today - rd).days <= NEW_DAYS
        except ValueError:
            pass

    url = raw.get('url', '').strip()
    if not re.match(r'^https?://', url, re.I):
        url = ''

    uid_src = f"{raw.get('sourceId', '')}|{agency}|{title}|{url}"
    uid = 'rc_' + hashlib.sha1(uid_src.encode('utf-8')).hexdigest()[:12]

    return {
        'id': uid,
        'title': title,
        'agency': agency,
        'agencyGroup': raw.get('agencyGroup') or '공공기관',
        'source': raw.get('source') or '기관 게시판',
        'sourceId': raw.get('sourceId') or 'board',
        'region': region,
        'noticeType': notice_type,
        'roles': roles,
        'fields': fields,
        'applicantType': applicant_type,
        'status': status,
        'registeredAt': reg_at,
        'startDate': start_date,
        'deadline': deadline,
        'period': period or (f'{start_date} ~ {deadline}' if start_date and deadline else (f'~ {deadline}' if deadline else '')),
        'isNew': is_new,
        'isExportFocus': '수출·무역' in fields,
        'url': url,
    }


# =====================================================================
# 1. 직접 기관 게시판 수집기 (추가 API 키 불필요)
# =====================================================================

def collect_mss(today):
    """중소벤처기업부 사업공고 (1~3페이지)."""
    out = []
    for page in range(1, 4):
        url = f'https://www.mss.go.kr/site/smba/ex/bbs/List.do?cbIdx=310&pageIndex={page}'
        html = http_get(url)
        for tr in re.findall(r'<tr[^>]*>.*?</tr>', html, re.S | re.I):
            m_id = re.search(r"doBbsFView\('(\d+)','(\d+)'", tr)
            if not m_id:
                continue
            cb_idx, bc_idx = m_id.group(1), m_id.group(2)
            m_title = re.search(r'title="([^"]+)"', tr)
            title = clean_text(m_title.group(1)) if m_title else ''
            if not title:
                m_a = re.search(r'<a[^>]*>(.*?)</a>', tr, re.S | re.I)
                title = clean_text(m_a.group(1)) if m_a else ''
            txt = clean_text(tr)
            if not is_relevant_notice(title, txt):
                continue
            period_m = re.search(r'신청기간\s*(20\d{2}-\d{2}-\d{2}\s*~\s*20\d{2}-\d{2}-\d{2})', txt)
            period = period_m.group(1) if period_m else ''
            dates = extract_dates(txt)
            reg_at = dates[-1].isoformat() if dates else ''
            detail_url = f'https://www.mss.go.kr/site/smba/ex/bbs/View.do?cbIdx={cb_idx}&bcIdx={bc_idx}'
            out.append({
                'title': title,
                'agency': '중소벤처기업부',
                'agencyGroup': '공공기관',
                'source': '기관 게시판 (중소벤처기업부)',
                'sourceId': 'mss',
                'region': '전국',
                'registeredAt': reg_at,
                'period': period,
                'extra': txt,
                'url': detail_url,
            })
        time.sleep(0.3)
    return out


def collect_kita(today):
    """한국무역협회 KITA 공지사항 (1~3페이지)."""
    out = []
    for page in range(1, 4):
        url = f'https://www.kita.net/board/notice/noticeList.do?pageIndex={page}'
        html = http_get(url)
        for li in re.findall(r'<li[^>]*>.*?</li>', html, re.S | re.I):
            m_id = re.search(r"goDetailPage\('(\d+)'\)", li)
            if not m_id:
                continue
            post_id = m_id.group(1)
            m_title = re.search(r'title="([^"]+)"', li)
            title = clean_text(m_title.group(1)) if m_title else ''
            if not title:
                m_a = re.search(r'<a[^>]*>(.*?)</a>', li, re.S | re.I)
                title = clean_text(m_a.group(1)) if m_a else ''
            txt = clean_text(li)
            if not is_relevant_notice(title, txt + ' 수출 무역'):
                continue
            dates = extract_dates(txt)
            reg_at = dates[0].isoformat() if dates else ''
            out.append({
                'title': title,
                'agency': '한국무역협회 (KITA)',
                'agencyGroup': '수출·무역',
                'source': '기관 게시판 (한국무역협회)',
                'sourceId': 'kita',
                'region': '전국',
                'registeredAt': reg_at,
                'extra': '수출 무역 ' + txt,
                'url': f'https://www.kita.net/board/notice/noticeDetail.do?postIndex={post_id}',
            })
        time.sleep(0.3)
    return out


def collect_ksure(today):
    """한국무역보험공사 K-SURE 공지사항 (1~3페이지)."""
    out = []
    for page in range(1, 4):
        url = f'https://www.ksure.or.kr/rh-kr/bbs/i-412/list.do?pageIndex={page}'
        html = http_get(url)
        for box in re.findall(r'<div class="board_cont">.*?</div>\s*</div>', html, re.S | re.I):
            m_id = re.search(r'data-ntt-sn="(\d+)"', box)
            m_a = re.search(r'<a[^>]*class="subject[^"]*"[^>]*>(.*?)</a>', box, re.S | re.I)
            if not m_id or not m_a:
                continue
            ntt_sn = m_id.group(1)
            title = clean_text(m_a.group(1))
            txt = clean_text(box)
            if not is_relevant_notice(title, txt + ' 수출 무역보험'):
                continue
            dates = extract_dates(txt)
            reg_at = dates[0].isoformat() if dates else ''
            out.append({
                'title': title,
                'agency': '한국무역보험공사 (K-SURE)',
                'agencyGroup': '수출·무역',
                'source': '기관 게시판 (한국무역보험공사)',
                'sourceId': 'ksure',
                'region': '전국',
                'registeredAt': reg_at,
                'extra': '수출 무역보험 ' + txt,
                'url': f'https://www.ksure.or.kr/rh-kr/bbs/i-412/detail.do?ntt_sn={ntt_sn}',
            })
        time.sleep(0.3)
    return out


def collect_semas(today):
    """소상공인시장진흥공단 SEMAS 공지사항 (1~3페이지)."""
    out = []
    for page in range(1, 4):
        url = f'https://www.semas.or.kr/web/board/webBoardList.kmdc?bCd=1&pNm=BOA0101&page={page}'
        html = http_get(url)
        for tr in re.findall(r'<tr[^>]*>.*?</tr>', html, re.S | re.I):
            m_id = re.search(r"fncGoDetail\('(\d+)'\)", tr)
            if not m_id:
                continue
            b_idx = m_id.group(1)
            m_a = re.search(r'<a[^>]*fncGoDetail[^>]*>(.*?)</a>', tr, re.S | re.I)
            title = clean_text(m_a.group(1)) if m_a else ''
            txt = clean_text(tr)
            if not is_relevant_notice(title, txt + ' 소상공인'):
                continue
            dates = extract_dates(txt)
            reg_at = dates[0].isoformat() if dates else ''
            out.append({
                'title': title,
                'agency': '소상공인시장진흥공단 (SEMAS)',
                'agencyGroup': '소상공인',
                'source': '기관 게시판 (소상공인시장진흥공단)',
                'sourceId': 'semas',
                'region': '전국',
                'registeredAt': reg_at,
                'extra': '소상공인 ' + txt,
                'url': f'https://www.semas.or.kr/web/board/webBoardView.kmdc?bCd=1&pNm=BOA0101&b_idx={b_idx}',
            })
        time.sleep(0.3)
    return out


def collect_bepa(today):
    """부산경제진흥원 공지·채용·소상공인·산업인력·청년 게시판."""
    out = []
    boards = [
        ('1508', '공지'),
        ('1509', '채용'),
        ('1482', '소상공인'),
        ('1504', '산업인력'),
        ('1670', '청년'),
    ]
    for no, tag in boards:
        url = f'https://www.bepa.kr/kor/view.do?no={no}'
        try:
            html = http_get(url)
        except Exception:
            continue
        for tr in re.findall(r'<tr[^>]*>.*?</tr>', html, re.S | re.I):
            m_a = re.search(r'<a[^>]+href="(/kor/view\.do\?[^"]+)"[^>]*>(.*?)</a>', tr, re.S | re.I)
            if not m_a:
                continue
            href = html_lib.unescape(m_a.group(1))
            title = clean_text(m_a.group(2))
            txt = clean_text(tr)
            if not is_relevant_notice(title, txt):
                continue
            dates = extract_dates(txt)
            reg_at = dates[0].isoformat() if dates else ''
            hint_closed = '종료' in txt or '마감' in txt
            hint_open = '진행중' in txt or '접수중' in txt
            out.append({
                'title': title,
                'agency': '부산경제진흥원',
                'agencyGroup': '지역진흥원',
                'source': f'기관 게시판 (부산경제진흥원·{tag})',
                'sourceId': 'bepa',
                'region': '부산',
                'registeredAt': reg_at,
                'hintClosed': hint_closed,
                'hintOpen': hint_open,
                'extra': tag + ' ' + txt,
                'url': 'https://www.bepa.kr' + href,
            })
        time.sleep(0.25)
    return out


def collect_gcgf(today):
    """경기신용보증재단 공지사항 (1~3페이지)."""
    out = []
    for page in range(1, 4):
        url = f'https://www.gcgf.or.kr/gcgf/pt/pst/selectPstList.do?mi=1024&bbsId=1002&currPage={page}'
        html = http_get(url)
        for tr in re.findall(r'<tr[^>]*>.*?</tr>', html, re.S | re.I):
            m_id = re.search(r'data-id="(\d+)"', tr)
            m_a = re.search(r'<a[^>]*class="pstInfoBtn"[^>]*>(.*?)</a>', tr, re.S | re.I)
            if not m_id or not m_a:
                continue
            pst_sn = m_id.group(1)
            title = clean_text(re.sub(r'<!--.*?-->', '', m_a.group(1), flags=re.S))
            txt = clean_text(tr)
            if not is_relevant_notice(title, txt + ' 신용보증 소상공인'):
                continue
            dates = extract_dates(txt)
            reg_at = dates[0].isoformat() if dates else ''
            out.append({
                'title': title,
                'agency': '경기신용보증재단',
                'agencyGroup': '지역신보',
                'source': '기관 게시판 (경기신용보증재단)',
                'sourceId': 'gcgf',
                'region': '경기',
                'registeredAt': reg_at,
                'extra': '신용보증 소상공인 ' + txt,
                'url': f'https://www.gcgf.or.kr/gcgf/pt/pst/selectPstInfo.do?mi=1024&bbsId=1002&pstSn={pst_sn}',
            })
        time.sleep(0.3)
    return out


def collect_icsp(today):
    """인천신용보증재단 / 성장대로 공지사항."""
    out = []
    url = 'https://www.icsp.or.kr/main/pst/list.do?pst_id=notice'
    html = http_get(url)
    for tr in re.findall(r'<tr[^>]*>.*?</tr>', html, re.S | re.I):
        m_a = re.search(r'<a[^>]+href="(view\.do\?[^"]+)"[^>]*>(.*?)</a>', tr, re.S | re.I)
        if not m_a:
            continue
        href = html_lib.unescape(m_a.group(1))
        title = clean_text(m_a.group(2))
        txt = clean_text(tr)
        if not is_relevant_notice(title, txt + ' 신용보증 소상공인'):
            continue
        dates = extract_dates(txt)
        reg_at = dates[0].isoformat() if dates else ''
        out.append({
            'title': title,
            'agency': '인천신용보증재단',
            'agencyGroup': '지역신보',
            'source': '기관 게시판 (인천신용보증재단)',
            'sourceId': 'icsp',
            'region': '인천',
            'registeredAt': reg_at,
            'extra': '신용보증 소상공인 ' + txt,
            'url': 'https://www.icsp.or.kr/main/pst/' + href,
        })
    return out


# =====================================================================
# 2. 기업마당 API (기존 BIZINFO_API_KEY 재사용)
# =====================================================================

def collect_bizinfo(today):
    key = (os.environ.get('BIZINFO_API_KEY') or '').strip()
    if not key:
        return None
    out = []
    seen = set()
    # 공공데이터포털 게이트웨이가 접속 중간에 연결을 자주 끊는다(2026-12-21~31 실행 기록 절반 이상 RemoteDisconnected·URLError).
    # 쪽마다 3번까지 다시 받고, 그래도 실패하면 이미 받은 쪽까지는 살린다(1쪽부터 실패하면 예외 → 직전 데이터 보존).
    for page in range(1, 9):
        q = urllib.parse.urlencode({
            'serviceKey': key, 'dataType': 'json',
            'pageNo': page, 'numOfRows': 100,
        })
        data = None
        last_err = None
        for attempt in range(3):
            try:
                data = json.loads(http_get(BIZINFO_API_URL + '?' + q, timeout=40))
                break
            except Exception as e:
                last_err = e
                log(f'[bizinfo] {page}쪽 {attempt + 1}번째 실패({type(e).__name__}) — 다시 시도')
                time.sleep(3 * (attempt + 1))
        if data is None:
            if not out:
                raise last_err
            log(f'[bizinfo] {page}쪽부터 받지 못해 {page - 1}쪽까지 {len(out)}건만 사용')
            break
        root = data.get('response', data)
        body = root.get('body', {}) or {}
        items = body.get('items', [])
        if isinstance(items, dict):
            items = items.get('item', [])
        if not isinstance(items, list):
            items = [items] if items else []
        if not items:
            break

        for it in items:
            if not isinstance(it, dict):
                continue
            pid = str(it.get('pblancId') or '').strip()
            if pid and pid in seen:
                continue
            seen.add(pid)
            title = clean_text(it.get('pblancNm', ''))
            agency = clean_text(it.get('excInsttNm') or it.get('jrsdInsttNm') or '기업마당')
            field_txt = clean_text(it.get('pldirSportRealmLclasCodeNm', ''))
            tags = clean_text(it.get('hashtags', ''))
            extra = ' '.join([field_txt, tags, clean_text(it.get('trgetNm', ''))])
            if not is_relevant_notice(title, extra, strict=True):
                continue
            period = clean_text(it.get('reqstBeginEndDe', ''))
            reg_at = clean_text(it.get('creatPnttm', ''))[:10]
            rel_url = str(it.get('pblancUrl') or '').strip()
            if rel_url.startswith('/'):
                rel_url = BIZINFO_HOME + rel_url
            elif not rel_url and pid:
                rel_url = f'{BIZINFO_HOME}/web/lay1/bbs/S1T122C128/AS/74/view.do?pblancId={pid}'

            # 기관 그룹 분류
            ag = '공공기관'
            if any(k in agency for k in ('KOTRA', '코트라', '대한무역투자진흥공사', '무역협회', '무역보험')):
                ag = '수출·무역'
            elif '신용보증재단' in agency:
                ag = '지역신보'
            elif '신용보증기금' in agency or '서민금융진흥원' in agency or '신용회복위원회' in agency:
                ag = '정책자금·보증'
            elif '소상공인' in agency:
                ag = '소상공인'
            elif '경제진흥원' in agency or '테크노파크' in agency:
                ag = '지역진흥원'

            out.append({
                'title': title,
                'agency': agency,
                'agencyGroup': ag,
                'source': '기업마당 API',
                'sourceId': 'bizinfo',
                'registeredAt': reg_at,
                'period': period,
                'extra': extra,
                'url': rel_url,
            })
        time.sleep(0.25)
    return out


def collect_kinfa(today):
    """서민금융진흥원 금융교육포털 공지사항(위촉강사·컨설턴트 등). 해외 IP 차단 시 안전 스킵."""
    out = []
    url = 'https://edu.kinfa.or.kr/fnncEduInfo/notice/noticeList.do'
    html = http_get(url, timeout=6)
    for tr in re.findall(r'<tr[^>]*>.*?</tr>', html, re.S | re.I):
        m_id = re.search(r"nttNo=(\d+)|(?:fnDetail|goDetail|noticeDetail)\(['\"]?(\d+)", tr)
        m_a = re.search(r'<a[^>]*>(.*?)</a>', tr, re.S | re.I)
        if not m_a:
            continue
        title = clean_text(m_a.group(1))
        txt = clean_text(tr)
        if not is_relevant_notice(title, txt + ' 서민금융 컨설턴트 강사'):
            continue
        ntt_no = (m_id.group(1) or m_id.group(2)) if m_id else ''
        dates = extract_dates(txt)
        reg_at = dates[0].isoformat() if dates else ''
        out.append({
            'title': title,
            'agency': '서민금융진흥원 (KINFA)',
            'agencyGroup': '정책자금·보증',
            'source': '기관 게시판 (서민금융진흥원)',
            'sourceId': 'kinfa',
            'region': '전국',
            'registeredAt': reg_at,
            'extra': '서민금융 자영업 컨설팅 ' + txt,
            'url': f'https://edu.kinfa.or.kr/fnncEduInfo/notice/noticeDetail.do?nttNo={ntt_no}' if ntt_no else url,
        })
    return out


# =====================================================================
# 3. 네이버 웹문서 검색 API (NAVER_CLIENT_ID / NAVER_CLIENT_SECRET)
#    BRIF 지도사센터 방식: 전국 공공기관·KOTRA·KODIT·KOSME·서울/지역신보 발굴
# =====================================================================

NAVER_QUERIES = [
    '평가위원 후보자 모집 공고 2026',
    '자문위원 모집 공고 공공기관 2026',
    '전문위원 모집 공고 수출 소상공인 2026',
    '컨설턴트 모집 공고 신용보증재단 2026',
    '멘토 모집 공고 소상공인 수출 2026',
    'KOTRA 평가위원 자문위원 전문위원 모집 공고',
    '한국무역협회 컨설턴트 전문위원 멘토 모집 공고',
    '신용보증기금 컨설턴트 평가위원 자문위원 모집 공고',
    '서민금융진흥원 컨설턴트 위촉강사 평가위원 모집 공고',
    '신용회복위원회 컨설턴트 전문위원 평가위원 자문위원 모집 공고',
    '서울신용보증재단 컨설턴트 강사 멘토 모집 공고',
    '중소벤처기업진흥공단 컨설턴트 평가위원 전문위원 모집 공고',
    '소상공인시장진흥공단 컨설턴트 멘토 평가위원 모집 공고',
    '수출 지원사업 수행기관 모집 공고 2026',
    '테크노파크 기업지원사업 평가위원 후보자 모집 공고',
    '기술자문위원 후보자 등록공고 개발공사',
    '전문강사 공개모집 공고 창조경제혁신센터 테크노파크',
]


def guess_agency_from_url_and_title(url, title):
    u = (url or '').lower()
    mapping = [
        ('kotra.or.kr', 'KOTRA (대한무역투자진흥공사)', '수출·무역'),
        ('kita.net', '한국무역협회 (KITA)', '수출·무역'),
        ('ksure.or.kr', '한국무역보험공사 (K-SURE)', '수출·무역'),
        ('kodit.co.kr', '신용보증기금 (KODIT)', '정책자금·보증'),
        ('kinfa.or.kr', '서민금융진흥원 (KINFA)', '정책자금·보증'),
        ('ccrs.or.kr', '신용회복위원회 (CCRS)', '정책자금·보증'),
        ('kosmes.or.kr', '중소벤처기업진흥공단 (KOSME)', '공공기관'),
        ('semas.or.kr', '소상공인시장진흥공단 (SEMAS)', '소상공인'),
        ('seoulshinbo.co.kr', '서울신용보증재단', '지역신보'),
        ('gcgf.or.kr', '경기신용보증재단', '지역신보'),
        ('busansinbo.or.kr', '부산신용보증재단', '지역신보'),
        ('icsinbo.or.kr', '인천신용보증재단', '지역신보'),
        ('gnsinbo.or.kr', '경남신용보증재단', '지역신보'),
        ('gbsinbo.or.kr', '경북신용보증재단', '지역신보'),
        ('bepa.kr', '부산경제진흥원', '지역진흥원'),
        ('koreg.or.kr', '신용보증재단중앙회', '지역신보'),
        ('mss.go.kr', '중소벤처기업부', '공공기관'),
    ]
    for dom, name, grp in mapping:
        if dom in u:
            return name, grp
    # 제목에서 기관명 추정
    m = re.search(r'([가-힣]{2,14}(?:공사|공단|재단|진흥원|테크노파크|연구원|협회|센터|위원회|시청|도청|구청))', title)
    if m:
        nm = m.group(1)
        grp = '지역신보' if '신용보증재단' in nm else ('지역진흥원' if ('진흥원' in nm or '테크노파크' in nm) else '공공기관')
        return nm, grp
    host = urllib.parse.urlparse(url).netloc.replace('www.', '')
    return host or '공공기관', '공공기관'


# 2026-12-31: 처음 켰을 때 네이버 결과가 날짜 없이 옛 글·무관 기관 공고 206건을 가져와 300건 상한을 채우고
# 기업마당 공고를 밀어냈다. 그래서 네이버는 '위원·전문가 직접 모집' 제목만, 올해(또는 다음 해) 연도가 적힌 것만,
# 수출·소상공인·보증·창업·중소기업 지원 기관 관련만, 최대 NAVER_MAX건까지 받는다(naver_keep()).
NAVER_WEB_ENABLED = True
NAVER_MAX = 30
NAVER_YEAR_RE = re.compile(r'(?<!\d)(20\d{2})(?!\d)')
NAVER_FOCUS_WORDS = [kw for _, kws in FIELD_RULES[:4] for kw in kws] + [
    '중소기업', '기업지원', '경영지도', '진흥원', '테크노파크', '신용보증', '공단', '중기']
NAVER_OFF_WORDS = ['교육청', '교육혁신', '학교', '박물관', '문화재', '세계유산', '국가유산', '축제', '관광',
                   '게임', '학회', '자유게시판', '명단', '결과', '교육생', '완료', '마감', '합격']


def naver_keep(title, desc, today):
    hay = title + ' ' + desc
    years = {int(y) for y in NAVER_YEAR_RE.findall(hay)}
    if not years or max(years) < today.year:
        return False
    if any(w in hay for w in NAVER_OFF_WORDS):
        return False
    if not any(k.lower() in hay.lower() for k in NAVER_FOCUS_WORDS):
        return False
    # 위원·전문가 직접 모집 제목만(참여기업·지원사업 모집은 기업마당·기관 게시판이 맡는다)
    if not STRONG_EXPERT_TITLE_RE.search(title):
        return False
    return True


def collect_naver_web(today):
    if not NAVER_WEB_ENABLED:
        return None
    cid = (os.environ.get('NAVER_CLIENT_ID') or '').strip()
    csec = (os.environ.get('NAVER_CLIENT_SECRET') or '').strip()
    if not cid or not csec:
        return None
    out = []
    seen_urls = set()
    headers = {'X-NCP-APIGW-API-KEY-ID': cid, 'X-NCP-APIGW-API-KEY': csec}
    for query in NAVER_QUERIES:
        q = urllib.parse.urlencode({'query': query, 'display': 20, 'format': 'json'})
        try:
            raw = http_get(NAVER_WEB_API + '?' + q, headers=headers, timeout=15)
            data = json.loads(raw)
        except Exception as e:
            log(f'[naver] 쿼리 실패({query[:18]}): {e}')
            continue
        for it in data.get('items', []):
            link = str(it.get('link') or '').strip()
            if not link or link in seen_urls:
                continue
            # 공신력 도메인 우선 (go.kr, or.kr, re.kr, ac.kr, co.kr 중 공공/재단/협회)
            host = urllib.parse.urlparse(link).netloc.lower()
            if not any(host.endswith(suf) for suf in ('.go.kr', '.or.kr', '.re.kr', '.ac.kr', '.kr', 'kita.net')):
                continue
            if any(bad in host for bad in ('blog.', 'cafe.', 'tistory.', 'youtube.', 'instagram.', 'brifcenter.')):
                continue
            seen_urls.add(link)
            title = clean_text(it.get('title', ''))
            desc = clean_text(it.get('description', ''))
            if not is_relevant_notice(title, desc, strict=True):
                continue
            if not naver_keep(title, desc, today):
                continue
            agency, grp = guess_agency_from_url_and_title(link, title)
            out.append({
                'title': title,
                'agency': agency,
                'agencyGroup': grp,
                'source': '기관 게시판 (네이버 웹문서 검색)',
                'sourceId': 'naver_web',
                'extra': desc,
                'url': link,
            })
        time.sleep(0.15)
        if len(out) >= NAVER_MAX:
            break
    return out[:NAVER_MAX]


# =====================================================================
# 4. 조달청 나라장터 용역 입찰공고 · 발주계획 API (DATA_GO_KR_API_KEY)
# =====================================================================

G2B_KEYWORDS = ['수출', '무역', '해외', '소상공인', '컨설팅', '자문', '멘토', '바우처', '신용보증', '판로', '전시회', '진단']


def collect_g2b(today):
    key = (os.environ.get('DATA_GO_KR_API_KEY') or '').strip()
    if not key:
        return None
    out = []
    bgn = (today - timedelta(days=10)).strftime('%Y%m%d0000')
    end = today.strftime('%Y%m%d2359')

    # 용역 입찰공고
    for page in range(1, 5):
        q = urllib.parse.urlencode({
            'serviceKey': key, 'type': 'json', 'inqryDiv': '1',
            'inqryBgnDt': bgn, 'inqryEndDt': end,
            'pageNo': page, 'numOfRows': 100,
        })
        try:
            raw = http_get(G2B_BID_API + '?' + q, timeout=25)
            data = json.loads(raw)
        except Exception as e:
            log(f'[g2b_bid] {page}쪽 실패: {e}')
            break
        items = (((data.get('response') or {}).get('body') or {}).get('items')) or []
        if isinstance(items, dict):
            items = items.get('item', [])
        if not isinstance(items, list) or not items:
            break
        for it in items:
            title = clean_text(it.get('bidNtceNm', ''))
            if not any(k in title for k in G2B_KEYWORDS):
                continue
            agency = clean_text(it.get('dminsttNm') or it.get('ntceInsttNm') or '조달청')
            url = str(it.get('bidNtceDtlUrl') or '').strip()
            out.append({
                'title': title,
                'agency': agency,
                'agencyGroup': '공공기관',
                'source': '나라장터 (용역 입찰공고)',
                'sourceId': 'g2b_bid',
                'registeredAt': str(it.get('bidNtceDt') or '')[:10],
                'deadline': str(it.get('bidClseDt') or '')[:10],
                'extra': '용역 입찰 ' + title,
                'url': url or 'https://www.g2b.go.kr/',
            })
        time.sleep(0.2)
    return out


def collect_kotra(today):
    """KOTRA (대한무역투자진흥공사) 무역투자24 공지사항·채용공고 직접 수집."""
    out = []
    seen = set()
    cutoff = (today - timedelta(days=180)).isoformat()
    boards = [
        ('41000022001', '20000026898', '공지사항', 3),
        ('20000005817', '20000026831', '채용공고', 2),
    ]
    for menu, bbs, tag, max_pages in boards:
        for page in range(1, max_pages + 1):
            try:
                raw = http_post(
                    'https://www.kotra.or.kr/module/ntt/unity/selectNttListAjax.do',
                    {
                        'siteSeq': '20000002134', 'bbsSeq': bbs, 'menuSeq': menu,
                        'pageIndex': str(page), 'mngrAt': 'N', 'pageMode': 'B',
                    },
                    headers={'Referer': f'https://www.kotra.or.kr/subList/{menu}'},
                    timeout=15,
                )
            except Exception as e:
                log(f'[kotra] {tag} {page}쪽 실패: {e}')
                break
            for tr in re.findall(r'<tr[^>]*>.*?</tr>', raw, re.S | re.I):
                m_id = re.search(r"fnView\('(\d+)'", tr)
                if not m_id:
                    continue
                seq = m_id.group(1)
                if seq in seen:
                    continue
                seen.add(seq)
                m_a = re.search(r'<a[^>]*fnView[^>]*>(.*?)</a>', tr, re.S | re.I)
                title = clean_text(m_a.group(1)) if m_a else ''
                if not title or is_noise_title(title):
                    continue
                # 채용공고에서는 인턴/신입/공무직 일반채용 제외하고 전문직·위원·임원·모집 위주 선별
                if tag == '채용공고' and any(w in title for w in ('청년인턴', '체험형 인턴', '신입사원', '행정직 채용', '공무직 채용')):
                    continue
                if not is_relevant_notice(title, tag + ' 수출 무역'):
                    continue
                dates = extract_dates(tr)
                reg_at = dates[0].isoformat() if dates else ''
                if reg_at and reg_at < cutoff:
                    continue
                extra_txt = 'KOTRA 수출 무역 ' + tag
                if '전문직' in title or '비상임이사' in title:
                    extra_txt += ' 전문위원'
                out.append({
                    'title': title,
                    'agency': 'KOTRA (대한무역투자진흥공사)',
                    'agencyGroup': '수출·무역',
                    'source': f'기관 게시판 (KOTRA·{tag})',
                    'sourceId': 'kotra',
                    'region': '전국',
                    'registeredAt': reg_at,
                    'extra': extra_txt,
                    'url': f'https://www.kotra.or.kr/subList/{menu}?pmode=detail&nttSeq={seq}',
                })
            time.sleep(0.25)
    return out


def collect_jobalio(today):
    """기획재정부 잡알리오(job.alio.go.kr) 공공기관 진행중 전문위원·컨설턴트·위촉·수출 공고."""
    out = []
    seen = set()
    keywords = ['전문위원', '컨설턴트', '컨설팅', '자문위원', '평가위원', '멘토', '수출', '위촉']
    skip_words = ('휴직대체', '대체인력', '조교', '운전', '간호', '의사', '요양', '방사선', '약무', '미화', '경비', '시설관리')
    short_ymd = re.compile(r'(\d{2})\.(\d{2})\.(\d{2})')

    for kw in keywords:
        q = urllib.parse.urlencode({
            'keyword': kw, 'search_type': 'title', 'ing': '2', 'pageSet': '50', 'pageNo': '1',
        })
        try:
            body = http_get('https://job.alio.go.kr/recruit.do?' + q, timeout=12)
        except Exception as e:
            log(f'[jobalio] 쿼리 실패({kw}): {e}')
            continue
        for tr in re.findall(r'<tr[^>]*>.*?</tr>', body, re.S | re.I):
            m_id = re.search(r'recruitview\.do\?idx=(\d+)', tr)
            if not m_id:
                continue
            idx = m_id.group(1)
            if idx in seen:
                continue
            tds = [clean_text(td) for td in re.findall(r'<td[^>]*>.*?</td>', tr, re.S | re.I)]
            if len(tds) < 8:
                continue
            title = tds[2]
            agency = tds[3] or '공공기관'
            reg_region = tds[4]
            reg_at = normalize_date_str(tds[6])
            dl_txt = tds[7]
            if not title or is_noise_title(title) or any(w in title for w in skip_words):
                continue
            if kw == '위촉' and not any(w in title for w in ('전문', '위원', '연구', '컨설팅', '자문', '수출', '무역', '경영')):
                continue
            seen.add(idx)

            deadline = normalize_date_str(dl_txt)
            if not deadline:
                m_s = short_ymd.search(dl_txt)
                if m_s:
                    deadline = f'20{m_s.group(1)}-{m_s.group(2)}-{m_s.group(3)}'

            ag = '공공기관'
            if any(k in agency for k in ('대한무역투자진흥공사', 'KOTRA', '무역보험', '무역협회')):
                ag = '수출·무역'
            elif '신용보증재단' in agency:
                ag = '지역신보'
            elif any(k in agency for k in ('신용보증기금', '서민금융진흥원', '신용회복위원회')):
                ag = '정책자금·보증'
            elif '소상공인' in agency:
                ag = '소상공인'

            extra = f'{kw} {agency} {reg_region}'
            if '위촉' in title:
                extra += ' 전문위원'

            out.append({
                'title': title,
                'agency': agency,
                'agencyGroup': ag,
                'source': '잡알리오 (공공기관 채용)',
                'sourceId': 'jobalio',
                'region': reg_region.split()[0] if reg_region else '전국',
                'registeredAt': reg_at,
                'deadline': deadline,
                'hintOpen': True,
                'extra': extra,
                'url': f'https://job.alio.go.kr/recruitview.do?idx={idx}',
            })
        time.sleep(0.2)
    return out


def collect_saramin(today):
    """사람인 공식 Open API (SARAMIN_ACCESS_KEY 등록 시 활성화 — 위탁운영사 KOTRA 수출전문위원 등 합법 수집)."""
    key = (os.environ.get('SARAMIN_ACCESS_KEY') or '').strip()
    if not key:
        return None
    out = []
    seen = set()
    queries = ['코트라 수출전문위원', '수출전문위원', '경영 컨설턴트', '소상공인 컨설턴트', '평가위원 자문위원']
    for kw in queries:
        q = urllib.parse.urlencode({'access-key': key, 'keywords': kw, 'count': 20, 'sort': 'pd'})
        try:
            raw = http_get(SARAMIN_API_URL + '?' + q, headers={'Accept': 'application/json'}, timeout=15)
            data = json.loads(raw)
        except Exception as e:
            log(f'[saramin] 쿼리 실패({kw}): {e}')
            continue
        jobs = ((data.get('jobs') or {}).get('job')) or []
        for jb in jobs:
            jid = str(jb.get('id') or '')
            if not jid or jid in seen:
                continue
            pos = jb.get('position') or {}
            title = clean_text(pos.get('title', ''))
            comp = clean_text(((jb.get('company') or {}).get('detail') or {}).get('name', '')) or '채용기업'
            url = str(jb.get('url') or '').strip()
            if not title or is_noise_title(title):
                continue
            seen.add(jid)
            exp_ts = jb.get('expiration-timestamp')
            deadline = ''
            if exp_ts:
                try:
                    deadline = datetime.fromtimestamp(int(exp_ts), KST).date().isoformat()
                except Exception:
                    pass
            post_ts = jb.get('posting-timestamp')
            reg_at = ''
            if post_ts:
                try:
                    reg_at = datetime.fromtimestamp(int(post_ts), KST).date().isoformat()
                except Exception:
                    pass
            loc = clean_text(((pos.get('location') or {}).get('name', '')))
            ag = '수출·무역' if any(k in (title + comp) for k in ('코트라', 'KOTRA', '수출', '무역')) else '공공기관'
            out.append({
                'title': title,
                'agency': comp,
                'agencyGroup': ag,
                'source': '사람인 Open API',
                'sourceId': 'saramin',
                'registeredAt': reg_at,
                'deadline': deadline,
                'extra': kw + ' ' + loc,
                'url': url,
            })
        time.sleep(0.2)
    return out


def collect_mail_feed(today):
    """Apps Script(RecruitMailSync.gs)가 Google Drive에 동기화한 메일 알림 피드 JSON 수집.

    환경변수 RECRUIT_MAIL_FEED_URL 또는 RECRUIT_MAIL_FEED_ID 중 하나가 설정되면 활성화된다.
    """
    url = (os.environ.get('RECRUIT_MAIL_FEED_URL') or '').strip()
    if not url:
        fid = (os.environ.get('RECRUIT_MAIL_FEED_ID') or '').strip()
        if not fid:
            return None
        url = f'https://drive.google.com/uc?export=download&id={fid}'

    raw = http_get(url, headers={'Accept': 'application/json'}, timeout=20)
    data = json.loads(raw)
    out = []
    for it in data.get('items', []) or []:
        if not isinstance(it, dict):
            continue
        title = clean_text(it.get('title', ''))
        agency = clean_text(it.get('agency', '')) or '공공기관'
        link = str(it.get('url') or '').strip()
        deadline = normalize_date_str(it.get('deadline', ''))
        reg_at = normalize_date_str(it.get('registeredAt', '')) or normalize_date_str(data.get('mailDate', ''))
        if not title or is_noise_title(title) or not re.match(r'^https?://', link, re.I):
            continue
        if re.search(r'원문\s*미확인|제목\s*미확인|직접\s*확인\s*필요', title):
            continue

        hay = title + ' ' + agency
        ag = '공공기관'
        if any(k in hay for k in ('KOTRA', '코트라', '대한무역투자진흥공사', '무역협회', 'KITA', '무역보험', 'K-SURE', 'aT', '농수산식품유통공사')):
            ag = '수출·무역'
        elif '신용보증재단' in hay:
            ag = '지역신보'
        elif any(k in hay for k in ('신용보증기금', '신보', '서민금융진흥원', '신용회복위원회')):
            ag = '정책자금·보증'
        elif any(k in hay for k in ('소상공인', '소진공', 'SEMAS')):
            ag = '소상공인'
        elif any(k in hay for k in ('경제진흥원', '테크노파크')):
            ag = '지역진흥원'

        extra = '메일알림 ' + agency
        if '수출전문위원회' in title or '위원 모집' in title:
            extra += ' 전문위원'

        out.append({
            'title': title,
            'agency': agency,
            'agencyGroup': ag,
            'source': '메일 알림 연동 (KOTRA·공공)',
            'sourceId': 'mail_feed',
            'registeredAt': reg_at,
            'deadline': deadline,
            'hintOpen': bool(deadline),
            'extra': extra,
            'url': link,
        })
    return out


def load_prev_items_by_source(path):
    """직전 저장된 JSON에서 출처별 항목을 읽어, 일시 타임아웃 시 기존 공고를 보존한다."""
    by_src = {}
    if not path or not os.path.exists(path):
        return by_src
    try:
        with open(path, 'r', encoding='utf-8') as f:
            prev = json.load(f)
        for it in prev.get('items', []) or []:
            if isinstance(it, dict) and it.get('sourceId') and it.get('title'):
                by_src.setdefault(it['sourceId'], []).append(it)
    except Exception:
        pass
    return by_src


def refresh_cached_item(it, today):
    """이전 캐시 항목의 상태(접수중/마감임박/마감)를 오늘 날짜 기준으로 재계산한다."""
    copy = dict(it)
    dl = copy.get('deadline') or ''
    start_date = copy.get('startDate') or ''
    if dl:
        try:
            d_obj = datetime.strptime(dl, '%Y-%m-%d').date()
            diff = (d_obj - today).days
            if diff < 0:
                copy['status'] = 'closed'
            elif start_date and start_date > today.isoformat():
                copy['status'] = 'upcoming'
            elif diff <= URGENT_DAYS:
                copy['status'] = 'urgent'
            else:
                copy['status'] = 'open'
        except ValueError:
            pass
    return copy


def unwrap_google_redirect(url):
    """구글 알리미 RSS의 https://www.google.com/url?...&url=... 리다이렉트를 실제 원문 URL로 복원한다."""
    u = str(url or '').strip()
    if not u:
        return ''
    parsed = urllib.parse.urlparse(u)
    if 'google.' in (parsed.netloc or '').lower() and parsed.path == '/url':
        qs = urllib.parse.parse_qs(parsed.query)
        for k in ('url', 'q'):
            if qs.get(k) and re.match(r'^https?://', qs[k][0], re.I):
                return qs[k][0]
    return u


def collect_google_alerts(today):
    """구글 알리미(Google Alerts) Atom/RSS 피드 수집 (환경변수 GOOGLE_ALERTS_FEEDS).

    전국 지자체·테크노파크·지방공기업·비즈니스지원단 등의 평가위원·자문위원·전문강사 공고를
    별도 API 키나 해외 IP 차단 없이 무료로 자동 수집한다.
    """
    raw_feeds = (os.environ.get('GOOGLE_ALERTS_FEEDS') or '').strip()
    if not raw_feeds:
        return None
    feed_urls = [u.strip() for u in re.split(r'[\s,]+', raw_feeds) if u.strip().startswith('http')]
    if not feed_urls:
        return None

    ns = {'a': 'http://www.w3.org/2005/Atom'}
    bad_hosts = (
        'blog.', 'cafe.', 'tistory.', 'youtube.', 'youtu.be', 'instagram.', 'facebook.',
        'brifcenter.', 'namu.wiki', 'dcinside.', 'fmkorea.', 'naver.com', 'daum.net',
        'news.', 'hankyung.', 'mk.co.kr', 'chosun.', 'joongang.', 'donga.', 'yna.co.kr',
    )
    out = []
    seen_urls = set()

    for feed_url in feed_urls:
        try:
            xml_txt = http_get(feed_url, timeout=15)
            root = ET.fromstring(xml_txt)
        except Exception as e:
            log(f'[google_alerts] 피드 실패: {type(e).__name__}: {e}')
            continue

        feed_title = clean_text(root.findtext('a:title', '', ns) or '')
        entries = root.findall('a:entry', ns)
        for entry in entries:
            title = clean_text(entry.findtext('a:title', '', ns) or '')
            summary = clean_text(entry.findtext('a:content', '', ns) or entry.findtext('a:summary', '', ns) or '')
            pub = normalize_date_str(entry.findtext('a:published', '', ns) or entry.findtext('a:updated', '', ns) or '')
            lk = entry.find('a:link', ns)
            link = unwrap_google_redirect(lk.attrib.get('href', '') if lk is not None else '')
            if not title or not re.match(r'^https?://', link, re.I) or link in seen_urls:
                continue

            host = (urllib.parse.urlparse(link).netloc or '').lower()
            if not any(host.endswith(suf) for suf in ('.go.kr', '.or.kr', '.re.kr', '.ac.kr', '.kr', 'kita.net')):
                continue
            if any(b in host for b in bad_hosts):
                continue
            if not is_relevant_notice(title, summary, strict=True):
                continue

            seen_urls.add(link)
            agency, grp = guess_agency_from_url_and_title(link, title)
            out.append({
                'title': title,
                'agency': agency,
                'agencyGroup': grp,
                'source': '전국 기관 알림 (Google Alerts)',
                'sourceId': 'google_alerts',
                'registeredAt': pub or today.isoformat(),
                'period': summary,
                'extra': summary,
                'url': link,
            })
        time.sleep(0.15)
    return out


def dedupe_and_sort(items, today):
    by_key = {}
    for it in items:
        norm_title = re.sub(r'[\s\[\]\(\)「」『』·\-_]+', '', it['title']).lower()
        k = (it['agency'], norm_title[:45])
        prev = by_key.get(k)
        if not prev:
            by_key[k] = it
        else:
            # 마감일이 있는 항목이나 더 구체적인 직접 게시판 항목 우선
            if (not prev['deadline'] and it['deadline']) or (prev['sourceId'] in ('naver_web', 'google_alerts') and it['sourceId'] not in ('naver_web', 'google_alerts')):
                by_key[k] = it

    res = list(by_key.values())
    # 오래된 마감(30일 초과)은 정리
    cutoff = (today - timedelta(days=30)).isoformat()
    res = [it for it in res if not (it['deadline'] and it['deadline'] < cutoff)]

    # 일정 미확인 공고는 최초 공고일로부터 3주(21일) 초과 시 제외
    unknown_cutoff = (today - timedelta(days=UNKNOWN_MAX_AGE_DAYS)).isoformat()
    res = [
        it for it in res
        if not (it['status'] == 'unknown' and it.get('registeredAt') and it['registeredAt'][:10] < unknown_cutoff)
    ]

    # 정렬: 수출·무역 + 접수중/임박 우선, 그다음 등록일 최신순
    # 기업마당 지원사업이 대량 유입돼도 위원·전문가·타 기관 공고가 MAX_ITEMS 컷에 잘리지 않도록 우선순위를 둔다.
    status_rank = {'urgent': 0, 'open': 1, 'upcoming': 2, 'rolling': 3, 'unknown': 4, 'closed': 5}
    type_rank = {'위원·전문가': 0, '수행기관 등록': 1, '용역 입찰': 2, '지원사업·모집': 3}
    res.sort(key=lambda x: (
        0 if x.get('noticeType') == '위원·전문가' else (1 if x.get('sourceId') != 'bizinfo' else 2),
        status_rank.get(x['status'], 4),
        type_rank.get(x.get('noticeType'), 3),
        0 if x['isExportFocus'] else 1,
        x['deadline'] or '9999-99-99',
        '' if not x['registeredAt'] else ''.join(chr(255 - ord(c)) for c in x['registeredAt'][:10]),
    ))
    return res[:MAX_ITEMS]


def main():
    now_kst = datetime.now(KST)
    today = now_kst.date()
    prev_by_src = load_prev_items_by_source(OUT)
    preserve_on_empty = {'bizinfo', 'kotra', 'jobalio', 'mss', 'mail_feed', 'google_alerts'}

    collectors = [
        ('mail_feed', '메일 알림 연동 (KOTRA·공공)', collect_mail_feed),
        ('google_alerts', '전국 기관 알림 (Google Alerts)', collect_google_alerts),
        ('bizinfo', '기업마당 API', collect_bizinfo),
        ('kotra', 'KOTRA (무역투자24)', collect_kotra),
        ('jobalio', '잡알리오 (공공기관 채용)', collect_jobalio),
        ('mss', '중소벤처기업부', collect_mss),
        ('kita', '한국무역협회 (KITA)', collect_kita),
        ('ksure', '한국무역보험공사 (K-SURE)', collect_ksure),
        ('semas', '소상공인시장진흥공단 (SEMAS)', collect_semas),
        ('bepa', '부산경제진흥원 (BEPA)', collect_bepa),
        ('gcgf', '경기신용보증재단', collect_gcgf),
        ('icsp', '인천신용보증재단', collect_icsp),
        ('kinfa', '서민금융진흥원 (KINFA)', collect_kinfa),
        ('saramin', '사람인 Open API', collect_saramin),
        ('naver_web', '네이버 웹문서 (전국 공공기관)', collect_naver_web),
        ('g2b_bid', '나라장터 (용역 입찰)', collect_g2b),
    ]

    all_items = []
    source_stats = []
    alert_cutoff = (today - timedelta(days=30)).isoformat()

    for sid, sname, fn in collectors:
        try:
            raws = fn(today)
            if raws is None:
                source_stats.append({'id': sid, 'name': sname, 'count': 0, 'status': 'unconfigured'})
                log(f'[{sid}] API 키 미설정 — 건너뜀')
                continue
            classified = [classify_item(r, today) for r in raws if r.get('title')]
            # 구글 알리미는 최근 1~3일 신규분만 노출하므로 직전 30일 이내 수집분을 누적 병합한다.
            if sid == 'google_alerts' and prev_by_src.get(sid):
                today_iso = today.isoformat()
                prev_keep = [
                    refresh_cached_item(x, today)
                    for x in prev_by_src[sid]
                    if (x.get('deadline') and x['deadline'] >= today_iso)
                    or not (x.get('registeredAt') and x['registeredAt'] < alert_cutoff)
                ]
                classified = classified + prev_keep
            if not classified and sid in preserve_on_empty and prev_by_src.get(sid):
                cached = [refresh_cached_item(x, today) for x in prev_by_src[sid]]
                all_items.extend(cached)
                source_stats.append({'id': sid, 'name': sname, 'count': len(cached), 'status': 'cached'})
                log(f'[{sid}] {sname}: 0건 응답 — 직전 성공 데이터 {len(cached)}건 보존')
                continue
            all_items.extend(classified)
            source_stats.append({'id': sid, 'name': sname, 'count': len(classified), 'status': 'ok'})
            log(f'[{sid}] {sname}: {len(classified)}건 수집')
        except Exception as e:
            if prev_by_src.get(sid):
                cached = [refresh_cached_item(x, today) for x in prev_by_src[sid]]
                all_items.extend(cached)
                source_stats.append({'id': sid, 'name': sname, 'count': len(cached), 'status': 'cached'})
                log(f'[{sid}] {sname} 수집 실패({type(e).__name__}) — 직전 성공 데이터 {len(cached)}건 보존')
            else:
                source_stats.append({'id': sid, 'name': sname, 'count': 0, 'status': 'error'})
                log(f'[{sid}] {sname} 수집 실패: {type(e).__name__}: {e}')

    final_items = dedupe_and_sort(all_items, today)
    if not final_items:
        log('::warning::수집된 모집 공고가 0건이어서 기존 파일을 유지합니다.')
        sys.exit(0)

    payload = {
        'updatedAt': now_kst.isoformat(timespec='seconds'),
        'today': today.isoformat(),
        'totalCount': len(final_items),
        'sources': source_stats,
        'institutions': INSTITUTIONS,
        'items': final_items,
    }

    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    log(f'저장 완료: {OUT} (총 {len(final_items)}건)')


if __name__ == '__main__':
    main()
