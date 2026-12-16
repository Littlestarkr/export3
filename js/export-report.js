/* =========================================
   리틀스타 수출 가이드 보고서 포맷 생성기 (js/export-report.js, 2026-12-14)
   - 상담 신청 없이 셀프체크 + 수출 가이드(export-guide.html) 또는
     수출 가이드 + 90일 실행계획(export-plan.html)까지만 완료한 고객(및 컨설턴트 미팅용)을 위해
     브라우저 안에서 전문가 컨설팅 보고서 형식(HTML 저장 / A4 PDF 인쇄 / TXT 요약)을 즉시 생성한다.
   - 서버 전송 없음(개인정보 브라우저 로컬 처리), XSS 방어(esc / safeUrl) 적용.
   ========================================= */
(function (global) {
    'use strict';

    var SITE_ORIGIN = 'https://www.littlestar.co.kr/';
    var GUIDE_FALLBACK = SITE_ORIGIN + 'export-guide.html';
    var PLAN_URL = SITE_ORIGIN + 'export-plan.html';
    var ROADMAP_SC_URL = SITE_ORIGIN + 'export-roadmap.html#self-check';
    var CONTACT_URL = SITE_ORIGIN + 'index.html#contact';
    var KAKAO_URL = 'https://open.kakao.com/o/sYyKojDh';
    var SC_NAMES = ['', '제품·스펙 자료', '수출 견적 기준', 'HS코드 확인', '해외인증·규제 점검', '법령·거래 리스크',
        '수출·외환 인프라', '시장·판매 채널', '제작·운영 자금', '대금·환리스크 대비', '우대·지원제도 확인'];

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function safeUrl(u) {
        u = String(u || '').trim();
        if (/^https?:\/\//i.test(u)) return u;
        if (/^[a-z0-9-]+\.html([?#].*)?$/i.test(u)) return SITE_ORIGIN + u;
        return '';
    }

    function keepUnits(s) {
        return String(s == null ? '' : s)
            .replace(/(\d+(?:[.,]\d+)?(?:천|만|억)?)\s+(원|달러|건|개|일째|개월|년)/g, '$1\u00a0$2')
            .replace(/(오늘)\s+(\d+일째)/g, '$1\u00a0$2');
    }

    function cleanUrgentMsg(s) {
        var t = String(s || '').replace(/\s+/g, ' ').trim();
        t = t.replace(/^\[?긴급\s*안내(?:\s*[\(（—\-][^\)）\]]*[\)）\]])?\s*:?\s*/i, '');
        t = t.replace(/아래\s*버튼으로\s*긴급\s*1:1\s*상담을\s*신청해\s*주시면/, '리틀스타 긴급 1:1 상담을 신청해 주시면');
        return t.trim();
    }

    function stripBoilerplate(t) {
        return t
            .replace(/(^|\.\s+)(?:세부\s*(?:요건|조건|내용|사항|기준|절차|일정)|모집\s*시기|일부\s*수치·제도|한도·금리·업종\s*등\s*세부)[^.]*?(?:공고를\s*확인하세요|확인이\s*필요합니다|확인하세요)\.?\s*$/g, function (_, p1) {
                return p1 === '' ? '' : '.';
            })
            .replace(/\s*,\s*(?:신보|기보|중진공|소진공|관할\s*재단|개별)\s*공고\s*확인\)/g, ')')
            .replace(/\.{2,}$/, '.')
            .trim();
    }

    function shortDesc(s, maxLen) {
        var t = stripBoilerplate(String(s || '').replace(/\s+/g, ' ').trim());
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

    function todayStr() {
        var d = new Date();
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    function safeFilePart(s) {
        return String(s || '')
            .replace(/[\r\n\t\u0000-\u001f\\/:*?"<>|]+/g, ' ')
            .replace(/\s+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 24);
    }

    function loadStoredSelfCheck() {
        try {
            var rawRep = localStorage.getItem('rmSelfCheckReport');
            if (rawRep) {
                var r = JSON.parse(rawRep);
                if (r && typeof r === 'object' && (Array.isArray(r.items) || r.tally)) return r;
            }
        } catch (e) {}
        try {
            var raw = localStorage.getItem('rmSelfCheck');
            if (!raw) return null;
            var o = JSON.parse(raw);
            if (!o || !o.ans) return null;
            var items = [], yesCnt = 0;
            var naCnt = 0;
            for (var i = 1; i <= 10; i++) {
                if (o.ans[i] === 'x') { naCnt++; continue; }   // '해당 없음'은 항목에서 뺀다(2026-12-15)
                var val = o.ans[i] === 'y' ? 'y' : 'n';
                if (val === 'y') yesCnt++;
                items.push({ n: i, name: SC_NAMES[i], val: val });
            }
            return {
                v: '1',
                t: String(o.t || '').slice(0, 10),
                yesCount: yesCnt,
                total: 10 - naCnt,
                tally: naCnt ? ('‘예’ ' + yesCnt + ' / 해당 ' + (10 - naCnt) + '문항(해당 없음 ' + naCnt + ')') : ('‘예’ ' + yesCnt + ' / 전체 10문항'),
                no: Array.isArray(o.no) ? o.no.slice() : [],
                items: items
            };
        } catch (e) {
            return null;
        }
    }

    function loadStoredGuide() {
        try {
            var raw = localStorage.getItem('egLastReport');
            if (!raw) return null;
            var o = JSON.parse(raw);
            return (o && typeof o === 'object') ? o : null;
        } catch (e) {
            return null;
        }
    }

    // 다른 기기에서 계획번호로 열었을 때도 plan.a(익명 코드)로 수출 가이드 결과 원문 URL을 복원한다
    function buildGuideUrlFromAnswers(a) {
        if (!a || !a.q1) return GUIDE_FALLBACK;
        try {
            var qs = new URLSearchParams();
            qs.set('q1', a.q1);
            if (a.q1b) qs.set('q1b', a.q1b);
            if (a.q1r) qs.set('q1r', a.q1r);
            if ((a.q1b === 'nego' || a.q1b === 'order') && a.q1c) qs.set('q1c', a.q1c);
            var arrOf = function (v) { return Array.isArray(v) ? v : (v ? [v] : []); };
            if (arrOf(a.q2).length) qs.set('q2', arrOf(a.q2).join(','));
            if (a.q2reg) qs.set('q2reg', a.q2reg);
            if (arrOf(a.q2proc).length) qs.set('q2proc', arrOf(a.q2proc).join(','));
            if (arrOf(a.q3).length) qs.set('q3', arrOf(a.q3).join(','));
            if (arrOf(a.q4).length) qs.set('q4', arrOf(a.q4).join(','));
            if (arrOf(a.q5).length) qs.set('q5', arrOf(a.q5).join(','));
            if (arrOf(a.q6).length) qs.set('q6', arrOf(a.q6).join(','));
            if (arrOf(a.q7).length) qs.set('q7', arrOf(a.q7).join(','));
            if (Array.isArray(a.sc)) qs.set('sc', a.sc.length ? a.sc.join(',') : 'none');
            var s = qs.toString();
            return s ? (GUIDE_FALLBACK + '?' + s) : GUIDE_FALLBACK;
        } catch (e) {
            return GUIDE_FALLBACK;
        }
    }

    function resolveResultUrl(rep, planAnswers) {
        var u = safeUrl(rep && rep.resultUrl);
        if (u) return u;
        if (planAnswers && planAnswers.q1) return buildGuideUrlFromAnswers(planAnswers);
        return GUIDE_FALLBACK;
    }

    function inferProfile(rep) {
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
                line.split(' / ').forEach(function (pt) {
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
                line.split(' / ').forEach(function (sg) {
                    if (sg.indexOf('창업 연차') === 0) p.companyAttr = sg.replace(/^창업 연차[^:]*:\s*/, '');
                    else if (sg.indexOf('품목:') === 0) p.items = sg.replace(/^품목:\s*/, '');
                    else if (sg.indexOf('시장:') === 0) p.markets = sg.replace(/^시장:\s*/, '');
                });
            } else if (line.indexOf('어려운 점:') === 0) {
                p.issues = line.replace(/^어려운 점:\s*/, '');
            } else if (line.indexOf('결제 방식:') === 0) {
                p.payments = line.replace(/^결제 방식:\s*/, '').split(' / ')[0];
            }
        });
        return p;
    }

    function itemCat(it) {
        if (!it) return 'glb';
        if (it.cat) return it.cat;
        var u = String(it.url || '');
        if (/policy-finance\.html/i.test(u)) return 'fin';
        if (/trade-insurance\.html|ksure\.or\.kr/i.test(u)) return 'ins';
        if (/government-support\.html|biz-cert\.html|regional-agency\.html|exportvoucher\.com/i.test(u)) return 'gov';
        return 'glb';
    }

    function remainBucketOf(it) {
        var cat = itemCat(it);
        if (cat === 'fin') return 'fin';
        var u = String((it && it.url) || '');
        var t = String((it && it.title) || '');
        if (cat === 'ins' || /trade-claim\.html|esg-guide\.html|lawsearch|kcab\.or\.kr|fxinfo|환율|리스크|클레임|중재|법령|보험|회수/i.test(u + ' ' + t)) {
            return 'ins';
        }
        return 'sup';
    }

    function shortWhy(w) {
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
    var UNVERIFIED = [/60억\s*(?:→|->)\s*70억/, /한도\s*(?:확대\s*)?70억/, /TIPS\s*선투자[^.]{0,12}1억/, /선투자\s*완화\s*\(?\s*1억/];
    function needChk() {
        var t = Array.prototype.slice.call(arguments).join(' ');
        return UNVERIFIED.some(function (r) { return r.test(t); });
    }
    function chkHtml() { return needChk.apply(null, arguments) ? ' <span class="lsr-badge chk">공고 확인</span>' : ''; }
    function chkTxt() { return needChk.apply(null, arguments) ? ' [공고 확인]' : ''; }

    function tagTier(list, tier) {
        return (list || []).map(function (it) {
            if (!it || typeof it !== 'object') return it;
            var copy = {};
            Object.keys(it).forEach(function (k) { copy[k] = it[k]; });
            copy._tier = tier;
            return copy;
        });
    }

    function classifyGuide(rep) {
        var out = {
            topCount: 0, progsCount: 0, extraCount: 0, coreTotal: 0, mainTotal: 0, extraUnique: 0, totalUnique: 0,
            strategy: [], finance: [], support: [], insurance: [], checkpoints: [],
            remaining: { fin: [], sup: [], ins: [], total: 0 },
            hasEuEsg: false, esgUrl: ''
        };
        if (!rep) return out;
        var topList = tagTier(rep.top || [], 'core');
        var coreList = tagTier((rep.progs && rep.progs.core) || [], 'core');
        var subList = tagTier((rep.progs && rep.progs.sub) || [], 'sub');
        var refList = tagTier((rep.progs && rep.progs.ref) || [], 'ref');
        var moreList = tagTier(rep.more || [], 'ref');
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
            var cat = itemCat(it);
            var t = String(it.title || '');
            var u = String(it.url || '');
            if (cat === 'fin' || cat === 'ins') return false;
            if (/글로벌 쇼핑몰 판매지원|해외 온라인 플랫폼 판로지원|서울경제진흥원|SBA|경제진흥원|기업진흥원|경제통상진흥원|일자리경제진흥원|투자경제진흥원|테크노파크/i.test(t)) return false;
            if (/export-roadmap\.html|smb-export|c-amazon|c-perf|k-domestic|voucher|b-search|c-flow/i.test(u)) return true;
            return cat === 'glb';
        }

        topList.forEach(function (it) {
            if (out.strategy.length >= 5) return;
            if (isStrategyTop(it) && mark(it)) out.strategy.push(it);
        });
        if (!out.strategy.length && topList.length) {
            topList.slice(0, 4).forEach(function (it) {
                if (itemCat(it) !== 'fin' && itemCat(it) !== 'ins' && mark(it)) out.strategy.push(it);
            });
        }

        var allPool = topList.concat(coreList).concat(subList);
        allPool.forEach(function (it) {
            if (out.finance.length >= 5) return;
            if (itemCat(it) === 'fin' && mark(it)) out.finance.push(it);
        });

        allPool.forEach(function (it) {
            if (out.insurance.length >= 4) return;
            if (itemCat(it) === 'ins' && mark(it)) out.insurance.push(it);
        });

        allPool.concat(refList).forEach(function (it) {
            if (!out.hasEuEsg && /esg-guide\.html/i.test(String(it.url || ''))) {
                out.hasEuEsg = true;
                out.esgUrl = safeUrl(it.url);
            }
        });

        topList.concat(coreList).concat(subList).forEach(function (it) {
            if (out.support.length >= 5) return;
            var cat = itemCat(it);
            var u = String(it.url || '');
            if (cat === 'fin' || cat === 'ins') return;
            if (/esg-guide\.html/i.test(u)) return;
            if (mark(it)) out.support.push(it);
        });

        // 본문 핵심 선별에 포함되지 않은 나머지 추천 항목(제목 + 링크) 분야별 수집
        var mainRestPool = topList.concat(coreList).concat(subList).concat(refList).concat(moreList);
        var mainRemCnt = 0;
        mainRestPool.forEach(function (it) {
            if (!it || !it.title) return;
            if (!mark(it)) return;
            var b = remainBucketOf(it);
            out.remaining[b].push({ title: it.title, url: safeUrl(it.url) });
            mainRemCnt++;
        });
        var extraRemCnt = 0;
        extraItems.forEach(function (it) {
            if (!it || !it.title) return;
            if (!mark(it)) return;
            var b = remainBucketOf(it);
            out.remaining[b].push({ title: it.title, url: safeUrl(it.url) });
            extraRemCnt++;
        });
        out.remaining.total = out.remaining.fin.length + out.remaining.sup.length + out.remaining.ins.length;
        out.coreTotal = out.strategy.length + out.finance.length + out.support.length + out.insurance.length;
        out.mainTotal = out.coreTotal + mainRemCnt;
        out.extraUnique = extraRemCnt;
        out.totalUnique = out.coreTotal + out.remaining.total;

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
                out.checkpoints.push({ label: pr.label || '실무 체크', text: pr.text, url: pr.insure ? safeUrl(pr.insure.url) : '' });
            });
        }
        return out;
    }

    function normalizePlanWindows(pl) {
        var labels = ['30일 이내', '31~60일', '61~90일', '91일 이상'];
        var subs = ['권장 출발선 · 디폴트', '권장 출발선 · 디폴트', '권장 출발선 · 디폴트', '중장기·후속 과제 수동 이동 영역'];
        var byIdx = [];
        for (var i = 0; i < 4; i++) {
            byIdx.push({ w: i, label: labels[i], sub: subs[i], done: 0, total: 0, tasks: [] });
        }
        var raw = (pl && pl.windows) || [];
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

    function buildSelfCheckSummary(sc) {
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
            var noNames = noItems.map(function (it) { return it.name; }).slice(0, 5).join(', ') +
                (noItems.length > 5 ? ' 외 ' + (noItems.length - 5) + '건' : '');
            return '준비됨 ' + yesItems.length + '개 / 보완 필요 ' + noItems.length + '개(' + noNames + ')로, 미준비 항목부터 순차 보완하시면 안전합니다.';
        }
        return sc.tally ? (sc.tally + ' (점수·등급 없는 간편 역량 점검)') : '';
    }

    function buildOpinion(sc, rep, pl, prof) {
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
        } else if (stageCode === 's0' || !prof.exportPerf) {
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
            stateDesc = '기존 수출 경험(' + prof.exportPerf + ')을 바탕으로 거래 확대와 리스크 관리 고도화를 함께 추진할 단계입니다.';
        }

        var finInsPart = isCredit ? '맞춤 정책자금·보증 및 단기수출보험/신용조사 세팅' : '맞춤 정책자금·보증 및 결제·환리스크 안전망 세팅';
        var chanPart = (hasB2c && hasB2b) ? '영문 자료 등록 및 바이어 발굴·해외 온라인 채널 실행'
            : hasB2c ? '영문 상품 콘텐츠 준비 및 해외 온라인 쇼핑몰 입점·물류 실행'
            : '영문 제품 자료 등록 및 타깃 바이어 발굴·제안 실행';

        var flow = '';
        if (rep && rep.urgent) {
            flow = '우선 ① 연체·미수금 채권 보전 및 무역보험·법률 사후 대응 → ② 기존 계약·결제 조건 재점검 → ③ 향후 거래 전 국외기업 신용조사·단기수출보험 체계화 순서로 대응하시기 바랍니다.';
        } else if (stageCode === 's0' && (dealCode === 'nego' || dealCode === 'order')) {
            flow = '초기 계약 건은 ① 바이어 실재 검증 및 HS코드·필수 인증·수출 견적(EXW·FOB·CIF) 확정 → ② ' + finInsPart + ' → ③ 계약 이행·선적 서류 점검 및 대금 회수 관리의 흐름으로 챙기시면 안전합니다.';
        } else if (stageCode === 's0' || !prof.exportPerf) {
            flow = '초기에는 챙길 항목이 많아 보여도 ① 1차 타깃 국가·채널 압축 및 제품/HS코드·해외인증 확인 → ② ' + finInsPart + ' → ③ ' + chanPart + '의 흐름으로 우선순위를 두면 무리 없이 준비할 수 있습니다.';
        } else {
            flow = '① 기존 거래의 인증·결제·환리스크 점검 → ② 수출바우처·정책금융·우대보증을 활용한 자금·마케팅 효율화 → ③ ' + chanPart + '의 순서로 확장하시면 효과적입니다.';
        }

        var tipBits = [];
        if (pl) {
            tipBits.push('제시된 30/60/90일 배치는 강제 정답이 아닌 ‘권장 출발선’입니다. 기업 준비 속도·인증 기간·현장 상황에 맞춰 90일 실행계획 화면에서 항목별 일정을 자유롭게 조정하시고, 전시회·추가 채널 확장·차기 지원사업·사후 반복 운영처럼 90일 이후로 가져갈 과제는 ‘91일 이상’으로 옮겨 실행 부담을 조절해 보시기 바랍니다.');
        }
        tipBits.push('본문은 핵심 항목을 우선 선별했으므로, ‘수출 가이드 결과 원문 링크’와 보고서 하단 ‘부록(나머지 추천 항목 제목·링크)’에서 관심 있는 제도의 상세 요건과 최신 공고를 함께 확인하시는 것을 권장합니다.');
        tipBits.push('세부 자금 구조·지원사업 매칭·거래 조건 점검은 1:1 상담에서 함께 구체화해 드리겠습니다.');

        return {
            summary: lead + stateDesc + ' ' + flow,
            tip: tipBits.join(' '),
            consultantMemo: (pl && pl.cm) ? String(pl.cm).trim() : ''
        };
    }

    function reportStyles() {
        return [
            '.lsr-wrap{font-family:"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#1e293b;font-size:12.5px;line-height:1.58;background:#ffffff;word-break:keep-all;overflow-wrap:break-word;}',
            '.lsr-hdr{display:block;background:#102d3e;color:#ffffff;padding:18px 22px 15px;border-bottom:4px solid #d8b45c;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-kicker{font-size:10px;letter-spacing:0.09em;text-transform:uppercase;color:#e8cf86;font-weight:700;margin:0 0 4px;}',
            '.lsr-hdr h1{margin:0 0 9px;font-size:18.5px;font-weight:700;letter-spacing:-0.02em;line-height:1.3;color:#ffffff;}',
            '.lsr-meta{border-top:1px solid rgba(255,255,255,0.22);padding-top:8px;font-size:11.3px;color:#e2e8f0;display:flex;flex-wrap:wrap;gap:4px 16px;}',
            '.lsr-meta strong{color:#ffffff;font-weight:600;}',
            '.lsr-body{padding:18px 22px 22px;}',
            '.lsr-kpi-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px;break-inside:avoid;page-break-inside:avoid;}',
            '.lsr-kpi{border:1px solid #cbd5e1;border-top:3px solid #155b60;border-radius:6px;padding:9px 11px;background:#f8fafc;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-kpi-l{font-size:10.5px;color:#64748b;font-weight:600;margin-bottom:3px;letter-spacing:-0.01em;}',
            '.lsr-kpi-v{font-size:12.5px;color:#102d3e;font-weight:700;line-height:1.35;margin-bottom:3px;}',
            '.lsr-kpi-s{font-size:10.5px;color:#475569;line-height:1.45;}',
            '.lsr-kpi-line{display:block;margin-top:1px;}',
            '.lsr-sec{font-size:14.5px;font-weight:700;color:#102d3e;border-bottom:2px solid #155b60;padding-bottom:5px;margin:18px 0 10px;break-after:avoid;page-break-after:avoid;display:flex;align-items:center;gap:7px;}',
            '.lsr-sec-num{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:4px;background:#102d3e;color:#ffffff;font-size:11.5px;font-weight:700;flex-shrink:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-sec-num.is-app{background:#155b60;font-size:10.5px;}',
            '.lsr-sub{font-size:12.5px;font-weight:700;color:#155b60;margin:12px 0 6px;break-after:avoid;page-break-after:avoid;}',
            '.lsr-tbl{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:12px;table-layout:fixed;}',
            '.lsr-tbl tr{break-inside:avoid;page-break-inside:avoid;}',
            '.lsr-tbl th{background:#f1f5f9;color:#102d3e;text-align:left;padding:7px 9px;border:1px solid #cbd5e1;width:20%;font-weight:700;vertical-align:top;word-break:keep-all;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-tbl td{padding:7px 11px;border:1px solid #cbd5e1;color:#334155;vertical-align:top;word-break:keep-all;overflow-wrap:break-word;}',
            '.lsr-box{border:1px solid #cbd5e1;background:#f8fafc;border-radius:5px;padding:10px 13px;margin-bottom:10px;font-size:12px;break-inside:avoid;page-break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-box.teal{background:#eef6f5;border-color:#b7d7d4;border-left:4px solid #155b60;}',
            '.lsr-box.gold{background:#fffaf0;border-color:#e6d19a;border-left:4px solid #d8b45c;}',
            '.lsr-box.urgent{background:#fdecec;border-color:#e5a9a9;border-left:4px solid #c0392b;color:#7f1d1d;}',
            '.lsr-sc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px;margin-top:8px;}',
            '.lsr-sc-chip{display:flex;align-items:center;justify-content:space-between;gap:6px;background:#ffffff;border:1px solid #e2e8f0;border-radius:4px;padding:4px 8px;font-size:11.5px;}',
            '.lsr-st-yes{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:999px;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-st-no{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:999px;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-card{border:1px solid #e2e8f0;border-left:3px solid #d8b45c;border-radius:4px;padding:8px 11px;margin-bottom:6px;break-inside:avoid;page-break-inside:avoid;background:#ffffff;}',
            '.lsr-card-t{font-weight:700;color:#102d3e;margin-bottom:3px;font-size:12.5px;}',
            '.lsr-card-d{color:#475569;font-size:11.5px;line-height:1.52;}',
            '.lsr-badge{display:inline-block;background:#102d3e;color:#ffffff;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;margin-right:4px;vertical-align:middle;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-badge.urgent{background:#c0392b;}',
            '.lsr-badge.ok{background:#17665e;}',
            '.lsr-badge.sub{background:#64748b;}',
            '.lsr-badge.chk{background:#b08425;margin-left:4px;margin-right:0;}',
            '.lsr-fit{display:inline-block;font-size:9.8px;font-weight:700;padding:0 5px;border-radius:3px;margin-right:4px;vertical-align:middle;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-fit.high{background:#e4f0eb;color:#155b60;border:1px solid #b7d7d4;}',
            '.lsr-fit.sub{background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;}',
            '.lsr-why{display:inline-block;font-size:10.3px;color:#155b60;background:#f0f7f6;border:1px solid #d1e7e4;border-radius:3px;padding:0 5px;margin-left:4px;vertical-align:middle;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-op-blk{margin-bottom:10px;}',
            '.lsr-op-blk:last-child{margin-bottom:0;}',
            '.lsr-op-blk.is-expert{margin-top:10px;padding-top:9px;border-top:1px dashed #d8b45c;}',
            '.lsr-op-hdr{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;font-weight:700;color:#102d3e;}',
            '.lsr-op-tag{display:inline-block;font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-op-tag.sys{background:#e2e8f0;color:#334155;}',
            '.lsr-op-tag.done{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;}',
            '.lsr-op-tag.wait{background:#fef3c7;color:#92400e;border:1px solid #fcd34d;}',
            '.lsr-bucket{border:1px solid #cbd5e1;border-radius:5px;margin-bottom:9px;overflow:hidden;}',
            '.lsr-bucket-hdr{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;padding:6px 11px;background:#f1f5f9;border-bottom:1px solid #cbd5e1;font-weight:700;font-size:12px;color:#102d3e;break-after:avoid;page-break-after:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-bucket-hdr.later{background:#f8fafc;color:#475569;}',
            '.lsr-bucket-cnt{display:inline-block;background:#e4f0eb;color:#155b60;border:1px solid #b7d7d4;border-radius:999px;padding:0 7px;font-size:11px;font-weight:700;white-space:nowrap;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-bucket-sub{font-weight:400;color:#64748b;font-size:11px;}',
            '.lsr-tasks{list-style:none;margin:0;padding:4px 11px;}',
            '.lsr-tasks li{padding:5px 0;border-bottom:1px dashed #e2e8f0;font-size:12px;break-inside:avoid;page-break-inside:avoid;}',
            '.lsr-tasks li:last-child{border-bottom:none;}',
            '.lsr-task-cal{color:#8a6a1c;font-size:11px;margin-left:18px;margin-top:2px;}',
            '.lsr-task-empty{color:#64748b;font-style:italic;}',
            '.lsr-task-memo{color:#155b60;font-size:11px;margin-left:18px;margin-top:2px;}',
            '.lsr-line{margin:0 0 6px;padding-left:11px;text-indent:-11px;line-height:1.54;}',
            '.lsr-line:last-child{margin-bottom:0;}',
            '.lsr-rem-group{border:1px solid #cbd5e1;border-radius:5px;margin-bottom:10px;background:#ffffff;}',
            '.lsr-rem-hdr{display:flex;align-items:center;justify-content:space-between;padding:6px 11px;background:#f1f5f9;border-bottom:1px solid #cbd5e1;font-weight:700;font-size:12px;color:#102d3e;break-after:avoid;page-break-after:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact;}',
            '.lsr-rem-cnt{font-size:11px;font-weight:600;color:#155b60;}',
            '.lsr-rem-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px;margin:0;padding:4px 12px 6px;list-style:none;}',
            '.lsr-rem-list li{display:flex;align-items:flex-start;gap:5px;padding:4px 0;border-bottom:1px dotted #e2e8f0;font-size:11.3px;line-height:1.45;break-inside:avoid;page-break-inside:avoid;}',
            '.lsr-rem-dot{color:#155b60;font-weight:700;flex-shrink:0;line-height:1.45;}',
            '.lsr-wrap a{color:#102d3e;text-decoration:none;font-weight:700;}',
            '.lsr-wrap a:hover{text-decoration:underline;color:#155b60;}',
            '.lsr-wrap a.lsr-rem-link{color:#155b60;text-decoration:underline;text-decoration-color:rgba(21,91,96,0.38);text-underline-offset:2px;font-weight:600;}',
            '.lsr-wrap a.lsr-rem-link:hover{color:#102d3e;text-decoration-color:#102d3e;}',
            '.lsr-wrap a.lsr-cta{color:#155b60;text-decoration:underline;font-weight:700;}',
            '.lsr-url-hint{font-size:10.5px;color:#64748b;margin-top:4px;}',
            '.lsr-steps{margin:6px 0 0;padding-left:18px;}',
            '.lsr-steps li{margin-bottom:4px;}',
            '.lsr-foot{display:block;margin-top:16px;padding-top:10px;border-top:1px solid #cbd5e1;font-size:10.8px;color:#64748b;line-height:1.5;break-inside:avoid;page-break-inside:avoid;}',
            '@media (max-width:640px){.lsr-kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.lsr-sc-grid,.lsr-rem-list{grid-template-columns:1fr;}.lsr-body{padding:14px 14px 18px;}.lsr-hdr{padding:16px 14px;}.lsr-tbl th{width:28%;}}'
        ].join('');
    }

    function resolveCtx(opts) {
        opts = opts || {};
        var pl = opts.pl || null;
        var rep = opts.rep !== undefined ? opts.rep : (pl ? loadStoredGuide() : null);
        var sc = opts.sc !== undefined ? opts.sc : loadStoredSelfCheck();
        var clientName = String(opts.clientName || (pl && pl.alias) || '').trim();
        var clientContact = String(opts.clientContact || '').trim();
        var clientMemo = String(opts.clientMemo || '').trim();
        var resUrl = resolveResultUrl(rep, opts.planAnswers);
        var planUrl = safeUrl(pl && pl.planUrl) || PLAN_URL;
        return {
            rep: rep,
            sc: sc,
            pl: pl,
            clientName: clientName,
            clientContact: clientContact,
            clientMemo: clientMemo,
            prof: inferProfile(rep),
            cls: classifyGuide(rep),
            resUrl: resUrl,
            planUrl: planUrl,
            dateStr: (rep && rep.date) || (pl && pl.start) || todayStr()
        };
    }

    function docTitleOf(ctx) {
        var name = ctx.clientName;
        if (ctx.pl && ctx.rep) return (name ? name + ' ' : '') + '수출 가이드 및 90일 실행계획 보고서';
        if (ctx.pl) return (name ? name + ' ' : '') + '90일 수출 실행계획 보고서';
        if (ctx.sc) return (name ? name + ' ' : '') + '수출 역량 진단 및 맞춤 수출 가이드 보고서';
        return (name ? name + ' ' : '') + '초보수출기업 맞춤 수출 가이드 보고서';
    }

    function buildBodyHtml(opts) {
        var ctx = resolveCtx(opts);
        var rep = ctx.rep, sc = ctx.sc, pl = ctx.pl, prof = ctx.prof, cls = ctx.cls;
        if (!rep && !pl) return '';
        var opinion = buildOpinion(sc, rep, pl, prof);
        var secIdx = 0;
        function nextSec() { secIdx++; return String(secIdx); }

        function linkHtml(title, url, clsName) {
            var u = safeUrl(url);
            if (!u) return '<strong>' + esc(title) + '</strong>';
            var ca = clsName ? (' class="' + esc(clsName) + '"') : '';
            return '<a' + ca + ' href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + '</a>';
        }
        function badgeHtml(b) {
            if (!b) return '';
            var c = b === '지금 필수' ? 'lsr-badge urgent' : 'lsr-badge';
            return '<span class="' + c + '">' + esc(b) + '</span>';
        }
        function fitTagHtml(it) {
            var tier = it && it._tier;
            var fit = tier === 'sub'
                ? '<span class="lsr-fit sub">추가 검토</span>'
                : '<span class="lsr-fit high">우선 추천</span>';
            var w = shortWhy(it && it.why);
            var whySpan = w ? ' <span class="lsr-why">근거: ' + esc(w) + '</span>' : '';
            return { fit: fit, why: whySpan };
        }
        function kpiSubHtml(lines) {
            return lines.filter(Boolean).map(function (ln) {
                return '<span class="lsr-kpi-line">' + esc(keepUnits(ln)) + '</span>';
            }).join('');
        }

        var h = [];
        h.push('<div class="lsr-wrap">');

        // Executive Header (div 사용하여 @media print 의 header 숨김 규칙에 영향받지 않도록 함)
        h.push('<div class="lsr-hdr">');
        h.push('<div class="lsr-kicker">LITTLESTAR · HAPPY OH CONSULTING EXECUTIVE BRIEF</div>');
        h.push('<h1>' + esc(docTitleOf(ctx)) + '</h1>');
        h.push('<div class="lsr-meta">');
        if (ctx.clientName) {
            var nameLbl = (pl && !opts.clientName) ? '계획명:' : '상호명:';
            h.push('<span><strong>' + nameLbl + '</strong> ' + esc(ctx.clientName) + (ctx.clientContact ? ' (담당자: ' + esc(ctx.clientContact) + ')' : '') + '</span>');
        }
        h.push('<span><strong>진단일:</strong> ' + esc(ctx.dateStr) + '</span>');
        if (rep && rep.id) h.push('<span><strong>가이드 접수번호:</strong> ' + esc(rep.id) + '</span>');
        if (pl && pl.no) h.push('<span><strong>계획번호:</strong> ' + esc(pl.no) + '</span>');
        h.push('<span><strong>작성:</strong> 리틀스타 · 오주현 경영지도사 / Happy Oh Consulting</span>');
        h.push('</div></div>');

        h.push('<div class="lsr-body">');

        // Executive KPI Strip (줄바꿈·단위 붙임 및 추천 건수 합계 통일)
        var kpiStage = prof.exportPerf ? ('수출실적 ' + prof.exportPerf) : (pl ? '90일 실행계획' : '수출 가이드 진단');
        var kpiStageLines = [];
        if (prof.dealState) kpiStageLines.push(prof.dealState);
        if (prof.revenue) kpiStageLines.push('연매출 ' + prof.revenue);
        if (!kpiStageLines.length) kpiStageLines.push('맞춤 단계별 분석');

        var kpiSc = sc ? (sc.tally || '완료') : '미진행';
        var kpiScLines = [sc ? ((sc.items && sc.items.filter(function (x) { return x.val !== 'y'; }).length === 0) ? '기초 준비 완료' : '기초 보완 항목 확인') : '1단계 체크리스트 권장'];

        var kpiRec = rep ? ('핵심 ' + cls.coreTotal + '건 선별') : '원문 링크 연동';
        var kpiRecLines = rep
            ? [
                '맞춤 추천 ' + cls.mainTotal + '건' + (cls.extraUnique ? (' + 관련 포털 ' + cls.extraUnique + '곳') : ' (중복 제외)'),
                '본문 ' + cls.coreTotal + '건' + (cls.remaining.total ? (' · 부록 ' + cls.remaining.total + '건') : '')
            ]
            : ['수출 가이드 결과 바로가기'];

        var kpi4Label = pl ? '90일 실행계획' : '타깃 시장 · 결제';
        var kpi4Val = pl ? ('진행률 ' + (pl.pct || 0) + '% (' + (pl.done || 0) + '/' + (pl.total || 0) + ')') : shortDesc(prof.markets || '목표 시장 검토 중', 24);
        var kpi4Lines = pl
            ? ['시작일 ' + (pl.start || ctx.dateStr), pl.dayText || '']
            : [shortDesc(prof.payments || prof.channels || '채널·결제 조건 점검', 28)];

        h.push('<div class="lsr-kpi-grid">');
        h.push('<div class="lsr-kpi"><div class="lsr-kpi-l">수출 단계 · 규모</div><div class="lsr-kpi-v">' + esc(keepUnits(kpiStage)) + '</div><div class="lsr-kpi-s">' + kpiSubHtml(kpiStageLines) + '</div></div>');
        h.push('<div class="lsr-kpi"><div class="lsr-kpi-l">1단계 역량 셀프체크</div><div class="lsr-kpi-v">' + esc(keepUnits(kpiSc)) + '</div><div class="lsr-kpi-s">' + kpiSubHtml(kpiScLines) + '</div></div>');
        h.push('<div class="lsr-kpi"><div class="lsr-kpi-l">맞춤 지원 추천</div><div class="lsr-kpi-v">' + esc(keepUnits(kpiRec)) + '</div><div class="lsr-kpi-s">' + kpiSubHtml(kpiRecLines) + '</div></div>');
        h.push('<div class="lsr-kpi"><div class="lsr-kpi-l">' + esc(kpi4Label) + '</div><div class="lsr-kpi-v">' + esc(keepUnits(kpi4Val)) + '</div><div class="lsr-kpi-s">' + kpiSubHtml(kpi4Lines) + '</div></div>');
        h.push('</div>');

        // 긴급 안내(연체·미수금 등)는 초반 상단에 부각 배치 (중복 접두사 제거)
        if (rep && rep.urgent && rep.urgentMsg) {
            var urgClean = cleanUrgentMsg(rep.urgentMsg);
            h.push('<div class="lsr-box urgent"><strong>[긴급 안내 — 연체·미수금 사후 대응 최우선]</strong> ' + esc(urgClean) +
                ' <a class="lsr-cta" style="color:#991b1b;" href="' + esc(CONTACT_URL) + '" target="_blank" rel="noopener noreferrer">긴급 1:1 상담 신청 →</a></div>');
        }

        // SECTION 1: 셀프체크 및 수출 가이드 요약
        h.push('<h2 class="lsr-sec"><span class="lsr-sec-num">' + nextSec() + '</span>셀프체크 및 수출 가이드 요약</h2>');
        h.push('<h3 class="lsr-sub">1-1. 기업 현황 및 주요 애로사항 요약</h3>');
        if (rep && (prof.exportPerf || prof.companyAttr || prof.items || prof.issues)) {
            h.push('<table class="lsr-tbl">');
            var perfBits = [];
            if (prof.exportPerf) perfBits.push('수출실적 ' + prof.exportPerf);
            if (prof.dealState) perfBits.push('진행 거래 ' + prof.dealState);
            if (prof.dealAmount) perfBits.push('계약금액 ' + prof.dealAmount);
            if (prof.revenue) perfBits.push('연매출 ' + prof.revenue);
            if (perfBits.length) h.push('<tr><th>실적 및 진행 상태</th><td>' + esc(keepUnits(perfBits.join(' / '))) + '</td></tr>');

            var attrBits = [];
            if (prof.region) attrBits.push(prof.region + ' 소재');
            if (prof.companyAttr) attrBits.push(prof.companyAttr.replace(/,\s*/g, ' · '));
            if (attrBits.length) h.push('<tr><th>기업 속성·소재지</th><td>' + esc(attrBits.join(' · ')) + '</td></tr>');

            var bizBits = [];
            if (prof.items) bizBits.push(prof.items);
            if (prof.markets) bizBits.push(prof.markets);
            if (prof.channels) bizBits.push(prof.channels);
            if (prof.payments) bizBits.push(prof.payments);
            if (bizBits.length) h.push('<tr><th>품목·시장·채널·결제</th><td>' + esc(bizBits.join(' / ')) + '</td></tr>');

            if (prof.issues) h.push('<tr><th>주요 어려움</th><td>' + esc(prof.issues + (prof.issueEtc ? ' (기타: ' + prof.issueEtc + ')' : '')) + '</td></tr>');
            h.push('</table>');
        } else if (pl && pl.basis) {
            h.push('<div class="lsr-box">' + esc(pl.basis) + '</div>');
        }

        h.push('<h3 class="lsr-sub">1-2. 1단계 수출 역량 셀프체크 결과</h3>');
        if (sc) {
            h.push('<div class="lsr-box teal">');
            h.push('<div><strong>진단 결과: ' + esc(sc.tally || '완료') + '</strong> <span style="color:#475569;font-size:11px;">(' + (sc.t ? '체크일 ' + esc(sc.t) + ' · ' : '') + '점수·등급 없는 간편 역량 점검)</span></div>');
            var scSum = buildSelfCheckSummary(sc);
            if (scSum) h.push('<div style="margin-top:3px;">' + esc(scSum) + '</div>');
            if ((sc.items || []).length) {
                h.push('<div class="lsr-sc-grid">');
                sc.items.forEach(function (it) {
                    var yes = it.val === 'y';
                    h.push('<div class="lsr-sc-chip"><span>' + esc(it.n + '. ' + (it.name || '')) + '</span><span class="' + (yes ? 'lsr-st-yes' : 'lsr-st-no') + '">' + (yes ? '예' : '아직') + '</span></div>');
                });
                h.push('</div>');
            }
            h.push('</div>');
        } else {
            h.push('<div class="lsr-box">1단계 수출 역량 셀프체크(10문항 · 점수·등급 없는 간편 역량 점검) 기록이 아직 없습니다. <a class="lsr-cta" href="' + esc(ROADMAP_SC_URL) + '" target="_blank" rel="noopener noreferrer">1분 간편 셀프체크 바로가기 →</a> 에서 현재 준비 상태를 함께 점검해 보실 수 있습니다.</div>');
        }

        // SECTION 2: 수출 가이드 결과 (요약 정리)
        if (rep) {
            h.push('<h2 class="lsr-sec"><span class="lsr-sec-num">' + nextSec() + '</span>수출 가이드 결과 (요약 정리)</h2>');
            var coreBreak = [
                cls.strategy.length ? ('전략·로드맵 ' + cls.strategy.length) : '',
                cls.finance.length ? ('정책금융 ' + cls.finance.length) : '',
                cls.support.length ? ('지원사업 ' + cls.support.length) : '',
                cls.insurance.length ? ('무역보험 ' + cls.insurance.length) : ''
            ].filter(Boolean).join(' · ');
            h.push('<div class="lsr-box">맞춤 추천 <strong>' + cls.mainTotal + '건</strong>' +
                (cls.extraUnique ? ' (관련 기관·포털 ' + cls.extraUnique + '곳 포함 총 ' + cls.totalUnique + '건, 중복 제외)' : ' (중복 제외)') +
                ' 중 우선 검토할 핵심 <strong>' + cls.coreTotal + '건</strong>' +
                (coreBreak ? ' (' + coreBreak + ')' : '') + '을 본문에 선별 정리했습니다. 각 항목 제목을 클릭하시면 상세 페이지로 이동하며, 나머지 <strong>' + cls.remaining.total + '건</strong>은 보고서 하단 <strong>부록</strong>에서도 분야별로 한눈에 보실 수 있습니다. <span style="color:#64748b;">(지원 대상·한도·비율·모집 일정·법령은 각 기관 최신 공고 기준 확인 필요)</span></div>');

            if (rep.dealFund && (rep.dealFund.rows || []).length) {
                h.push('<div class="lsr-box gold"><strong>[수출계약 보유 기업 우선 자금 경로]</strong>');
                rep.dealFund.rows.slice(0, 4).forEach(function (r) {
                    h.push('<div class="lsr-line">• ' + esc(r.org) + ' <span class="lsr-badge">' + esc(r.status) + '</span> ' + linkHtml(r.product, r.url) + '</div>');
                });
                h.push('</div>');
            }

            if (cls.strategy.length) {
                h.push('<h3 class="lsr-sub">2-1. 지금 먼저 볼 전략·로드맵·채널 안내</h3>');
                cls.strategy.forEach(function (it) {
                    var wStr = shortWhy(it.why);
                    h.push('<div class="lsr-card"><div class="lsr-card-t">' + badgeHtml(it.badge) + linkHtml(it.title, it.url) + (wStr ? ' <span class="lsr-why">근거: ' + esc(wStr) + '</span>' : '') + '</div>');
                    if (it.desc) h.push('<div class="lsr-card-d">' + esc(shortDesc(it.desc, 190)) + chkHtml(it.title, it.why, it.desc) + '</div>');
                    h.push('</div>');
                });
            }

            if (cls.finance.length || cls.support.length) {
                h.push('<h3 class="lsr-sub">2-2. 맞춤 정책금융·보증 및 지원사업 (핵심 선별)</h3>');
                h.push('<table class="lsr-tbl">');
                if (cls.finance.length) {
                    h.push('<tr><th>정책자금·보증</th><td>');
                    cls.finance.forEach(function (it) {
                        var fw = fitTagHtml(it);
                        h.push('<div class="lsr-line">• ' + fw.fit + linkHtml(it.title, it.url) + fw.why + (it.desc ? ' — <span style="color:#475569;">' + esc(shortDesc(it.desc, 145)) + '</span>' : '') + chkHtml(it.title, it.why, it.desc) + '</div>');
                    });
                    h.push('</td></tr>');
                }
                if (cls.support.length) {
                    h.push('<tr><th>판로·마케팅·특화 지원사업</th><td>');
                    cls.support.forEach(function (it) {
                        var fw = fitTagHtml(it);
                        h.push('<div class="lsr-line">• ' + fw.fit + linkHtml(it.title, it.url) + fw.why + (it.desc ? ' — <span style="color:#475569;">' + esc(shortDesc(it.desc, 145)) + '</span>' : '') + chkHtml(it.title, it.why, it.desc) + '</div>');
                    });
                    h.push('</td></tr>');
                }
                h.push('</table>');
            }

            if (rep.localBenefit && (rep.localBenefit.items || []).length) {
                h.push('<div class="lsr-box teal"><strong>[' + esc(rep.localBenefit.title || '비수도권 지역우대 혜택') + ']</strong>');
                rep.localBenefit.items.slice(0, 4).forEach(function (it) {
                    h.push('<div class="lsr-line">• ' + linkHtml(it.name, it.url) + chkHtml(it.name, it.desc) + '</div>');
                });
                h.push('</div>');
            }

            if (cls.insurance.length || cls.checkpoints.length) {
                h.push('<h3 class="lsr-sub">2-3. 외상거래·리스크 방어 및 품목 체크포인트</h3>');
                h.push('<table class="lsr-tbl">');
                if (cls.insurance.length) {
                    h.push('<tr><th>무역보험·신용조사</th><td>');
                    cls.insurance.forEach(function (it) {
                        var fw = fitTagHtml(it);
                        h.push('<div class="lsr-line">• ' + fw.fit + linkHtml(it.title, it.url) + fw.why + (it.desc ? ' — <span style="color:#475569;">' + esc(shortDesc(it.desc, 145)) + '</span>' : '') + chkHtml(it.title, it.why, it.desc) + '</div>');
                    });
                    h.push('</td></tr>');
                }
                if (cls.checkpoints.length) {
                    h.push('<tr><th>품목·시장 체크</th><td>');
                    cls.checkpoints.forEach(function (cp) {
                        h.push('<div class="lsr-line">• <strong>[' + esc(cp.label) + ']</strong> ' + esc(cp.text) + (cp.url ? ' (' + linkHtml('안내 바로가기', cp.url, 'lsr-cta') + ')' : '') + '</div>');
                    });
                    h.push('</td></tr>');
                }
                h.push('</table>');
            }

            h.push('<div class="lsr-box gold"><strong>리틀스타에서 전체 추천 사업 직접 둘러보기:</strong> ' +
                '<a class="lsr-cta" href="' + esc(ctx.resUrl) + '" target="_blank" rel="noopener noreferrer">내 맞춤 수출 가이드 전체 결과 원문 열기 →</a>' +
                '<div class="lsr-url-hint">littlestar.co.kr/export-guide.html · 클릭 시 입력하신 조건 그대로 맞춤 추천 ' + cls.mainTotal + '건' + (cls.extraUnique ? ' 및 관련 기관·포털 ' + cls.extraUnique + '곳' : '') + '이 열립니다.' +
                (cls.remaining.total ? ' 본문 핵심 ' + cls.coreTotal + '건 외 나머지 ' + cls.remaining.total + '건의 제목·링크는 보고서 하단 부록에서도 바로 확인하실 수 있습니다.' : '') + '</div></div>');
        } else if (ctx.resUrl !== GUIDE_FALLBACK) {
            h.push('<h2 class="lsr-sec"><span class="lsr-sec-num">' + nextSec() + '</span>수출 가이드 결과 원문</h2>');
            h.push('<div class="lsr-box gold"><strong>리틀스타에서 맞춤 추천 사업 직접 둘러보기:</strong> ' +
                '<a class="lsr-cta" href="' + esc(ctx.resUrl) + '" target="_blank" rel="noopener noreferrer">내 맞춤 수출 가이드 전체 결과 원문 열기 →</a>' +
                '<div class="lsr-url-hint">littlestar.co.kr/export-guide.html · 클릭 시 이 계획의 근거가 된 맞춤 추천 사업과 상세 페이지가 바로 열립니다.</div></div>');
        }

        // SECTION 3 (when pl present): 90일 실행 계획
        if (pl) {
            h.push('<h2 class="lsr-sec"><span class="lsr-sec-num">' + nextSec() + '</span>90일 실행 계획' + (pl.alias ? ' — ' + esc(pl.alias) : '') + '</h2>');
            var plMeta = [];
            if (pl.start) plMeta.push('시작일 ' + esc(pl.start) + (pl.dayText ? ' (' + esc(keepUnits(pl.dayText)) + ')' : ''));
            if (pl.total != null) plMeta.push('진행률 ' + esc((pl.pct || 0) + '% (' + (pl.done || 0) + '/' + pl.total + ')'));
            if (pl.no) plMeta.push('계획번호 ' + esc(pl.no));
            h.push('<div class="lsr-box teal"><strong>운영 기준 (권장 출발선 + 건별 수동 조정):</strong> 디폴트 일정은 강제 정답이 아닌 권장 출발선이며, <a class="lsr-cta" href="' + esc(ctx.planUrl) + '" target="_blank" rel="noopener noreferrer">90일 실행계획 화면</a>에서 기업 준비 속도·인증 기간·현장 상황에 맞춰 항목별로 <strong>30일 이내 / 31~60일 / 61~90일 / 91일 이상</strong> 중 자유롭게 조정할 수 있습니다.' +
                '<div style="margin-top:3px;color:#334155;">• <strong>‘91일 이상’ 활용 기준:</strong> 전시회·추가 시장/채널 확장·차기 지원사업 준비 등 중장기 과제, 초도 거래 이후의 사후·반복 운영 과제, 당장 급하지 않은 후속 과제를 담아 관리합니다.</div>' +
                (plMeta.length ? '<div style="margin-top:5px;font-weight:700;color:#102d3e;">' + plMeta.join(' &nbsp;·&nbsp; ') + '</div>' : '') + '</div>');

            var wins = normalizePlanWindows(pl);
            var hasUrgentTask = wins.some(function (w) {
                return (w.tasks || []).some(function (t) {
                    return t.urgent || /긴급|미수|연체|회수/.test(String(t.title || ''));
                });
            });
            if (rep && rep.urgent && !hasUrgentTask) {
                h.push('<div class="lsr-box urgent"><strong>[긴급 실행과제 연동 안내]</strong> 최신 수출 가이드에서 <strong>연체·미수금 사후 대응</strong>이 최우선으로 진단되었으나, 이전에 저장된 실행계획에는 긴급 과제가 아직 포함되어 있지 않습니다. <a class="lsr-cta" style="color:#991b1b;" href="' + esc(ctx.planUrl) + '" target="_blank" rel="noopener noreferrer">90일 실행계획 화면</a>에서 최신 가이드 조건으로 새 계획을 만들거나 <strong>30일 이내</strong>에 ① 미수채권 만기·무역보험 사고 통지 기한 점검 ② 계약·인보이스·B/L·독촉 증빙 확보 ③ K-SURE 해외채권 회수지원(추심) 상담을 최우선 추가하세요.</div>');
            }

            wins.forEach(function (w) {
                h.push('<div class="lsr-bucket">');
                h.push('<div class="lsr-bucket-hdr' + (w.w === 3 ? ' later' : '') + '"><span>' + esc(w.label) + '</span><span class="lsr-bucket-cnt">' + esc((w.done || 0) + '/' + (w.total || 0) + '건') + '</span><span class="lsr-bucket-sub">' + esc(w.sub) + '</span></div>');
                h.push('<ul class="lsr-tasks">');
                if (!(w.tasks || []).length) {
                    h.push('<li class="lsr-task-empty">' + (w.w === 3 ? '(전시회·추가 확장·차기 지원사업·사후 반복 운영 등 고객이 ‘91일 이상’으로 이동한 과제가 이곳에 표시됩니다)' : '(이 구간에 배치된 과제가 없습니다)') + '</li>');
                } else {
                    w.tasks.forEach(function (t) {
                        var mark = t.status === 'done'
                            ? '<span class="lsr-badge ok">완료</span>'
                            : t.status === 'na'
                            ? '<span class="lsr-badge sub">해당 없음</span>'
                            : '☐ ';
                        var isUrg = !!(t.urgent || /^\[긴급\]\s*/.test(String(t.title || '')));
                        var cleanTitle = String(t.title || '').replace(/^\[긴급\]\s*/, '');
                        var urgTag = isUrg ? '<span class="lsr-badge urgent">긴급</span>' : '';
                        var customTag = t.custom ? '<span class="lsr-badge">직접 추가</span>' : '';
                        var doneAt = (t.doneAt && t.status === 'done') ? ' <span style="color:#64748b;font-size:11px;">(완료 ' + esc(t.doneAt) + ')</span>' : '';
                        h.push('<li>' + mark + urgTag + customTag + esc(cleanTitle) + doneAt + (t.memo ? '<div class="lsr-task-memo">메모: ' + esc(t.memo) + '</div>' : '') + (t.cal ? '<div class="lsr-task-cal">수출캘린더 ' + esc(t.cal) + (t.calUrl && /#m-\d+$/.test(t.calUrl) ? ' ' + linkHtml('캘린더 보기', t.calUrl, 'lsr-cta') : '') + '</div>' : '') + '</li>');
                    });
                }
                h.push('</ul></div>');
            });
        }

        // SECTION 4: 오주현 경영지도사 의견 (자동 진단 의견 vs 담당 경영지도사 검토 의견 2단 분리)
        var hasExpertNote = !!(opinion.consultantMemo || ctx.clientMemo);
        h.push('<h2 class="lsr-sec"><span class="lsr-sec-num">' + nextSec() + '</span>오주현 경영지도사 의견' + (pl ? '' : ' 및 다음 실행 단계') + '</h2>');
        h.push('<div class="lsr-box gold">');
        h.push('<div class="lsr-op-blk">');
        h.push('<div class="lsr-op-hdr"><span>■ 자동 진단 의견</span><span class="lsr-op-tag sys">리틀스타 시스템 생성</span></div>');
        h.push('<div>' + esc(opinion.summary) + '</div>');
        if (pl) {
            h.push('<div style="margin-top:6px;color:#475569;font-size:11.5px;"><strong>• 일정 수동 조정 팁:</strong> ' + esc(opinion.tip) + '</div>');
        }
        h.push('</div>');

        h.push('<div class="lsr-op-blk is-expert">');
        h.push('<div class="lsr-op-hdr"><span>■ 담당 경영지도사 검토 의견 (오주현 경영지도사)</span>' +
            (hasExpertNote ? '<span class="lsr-op-tag done">전문가 검토 완료</span>' : '<span class="lsr-op-tag wait">전문가 검토 전</span>') + '</div>');
        if (opinion.consultantMemo) {
            h.push('<div>' + esc(opinion.consultantMemo).replace(/\n/g, '<br>') + '</div>');
        }
        if (ctx.clientMemo) {
            h.push('<div' + (opinion.consultantMemo ? ' style="margin-top:6px;padding-top:6px;border-top:1px dotted #e6d19a;"' : '') + '>' +
                (opinion.consultantMemo ? '<strong>[컨설턴트·기업 메모]</strong><br>' : '') + esc(ctx.clientMemo).replace(/\n/g, '<br>') + '</div>');
        }
        if (!hasExpertNote) {
            h.push('<div style="color:#475569;">현재 보고서는 입력 조건에 따라 자동 생성된 <strong>1차 사전진단 결과</strong>입니다. 1:1 상담을 신청하시면 오주현 경영지도사가 기업별 재무·인증·거래조건을 심층 검토하여 맞춤형 전문가 의견과 조정된 실행계획을 반영해 드립니다. ' +
                '<a class="lsr-cta" href="' + esc(CONTACT_URL) + '" target="_blank" rel="noopener noreferrer">1:1 상담 신청 →</a> &nbsp;·&nbsp; <a class="lsr-cta" href="' + esc(KAKAO_URL) + '" target="_blank" rel="noopener noreferrer">카카오톡 오픈채팅 →</a></div>');
        }
        h.push('</div>');

        if (!pl) {
            h.push('<div class="lsr-op-blk is-expert"><strong>■ 권장 다음 실행 단계 (Next Steps)</strong>');
            h.push('<ol class="lsr-steps">');
            h.push('<li><strong>추천 사업 직접 둘러보기:</strong> <a class="lsr-cta" href="' + esc(ctx.resUrl) + '" target="_blank" rel="noopener noreferrer">수출 가이드 결과 원문</a>에서 우리 기업 조건에 맞는 지원사업별 상세 요건과 공고 시기를 확인하세요.</li>');
            h.push('<li><strong>90일 실행계획 세팅:</strong> <a class="lsr-cta" href="' + esc(PLAN_URL) + '" target="_blank" rel="noopener noreferrer">90일 수출 실행계획 만들기</a>에서 과제를 30일 이내 / 31~60일 / 61~90일 / 91일 이상으로 직접 조정하며 관리하세요.</li>');
            h.push('<li><strong>1:1 전문가 상담 연결:</strong> 세부 자금 구조·지원사업 매칭·거래 조건 점검이 필요하면 <a class="lsr-cta" href="' + esc(CONTACT_URL) + '" target="_blank" rel="noopener noreferrer">1:1 상담 신청</a> 또는 <a class="lsr-cta" href="' + esc(KAKAO_URL) + '" target="_blank" rel="noopener noreferrer">카카오톡 오픈채팅</a>을 이용해 주세요.</li>');
            h.push('</ol></div>');
        }
        h.push('</div>');

        // 부록: 나머지 추천 항목 제목 + 링크 (2단 그리드 · 항목별 개별 클릭 링크)
        if (rep && cls.remaining && cls.remaining.total > 0) {
            h.push('<h2 class="lsr-sec"><span class="lsr-sec-num is-app">부록</span>나머지 추천 항목 한눈에 보기 (분야별 제목 + 바로가기 · ' + cls.remaining.total + '건)</h2>');
            h.push('<div class="lsr-box">본문 핵심 선별에 포함되지 않은 나머지 추천 제도·기관을 분야별로 묶어 정리했습니다. 밑줄이 표시된 각 제목을 클릭하시면 해당 안내 페이지로 바로 이동합니다.</div>');
            var remGroups = [
                { key: 'fin', label: '정책자금·보증' },
                { key: 'sup', label: '지원사업·마케팅·판로' },
                { key: 'ins', label: '무역보험·리스크·기타' }
            ];
            remGroups.forEach(function (g) {
                var arr = cls.remaining[g.key] || [];
                if (!arr.length) return;
                h.push('<div class="lsr-rem-group">');
                h.push('<div class="lsr-rem-hdr"><span>' + esc(g.label) + '</span><span class="lsr-rem-cnt">' + arr.length + '건</span></div>');
                h.push('<ul class="lsr-rem-list">');
                arr.forEach(function (it) {
                    h.push('<li><span class="lsr-rem-dot">•</span><span>' + linkHtml(it.title, it.url, 'lsr-rem-link') + '</span></li>');
                });
                h.push('</ul></div>');
            });
        }

        h.push('<div class="lsr-foot">');
        h.push('<div>※ 본 보고서는 입력하신 조건을 규칙에 맞춰 정리한 1차 진단·실행 안내이며, 개별 법률·세무·금융 자문이 아닙니다. 지원사업의 한도·비율·모집 일정 및 법령·규정은 기관 공고에 따라 바뀔 수 있으므로 신청 전 반드시 최신 공고를 확인하세요.</div>');
        h.push('<div style="margin-top:3px;"><strong>리틀스타 · 오주현 경영지도사 / Happy Oh Consulting</strong> &nbsp;|&nbsp; <a class="lsr-cta" href="' + esc(SITE_ORIGIN) + '" target="_blank" rel="noopener noreferrer">www.littlestar.co.kr</a> &nbsp;|&nbsp; 카카오톡 오픈채팅 <a class="lsr-cta" href="' + esc(KAKAO_URL) + '" target="_blank" rel="noopener noreferrer">바로 문의하기</a></div>');
        h.push('</div>');

        h.push('</div></div>');
        return h.join('');
    }

    function buildStandaloneHtml(opts) {
        var ctx = resolveCtx(opts);
        if (!ctx.rep && !ctx.pl) return '';
        var title = docTitleOf(ctx);

        return [
            '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">',
            '<meta name="viewport" content="width=device-width,initial-scale=1.0">',
            '<title>' + esc(title) + '</title>',
            '<style>',
            '@page{size:A4;margin:12mm 11mm;}',
            '*{box-sizing:border-box;}',
            'body{margin:0;padding:18px 14px 36px;background:#eef2f6;font-family:"Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;}',
            '.lsr-toolbar{max-width:820px;margin:0 auto 12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#102d3e;color:#fff;border-radius:8px;font-size:12.5px;}',
            '.lsr-toolbar-btns{display:flex;flex-wrap:wrap;gap:8px;}',
            '.lsr-btn{display:inline-flex;align-items:center;gap:5px;padding:7px 13px;border-radius:6px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.1);color:#fff;}',
            '.lsr-btn.is-gold{background:#d8b45c;border-color:#d8b45c;color:#102d3e;}',
            '.lsr-paper{max-width:820px;margin:0 auto;border-radius:8px;overflow:hidden;box-shadow:0 8px 28px rgba(16,45,62,0.12);border:1px solid #cbd5e1;background:#fff;}',
            reportStyles(),
            '@media print{.lsr-toolbar{display:none !important;}body{background:#fff;padding:0;}.lsr-paper{max-width:100%;box-shadow:none;border:none;border-radius:0;}}',
            '</style></head><body>',
            '<div class="lsr-toolbar">',
            '<span><strong>리틀스타 수출 가이드 보고서</strong> · 오프라인 보관 및 PDF 출력용</span>',
            '<div class="lsr-toolbar-btns">',
            '<a class="lsr-btn" href="' + esc(ctx.resUrl) + '" target="_blank" rel="noopener noreferrer">추천 사업 원문 열기 ↗</a>',
            (ctx.pl ? '<a class="lsr-btn" href="' + esc(ctx.planUrl) + '" target="_blank" rel="noopener noreferrer">90일 계획 열기 ↗</a>' : ''),
            '<button type="button" class="lsr-btn is-gold" onclick="window.print()">인쇄 / PDF 저장</button>',
            '</div></div>',
            '<div class="lsr-paper">' + buildBodyHtml(opts) + '</div>',
            '</body></html>'
        ].join('');
    }

    function buildTxt(opts) {
        var ctx = resolveCtx(opts);
        var rep = ctx.rep, sc = ctx.sc, pl = ctx.pl, prof = ctx.prof, cls = ctx.cls;
        if (!rep && !pl) return '';
        var opinion = buildOpinion(sc, rep, pl, prof);
        var secIdx = 0;
        function nextSec() { secIdx++; return String(secIdx); }

        var L = [];
        var hr = '============================================================';
        var sub = '------------------------------------------------------------';
        L.push(hr);
        L.push(docTitleOf(ctx));
        L.push(hr);
        if (ctx.clientName) {
            L.push('• ' + (pl && !opts.clientName ? '계획명: ' : '상호명: ') + ctx.clientName + (ctx.clientContact ? ' (담당자: ' + ctx.clientContact + ')' : ''));
        }
        var refBits = [];
        if (rep && rep.id) refBits.push('가이드 접수번호: ' + rep.id);
        if (pl && pl.no) refBits.push('계획번호: ' + pl.no);
        L.push('• 진단일: ' + ctx.dateStr + (refBits.length ? ' (' + refBits.join(' / ') + ')' : ''));
        L.push('• 작성: 리틀스타 · 오주현 경영지도사 / Happy Oh Consulting');

        if (rep && rep.urgent && rep.urgentMsg) {
            L.push('');
            L.push('[! 긴급 안내 — 연체·미수금 사후 대응 최우선]');
            L.push('• ' + cleanUrgentMsg(rep.urgentMsg));
            L.push('  → 긴급 1:1 상담 신청: ' + CONTACT_URL);
        }

        // Section 1
        L.push('');
        L.push(sub);
        L.push(nextSec() + '. 셀프체크 및 수출 가이드 요약');
        L.push(sub);
        L.push('[1-1. 기업 현황 및 주요 애로사항 요약]');
        if (rep && (prof.exportPerf || prof.companyAttr || prof.items || prof.issues)) {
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
        } else if (pl && pl.basis) {
            L.push('• ' + pl.basis);
        }

        L.push('');
        L.push('[1-2. 1단계 수출 역량 셀프체크 결과]');
        if (sc) {
            L.push('• 진단 결과: ' + (sc.tally || '완료') + ' (점수·등급 없는 간편 역량 점검' + (sc.t ? ' · 체크일 ' + sc.t : '') + ')');
            var scSum = buildSelfCheckSummary(sc);
            if (scSum) L.push('• 현재 상태 요약: ' + scSum);
            if ((sc.items || []).length) {
                var yesNames = sc.items.filter(function (it) { return it.val === 'y'; }).map(function (it) { return it.name; });
                var noNames = sc.items.filter(function (it) { return it.val !== 'y'; }).map(function (it) { return it.name; });
                if (yesNames.length) L.push('• 준비됨(예): ' + yesNames.join(', '));
                if (noNames.length) L.push('• 보완 필요(아직): ' + noNames.join(', '));
            }
        } else {
            L.push('• 1단계 셀프체크 미진행 (점수·등급 없는 간편 역량 점검 · 바로가기: ' + ROADMAP_SC_URL + ')');
        }

        // Section 2
        if (rep) {
            L.push('');
            L.push(sub);
            L.push(nextSec() + '. 수출 가이드 결과 (요약 정리)');
            L.push(sub);
            L.push('※ 맞춤 추천 ' + cls.mainTotal + '건' + (cls.extraUnique ? ' (관련 기관·포털 ' + cls.extraUnique + '곳 포함 총 ' + cls.totalUnique + '건, 중복 제외)' : ' (중복 제외)') + ' 중 우선 검토할 핵심 ' + cls.coreTotal + '건을 본문에 선별했습니다.');
            L.push('※ 아래 원문 링크를 열면 추천된 모든 사업의 상세 페이지로 이동하며, 나머지 ' + cls.remaining.total + '건은 보고서 하단 [부록]에서도 확인하실 수 있습니다.');
            L.push('   → 내 맞춤 수출 가이드 원문 보기: ' + ctx.resUrl);

            if (rep.dealFund && (rep.dealFund.rows || []).length) {
                L.push('');
                L.push('[수출계약 보유 기업 우선 자금 경로]');
                rep.dealFund.rows.slice(0, 4).forEach(function (r) {
                    L.push('• ' + r.org + ' [' + r.status + '] — ' + r.product + (r.url ? ' | ' + r.url : ''));
                });
            }
            if (cls.strategy.length) {
                L.push('');
                L.push('[2-1. 지금 먼저 볼 전략·로드맵·채널 안내]');
                cls.strategy.forEach(function (it) {
                    var w = shortWhy(it.why);
                    L.push('• ' + (it.badge ? '[' + it.badge + '] ' : '') + it.title + (w ? ' [근거: ' + w + ']' : '') + (it.desc ? ' — ' + shortDesc(it.desc, 190) : '') + chkTxt(it.title, it.why, it.desc));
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
                        var w = shortWhy(it.why);
                        L.push('  - ' + tLbl + it.title + (w ? ' [근거: ' + w + ']' : '') + (it.desc ? ' (' + shortDesc(it.desc, 145) + ')' : '') + chkTxt(it.title, it.why, it.desc) + (it.url ? ' | ' + it.url : ''));
                    });
                }
                if (cls.support.length) {
                    L.push('• 판로·마케팅·특화 지원사업:');
                    cls.support.forEach(function (it) {
                        var tLbl = it._tier === 'sub' ? '[추가 검토] ' : '[우선 추천] ';
                        var w = shortWhy(it.why);
                        L.push('  - ' + tLbl + it.title + (w ? ' [근거: ' + w + ']' : '') + (it.desc ? ' (' + shortDesc(it.desc, 145) + ')' : '') + chkTxt(it.title, it.why, it.desc) + (it.url ? ' | ' + it.url : ''));
                    });
                }
            }
            if (rep.localBenefit && (rep.localBenefit.items || []).length) {
                L.push('');
                L.push('[' + (rep.localBenefit.title || '비수도권 지역우대 혜택') + ']');
                rep.localBenefit.items.slice(0, 4).forEach(function (it) {
                    L.push('• ' + it.name + chkTxt(it.name, it.desc) + (it.url ? ' | ' + it.url : ''));
                });
            }
            if (cls.insurance.length || cls.checkpoints.length) {
                L.push('');
                L.push('[2-3. 외상거래·리스크 방어 및 품목 체크포인트]');
                if (cls.insurance.length) {
                    L.push('• 무역보험·신용조사: ' + cls.insurance.map(function (it) { return it.title; }).join(', '));
                    cls.insurance.forEach(function (it) {
                        var w = shortWhy(it.why);
                        if (it.url) L.push('  - ' + (it._tier === 'sub' ? '[추가 검토] ' : '[우선 추천] ') + it.title + (w ? ' [근거: ' + w + ']' : '') + chkTxt(it.title, it.why, it.desc) + ': ' + it.url);
                    });
                }
                cls.checkpoints.forEach(function (cp) {
                    L.push('• [' + cp.label + '] ' + cp.text + (cp.url ? ' (' + cp.url + ')' : ''));
                });
            }
        } else if (ctx.resUrl !== GUIDE_FALLBACK) {
            L.push('');
            L.push(sub);
            L.push(nextSec() + '. 수출 가이드 결과 원문');
            L.push(sub);
            L.push('• 내 맞춤 수출 가이드 원문 보기(추천 사업별 링크 둘러보기): ' + ctx.resUrl);
        }

        // Section 3: 90일 실행 계획
        if (pl) {
            L.push('');
            L.push(sub);
            L.push(nextSec() + '. 90일 실행 계획' + (pl.alias ? ' — ' + pl.alias : ''));
            L.push(sub);
            L.push('• 운영 기준 (권장 출발선 + 건별 수동 조정): 디폴트 일정은 강제 정답이 아닌 권장 출발선이며, 90일 실행계획 화면(' + ctx.planUrl + ')에서 항목별로 30일 이내 / 31~60일 / 61~90일 / 91일 이상 중 자유롭게 조정할 수 있습니다.');
            L.push('• ‘91일 이상’ 활용 기준: 전시회·추가 시장/채널 확장·차기 지원사업 준비 등 중장기 과제, 초도 거래 이후 사후·반복 운영 과제, 당장 급하지 않은 후속 과제를 담아 관리합니다.');
            var plMeta = [];
            if (pl.no) plMeta.push('계획번호: ' + pl.no);
            if (pl.start) plMeta.push('시작일: ' + pl.start + (pl.dayText ? ' (' + pl.dayText + ')' : ''));
            if (pl.total != null) plMeta.push('진행률: ' + (pl.pct || 0) + '% (' + (pl.done || 0) + '/' + pl.total + ')');
            if (plMeta.length) L.push('• ' + plMeta.join('  |  '));

            var wins = normalizePlanWindows(pl);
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

        // Section 4: 오주현 경영지도사 의견 (자동 진단 의견 vs 담당 경영지도사 검토 의견)
        var hasExpertTxt = !!(opinion.consultantMemo || ctx.clientMemo);
        L.push('');
        L.push(sub);
        L.push(nextSec() + '. 오주현 경영지도사 의견' + (pl ? '' : ' 및 다음 실행 단계'));
        L.push(sub);
        L.push('[자동 진단 의견 — 리틀스타 시스템 생성]');
        L.push('• 전체 요약 의견: ' + opinion.summary);
        if (pl) L.push('• 일정 수동 조정 팁: ' + opinion.tip);
        L.push('');
        L.push('[담당 경영지도사 검토 의견 (오주현 경영지도사) — ' + (hasExpertTxt ? '전문가 검토 완료' : '전문가 검토 전') + ']');
        if (opinion.consultantMemo) L.push(opinion.consultantMemo);
        if (ctx.clientMemo) L.push((opinion.consultantMemo ? '[컨설턴트·기업 메모] ' : '') + ctx.clientMemo);
        if (!hasExpertTxt) {
            L.push('• 현재 보고서는 입력 조건에 따라 자동 생성된 1차 사전진단 결과입니다. 1:1 상담(' + CONTACT_URL + ') 또는 카카오톡 오픈채팅(' + KAKAO_URL + ')을 신청하시면 오주현 경영지도사의 개별 검토 의견이 반영됩니다.');
        }
        if (!pl) {
            L.push('');
            L.push('• 권장 다음 단계:');
            L.push('  1) 수출 가이드 원문 링크에서 추천 사업 상세 둘러보기: ' + ctx.resUrl);
            L.push('  2) 90일 수출 실행계획(30일 이내/31~60일/61~90일/91일 이상 일정 관리): ' + PLAN_URL);
            L.push('  3) 1:1 상담 신청(' + CONTACT_URL + ') · 카카오톡 오픈채팅(' + KAKAO_URL + ')');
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
        L.push('[면책 안내] 본 보고서는 규칙 기반 1차 안내이며, 지원사업의 한도·비율·모집 일정 및 법령·규정은 기관 공고에 따라 바뀔 수 있으므로 최신 공고를 확인하세요.');
        L.push('오주현 경영지도사 / Happy Oh Consulting · 리틀스타 ' + SITE_ORIGIN);
        L.push(hr);
        return L.join('\n');
    }

    function fileBaseName(rep, clientName, pl) {
        var tag = (pl && pl.no) || (rep && rep.id) || todayStr().replace(/-/g, '');
        var co = safeFilePart(clientName || (pl && pl.alias) || '');
        var prefix = (pl && rep) ? '리틀스타_수출가이드_실행계획_보고서_'
            : pl ? '리틀스타_90일_실행계획_보고서_'
            : '리틀스타_수출가이드_보고서_';
        return prefix + (co ? co + '_' : '') + tag;
    }

    global.LS_REPORT = {
        loadStoredSelfCheck: loadStoredSelfCheck,
        loadStoredGuide: loadStoredGuide,
        styles: reportStyles,
        buildBodyHtml: buildBodyHtml,
        buildStandaloneHtml: buildStandaloneHtml,
        buildTxt: buildTxt,
        fileBaseName: fileBaseName
    };
})(window);
