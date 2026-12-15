/**
 * 목차(전체 메뉴)
 * - 헤더의 ‘목차’ 버튼과 하단 탭바의 ‘목차’ 버튼 어디서나 열림
 * - 닫기 버튼 · 배경 클릭 · ESC · 목차 링크 클릭으로 닫힘
 * - 열려 있는 동안 본문 스크롤 잠금, 포커스를 목차 안에 가둠
 * - 닫으면 목차를 열었던 버튼으로 포커스 복귀
 */
(() => {
  'use strict';

  const menu = document.querySelector('[data-menu]');
  const openers = document.querySelectorAll('[data-menu-open]');
  if (!menu || !openers.length) return;

  const panel = menu.querySelector('.menu__panel');
  const closers = menu.querySelectorAll('[data-menu-close]');
  const links = menu.querySelectorAll('a[href]');
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastOpener = null;
  let closeTimer = null;

  const isOpen = () => menu.classList.contains('is-open');

  const setExpanded = (value) => {
    openers.forEach((btn) => btn.setAttribute('aria-expanded', String(value)));
  };

  const onKeydown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = [...panel.querySelectorAll(FOCUSABLE)];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const open = (trigger) => {
    if (isOpen()) return;
    clearTimeout(closeTimer);
    lastOpener = trigger || openers[0];

    menu.hidden = false;
    // hidden 해제 직후 한 프레임 뒤에 클래스를 붙여야 트랜지션이 동작
    requestAnimationFrame(() => menu.classList.add('is-open'));

    document.body.classList.add('is-locked');
    setExpanded(true);

    const current = panel.querySelector('[aria-current="page"]') || panel.querySelector(FOCUSABLE);
    if (current) current.focus({ preventScroll: true });

    document.addEventListener('keydown', onKeydown);
  };

  function close({ restoreFocus = true } = {}) {
    if (!isOpen()) return;

    menu.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    setExpanded(false);
    document.removeEventListener('keydown', onKeydown);

    closeTimer = setTimeout(() => { menu.hidden = true; }, reducedMotion.matches ? 0 : 320);

    if (restoreFocus && lastOpener) lastOpener.focus({ preventScroll: true });
  }

  openers.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isOpen()) close();
      else open(btn);
    });
  });

  closers.forEach((el) => el.addEventListener('click', () => close()));

  // 링크로 이동할 때는 버튼으로 포커스를 되돌리지 않음
  links.forEach((link) => link.addEventListener('click', () => close({ restoreFocus: false })));
})();
