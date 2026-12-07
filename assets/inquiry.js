/* Lee Ji Hwan — enquiry
   작품 페이지: 메일 앱이 없는 기기에서도 문의를 보낼 수 있게 본문을 복사해 준다.
   문의 페이지: 이름·이메일·작품·메시지를 받아 메일 초안으로 만들고, 복사도 제공한다.
   서버가 없는 정적 사이트이므로 어디에도 저장하지 않는다. */
(function () {
  'use strict';

  var EMAIL = 'e.zy@kakao.com';
  var docEl = document.documentElement;

  function kr() { return docEl.getAttribute('data-lang') === 'kr'; }

  function copy(text, btn, okEn, okKr) {
    function done() {
      var old = btn.textContent;
      btn.textContent = kr() ? okKr : okEn;
      btn.classList.add('is-done');
      setTimeout(function () { btn.textContent = old; btn.classList.remove('is-done'); }, 2200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }

    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  /* ---- work page: copy the enquiry already prepared for the mail link ---- */
  var copyBtn = document.getElementById('wp-copy');
  if (copyBtn) {
    copyBtn.hidden = false;
    copyBtn.addEventListener('click', function () {
      var data = window.__enquiry;
      if (!data) {
        var a = document.getElementById('wp-inquire');
        if (!a) return;
        var href = a.getAttribute('href') || '';
        var q = href.indexOf('?');
        var params = new URLSearchParams(q > -1 ? href.slice(q + 1) : '');
        data = { subject: params.get('subject') || '', body: params.get('body') || '' };
      }
      var text = (kr() ? '받는 사람: ' + EMAIL + '\n제목: ' : 'To: ' + EMAIL + '\nSubject: ') +
                 data.subject + '\n\n' + data.body;
      copy(text, copyBtn, 'Copied', '복사했습니다');
    });
  }

  /* ---- contact page: build the message ---- */
  var form = document.getElementById('inq-form');
  if (!form) return;

  var fName = document.getElementById('inq-name');
  var fMail = document.getElementById('inq-mail');
  var fWork = document.getElementById('inq-work');
  var fMsg = document.getElementById('inq-msg');

  var qp = new URLSearchParams(location.search);
  var w = qp.get('work');
  if (w && fWork) fWork.value = w;

  function compose() {
    var name = (fName && fName.value || '').trim();
    var mail = (fMail && fMail.value || '').trim();
    var work = (fWork && fWork.value || '').trim();
    var msg = (fMsg && fMsg.value || '').trim();
    var subject, body;
    if (kr()) {
      subject = '[작품 문의]' + (work ? ' ' + work : '');
      body = '안녕하세요.\n\n' +
             (work ? work + ' 작품을 문의드립니다.\n\n' : '작품을 문의드립니다.\n\n') +
             (msg ? msg + '\n\n' : '') +
             '성함: ' + name + '\n' +
             '이메일: ' + mail + '\n' +
             '배송지: \n\n감사합니다.';
    } else {
      subject = 'Enquiry' + (work ? ': ' + work : ' — Lee Ji Hwan');
      body = 'Hello,\n\n' +
             (work ? 'I am writing about ' + work + '.\n\n' : 'I am writing about your work.\n\n') +
             (msg ? msg + '\n\n' : '') +
             'Name: ' + name + '\n' +
             'Email: ' + mail + '\n' +
             'Delivery city: \n\nThank you.';
    }
    return { subject: subject, body: body };
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = compose();
    location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(d.subject) +
                    '&body=' + encodeURIComponent(d.body);
  });

  var copyBtn2 = document.getElementById('inq-copy');
  if (copyBtn2) {
    copyBtn2.addEventListener('click', function () {
      var d = compose();
      var text = (kr() ? '받는 사람: ' + EMAIL + '\n제목: ' : 'To: ' + EMAIL + '\nSubject: ') +
                 d.subject + '\n\n' + d.body;
      copy(text, copyBtn2, 'Copied', '복사했습니다');
    });
  }
})();
