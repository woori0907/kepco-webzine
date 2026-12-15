/**
 * 메인 사이드 닷 내비게이션 — 지금 보는 섹션의 점을 표시
 * 화면 위에서 45% 지점의 선을 지난 마지막 섹션이 ‘지금 섹션’ (scene-bg.js와 같은 기준)
 * 맨 위(표지)에서는 첫 섹션(SPOTLIGHT), 맨 아래에 닿으면 마지막 섹션(참여)
 * 점을 누르면 smooth-scroll.js가 그 섹션으로 부드럽게 이동합니다.
 */
(() => {
  'use strict';

  const links = [...document.querySelectorAll('[data-dot]')];
  if (!links.length) return;
  const sections = links.map((a) => document.getElementById(a.getAttribute('data-dot')));
  const LINE = 0.45;
  let queued = false;

  const update = () => {
    queued = false;
    const line = window.innerHeight * LINE;
    let current = 0;
    sections.forEach((s, i) => {
      if (s && s.getBoundingClientRect().top <= line) current = i;
    });
    const doc = document.documentElement;
    if (window.innerHeight + window.pageYOffset >= doc.scrollHeight - 2) current = sections.length - 1;
    links.forEach((a, i) => {
      const on = i === current;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };

  const request = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();
})();
