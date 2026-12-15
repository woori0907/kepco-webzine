/**
 * 기사 듣기 — 기사에 audio(음성 파일)가 있으면 글자 크기 버튼 옆에 재생 버튼이 나옵니다.
 * - 누르면 재생, 다시 누르면 일시정지 (이어서 재생) · 끝나면 처음으로
 * - 버튼에 남은 시간, 아래 가는 막대에 진행 정도 표시
 * - 파일은 누를 때 처음 불러옴 (preload="none") · 불러오지 못하면 안내
 * - 스크립트가 없으면 버튼은 숨겨진 채로 둡니다.
 */
(() => {
  'use strict';

  const box = document.querySelector('[data-listen]');
  if (!box) return;

  const audio = box.querySelector('[data-listen-audio]');
  const btn = box.querySelector('[data-listen-btn]');
  const label = box.querySelector('[data-listen-label]');
  const time = box.querySelector('[data-listen-time]');
  const bar = box.querySelector('[data-listen-progress]');
  const iconPlay = btn.querySelector('[data-icon-play]');
  const iconPause = btn.querySelector('[data-icon-pause]');

  const clock = (sec) => {
    if (!Number.isFinite(sec) || sec < 0) return '';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const render = () => {
    const { currentTime, duration: d, ended } = audio;
    const playing = !audio.paused && !ended;
    const started = currentTime > 0 && !ended;
    iconPlay.hidden = playing;
    iconPause.hidden = !playing;
    btn.setAttribute('aria-pressed', String(playing));
    label.textContent = playing ? '일시정지' : started ? '이어 듣기' : '기사 듣기';
    time.textContent = Number.isFinite(d) ? clock(d - currentTime) : '';
    bar.style.transform = `scaleX(${Number.isFinite(d) && d ? currentTime / d : 0})`;
    box.classList.toggle('is-playing', playing);
    box.classList.toggle('is-started', started);
  };

  btn.addEventListener('click', () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    const p = audio.play();
    if (p && p.catch) p.catch(() => { label.textContent = '재생할 수 없어요'; });
  });

  audio.addEventListener('ended', () => {
    audio.currentTime = 0;
    render();
  });
  audio.addEventListener('error', () => {
    label.textContent = '음성을 불러오지 못했어요';
  });
  ['play', 'pause', 'timeupdate', 'loadedmetadata', 'durationchange'].forEach((type) => {
    audio.addEventListener(type, render);
  });

  box.hidden = false;
  render();
})();
