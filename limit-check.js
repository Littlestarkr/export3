// 이용제한 사전점검. 문항과 안내는 공개된 자료(『수출 첫걸음』, 무보 홈페이지·안내서)만 근거로 한다.
// 답변은 화면 안에서만 쓰고 저장하거나 전송하지 않는다.
// 서비스별 안내 첫 섹션(#limit-check-app)과 신용보증·환변동보험 섹션 첫머리(.lc-app)에 같은 점검을 띄운다.
// .lc-app의 data-products(예: "pre,bulk")로 그 자리에서 보여 줄 종목을 고른다.
(() => {
  const roots = [...document.querySelectorAll('#limit-check-app, .lc-app')];
  if (!roots.length) return;

  const PRODUCTS = {
    pre: { name: '선적전 보증', full: '수출신용보증(선적전)', sub: '생산·구매자금' },
    bulk: { name: '포괄매입 보증', full: '수출신용보증(포괄매입)', sub: '수출채권 유동화' },
    fx: { name: '환변동보험', full: '환변동보험', sub: '환위험 헤지' }
  };
  const BOOK = '『수출 첫걸음』', DIRECT = '무보 다이렉트-선적전 안내', FX = '무보 환변동보험 이용요건';
  const LEVELS = {
    ask: ['상담 필요', '신청 전에 무보와 먼저 상담하세요'],
    fix: ['먼저 해소', '신청 전에 풀어야 할 사항이 있습니다'],
    limit: ['한도 제한 가능', '보증한도가 제한될 수 있습니다'],
    unk: ['확인할 항목', '아직 확인하지 못한 항목이 있습니다']
  };
  const YN = [['no', '아니오'], ['yes', '예'], ['unk', '모름']];

  // on: 종목별 근거. ref로 시작하면 그 종목이 아니라 다른 상품의 공개 기준이라는 뜻
  const QUESTIONS = [
    { id: 'loan', group: 'due', t: '금융기관 대출금을 연체하고 있나요?', name: '금융기관 대출금 연체', level: 'fix',
      how: '연체 원리금을 갚고, 거래은행에서 정상 처리됐는지 확인한 뒤 신청하세요.',
      check: '거래은행에 연체 여부를 확인하세요.',
      on: { pre: `${BOOK}, ${DIRECT}`, bulk: `ref:선적전 기준. ${BOOK}, ${DIRECT}` } },
    { id: 'tax', group: 'due', t: '국세나 지방세를 체납하고 있나요?', name: '국세·지방세 체납', level: 'fix',
      how: '체납액을 납부하고 납세증명서가 발급되는지 확인하세요. 분납 중이면 무보에 먼저 문의하세요.',
      check: '국세는 홈택스, 지방세는 위택스에서 납세증명서를 떼어 보세요.',
      on: { pre: `${BOOK}, ${DIRECT}`, bulk: `ref:선적전 기준. ${BOOK}, ${DIRECT}`, fx: FX } },
    { id: 'soc', group: 'due', t: '4대 보험료를 연체하고 있나요?', name: '4대 보험료 연체', level: 'fix',
      how: '밀린 보험료를 납부하고 완납증명서가 발급되는지 확인하세요. 분납 중이면 무보에 먼저 문의하세요.',
      check: '국민건강보험공단에서 4대 보험료 완납증명서를 떼어 보세요.',
      on: { pre: `${BOOK}, ${DIRECT}`, bulk: `ref:선적전 기준. ${BOOK}, ${DIRECT}`, fx: FX } },
    { id: 'prem', group: 'due', t: '무보 보험료나 보증료를 연체하고 있나요?', name: '무보 보험료·보증료 연체', level: 'fix',
      how: '밀린 보험료·보증료를 납부하고 무보 담당 지사에서 처리 결과를 확인하세요.',
      check: '무보 담당 지사에 미납 내역을 문의하세요.',
      on: { fx: FX, pre: `ref:환변동보험 기준. ${FX}`, bulk: `ref:환변동보험 기준. ${FX}` } },
    { id: 'fxdue', group: 'due', t: '환변동보험 이익금을 연체 중이거나, 보험료를 내지 않아 환변동보험이 해제된 적이 있나요?', name: '환변동보험 이익금 연체 또는 보험료 미납 해제', level: 'ask',
      how: '연체 중인 이익금은 먼저 납부하세요. 해제된 이력이 있으면 다시 이용할 수 있는지 무보에 문의하세요.',
      check: '무보 담당 지사에 이용 이력을 문의하세요.', on: { fx: FX } },
    { id: 'right', group: 'due', t: '사업장이나 연대보증인 소유 건물에 권리침해가 있나요?', d: '압류, 가압류, 가처분, 경매 등', name: '사업장·연대보증인 건물 권리침해', level: 'fix',
      note: '보증한도 제한 사유입니다.',
      how: '원인이 된 채무를 정리하고, 등기부에서 말소된 것을 확인한 뒤 신청하세요.',
      check: '인터넷등기소에서 등기사항증명서를 열람하세요.', on: { pre: BOOK } },

    { id: 'debt', group: 'fin', t: '부채비율이 500%를 넘나요?', d: '부채총계 ÷ 자본총계 × 100. 자본총계가 0 이하이면 ‘모름’을 고르고 상담하세요.', name: '부채비율 500% 초과', level: 'limit',
      how: '증자나 차입금 상환 등으로 부채비율을 낮출 계획을 세우고, 상담 때 함께 설명하세요.',
      check: '최근 결산 재무상태표에서 부채총계와 자본총계를 확인하세요. 자본총계가 0 이하이면 무보와 상담하세요.', on: { pre: BOOK } },
    { id: 'borrow', group: 'fin', t: '차입금이 매출액의 70%를 넘나요?', d: '차입금 ÷ 연간 매출액 × 100', name: '차입금 과다(매출액의 70% 초과)', level: 'limit',
      how: '줄일 수 있는 차입금부터 상환하고, 매출이 늘고 있다면 근거 자료를 준비해 상담하세요.',
      check: '최근 결산 재무제표에서 차입금과 매출액을 확인하세요.', on: { pre: BOOK } },
    { id: 'icr', group: 'fin', t: '이자보상배수가 2년 연속 1 미만인가요?', d: '영업이익 ÷ 이자비용. 영업이익으로 이자를 다 내지 못했다는 뜻입니다.', name: '2년 연속 이자보상배수 1 미만', level: 'limit',
      how: '영업이익 개선이나 이자 부담 축소 계획을 정리해 상담 때 설명하세요.',
      check: '최근 2년 손익계산서에서 영업이익과 이자비용을 확인하세요.', on: { pre: BOOK } },

    { id: 'legal', group: 'state', t: '회생절차 개시결정을 받았거나 부실징후기업에 해당하나요?', name: '회생절차 개시 또는 부실징후기업', level: 'ask',
      how: '진행 단계에 따라 이용할 수 있는지가 다를 수 있으니, 결정문 등 자료를 준비해 상담하세요.',
      check: '법원 결정문이나 주거래은행을 통해 확인하세요.',
      on: { fx: FX, pre: `ref:환변동보험 기준. ${FX}`, bulk: `ref:환변동보험 기준. ${FX}` } },
    { id: 'credit', group: 'state', t: '회사나 연대보증인에게 신용관리대상정보 등록 사유가 있나요?', d: '신용불량 등', name: '신용관리대상정보 등록 사유', level: 'ask',
      how: '등록 사유가 된 채무를 정리하고, 정보가 해제됐는지 확인한 뒤 상담하세요.',
      check: '거래은행이나 한국신용정보원에서 등록 여부를 확인하세요.',
      on: { fx: FX, pre: `ref:환변동보험 기준. ${FX}`, bulk: `ref:환변동보험 기준. ${FX}` } },
    { id: 'closed', group: 'state', t: '휴업이나 폐업 상태인가요?', name: '휴업·폐업', level: 'ask',
      how: '사업을 재개했다면 사업자등록 상태를 정상으로 바꾼 뒤 상담하세요.',
      check: '홈택스에서 사업자등록 상태를 조회하세요.',
      on: { fx: FX, pre: `ref:환변동보험 기준. ${FX}`, bulk: `ref:환변동보험 기준. ${FX}` } },
    { id: 'special', group: 'state', t: '환수금 회수특례보증을 이용하고 있나요?', name: '환수금 회수특례보증 이용 중', level: 'ask',
      how: '남은 보증 내용을 확인하고, 언제부터 이용할 수 있는지 무보에 문의하세요.',
      check: '무보 담당 지사에 이용 여부를 문의하세요.', on: { fx: FX } },
    { id: 'false', group: 'state', t: '무보에 부실자료를 제출한 일이 있나요?', name: '부실자료 제출', level: 'ask',
      how: '어떤 자료가 문제였는지 확인하고, 바로잡을 자료를 준비해 상담하세요.',
      check: '무보 담당 지사에 문의하세요.', on: { fx: FX } },

    { id: 'grade', group: 'grade', t: '무보 수출자 신용등급은 무엇인가요?', name: '무보 신용등급',
      opts: { pre: [['ok', 'A~F'], ['g', 'G'], ['r', 'R'], ['unk', '모름']], fx: [['ok', 'A~F'], ['g', 'G'], ['r', 'R'], ['none', '미평가'], ['unk', '모름']] },
      check: '무보 담당 지사나 고객센터(1588-3884)에 문의하세요.',
      result: {
        pre: { g: ['ask', '무보 등급 G', '원칙적으로 보증이 어렵습니다. 다만 평점 부족, 6개월 미만 재무제표 등 일부 사유는 성장성·기술력·수출활동을 감안해 소액으로 가능할 수 있으니 G등급을 받은 사유를 먼저 확인하세요.'],
               r: ['ask', '무보 등급 R', '원칙적으로 보증이 불가합니다. 등급 사유를 확인하고, 새 결산자료 등으로 다시 평가받을 수 있는지 문의하세요.'] },
        fx: { g: ['ask', '무보 등급 G', '특례평가 G급이면 일반형 이용이 제한됩니다. 부분보장·완전보장 옵션형은 특례 G급도 이용할 수 있으니 옵션형으로 상담하세요.'],
              r: ['ask', '무보 등급 R', '이용제한 대상입니다. 등급 사유를 확인하고, 새 결산자료 등으로 다시 평가받을 수 있는지 문의하세요.'],
              none: ['ask', '무보 신용등급 미평가', '부분보장·완전보장 옵션형은 미평가 수출자도 이용할 수 있습니다. 일반형을 원하면 신용평가 절차를 무보에 문의하세요.'] }
      },
      on: { pre: BOOK, fx: FX } },
    { id: 'kodata', group: 'grade', t: 'KoDATA 신용등급이 B- 이상인가요?', d: '한국평가데이터(KoDATA)의 기업신용등급', name: 'KoDATA 신용등급',
      opts: { bulk: [['ok', 'B- 이상'], ['low', 'B- 미만'], ['unk', '모름']] },
      check: '한국평가데이터(KoDATA)나 거래은행에서 현재 등급을 확인하세요.',
      result: { bulk: { low: ['ask', 'KoDATA 등급 B- 미만', '포괄매입은 B- 이상이어야 이용할 수 있습니다. 새 결산자료로 등급을 다시 받을 수 있는지 확인하고, 이용할 수 있는 다른 보증이 있는지 상담하세요.'] } },
      on: { bulk: BOOK } }
  ];
  const GROUPS = {
    due: ['연체·체납·권리관계', '신청 전에 풀 수 있는 사항입니다.'],
    fin: ['재무 상태', '최근 결산 재무제표를 보고 답하세요.'],
    state: ['기업 상태와 이용 이력', ''],
    grade: ['신용등급', '']
  };

  roots.forEach((root, n) => init(root, n === 0 && root.id === 'limit-check-app' ? 'lc' : 'lc' + (n + 1)));

  function init(root, P) {
  const keys = (root.dataset.products || Object.keys(PRODUCTS).join(',')).split(',').filter(k => PRODUCTS[k]);
  const answers = {};
  let product = keys[0], shown = false;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const list = () => QUESTIONS.filter(q => q.on[product]);
  const options = q => q.opts ? q.opts[product] : YN;
  // 종목을 바꿨을 때 그 종목에 없는 선택지는 답하지 않은 것으로 본다
  const answer = q => options(q).some(o => o[0] === answers[q.id]) ? answers[q.id] : undefined;
  const isRef = q => q.on[product].startsWith('ref:');
  const source = q => q.on[product].replace('ref:', '');

  const tabs = el('div', 'lc-tabs'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', '점검할 종목');
  const body = el('div'), act = el('div', 'lc-act'), res = el('div', 'lc-res');
  res.tabIndex = -1; res.hidden = true; res.setAttribute('aria-live', 'polite'); res.id = P + '-result';
  const go = el('button', 'btn btn-primary', '점검 결과 보기'); go.type = 'button'; go.id = P + '-go';
  const reset = el('button', 'lc-reset', '처음부터 다시'); reset.type = 'button';
  const count = el('span', 'lc-count');
  act.append(go, count, reset);
  root.replaceChildren(...(keys.length > 1 ? [tabs] : []), body, act, res);

  for (const key of keys) {
    const p = PRODUCTS[key];
    const b = el('button', '', p.name); b.type = 'button'; b.id = P + '-tab-' + key; b.dataset.key = key;
    b.append(el('small', '', p.sub));
    b.addEventListener('click', () => { if (product === key) return; product = key; shown = false; draw(); });
    tabs.append(b);
  }

  function draw() {
    for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.key === product);
    body.replaceChildren();
    for (const [g, [title, sub]] of Object.entries(GROUPS)) {
      const qs = list().filter(q => q.group === g);
      if (!qs.length) continue;
      body.append(el('p', 'lc-h', title));
      if (sub) body.append(el('p', 'lc-hsub', sub));
      for (const q of qs) {
        const f = el('div', 'lc-q'); f.id = P + '-q-' + q.id; f.setAttribute('role', 'radiogroup'); f.setAttribute('aria-labelledby', P + '-t-' + q.id);
        const text = el('div', 'lc-text'), t = el('p', 'lc-t', q.t); t.id = P + '-t-' + q.id;
        text.append(t);
        if (q.d) text.append(el('p', 'lc-d', q.d));
        text.append(el('p', 'lc-s', (isRef(q) ? '참고: ' : '근거: ') + source(q)));
        const opts = el('div', 'lc-opts');
        for (const [v, label] of options(q)) {
          const l = el('label'), i = el('input');
          i.type = 'radio'; i.name = P + '-' + q.id; i.id = `${P}-${q.id}-${v}`; i.checked = answer(q) === v;
          i.addEventListener('change', () => { answers[q.id] = v; f.classList.remove('lc-miss'); update(); });
          l.append(i, el('span', '', label)); opts.append(l);
        }
        f.append(text, opts); body.append(f);
      }
    }
    update();
  }

  function update() {
    const qs = list(), done = qs.filter(q => answer(q) !== undefined).length;
    count.textContent = `${qs.length}개 중 ${done}개 답함`;
    res.hidden = !shown;
    if (shown) result(qs);
  }

  function result(qs) {
    const found = { ask: [], fix: [], limit: [], unk: [] };
    for (const q of qs) {
      const a = answer(q);
      if (a === 'unk') found.unk.push([q, q.name, q.check]);
      else if (a === 'yes') found[q.level].push([q, q.name, q.how]);
      else { const r = q.result && q.result[product][a]; if (r) found[r[0]].push([q, r[1], r[2]]); }
    }
    const top = Object.keys(LEVELS).find(k => found[k].length);
    res.replaceChildren(
      el('strong', '', top ? LEVELS[top][1] : '점검한 제한 사유에 해당하지 않습니다'),
      el('p', '', top ? `${PRODUCTS[product].full} 점검 결과입니다.` : `${PRODUCTS[product].full} 점검 결과입니다. 공개된 주요 사유만 확인한 것이므로, 이용할 수 있다는 뜻은 아닙니다.`));
    for (const k of Object.keys(LEVELS)) {
      if (!found[k].length) continue;
      const g = el('div', 'lc-g lc-' + k), ul = el('ul');
      g.append(el('h6', '', `${LEVELS[k][0]} ${found[k].length}건`), ul);
      for (const [q, name, how] of found[k]) {
        const li = el('li');
        li.append(el('b', '', name), document.createTextNode((q.note && k !== 'unk' ? q.note + ' ' : '') + how));
        if (isRef(q) && k !== 'unk') li.append(document.createElement('br'), el('em', '', `${source(q).split('.')[0]}이므로 ${PRODUCTS[product].name}에도 적용되는지 무보에 확인하세요.`));
        ul.append(li);
      }
      res.append(g);
    }
    const last = el('p', 'lc-final', '참고용 점검이며, 상품별 적용과 최종 판단은 한국무역보험공사 심사에 따릅니다. 문의: 무보 고객센터 1588-3884 또는 ');
    const a = el('a', '', '리틀스타 상담 신청'); a.href = root.dataset.contact || 'index.html#contact';
    last.append(a); res.append(last);
  }

  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  go.addEventListener('click', () => {
    const miss = list().filter(q => answer(q) === undefined);
    for (const q of list()) body.querySelector('#' + P + '-q-' + q.id).classList.toggle('lc-miss', miss.includes(q));
    if (miss.length) {
      count.textContent = `아직 답하지 않은 문항이 ${miss.length}개 있습니다`;
      const f = body.querySelector('#' + P + '-q-' + miss[0].id);
      f.scrollIntoView({ block: 'center', behavior: smooth() }); f.querySelector('input').focus({ preventScroll: true });
      return;
    }
    shown = true; update();
    res.focus({ preventScroll: true }); res.scrollIntoView({ block: 'start', behavior: smooth() });
  });
  reset.addEventListener('click', () => {
    for (const k of Object.keys(answers)) delete answers[k];
    shown = false; draw(); root.scrollIntoView({ block: 'center', behavior: smooth() });
  });
  draw();
  }
})();
