(function () {
  "use strict";
  const list = document.querySelector('.jc-faq-list');
  if (!list) return;
  const details = [...list.querySelectorAll('details')];
  const storageKey = 'dc-faq-audio-muted';
  let muted = false;
  try { muted = localStorage.getItem(storageKey) === 'yes'; } catch (_) {}
  const synth = window.speechSynthesis;
  let audio = null;
  let generation = 0;
  let active = null;
  const controls = document.createElement('div');
  controls.className = 'jc-voice-controls';
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'jc-voice-mute';
  controls.appendChild(mute);
  const note = document.createElement('span');
  note.className = 'jc-voice-note';
  note.textContent = 'Opens and reads the answer aloud';
  controls.appendChild(note);
  list.before(controls);
  const chooser = document.createElement('select');
  chooser.className = 'jc-faq-select';
  chooser.setAttribute('aria-label', 'Choose a frequently asked question');
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Choose a question…';
  chooser.appendChild(placeholder);
  details.forEach((d, i) => {
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = d.querySelector('summary').textContent.trim();
    chooser.appendChild(option);
  });
  list.before(chooser);
  chooser.addEventListener('change', () => {
    details.forEach((d, i) => { d.open = i === Number(chooser.value) && chooser.value !== ''; });
    if (chooser.value === '') stop();
  });
  function stop() {
    generation++;
    if (audio) { audio.pause(); audio.currentTime = 0; audio = null; }
    if (synth) synth.cancel();
    if (active) active.classList.remove('is-speaking');
    active = null;
  }
  function updateMute() {
    mute.textContent = muted ? '🔇 Voice off' : '🔊 Voice on';
    mute.setAttribute('aria-pressed', String(!muted));
    mute.setAttribute('aria-label', muted ? 'Unmute FAQ narration' : 'Mute FAQ narration');
  }
  updateMute();
  mute.addEventListener('click', function () {
    muted = !muted;
    try { localStorage.setItem(storageKey, muted ? 'yes' : 'no'); } catch (_) {}
    stop(); updateMute();
  });
  function speakFallback(text, detail, run) {
    if (!synth || !window.SpeechSynthesisUtterance || muted || run !== generation) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-PH';
    u.rate = 1.04;
    u.pitch = 1.25;
    const voices = synth.getVoices();
    const selected = voices.find(v => /female|zira|samantha|aria|jenny|ava/i.test(v.name) && /^en/i.test(v.lang))
      || voices.find(v => /^en-PH/i.test(v.lang))
      || voices.find(v => /^en/i.test(v.lang));
    if (selected) { u.voice = selected; u.lang = selected.lang; }
    u.onend = u.onerror = () => { if (run === generation) detail.classList.remove('is-speaking'); };
    synth.speak(u);
  }
  function play(detail) {
    stop();
    if (muted) return;
    const text = [...detail.querySelectorAll('p')].map(x => x.textContent.trim()).join(' ');
    if (!text) return;
    const run = generation;
    active = detail;
    detail.classList.add('is-speaking');
    // When Higgsfield Vera MP3s are supplied in audio/faq/, they play instead of browser speech.
    const file = 'audio/faq/' + document.body.dataset.faqPage + '-' + (details.indexOf(detail) + 1) + '.mp3';
    audio = new Audio(file);
    audio.preload = 'none';
    audio.onended = () => { if (run === generation) detail.classList.remove('is-speaking'); };
    audio.onerror = () => { if (run === generation) { audio = null; speakFallback(text, detail, run); } };
    audio.play().catch(() => { if (run === generation) { audio = null; speakFallback(text, detail, run); } });
  }
  details.forEach(detail => {
    detail.addEventListener('toggle', () => {
      if (detail.open) {
        details.forEach(other => { if (other !== detail) other.open = false; });
        play(detail);
      } else if (active === detail) stop();
    });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
})();
