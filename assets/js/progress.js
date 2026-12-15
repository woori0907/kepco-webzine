/**
 * 읽기 진행 표시 — 기사 본문을 얼마나 읽었는지 화면 맨 위 막대로 보여줍니다.
 * 기사 시작~본문 끝 구간을 0~100%로 계산합니다.
 */
(() => {
  'use strict';

  const bar = document.querySelector('[data-progress]');
  const article = document.querySelector('[data-article]');
  if (!bar || !article) return;

  let ticking = false;

  const update = () => {
    const rect = article.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    const read = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
    bar.style.setProperty('--progress', read.toFixed(4));
    ticking = false;
  };

  const onScroll = () => {
    if (ticking) return;
    window.requestAnimationFrame(update);
    ticking = true;
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
})();
