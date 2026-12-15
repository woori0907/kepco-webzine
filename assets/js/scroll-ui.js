/**
 * 스크롤에 따라 움직이는 고정 UI
 * - 헤더 · 하단 탭바: 아래로 내리면 숨기고, 위로 올리면 다시 표시 (본문을 가리지 않게)
 * - 목차가 열려 있거나 키보드 포커스가 안에 있으면 숨기지 않음
 * - [data-scroll-top] 버튼: 맨 위로 이동
 */
(() => {
  'use strict';

  const header = document.querySelector('[data-header]');
  const tabbar = document.querySelector('[data-tabbar]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const HIDE_AFTER = 160; // 이 위치보다 아래에서만 숨김
  const THRESHOLD = 8;    // 작은 흔들림은 무시
  let lastY = window.scrollY;
  let ticking = false;

  const setHidden = (el, hidden) => {
    if (!el) return;
    el.classList.toggle('is-hidden', hidden && !el.contains(document.activeElement));
  };

  const update = () => {
    const y = window.scrollY;
    const delta = y - lastY;
    const menuOpen = document.body.classList.contains('is-locked');
    const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 8;

    if (!menuOpen && Math.abs(delta) > THRESHOLD) {
      const hide = delta > 0 && y > HIDE_AFTER;
      setHidden(header, hide);
      // 페이지 끝에서는 탭바를 다시 보여줌
      setHidden(tabbar, hide && !nearBottom);
      lastY = y;
    }
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (ticking) return;
    window.requestAnimationFrame(update);
    ticking = true;
  }, { passive: true });

  [header, tabbar].forEach((el) => {
    if (!el) return;
    el.addEventListener('focusin', () => el.classList.remove('is-hidden'));
  });

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-scroll-top]');
    if (!btn) return;
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    const main = document.getElementById('main');
    if (main) main.focus({ preventScroll: true });
  });
})();
