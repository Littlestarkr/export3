#!/usr/bin/env python3
"""기업마당 최신 수출지원사업 공고를 모아 data/hotnews.json 으로 저장한다.

- API: 공공데이터포털 '중소벤처기업부_중소기업 지원사업 공고 조회 서비스'
  https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService (dataType=json)
- 인증키는 환경변수 BIZINFO_API_KEY 에서만 읽는다(GitHub Actions Secrets). 화면 코드에는 넣지 않는다.
- 키가 없거나 API 오류이면 기존 JSON을 덮어쓰지 않고 끝낸다.
- 표준 라이브러리만 쓴다.

실행: BIZINFO_API_KEY=... python3 scripts/fetch_hotnews.py [저장 경로]
"""
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

API_URL = 'https://apis.data.go.kr/1421000/bizinfo/pblancBsnsService'
BIZINFO_HOME = 'https://www.bizinfo.go.kr'
KST = timezone(timedelta(hours=9))

# 제목·분야·해시태그에 하나라도 들어 있으면 고른다(작가님 지정).
KEYWORDS = ['수출', '무역', '해외', '바우처', '무역보험', '환변동', '인증', '전시회',
            '판로', '정책자금', '융자', '보증', '글로벌']
ROLLING_WORDS = ['상시', '소진', '수시', '연중', '완료시', '완료 시', '선착순']

ROWS = 100          # 한 번에 받는 건수
MAX_PAGES = 15      # 최대 1,500건까지 훑는다(개발계정 하루 10,000회 한도 안)
NEW_DAYS = 7        # 등록 7일 이내 = 신규
URGENT_DAYS = 7     # 마감 D-7 이내 = 임박
MAX_ROLLING = 100   # 상시·예산소진 공고는 최근 등록 100건만(오래된 상시 공고가 목록을 덮지 않게)
MAX_ITEMS = 600     # 화면에 넘기는 최대 건수(안전 상한)

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'hotnews.json')


def log(msg):
    print(msg, flush=True)


def stop(msg, code):
    """기존 파일은 그대로 두고 끝낸다."""
    tag = '::warning::' if code == 0 else '::error::'
    log(tag + msg + ' (기존 data/hotnews.json 은 바꾸지 않았습니다)')
    sys.exit(code)


def fetch_page(key, page):
    q = urllib.parse.urlencode({'serviceKey': key, 'dataType': 'json',
                                'pageNo': page, 'numOfRows': ROWS})
    req = urllib.request.Request(API_URL + '?' + q, headers={'User-Agent': 'littlestar-hotnews/1.0'})
    last = None
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read().decode('utf-8', errors='replace')
            return json.loads(raw)
        except urllib.error.HTTPError as e:
            body = ''
            try:
                body = e.read().decode('utf-8', errors='replace')
                return json.loads(body)  # 오류 내용(JSON)은 parse_page 가 읽는다
            except Exception:
                pass
            last = 'HTTP %s' % e.code
            if 400 <= e.code < 500:
                break
            time.sleep(3 * (attempt + 1))
        except Exception as e:  # 주소(인증키 포함)는 기록하지 않는다
            reason = getattr(e, 'reason', '')
            last = type(e).__name__ + (' ' + type(reason).__name__ if reason else '')
            log('%d쪽 호출 재시도 %d (%s)' % (page, attempt + 1, last))
            time.sleep(5 * 2 ** attempt)
    raise RuntimeError('%d쪽 API 호출 실패(%s)' % (page, last))


def as_list(x):
    if x is None or x == '':
        return []
    return x if isinstance(x, list) else [x]


def parse_page(data):
    """(items, totalCount) 를 돌려준다. 오류 응답이면 RuntimeError."""
    if not isinstance(data, dict):
        raise RuntimeError('알 수 없는 응답 형식')
    if 'OpenAPI_ServiceResponse' in data:
        h = data['OpenAPI_ServiceResponse'].get('cmmMsgHeader', {})
        raise RuntimeError('API 오류: %s (%s)' % (h.get('errMsg', ''), h.get('returnReasonCode', '')))
    root = data.get('response', data)
    head = root.get('header', {}) or {}
    code = str(head.get('resultCode', '00'))
    if code not in ('00', '0', '000'):
        raise RuntimeError('API 오류: %s %s' % (code, head.get('resultMsg', '')))
    body = root.get('body', {}) or {}
    items = body.get('items', [])
    if isinstance(items, dict):
        items = items.get('item', [])
    items = [i for i in as_list(items) if isinstance(i, dict)]
    try:
        total = int(body.get('totalCount') or 0)
    except (TypeError, ValueError):
        total = 0
    return items, total


DATE_RE = re.compile(r'(20\d{2})[.\-/년\s]*(\d{1,2})[.\-/월\s]*(\d{1,2})')


def dates_in(text):
    out = []
    for y, m, d in DATE_RE.findall(text or ''):
        try:
            out.append(datetime(int(y), int(m), int(d)).date())
        except ValueError:
            pass
    return out


def first_date(text):
    ds = dates_in(text)
    return ds[0] if ds else None


def clean(s):
    s = re.sub(r'<[^>]+>', ' ', str(s or ''))
    return re.sub(r'\s+', ' ', s).strip()


def full_url(u):
    u = clean(u)
    if u.startswith('/'):
        u = BIZINFO_HOME + u
    return u if re.match(r'^https?://', u, re.I) else ''


def main():
    key = os.environ.get('BIZINFO_API_KEY', '').strip()
    if not key:
        stop('BIZINFO_API_KEY 가 없습니다.', 0)

    now = datetime.now(KST)
    today = now.date()

    raw = []
    try:
        for page in range(1, MAX_PAGES + 1):
            items, total = parse_page(fetch_page(key, page))
            raw.extend(items)
            if not items or len(raw) >= total:
                break
            time.sleep(1)
    except RuntimeError as e:
        stop(str(e), 1)

    if not raw:
        stop('API에서 공고를 받지 못했습니다.', 1)
    log('받은 공고 %d건' % len(raw))
    sample = os.environ.get('HOTNEWS_SAMPLE', '').strip()
    if sample:  # 응답 항목 확인용(인증키는 들어 있지 않다)
        with open(sample, 'w', encoding='utf-8') as f:
            json.dump({'keys': sorted({k for i in raw for k in i}),
                       'items': [{k: str(v)[:300] for k, v in i.items()} for i in raw[:5]]},
                      f, ensure_ascii=False, indent=1)

    seen = set()
    picked = []
    for it in raw:
        title = clean(it.get('pblancNm'))
        if not title:
            continue
        category = clean(it.get('pldirSportRealmLclasCodeNm'))
        tags = clean(it.get('hashtags'))
        hay = ' '.join([title, category, tags])
        hits = [k for k in KEYWORDS if k in hay]
        if not hits:
            continue

        period = clean(it.get('reqstBeginEndDe'))
        ds = dates_in(period)
        deadline = max(ds) if ds else None
        rolling = not deadline and any(w in period for w in ROLLING_WORDS)
        if deadline and deadline < today:
            continue  # 마감 지난 공고

        exc = clean(it.get('excInsttNm'))
        if exc in ('직접수행', '기초자치단체'):  # 실제 응답에 기관명 대신 들어오는 값
            exc = ''
        agency = exc or clean(it.get('jrsdInsttNm'))
        url = full_url(it.get('pblancUrl')) or full_url(it.get('rceptEngnHmpgUrl'))
        pid = clean(it.get('pblancId'))
        dl = deadline.isoformat() if deadline else ''

        keys = [k for k in (('id:' + pid) if pid else '', ('url:' + url) if url else '',
                            'tad:' + title + '|' + agency + '|' + dl) if k]
        if any(k in seen for k in keys):
            continue
        seen.update(keys)

        reg = first_date(it.get('creatPnttm'))
        upd = first_date(it.get('updtPnttm')) or reg
        dday = (deadline - today).days if deadline else None
        is_new = bool(reg and 0 <= (today - reg).days < NEW_DAYS)
        if dday is not None and dday <= URGENT_DAYS:
            status = 'urgent'
        elif is_new:
            status = 'new'
        elif rolling:
            status = 'rolling'
        else:
            status = 'open'

        picked.append({
            'id': pid or ('h' + hashlib.sha1(keys[-1].encode('utf-8')).hexdigest()[:12]),
            'source': '기업마당',
            'title': title,
            'agency': agency,
            'ministry': clean(it.get('jrsdInsttNm')),
            'category': category,
            'target': clean(it.get('trgetNm')),
            'period': period,
            'deadline': dl,
            'status': status,
            'isNew': is_new,
            'url': url,
            'registeredAt': reg.isoformat() if reg else '',
            'updatedAt': upd.isoformat() if upd else '',
            'keywords': hits,
        })

    order = {'urgent': 0, 'new': 1, 'rolling': 2, 'open': 3}

    # 같은 묶음 안에서는 최근 등록 먼저, 임박·접수중은 마감 빠른 순
    picked.sort(key=lambda x: x['registeredAt'], reverse=True)
    picked.sort(key=lambda x: (order[x['status']],
                               (x['deadline'] or '9999') if x['status'] in ('urgent', 'open') else ''))
    rolling_kept = 0
    trimmed = []
    for x in picked:
        if x['status'] == 'rolling':
            rolling_kept += 1
            if rolling_kept > MAX_ROLLING:
                continue
        trimmed.append(x)
    picked = trimmed[:MAX_ITEMS]

    counts = {k: sum(1 for x in picked if x['status'] == k) for k in order}
    new_data = {
        'meta': {
            'source': '중소벤처기업부·기업마당',
            'api': '공공데이터포털 중소벤처기업부_중소기업 지원사업 공고 조회 서비스',
            'sourceUrl': 'https://www.bizinfo.go.kr',
            'updatedAt': now.strftime('%Y-%m-%dT%H:%M:%S+09:00'),
            'scanned': len(raw),
            'count': len(picked),
            'counts': counts,
            'keywords': KEYWORDS,
        },
        'items': picked,
    }

    # 공고 내용이 그대로면 파일을 바꾸지 않는다(시각만 바뀐 커밋을 막는다).
    try:
        with open(OUT, encoding='utf-8') as f:
            old = json.load(f)
        if old.get('items') == picked and old.get('meta', {}).get('counts') == counts:
            log('공고 변동 없음 — 파일을 그대로 둡니다.')
            return
    except (OSError, ValueError):
        pass

    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    tmp = OUT + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(new_data, f, ensure_ascii=False, indent=1)
        f.write('\n')
    os.replace(tmp, OUT)
    log('저장 %d건 (임박 %d · 신규 %d · 상시 %d · 접수중 %d)' % (
        len(picked), counts['urgent'], counts['new'], counts['rolling'], counts['open']))


if __name__ == '__main__':
    main()
