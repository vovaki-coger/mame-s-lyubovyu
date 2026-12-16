(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const card = $('card');
  const inside = $('inside');
  const cardTitle = $('cardTitle');
  const openButton = $('openButton');
  const closeButton = $('closeButton');
  const soundButton = $('soundButton');
  const soundLabel = $('soundLabel');
  const toast = $('toast');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = new Set();
  let opened = false;
  let toastTimer;

  function later(callback, delay) {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      callback();
    }, reduceMotion ? Math.min(delay, 80) : delay);
    timers.add(timer);
    return timer;
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 3800);
  }

  function openCard() {
    if (opened) return;
    opened = true;
    card.classList.add('is-open');
    inside.setAttribute('aria-hidden', 'false');
    openButton.setAttribute('aria-hidden', 'true');
    later(() => {
      if (opened) cardTitle.focus({ preventScroll: true });
    }, 950);
  }

  function closeCard() {
    if (!opened) return;
    opened = false;
    timers.forEach((timer) => window.clearTimeout(timer));
    timers.clear();
    card.classList.remove('is-open');
    openButton.removeAttribute('aria-hidden');
    openButton.focus({ preventScroll: true });
    inside.setAttribute('aria-hidden', 'true');
  }

  openButton.addEventListener('click', openCard);
  closeButton.addEventListener('click', closeCard);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && opened) closeCard();
  });

  const notes = { G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
  const melody = [
    ['G4', .3], ['G4', .3], ['A4', .6], ['G4', .6], ['C5', .6], ['B4', .95],
    ['G4', .3], ['G4', .3], ['A4', .6], ['G4', .6], ['D5', .6], ['C5', .95],
    ['G4', .3], ['G4', .3], ['G5', .6], ['E5', .6], ['C5', .6], ['B4', .6], ['A4', .95],
    ['F5', .3], ['F5', .3], ['E5', .6], ['C5', .6], ['D5', .6], ['C5', 1.1]
  ];
  let audioContext;
  let master;
  let echo;
  let musicTimer;
  let musicOn = false;
  let noteIndex = 0;
  let nextNoteTime = 0;

  function setupAudio() {
    if (audioContext) return true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    audioContext = new AudioContext();
    master = audioContext.createGain();
    master.gain.value = .4;
    master.connect(audioContext.destination);
    echo = audioContext.createDelay(1);
    echo.delayTime.value = .26;
    const feedback = audioContext.createGain();
    const wet = audioContext.createGain();
    feedback.gain.value = .17;
    wet.gain.value = .22;
    echo.connect(feedback);
    feedback.connect(echo);
    echo.connect(wet);
    wet.connect(master);
    return true;
  }

  function playNote(frequency, start, duration) {
    const oscillator = audioContext.createOscillator();
    const harmonic = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const harmonicGain = audioContext.createGain();
    oscillator.type = 'triangle';
    harmonic.type = 'sine';
    oscillator.frequency.value = frequency;
    harmonic.frequency.value = frequency * 2;
    harmonicGain.gain.value = .1;
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.linearRampToValueAtTime(.05, start + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, start + Math.min(duration * 1.7, 1.25));
    oscillator.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(master);
    gain.connect(echo);
    oscillator.start(start);
    harmonic.start(start);
    oscillator.stop(start + 1.4);
    harmonic.stop(start + 1.4);
  }

  function scheduleMusic() {
    if (!musicOn || !audioContext || document.hidden) return;
    while (nextNoteTime < audioContext.currentTime + .3) {
      const [note, duration] = melody[noteIndex % melody.length];
      playNote(notes[note], nextNoteTime, duration);
      nextNoteTime += duration;
      noteIndex++;
      if (noteIndex % melody.length === 0) nextNoteTime += 1.25;
    }
    musicTimer = window.setTimeout(scheduleMusic, 100);
  }

  function updateSound() {
    soundButton.setAttribute('aria-pressed', String(musicOn));
    soundButton.setAttribute('aria-label', musicOn ? 'Музыка: выключить' : 'Музыка: включить');
    soundLabel.textContent = musicOn ? 'Выключить' : 'Музыка';
  }

  async function startMusic() {
    if (!setupAudio()) {
      showToast('В этом браузере музыка недоступна');
      return;
    }
    try {
      await audioContext.resume();
      musicOn = true;
      noteIndex = 0;
      nextNoteTime = audioContext.currentTime + .1;
      window.clearTimeout(musicTimer);
      scheduleMusic();
      updateSound();
    } catch {
      showToast('Нажми ещё раз, чтобы включить музыку');
    }
  }

  function stopMusic() {
    musicOn = false;
    window.clearTimeout(musicTimer);
    if (audioContext) audioContext.suspend().catch(() => {});
    updateSound();
  }

  soundButton.addEventListener('click', () => musicOn ? stopMusic() : startMusic());
  document.addEventListener('visibilitychange', () => {
    if (!audioContext || !musicOn) return;
    if (document.hidden) {
      window.clearTimeout(musicTimer);
      audioContext.suspend().catch(() => {});
    } else {
      audioContext.resume().then(() => {
        nextNoteTime = audioContext.currentTime + .1;
        scheduleMusic();
      }).catch(() => {});
    }
  });
})();
