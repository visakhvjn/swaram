const SWARAS = [
  { id: 'sa', label: 'Sa', file: '/swaram/sa.wav' },
  { id: 're', label: 'Re', file: '/swaram/re.wav' },
  { id: 'ga', label: 'Ga', file: '/swaram/ga.wav' },
  { id: 'ma', label: 'Ma', file: '/swaram/ma.wav' },
  { id: 'pa', label: 'Pa', file: '/swaram/pa.wav' },
  { id: 'dha', label: 'Dha', file: '/swaram/dha.wav' },
  { id: 'ni', label: 'Ni', file: '/swaram/ni.wav' },
  { id: 'sa_high', label: 'Sa↑', file: '/swaram/sa_high.wav' },
];

const DEFAULT_MAP = {
  sa: 'a',
  re: 's',
  ga: 'd',
  ma: 'f',
  pa: 'g',
  dha: 'h',
  ni: 'j',
  sa_high: 'k',
};

const STORAGE_KEY = 'swaram-key-map';
const NOTES_KEY = 'swaram-music-notes';

class TinyEmitter {
  #listeners = new Map();

  on(event, fn) {
    if (!this.#listeners.has(event)) this.#listeners.set(event, new Set());
    this.#listeners.get(event).add(fn);
    return () => this.#listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    const set = this.#listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }
}

const bus = new TinyEmitter();

function loadMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MAP };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_MAP, ...parsed };
  } catch {
    return { ...DEFAULT_MAP };
  }
}

function saveMap(map) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

function normalizeKey(key) {
  if (!key) return '';
  if (key === ' ') return 'space';
  return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
}

function formatBinding(key) {
  if (!key) return '—';
  if (key === 'space') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key;
}

const NOTE_GAP_MS = 480;

const state = {
  map: loadMap(),
  mapping: false,
  awaitingId: null,
  capturing: false,
  sequenceTimer: 0,
  sequencing: false,
};

function loadNotes() {
  try {
    return localStorage.getItem(NOTES_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveNotes(text) {
  localStorage.setItem(NOTES_KEY, text);
}

function appendCapturedNote(id) {
  if (!state.capturing) return;
  const swara = SWARAS.find((s) => s.id === id);
  if (!swara) return;

  const pad = document.getElementById('music-notes');
  const needsSpace = pad.value.length > 0 && !/\s$/.test(pad.value);
  pad.value += `${needsSpace ? ' ' : ''}${swara.label}`;
  saveNotes(pad.value);
}

const audioCache = new Map();

function getAudio(file) {
  let audio = audioCache.get(file);
  if (!audio) {
    audio = new Audio(file);
    audio.preload = 'auto';
    audioCache.set(file, audio);
  }
  return audio;
}

function playSwaram(id, { capture = true } = {}) {
  const swara = SWARAS.find((s) => s.id === id);
  if (!swara) return;

  const base = getAudio(swara.file);
  const clone = base.cloneNode();
  clone.play().catch(() => {});

  bus.emit('play', { id, capture });
}

function parseNotes(text) {
  const tokens = text.match(
    /sa↑|sa['’′.]|saa|sa_high|sa\+|dha|ni|sa|re|ga|ma|pa/gi
  );
  if (!tokens) return [];

  return tokens
    .map((token) => {
      const t = token.toLowerCase();
      if (t === 'sa↑' || t === "sa'" || t === 'sa’' || t === 'sa′' || t === 'sa.' || t === 'saa' || t === 'sa_high' || t === 'sa+') {
        return 'sa_high';
      }
      if (t === 'sa') return 'sa';
      if (t === 're') return 're';
      if (t === 'ga') return 'ga';
      if (t === 'ma') return 'ma';
      if (t === 'pa') return 'pa';
      if (t === 'dha') return 'dha';
      if (t === 'ni') return 'ni';
      return null;
    })
    .filter(Boolean);
}

function setSequenceUi(running) {
  state.sequencing = running;
  document.getElementById('play-notes').disabled = running;
  document.getElementById('play-notes').hidden = running;
  document.getElementById('stop-notes').hidden = !running;
}

function stopNotesSequence() {
  window.clearTimeout(state.sequenceTimer);
  state.sequenceTimer = 0;
  setSequenceUi(false);
}

function playNotesSequence(ids) {
  stopNotesSequence();
  if (!ids.length) {
    setStatus('No swaras found in your notes. Try: Sa Re Ga Ma Pa');
    return;
  }

  setSequenceUi(true);
  setStatus(`Playing ${ids.length} notes…`);

  let i = 0;
  const step = () => {
    if (i >= ids.length) {
      setSequenceUi(false);
      setStatus('Finished playing notes.');
      return;
    }
    playSwaram(ids[i], { capture: false });
    i += 1;
    state.sequenceTimer = window.setTimeout(step, NOTE_GAP_MS);
  };

  step();
}

function swaraForKey(key) {
  const normalized = normalizeKey(key);
  return Object.entries(state.map).find(([, bound]) => bound === normalized)?.[0] ?? null;
}

function setStatus(text, mapping = false) {
  const el = document.getElementById('status');
  el.textContent = text;
  el.classList.toggle('is-mapping', mapping);
}

function renderBindings() {
  for (const swara of SWARAS) {
    const el = document.querySelector(`[data-swara="${swara.id}"] .binding`);
    if (el) el.textContent = formatBinding(state.map[swara.id]);
  }
}

function buildKeyboard() {
  const root = document.getElementById('keyboard');
  root.replaceChildren();

  for (const swara of SWARAS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swara-key';
    btn.dataset.swara = swara.id;
    btn.setAttribute('aria-label', `${swara.label}`);

    const name = document.createElement('span');
    name.className = 'swara-name';
    name.textContent = swara.label;

    const binding = document.createElement('span');
    binding.className = 'binding';
    binding.textContent = formatBinding(state.map[swara.id]);

    btn.append(name, binding);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      bus.emit('key-click', { id: swara.id });
    });

    root.append(btn);
  }
}

function flashKey(id) {
  const el = document.querySelector(`[data-swara="${id}"]`);
  if (!el) return;
  el.classList.add('is-playing');
  window.setTimeout(() => el.classList.remove('is-playing'), 140);
}

function setAwaiting(id) {
  state.awaitingId = id;
  document.querySelectorAll('.swara-key').forEach((el) => {
    el.classList.toggle('is-awaiting', el.dataset.swara === id);
  });
}

function exitMapMode() {
  state.mapping = false;
  setAwaiting(null);
  const toggle = document.getElementById('map-toggle');
  toggle.setAttribute('aria-pressed', 'false');
  setStatus('Click a key or press a mapped letter to play.');
}

function enterMapMode() {
  state.mapping = true;
  setAwaiting(null);
  const toggle = document.getElementById('map-toggle');
  toggle.setAttribute('aria-pressed', 'true');
  setStatus('Map mode: click a swara, then press a keyboard key.', true);
}

bus.on('play', ({ id, capture = true }) => {
  flashKey(id);
  if (capture) appendCapturedNote(id);
});

bus.on('key-click', ({ id }) => {
  if (state.mapping) {
    setAwaiting(id);
    const swara = SWARAS.find((s) => s.id === id);
    setStatus(`Press a key for ${swara?.label ?? id}…`, true);
    return;
  }
  playSwaram(id);
});

document.getElementById('map-toggle').addEventListener('click', () => {
  if (state.mapping) exitMapMode();
  else enterMapMode();
});

document.getElementById('reset-map').addEventListener('click', () => {
  state.map = { ...DEFAULT_MAP };
  saveMap(state.map);
  renderBindings();
  setStatus('Key map reset to A S D F G H J K.');
  if (state.mapping) {
    setAwaiting(null);
    setStatus('Map mode: click a swara, then press a keyboard key.', true);
  }
});

function isTypingInField(target) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'TEXTAREA' || tag === 'INPUT' || target.isContentEditable;
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.repeat) return;

  const key = normalizeKey(e.key);
  if (!key || key === 'escape') {
    if (key === 'escape' && state.mapping) {
      e.preventDefault();
      exitMapMode();
    }
    return;
  }

  if (state.mapping && state.awaitingId) {
    e.preventDefault();

    for (const [id, bound] of Object.entries(state.map)) {
      if (bound === key && id !== state.awaitingId) {
        state.map[id] = '';
      }
    }

    state.map[state.awaitingId] = key;
    saveMap(state.map);
    renderBindings();

    const swara = SWARAS.find((s) => s.id === state.awaitingId);
    setStatus(`Mapped ${swara?.label ?? state.awaitingId} → ${formatBinding(key)}. Click another or exit Map keys.`, true);
    setAwaiting(null);
    return;
  }

  if (state.mapping) return;
  if (isTypingInField(e.target)) return;

  const id = swaraForKey(key);
  if (!id) return;
  e.preventDefault();
  playSwaram(id);
});

const notesPad = document.getElementById('music-notes');
notesPad.value = loadNotes();

let notesSaveTimer = 0;
notesPad.addEventListener('input', () => {
  window.clearTimeout(notesSaveTimer);
  notesSaveTimer = window.setTimeout(() => saveNotes(notesPad.value), 200);
});

document.getElementById('play-notes').addEventListener('click', () => {
  playNotesSequence(parseNotes(notesPad.value));
});

document.getElementById('stop-notes').addEventListener('click', () => {
  stopNotesSequence();
  setStatus('Playback stopped.');
});

document.getElementById('capture-toggle').addEventListener('click', () => {
  state.capturing = !state.capturing;
  const btn = document.getElementById('capture-toggle');
  btn.setAttribute('aria-pressed', String(state.capturing));
  setStatus(
    state.capturing
      ? 'Capture on — played swaras will be added to your notes.'
      : 'Capture off. Click a key or press a mapped letter to play.'
  );
});

document.getElementById('clear-notes').addEventListener('click', () => {
  stopNotesSequence();
  notesPad.value = '';
  saveNotes('');
  setStatus('Music notes cleared.');
});

// Warm the audio cache
for (const swara of SWARAS) getAudio(swara.file);

buildKeyboard();
setStatus('Click a key or press a mapped letter to play.');
