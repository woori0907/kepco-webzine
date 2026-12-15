/**
 * EVENT 응모 폼 + 응모 한마디(댓글) 목록
 *
 * 저장 방식은 응모 영역의 data-store 값으로 고릅니다 (src/content/issue.mjs의 entry.store).
 *   local  — 이 브라우저(localStorage)에만 저장. 인터넷·서버 없이 시연할 때 씁니다.
 *   sheets — 구글 스프레드시트(Apps Script 웹 앱)로 보냅니다. data-endpoint에 웹 앱 주소.
 *            시트 쪽 코드는 tools/apps-script/event-entry.gs, 설정 방법은 README.
 * 다른 서버(사내 게시판 등)로 바꿀 때는 STORES에 같은 모양(submit · list)을 하나 더 만들면 됩니다.
 *
 * 시연 데이터 지우기: 주소 끝에 ?reset 을 붙여 열면 이 브라우저의 응모 기록이 지워집니다.
 */
(() => {
  'use strict';

  const section = document.querySelector('[data-entry]');
  if (!section) return;

  const PREFIX = 'kepco-webzine:';
  const PAGE = 5;
  const eventId = section.getAttribute('data-entry');
  const MINE = `entry:${eventId}`;      // 내 응모 접수증
  const ALL = `entries:${eventId}`;     // (local 전용) 이 브라우저에 쌓인 응모 전체

  // ---- 저장소 도우미 -------------------------------------------------------
  const load = (key) => {
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };

  const store = (key, value) => {
    try {
      if (value === null) window.localStorage.removeItem(PREFIX + key);
      else window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  };

  if (/[?&]reset\b/.test(window.location.search)) {
    store(MINE, null);
    store(ALL, null);
    store(`quiz:${eventId}`, null);
  }

  const digits = (value) => String(value || '').replace(/\D/g, '');

  const formatPhone = (value) => {
    const d = digits(value).slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
    const mid = d.length === 10 ? 6 : 7;
    return `${d.slice(0, 3)}-${d.slice(3, mid)}-${d.slice(mid)}`;
  };

  const maskName = (name) => {
    const chars = [...String(name).trim()];
    if (chars.length <= 1) return '*';
    if (chars.length === 2) return `${chars[0]}*`;
    return chars[0] + '*'.repeat(chars.length - 2) + chars[chars.length - 1];
  };

  const maskPhone = (phone) => {
    const d = digits(phone);
    return `${d.slice(0, 3)}-****-${d.slice(-4)}`;
  };

  const formatDate = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}.`;
  };

  const fail = (code, message) => Promise.reject(Object.assign(new Error(message), { code }));

  // Apps Script 웹 앱 호출 — 본문을 text/plain으로 보내 사전 요청(CORS preflight) 없이 동작
  const request = (method, payload) => {
    const endpoint = section.getAttribute('data-endpoint');
    if (!endpoint) return fail('network', '응모 접수 주소가 설정되지 않았어요.');
    const controller = window.AbortController ? new AbortController() : null;
    const timer = controller && setTimeout(() => controller.abort(), 10000);
    let url = endpoint;
    const options = { method, signal: controller && controller.signal };
    if (method === 'GET') {
      url += `${url.includes('?') ? '&' : '?'}action=${payload.action}&eventId=${encodeURIComponent(payload.eventId)}`;
    } else {
      options.body = JSON.stringify(payload);
    }
    return fetch(url, options)
      .then((r) => r.json())
      .catch(() => fail('network', '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'))
      .then(
        (res) => { clearTimeout(timer); return res; },
        (e) => { clearTimeout(timer); throw e; }
      );
  };

  // ---- 저장 방식 -----------------------------------------------------------
  // submit(entry) → Promise<{ no }> · 실패 시 Error(code: 'duplicate' | 'network' | 'storage')
  // list()        → Promise<[{ name, org, text, date }]>  (최신순, 이름은 가리지 않은 채로 와도 됨)
  const STORES = {
    local: {
      submit(entry) {
        const entries = load(ALL) || [];
        if (entries.some((item) => digits(item.phone) === digits(entry.phone))) {
          return fail('duplicate', '이미 응모한 연락처예요.');
        }
        const prefix = /churu/.test(eventId) ? 'CH' : 'EV';
        const no = `${prefix}${eventId.replace(/\D/g, '').slice(2)}-${String(entries.length + 1).padStart(4, '0')}`;
        entries.push({ no, ...entry });
        if (!store(ALL, entries)) return fail('storage', '이 브라우저에 저장할 수 없어요. 사생활 보호 모드를 끄고 다시 시도해 주세요.');
        return Promise.resolve({ no });
      },
      list() {
        let samples = [];
        const holder = section.parentNode.querySelector('[data-comments-samples]');
        try { samples = JSON.parse(holder ? holder.textContent : '[]'); } catch (e) { /* 샘플 없음 */ }
        const mine = (load(ALL) || []).map(({ name, org, text, date }) => ({ name, org, text, date }));
        return Promise.resolve([...mine, ...samples].sort((a, b) => new Date(b.date) - new Date(a.date)));
      },
    },

    sheets: {
      submit(entry) {
        return request('POST', { action: 'entry', eventId, entry }).then((res) => {
          if (res.ok) return { no: res.no };
          if (res.code === 'duplicate') return fail('duplicate', '이미 응모한 연락처예요.');
          return fail('server', res.message || '응모를 접수하지 못했어요.');
        });
      },
      list() {
        return request('GET', { action: 'comments', eventId }).then((res) => (res.ok ? res.comments || [] : []));
      },
    },
  };

  const backend = STORES[section.getAttribute('data-store')] || STORES.local;

  /** 요소 만들기 도우미 — el('p', { className: 'a' }, [자식…]) */
  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  // ---- 댓글 목록 ------------------------------------------------------------
  // 응모 한마디 목록이 없는 페이지(츄르를 찾아라)에서는 목록 부분을 건너뜀
  const box = document.querySelector('[data-comments]') || document.createElement('div');
  const hasComments = !!box.parentNode;
  const list = box.querySelector('[data-comments-list]');
  const count = box.querySelector('[data-comments-count]');
  const empty = box.querySelector('[data-comments-empty]');
  const more = box.querySelector('[data-comments-more]');
  let comments = [];
  let shown = 0;

  const commentItem = (c) => {
    const when = el('time', { dateTime: c.date, textContent: formatDate(c.date) });
    const head = el('p', { className: 'comments__meta' }, [
      el('b', { textContent: maskName(c.name) }),
      ...(c.org ? [el('span', { textContent: c.org })] : []),
      when,
    ]);
    const body = el('p', { className: 'comments__text', textContent: c.text });
    return el('li', { className: 'comments__item' }, [head, body]);
  };

  const renderMore = () => {
    const next = comments.slice(shown, shown + PAGE);
    next.forEach((c) => list.appendChild(commentItem(c)));
    shown += next.length;
    more.hidden = shown >= comments.length;
  };

  const refresh = () => {
    if (!hasComments) return Promise.resolve();
    return backend.list().then((items) => {
      comments = items;
      shown = 0;
      list.innerHTML = '';
      count.textContent = comments.length ? `${comments.length}개` : '';
      empty.hidden = comments.length > 0;
      renderMore();
    }, () => {
      empty.hidden = false;
      empty.textContent = '한마디 목록을 불러오지 못했어요.';
    });
  };

  if (more) {
    more.addEventListener('click', () => {
      const first = shown;
      renderMore();
      const target = list.children[first];
      if (target) {
        target.setAttribute('tabindex', '-1');
        target.focus();
      }
    });
  }

  // ---- 응모 폼 -------------------------------------------------------------
  const form = section.querySelector('[data-entry-form]');
  const alertBox = form.querySelector('[data-entry-alert]');
  const done = section.querySelector('[data-entry-done]');
  const receipt = section.querySelector('[data-entry-receipt]');
  const submit = form.querySelector('[type="submit"]');
  const textCount = form.querySelector('[data-entry-count]');
  const helperDefault = {};
  // form.name은 폼 자체의 name 속성과 겹치므로 입력 칸을 따로 찾아 둡니다
  const input = Object.fromEntries(
    ['name', 'phone', 'org', 'text', 'agree', 'website'].map((key) => [key, form.querySelector(`[name="${key}"]`)])
  );

  const fieldOf = (name) => form.querySelector(`[data-field="${name}"]`);

  const setError = (name, message) => {
    const field = fieldOf(name);
    const helper = field.querySelector('.field__helper');
    if (!(name in helperDefault)) helperDefault[name] = helper.textContent;
    field.classList.toggle('is-error', !!message);
    helper.textContent = message || helperDefault[name];
    const control = field.querySelector('input, textarea');
    if (message) control.setAttribute('aria-invalid', 'true');
    else control.removeAttribute('aria-invalid');
  };

  const quizCleared = () => {
    const items = [...document.querySelectorAll('[data-quiz-item]')];
    return items.every((item) => !!item.querySelector('.choice.is-correct[aria-pressed="true"]'));
  };

  const validate = (data) => {
    const errors = {};
    const name = data.name.trim();
    if (!name) errors.name = '이름을 입력해 주세요.';
    else if ([...name].length < 2) errors.name = '이름을 두 글자 이상 입력해 주세요.';
    const phone = digits(data.phone);
    if (!phone) errors.phone = '연락처를 입력해 주세요.';
    else if (!/^01\d{8,9}$/.test(phone)) errors.phone = '휴대전화 번호 형식을 확인해 주세요. 예) 010-1234-5678';
    const text = data.text.trim();
    if (!text) errors.text = '한마디를 남겨 주세요.';
    else if (text.length < 5) errors.text = '다섯 글자 이상 남겨 주세요.';
    if (!data.agree) errors.agree = '개인정보 수집·이용에 동의해야 응모할 수 있어요.';
    return errors;
  };

  const readForm = () => ({
    name: input.name.value,
    phone: input.phone.value,
    org: input.org.value,
    text: input.text.value,
    agree: input.agree.checked,
  });

  const showDone = (mine) => {
    form.hidden = true;
    done.hidden = false;
    receipt.innerHTML = '';
    [['접수 번호', mine.no], ['이름', mine.name], ['연락처', mine.phone], ['접수일', formatDate(mine.date)]]
      .forEach(([label, value]) => {
        receipt.appendChild(el('div', {}, [
          el('dt', { textContent: label }),
          el('dd', { textContent: value }),
        ]));
      });
  };

  input.phone.addEventListener('input', () => {
    const formatted = formatPhone(input.phone.value);
    if (formatted !== input.phone.value) input.phone.value = formatted;
  });

  input.text.addEventListener('input', () => {
    textCount.textContent = `${input.text.value.length} / 200`;
  });

  ['name', 'phone', 'text'].forEach((name) => {
    input[name].addEventListener('blur', () => {
      if (!fieldOf(name).classList.contains('is-error')) return;
      setError(name, validate(readForm())[name]);
    });
  });

  input.agree.addEventListener('change', () => {
    if (input.agree.checked) setError('agree', '');
  });

  const showAlert = (message) => {
    alertBox.textContent = message;
    alertBox.hidden = false;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    alertBox.hidden = true;

    if (input.website.value) return; // 자동 입력 방지 칸이 채워짐 → 조용히 무시

    // 츄르를 찾아라: 츄르를 다 찾기 전에는 접수하지 않음 (churu.js가 data-churu-ready를 붙임)
    const churuPage = document.querySelector('[data-churu-page]');
    if (churuPage && !churuPage.hasAttribute('data-churu-ready')) {
      showAlert('츄르를 모두 찾아야 응모할 수 있어요.');
      return;
    }

    if (!quizCleared()) {
      showAlert('퀴즈 세 문제를 모두 맞혀야 응모할 수 있어요. 위의 퀴즈를 먼저 풀어 주세요.');
      return;
    }

    const data = readForm();
    const errors = validate(data);
    const order = ['name', 'phone', 'text', 'agree'];
    order.forEach((name) => setError(name, errors[name]));
    const firstError = order.find((name) => errors[name]);
    if (firstError) {
      fieldOf(firstError).querySelector('input, textarea').focus();
      return;
    }

    const entry = {
      name: data.name.trim(),
      phone: formatPhone(data.phone),
      org: data.org.trim(),
      text: data.text.trim(),
      agree: true,
      date: new Date().toISOString(),
    };
    // 츄르를 찾아라: 찾은 기록 증빙(브라우저 임의값 · 찾은 기사 · 확인값)을 함께 남김 — 추첨 때 대조용
    if (churuPage) entry.churu = churuPage.getAttribute('data-churu-proof') || '';

    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');

    backend.submit(entry).then((res) => {
      const mine = { no: res.no, name: entry.name, phone: maskPhone(entry.phone), date: entry.date };
      store(MINE, mine);   // 연락처는 가린 값만 접수증에 남김
      showDone(mine);
      done.focus();
      window.dispatchEvent(new CustomEvent('webzine:entry'));
      refresh();
    }, (error) => {
      if (error.code === 'duplicate') setError('phone', error.message);
      showAlert(error.message);
      if (error.code === 'duplicate') input.phone.focus();
    }).then(() => {
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
    });
  });

  const mine = load(MINE);
  if (mine) showDone(mine);
  refresh();
})();
