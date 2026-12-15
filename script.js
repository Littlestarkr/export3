document.addEventListener('DOMContentLoaded', () => {
    // Form Submission Handler
    const form = document.getElementById('consultingForm');

    if (form) {
        const statusEl = document.getElementById('formStatus');

        const setStatus = (type, text) => {
            if (!statusEl) return;
            statusEl.textContent = text;
            statusEl.className = 'form-status ' + type;
        };

        // 수출 가이드 결과로 돌아가기: 가이드에서 넘어온 신청이고, 이 탭에 가이드 결과(egNow)가 남아 있을 때만.
        // 누르면 'egReturn' 표시를 남기고 export-guide.html을 열며, 가이드가 그 표시를 보고 결과(답·접수번호·스크롤)를 되살린다.
        const showGuideReturn = (anchorEl) => {
            if (window.egLeadSource !== 'export_guide' || !anchorEl) return;
            try { if (!sessionStorage.getItem('egNow')) return; } catch (err) { return; }
            if (document.getElementById('egBackResult')) return;
            const back = document.createElement('a');
            back.id = 'egBackResult';
            back.className = 'btn btn-primary eg-back-result';
            back.href = 'export-guide.html';
            back.textContent = '수출 가이드 결과로 돌아가기';
            back.addEventListener('click', () => {
                try { sessionStorage.setItem('egReturn', '1'); } catch (err) {}
            });
            anchorEl.insertAdjacentElement('afterend', back);
        };

        form.addEventListener('submit', (e) => {
            e.preventDefault();

            // Honeypot: real users never fill this hidden field. Bots that do are dropped silently.
            const honeypot = document.getElementById('website').value;
            if (honeypot) {
                return;
            }

            // Basic Validation Check
            const company = document.getElementById('company').value;
            const name = document.getElementById('name').value;
            const phone = document.getElementById('phone').value;
            const email = document.getElementById('email').value;
            // 상담 요청 내용은 선택 항목이다(동의문 '상담 요청 내용 (선택)'과 같게).

            const privacyAgreement = document.getElementById('privacy-agreement').checked;

            // Google Apps Script Web App URL
            // 2026-11-30부터 수출 가이드와 같은 웹 앱(export-guide-apps-script.gs, action=consult → 'Consultations' 탭).
            // 옛 상담 전용 주소: https://script.google.com/macros/s/AKfycbwEGwrbz9cz7T5frNPEV5eaKwmNg-FONevt0blmIJfqow9apbYj7Mwi8NRWQGa_xSZb/exec
            const scriptURL = 'https://script.google.com/macros/s/AKfycbw4X0zifJC896j7imvZxbblBC1wA-M0m3ZjB_G2I7MRQQ3yRS-TQdRFTzfnXnhKCtuxAA/exec';

            if (company.trim() && name.trim() && phone.trim() && email.trim() && privacyAgreement) {
                const submitBtn = form.querySelector('button[type="submit"]');
                const originalBtnText = submitBtn.innerText;

                // Loading State
                submitBtn.disabled = true;
                submitBtn.innerText = '전송 중...';
                setStatus('', '');

                // Use URLSearchParams for x-www-form-urlencoded (more reliable for Google Apps Script)
                const formData = new FormData(form);
                const data = new URLSearchParams(formData);
                data.set('privacy_agreement', 'Y');
                data.set('action', 'consult');
                const incBox = document.getElementById('egIncludeReports');
                const includeReports = !incBox || incBox.checked;
                let attachedCount = 0;
                if (includeReports) {
                    if (window.egSelfCheckJson) {
                        data.set('selfcheck_report', window.egSelfCheckJson);
                        attachedCount++;
                    }
                    if (window.egReportJson) {
                        data.set('guide_report', window.egReportJson);
                        attachedCount++;
                    }
                    if (window.egPlanReportJson) {
                        data.set('plan_report', window.egPlanReportJson);
                        attachedCount++;
                    }
                }

                // Check if scriptURL is set (simple check)
                if (scriptURL === 'YOUR_GOOGLE_SCRIPT_URL_HERE' || !scriptURL.includes('script.google.com')) {
                    setStatus('error', '상담 신청을 접수할 수 없습니다. 카카오톡이나 이메일로 문의해 주세요.');
                    submitBtn.disabled = false;
                    submitBtn.innerText = originalBtnText;
                    return;
                }

                fetch(scriptURL, {
                    method: 'POST',
                    body: data
                })
                    .then(response => response.json())
                    .then(response => {
                        if (response.result === 'success') {
                            setStatus('success', attachedCount
                                ? `감사합니다, ${name}님. 상담 신청이 접수되었으며 완료하신 결과(PDF·TXT)를 입력하신 이메일로도 함께 보내드렸습니다. 빠른 시일 내에 연락드리겠습니다.`
                                : `감사합니다, ${name}님. 상담 신청이 접수되었습니다. 빠른 시일 내에 연락드리겠습니다.`);
                            form.reset();
                            window.egReportJson = '';
                            window.egSelfCheckJson = '';
                            window.egPlanReportJson = '';
                            // 방문 통계: 상담 신청 1건 기록 (개인정보는 전송하지 않음)
                            try { if (typeof gtag === 'function') { gtag('event', 'generate_lead', window.egLeadSource ? { form_name: 'consulting', lead_source: window.egLeadSource } : { form_name: 'consulting' }); } } catch (e) {}
                            // 수출 가이드에서 넘어온 신청이면 '가이드 결과로 돌아가기' 단추를 보여 준다(2026-11-30 작가님).
                            // 홈에서 직접 신청한 경우에는 나오지 않는다. 결과는 그 탭의 sessionStorage 'egNow'로 되살린다.
                            showGuideReturn(statusEl);
                        } else {
                            throw new Error(response && response.error ? String(response.error) : 'unknown error');
                        }
                        submitBtn.disabled = false;
                        submitBtn.innerText = originalBtnText;
                    })
                    .catch(error => {
                        console.error('Consulting form submission failed:', error.message);
                        setStatus('error', '상담 신청 접수에 실패했습니다. 잠시 후 다시 시도하시거나 카카오톡/이메일로 문의해 주세요.');
                        submitBtn.disabled = false;
                        submitBtn.innerText = originalBtnText;
                    });
            } else {
                setStatus('error', '필수 정보(기업명, 담당자 성함, 연락처, 이메일)를 모두 입력하고 개인정보 수집·이용에 동의해 주세요.');
            }
        });
    }

    // Smooth Scrolling for Anchor Links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();

            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const targetElement = document.querySelector(targetId);

            if (targetElement) {
                // Header height offset calculation (header is not fixed on mobile)
                const headerOffset = window.matchMedia('(max-width: 768px)').matches ? 0 : 80;
                const elementPosition = targetElement.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                window.scrollTo({
                    top: offsetPosition,
                    behavior: prefersReducedMotion() ? "auto" : "smooth"
                });
                if (this.classList.contains('skip-link')) {
                    targetElement.focus({ preventScroll: true });
                }
            }
        });
    });

    // Scroll Animation Observer (Optional Enhancement)
    const observerOptions = {
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.about-card, .service-item').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });

    // Add visible class styling dynamically
    const style = document.createElement('style');
    style.innerHTML = `
        .visible {
            opacity: 1 !important;
            transform: translateY(0) !important;
        }
    `;
    document.head.appendChild(style);
});

// '동작 줄이기' 설정이면 부드러운 스크롤을 쓰지 않는다
function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 이력서 모달 열기/닫기 (브라우저 뒤로가기 버튼으로도 닫히도록 history 항목을 하나 쌓는다)
let modalOpener = null;
function openResumeModal() {
    const modal = document.getElementById('resumeModal');
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modal.scrollTop = 0;
    modalOpener = document.activeElement;
    const closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
    try { history.pushState({ resume: true }, ''); } catch (e) {}
}

function hideResumeModal() {
    const modal = document.getElementById('resumeModal');
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (modalOpener && document.contains(modalOpener)) modalOpener.focus({ preventScroll: true });
    modalOpener = null;
}

function closeResumeModal() {
    const modal = document.getElementById('resumeModal');
    if (!modal.classList.contains('active')) return;
    if (history.state && history.state.resume) {
        history.back(); // popstate 핸들러가 모달을 닫는다
    } else {
        hideResumeModal();
    }
}

window.addEventListener('popstate', () => {
    const resumeModal = document.getElementById('resumeModal');
    if (resumeModal && resumeModal.classList.contains('active') && !(history.state && history.state.resume)) {
        hideResumeModal();
    }
    const aiModal = document.getElementById('aiInfoModal');
    if (aiModal && aiModal.classList.contains('active') && !(history.state && history.state.aiInfo)) {
        hideAiInfoModal();
    }
});

function closeResumeModalOnOverlay(event) {
    if (event.target.id === 'resumeModal') {
        closeResumeModal();
    }
}

// AI 수출정보 모달 열기/닫기
let aiModalOpener = null;
function openAiInfoModal() {
    const modal = document.getElementById('aiInfoModal');
    if (!modal) return;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modal.scrollTop = 0;
    const list = modal.querySelector('.ai-modal-list');
    if (list) list.scrollTop = 0;
    aiModalOpener = document.activeElement;
    const closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
    try { history.pushState({ aiInfo: true }, ''); } catch (e) {}
}

function hideAiInfoModal() {
    const modal = document.getElementById('aiInfoModal');
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (aiModalOpener && document.contains(aiModalOpener)) aiModalOpener.focus({ preventScroll: true });
    aiModalOpener = null;
}

function closeAiInfoModal() {
    const modal = document.getElementById('aiInfoModal');
    if (!modal || !modal.classList.contains('active')) return;
    if (history.state && history.state.aiInfo) {
        history.back();
    } else {
        hideAiInfoModal();
    }
}

function closeAiInfoModalOnOverlay(event) {
    if (event.target.id === 'aiInfoModal') {
        closeAiInfoModal();
    }
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeAiInfoModal();
        closeResumeModal();
        return;
    }
    // 팝업이 열려 있는 동안 Tab 키가 팝업 밖으로 나가지 않게 한다
    if (e.key !== 'Tab') return;
    const modal = document.querySelector('#aiInfoModal.active, #resumeModal.active');
    if (!modal) return;
    const items = modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
    }
});

// 개인정보 상세 보기 토글 함수
function togglePrivacy() {
    const detail = document.getElementById('privacy-detail');
    if (detail.style.display === 'none') {
        detail.style.display = 'block';
    } else {
        detail.style.display = 'none';
    }
}
// 맨 위로 버튼: 300px 이상 내려가면 왼쪽 아래에 나타난다
(function () {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'to-top';
    btn.setAttribute('aria-label', '맨 위로');
    btn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
    document.body.appendChild(btn);
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }));
    const toggle = () => btn.classList.toggle('show', window.scrollY > 300);
    window.addEventListener('scroll', toggle, { passive: true });
    toggle();
})();


// 상담 신청 양식 펼치기/접기 (PC·모바일 공통) (주소가 #contact 이거나 '상담 신청' 링크를 누르면 바로 펼친다)
(function () {
    var btn = document.getElementById('contactToggle');
    var wrap = document.getElementById('contactFormWrap');
    if (!btn || !wrap) return;
    function setOpen(open, scroll) {
        wrap.classList.toggle('is-collapsed', !open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.textContent = open ? '신청 양식 접기' : '상담 신청하기';
        if (open && scroll) {
            btn.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        }
    }
    btn.addEventListener('click', function () {
        setOpen(wrap.classList.contains('is-collapsed'), true);
    });
    var closeBtn = document.getElementById('contactClose');
    if (closeBtn) closeBtn.addEventListener('click', function () {
        setOpen(false, false);
        btn.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        btn.focus({ preventScroll: true });
    });
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href="#contact"]');
        if (a) setOpen(true, false);
    });
    // 주소의 #contact 로 들어와 펼친 뒤에는, 다 불러온 다음 주소에서 #contact 만 지운다(2026-12-10 작가님).
    // 그대로 두면 새로고침·다른 쪽 갔다 뒤로 오기·휴대폰 탭 다시 열기 때마다 양식이 펼쳐져
    // 그냥 홈을 내려온 사람도 펼친 양식을 보게 된다. 처음 들어올 때의 펼침·이동은 그대로다.
    function dropHash() {
        if (location.hash === '#contact' && window.history && history.replaceState) {
            history.replaceState(history.state, '', location.pathname + location.search);
        }
    }
    if (location.hash === '#contact') {
        setOpen(true, false);
        if (document.readyState === 'complete') setTimeout(dropHash, 300);
        else window.addEventListener('load', function () { setTimeout(dropHash, 300); });
    }
    window.addEventListener('hashchange', function () {
        if (location.hash === '#contact') { setOpen(true, false); setTimeout(dropHash, 300); }
    });
    // 적던 내용(브라우저가 되살린 값 포함)이 있으면 펼친 채 두고, 없으면 뒤로 와서 되살아난 화면(bfcache)에서도 접는다.
    function hasInput() {
        var form = document.getElementById('consultingForm');
        if (!form) return false;
        var els = form.querySelectorAll('input[type="text"], input[type="tel"], input[type="email"], textarea');
        for (var i = 0; i < els.length; i++) {
            if (els[i].id !== 'website' && els[i].value.trim()) return true;
        }
        return false;
    }
    window.addEventListener('pageshow', function (e) {
        if (location.hash === '#contact') return;
        if (hasInput()) setOpen(true, false);
        else if (e.persisted) setOpen(false, false);
    });
})();

// 방문 통계: 카카오톡 문의(오픈채팅) 링크 클릭 1건 기록. 개인정보는 보내지 않는다.
// GA 이벤트 이름 'kakao_click', 매개변수 link_area = 'home_contact'(홈 상담 영역) / 'page_cta'(하위 페이지 하단 상담 안내).
(function () {
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href*="open.kakao.com"]');
        if (!a) return;
        try {
            if (typeof gtag === 'function') {
                gtag('event', 'kakao_click', {
                    link_area: a.closest('.eg-consult') ? 'export_guide' : a.closest('#contact') ? 'home_contact' : (a.closest('.pf-cta') ? 'page_cta' : 'other'),
                    transport_type: 'beacon'
                });
            }
        } catch (err) {}
    });
})();

// 셀프체크·수출 가이드·90일 수출 실행계획에서 '상담 신청'으로 넘어오거나 이 기기에서 완료한 결과가 있으면
// 모든 완료 결과(셀프체크·수출 가이드·90일 계획)를 함께 모아 신청자와 오주현 경영지도사 이메일에 PDF·TXT로 발송한다.
(function () {
    var SC_NAMES = ['', '제품·스펙 자료', '수출 견적 기준', 'HS코드 확인', '해외인증·규제 점검', '법령·거래 리스크',
        '수출·외환 인프라', '시장·판매 채널', '제작·운영 자금', '대금·환리스크 대비', '우대·지원제도 확인'];
    function validJson(raw) {
        if (!raw) return '';
        try { var o = JSON.parse(raw); return (o && typeof o === 'object') ? raw : ''; } catch (e) { return ''; }
    }
    function fallbackSelfCheck() {
        try {
            var o = JSON.parse(localStorage.getItem('rmSelfCheck') || 'null');
            if (!o || !o.ans || typeof o.ans !== 'object' || !Array.isArray(o.no)) return '';
            var yes = [], items = [];
            var na = 0;
            for (var i = 1; i <= 10; i++) {
                if (o.ans[i] === 'x') { na++; continue; }   // '해당 없음'은 항목에서 뺀다(2026-12-15)
                var v = o.ans[i] === 'y' ? 'y' : 'n';
                if (v === 'y') yes.push(i + '번');
                items.push({ n: i, name: SC_NAMES[i] || '', val: v, guide: '' });
            }
            var tallyTxt = na ? ('‘예’ ' + yes.length + ' / 해당 ' + (10 - na) + '문항(해당 없음 ' + na + ')') : ('‘예’ ' + yes.length + ' / 전체 10문항');
            var sum = [
                '[1단계 수출 역량 체크(10문항) 요약] (' + (o.t || '') + ' · ' + tallyTxt + ')',
                '- 예(준비됨): ' + (yes.length ? yes.join(', ') : '없음'),
                '- 아직(확인 필요): ' + (o.no.length ? o.no.map(function (n) { return n + '번(' + (SC_NAMES[n] || '') + ')'; }).join(', ') : '없음(모두 예)')
            ].join('\n');
            return JSON.stringify({
                v: '1', t: o.t || '', at: o.at || '', yesCount: yes.length, total: 10 - na,
                tally: tallyTxt, no: o.no, focus: null, items: items, summary: sum
            });
        } catch (e) { return ''; }
    }

    var text = '';
    var src = '';
    var scJson = '';
    var reportJson = '';
    var planJson = '';
    try {
        text = sessionStorage.getItem('egHandoff') || '';
        sessionStorage.removeItem('egHandoff');
        src = sessionStorage.getItem('egHandoffSrc') || '';
        sessionStorage.removeItem('egHandoffSrc');

        scJson = validJson(sessionStorage.getItem('rmScReport') || '');
        sessionStorage.removeItem('rmScReport');
        if (!scJson) scJson = validJson(localStorage.getItem('rmSelfCheckReport') || '') || fallbackSelfCheck();

        reportJson = validJson(sessionStorage.getItem('egReport') || '');
        sessionStorage.removeItem('egReport');
        if (!reportJson) reportJson = validJson(localStorage.getItem('egLastReport') || '');

        planJson = validJson(sessionStorage.getItem('xpReport') || '');
        sessionStorage.removeItem('xpReport');
        if (!planJson) planJson = validJson(localStorage.getItem('xpLastReport') || '');
    } catch (e) { return; }

    var msg = document.getElementById('message');
    var wrap = document.getElementById('contactFormWrap');
    var form = document.getElementById('consultingForm');
    if (!msg || !wrap || !form) return;

    var parts = [];
    if (scJson) { window.egSelfCheckJson = scJson; parts.push('1단계 셀프체크'); }
    if (reportJson) { window.egReportJson = reportJson; parts.push('수출 가이드 전체 결과'); }
    if (planJson) { window.egPlanReportJson = planJson; parts.push('90일 수출 실행계획'); }

    if (!text && !parts.length) return;

    if (text) {
        window.egLeadSource = src === 'roadmap_check' ? 'roadmap_check' : src === 'export_plan' ? 'export_plan' : 'export_guide';
        // 요약 끝에 '(상담 요청 추가 내용): '을 붙여 이어서 적게 하고, 처음 칸을 누르면 커서를 맨 끝(그 문구 뒤)에 둔다(2026-11-22 작가님)
        var TAIL = '\n(상담 요청 추가 내용): ';
        var bodyTxt = text;
        if (parts.length > 1) {
            bodyTxt = '[함께 전달되는 결과: ' + parts.join(' · ') + ']\n' + bodyTxt;
        }
        if (!msg.value.trim()) {
            msg.value = bodyTxt.slice(0, 1500 - TAIL.length) + TAIL;
            var placed = false;
            msg.addEventListener('focus', function () {
                if (placed) return;
                placed = true;
                setTimeout(function () {
                    var end = msg.value.length;
                    try { msg.setSelectionRange(end, end); } catch (e) {}
                    msg.scrollTop = msg.scrollHeight;
                }, 0);
            });
        }
    }

    var note = document.createElement('div');
    note.className = 'eg-handoff';
    note.setAttribute('role', 'status');
    var leadP = document.createElement('p');
    leadP.style.margin = '0';
    if (text) {
        leadP.textContent = src === 'export_plan'
            ? '90일 수출 실행계획의 진행 상황을 \'상담 요청 내용\'에 넣어 두었습니다. 맨 끝 \'(상담 요청 추가 내용):\' 뒤에 이어서 적어 주세요. 기업명·성함·연락처·이메일은 직접 입력해 주세요.'
            : src === 'roadmap_check'
            ? '1단계 수출 역량 진단 체크 결과를 \'상담 요청 내용\'에 넣어 두었습니다. 맨 끝 \'(상담 요청 추가 내용):\' 뒤에 이어서 적어 주세요. 기업명·성함·연락처·이메일은 직접 입력해 주세요.'
            : '수출 가이드 결과 요약을 \'상담 요청 내용\'에 넣어 두었습니다. 맨 끝 \'(상담 요청 추가 내용):\' 뒤에 이어서 적어 주세요. 기업명·성함·연락처·이메일은 직접 입력해 주세요.';
        note.appendChild(leadP);
    }
    if (parts.length) {
        var lbl = document.createElement('label');
        lbl.style.display = 'flex';
        lbl.style.alignItems = 'flex-start';
        lbl.style.gap = '8px';
        lbl.style.marginTop = text ? '8px' : '0';
        lbl.style.cursor = 'pointer';
        lbl.style.fontWeight = '600';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.id = 'egIncludeReports';
        cb.checked = true;
        cb.style.marginTop = '3px';
        cb.style.flexShrink = '0';
        var span = document.createElement('span');
        span.textContent = '완료한 결과 함께 발송 (' + parts.join(' · ') + ') — 상담 신청 시 신청자 이메일과 오주현 경영지도사에게 PDF·TXT 파일로 함께 보내드립니다.';
        lbl.appendChild(cb);
        lbl.appendChild(span);
        note.appendChild(lbl);
    }
    form.insertBefore(note, form.firstChild);

    if (!text) return;

    // 양식을 펼친 채로 '상담 요청 내용'이 든 신청서 첫머리(이 안내 문구)로 바로 이동한다.
    // 예전에는 단추 클릭으로 펼친 뒤 브라우저가 주소의 #contact(Contact Info 맨 위)로 다시 끌어올려,
    // 카카오톡·이메일 단추부터 보이고 양식은 한참 아래에 있었다(2026-11-24 작가님).
    var toggle = document.getElementById('contactToggle');
    wrap.classList.remove('is-collapsed');
    if (toggle) {
        toggle.setAttribute('aria-expanded', 'true');
        toggle.textContent = '신청 양식 접기';
    }
    function goForm() {
        note.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    goForm();
    // 주소의 #contact 로 브라우저가 페이지를 다 불러온 뒤 다시 옮기므로, 불러오기가 끝난 뒤 한 번 더 맞춘다.
    // '상담 요청 내용' 칸에는 자동으로 커서를 두지 않는다. 자동 포커스하면 칸 안이 맨 끝으로 내려가
    // 요약의 처음 부분이 안 보였다(2026-11-24 작가님). 칸 안은 맨 위(요약 첫 줄)부터 보이게 두고,
    // 방문자가 칸을 처음 누를 때 위 focus 처리로 커서가 맨 끝('(상담 요청 추가 내용): ' 뒤)에 간다.
    function goCaret() {
        goForm();
        msg.scrollTop = 0;
    }
    if (document.readyState === 'complete') setTimeout(goCaret, 0);
    else window.addEventListener('load', function () { setTimeout(goCaret, 0); });
})();

// 홈 로고: 홈 안(#about·#services·#contact 등)에서 누르면 맨 위로 올리고 주소의 # 구간을 지운다.
// 새로고침·history 항목 추가 없이 처리(앱 설치 환경의 뒤로가기 동작 유지). Ctrl/⌘ 클릭은 브라우저 기본 동작.
(function () {
    var logo = document.getElementById('logoHome');
    if (!logo) return;
    logo.addEventListener('click', function (e) {
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (location.hash && window.history && history.replaceState) {
            history.replaceState(history.state, '', location.pathname + location.search);
        }
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
})();

// 홈 '최신 보도·기고문' 카드의 '기사 더 보기': 이전 기사 목록(#writingArchive)을 펼치고 접는다.
(function () {
    var btn = document.getElementById('writingArchiveToggle');
    var box = document.getElementById('writingArchive');
    if (!btn || !box) return;
    btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        box.hidden = !open;
        btn.firstChild.nodeValue = open ? '목록 접기 ' : '기사 더 보기 ';
    });
})();

// 홈 '감사와 응원의 한마디': 처음엔 3개만 보이고 '후기 더 보기'로 나머지를 펼친다(2026-12-03)
(function () {
    var btn = document.getElementById('voiceToggle');
    var grid = document.getElementById('voiceGrid');
    if (!btn || !grid) return;
    var extra = grid.querySelectorAll('.voice-card:not(.voice-card-pc)').length - 3;
    if (extra <= 0) { btn.hidden = true; return; }
    grid.classList.add('is-collapsible');
    btn.hidden = false;
    btn.firstChild.nodeValue = '후기 더 보기 (' + extra + ') ';
    btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        grid.classList.toggle('is-open', open);
        btn.firstChild.nodeValue = open ? '후기 접기 ' : '후기 더 보기 (' + extra + ') ';
    });
})();
