/**
 * 참여 기능 — 퀴즈 · 설문
 *
 * 서버 없이도 화면과 인터랙션이 모두 동작하도록 만들었습니다.
 * 응답은 지금은 이 브라우저(localStorage)에만 저장됩니다.
 * 실제 운영에서는 save() 한 곳만 인트라넷 게시판/집계 API 호출로 바꾸면 됩니다.
 */
(() => {
  'use strict';

  const PREFIX = 'kepco-webzine:';

  // ---- 저장소 (사생활 보호 모드 등에서 실패해도 화면은 그대로 동작) ----------
  const load = (key) => {
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };

  const save = (key, value) => {
    // TODO(운영): 집계 서버로 전송 — 예) fetch(`/webzine/api/${key}`, { method: 'POST', body: JSON.stringify(value) })
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      /* 저장 실패는 무시 */
    }
  };

  // ---- 퀴즈 ----------------------------------------------------------------
  document.querySelectorAll('[data-quiz]').forEach((quiz) => {
    const quizId = quiz.getAttribute('data-quiz');
    const id = `quiz:${quizId}`;
    const items = [...quiz.querySelectorAll('[data-quiz-item]')];
    const result = quiz.querySelector('[data-quiz-result]');
    const score = quiz.querySelector('[data-score]');
    const enter = quiz.querySelector('[data-quiz-enter]');
    const reset = quiz.querySelector('[data-quiz-reset]');
    let { answers = {} } = load(id) || {};

    const answerOf = (item) => Number(item.getAttribute('data-answer'));

    const mark = (item, picked) => {
      const correct = answerOf(item);
      const feedback = item.querySelector('[data-feedback]');
      const hint = item.querySelector('[data-hint]');
      const right = picked === correct;

      item.querySelectorAll('[data-choice]').forEach((btn) => {
        const n = Number(btn.getAttribute('data-choice'));
        btn.disabled = true;
        btn.classList.toggle('is-correct', n === correct);
        btn.classList.toggle('is-wrong', n === picked && !right);
        btn.setAttribute('aria-pressed', String(n === picked));
      });

      feedback.textContent = right ? '정답이에요!' : `아쉬워요. 정답은 ${correct + 1}번이에요.`;
      feedback.className = `quiz__feedback ${right ? 'is-correct' : 'is-wrong'}`;
      hint.hidden = right;
    };

    const summary = () => {
      const total = items.length;
      if (Object.keys(answers).length < total) {
        result.hidden = true;
        return;
      }
      const correct = items.filter((item, i) => answers[i] === answerOf(item)).length;
      // 응모 여부는 응모 폼(event-entry.js)이 남긴 기록으로 판단
      const entered = !!load(`entry:${quizId}`);
      result.hidden = false;
      if (entered && correct === total) {
        score.textContent = `${total}문제 모두 정답! 응모가 접수되었어요.`;
        enter.hidden = true;
      } else if (correct === total) {
        score.textContent = `${total}문제 모두 정답이에요. 아래 응모 폼을 작성해 주세요!`;
        enter.hidden = false;
      } else {
        score.textContent = `${total}문제 중 ${correct}문제를 맞혔어요. 다시 풀어 볼까요?`;
        enter.hidden = true;
      }
    };

    items.forEach((item, i) => {
      item.querySelectorAll('[data-choice]').forEach((btn) => {
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => {
          const picked = Number(btn.getAttribute('data-choice'));
          answers[i] = picked;
          save(id, { answers });
          mark(item, picked);
          summary();
        });
      });
      if (answers[i] !== undefined) mark(item, answers[i]);
    });

    // 응모가 접수되면 결과 문구를 다시 계산
    window.addEventListener('webzine:entry', summary);

    reset.addEventListener('click', () => {
      answers = {};
      save(id, { answers });
      items.forEach((item) => {
        item.querySelectorAll('[data-choice]').forEach((btn) => {
          btn.disabled = false;
          btn.classList.remove('is-correct', 'is-wrong');
          btn.setAttribute('aria-pressed', 'false');
        });
        const feedback = item.querySelector('[data-feedback]');
        feedback.textContent = '';
        feedback.className = 'quiz__feedback';
        item.querySelector('[data-hint]').hidden = true;
      });
      result.hidden = true;
      const first = quiz.querySelector('[data-choice]');
      if (first) first.focus();
    });

    summary();
  });

  // ---- 설문 ----------------------------------------------------------------
  document.querySelectorAll('[data-poll]').forEach((form) => {
    const id = `poll:${form.getAttribute('data-poll')}`;
    const status = form.querySelector('[data-poll-status]');
    const submit = form.querySelector('button[type="submit"]');
    const inputs = [...form.querySelectorAll('input[type="radio"]')];

    const lock = (value) => {
      inputs.forEach((input) => {
        input.checked = input.value === value;
        input.disabled = true;
      });
      submit.disabled = true;
      submit.textContent = '투표 완료';
      status.textContent = '투표해 주셔서 고마워요. 결과는 다음 호에서 공개해요.';
    };

    // 저장된 표가 지금 보기 중에 있을 때만 ‘투표 완료’로 표시 (기사 구성이 바뀐 경우 대비)
    const saved = load(id);
    if (saved && saved.vote && inputs.some((input) => input.value === saved.vote)) lock(saved.vote);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const picked = form.querySelector('input[type="radio"]:checked');
      if (!picked) {
        status.textContent = '좋았던 기사를 하나 골라 주세요.';
        inputs[0].focus();
        return;
      }
      save(id, { vote: picked.value });
      lock(picked.value);
    });
  });
})();
