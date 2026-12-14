const ARRAY = [3, 8, 12, 17, 23, 31, 38, 42, 56];
const TARGET = 31;

const $ = (selector) => document.querySelector(selector);
const elements = {
  connection: $('#connection-label'),
  tutorMode: $('#tutor-mode-label'),
  aiNotice: $('#ai-notice'),
  feed: $('#tutor-feed'),
  form: $('#answer-form'),
  input: $('#answer-input'),
  submit: $('#submit-answer'),
  charCount: $('#char-count'),
  turnCounter: $('#turn-counter'),
  turnProgress: $('#turn-progress'),
  turnNotice: $('#turn-notice'),
  showSolution: $('#show-solution'),
  newRun: $('#new-run'),
  summaryNewRun: $('#summary-new-run'),
  summaryPanel: $('#summary-panel'),
  toast: $('#toast'),
  menu: $('.main-nav'),
  menuToggle: $('#menu-toggle')
};

const state = {
  turn: 0,
  hints: 0,
  clarificationUsed: false,
  completed: false,
  busy: false,
  mode: 'preview',
  aiConfigured: false,
  history: [],
  traceStep: 0,
  traceTimer: null
};

function escapeText(value) {
  return String(value ?? '');
}

function toast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => elements.toast.classList.remove('show'), 2600);
}

function setTutorMode(provider) {
  const isAi = provider === 'gemini';
  elements.connection.textContent = isAi ? 'Gemini AI connected' : 'Preview mode';
  elements.tutorMode.textContent = isAi ? 'Gemini AI tutor' : 'Preview tutor';
  elements.aiNotice.classList.toggle('ai-connected', isAi);
  if (isAi) {
    elements.aiNotice.innerHTML = '<span class="notice-pulse"></span><span>Gemini AI is active. Your API key stays on the server.</span><a href="#setup">Details ↗</a>';
  } else {
    elements.aiNotice.innerHTML = '<span class="notice-pulse"></span><span>Preview mode is active. Add a Gemini API key to enable the AI tutor.</span><a href="#setup">Setup ↗</a>';
  }
}

async function checkServerStatus() {
  try {
    const response = await fetch('/api/status');
    const data = await response.json();
    state.aiConfigured = Boolean(data.aiConfigured);
    state.mode = state.aiConfigured ? 'ai' : 'preview';
    setTutorMode(state.aiConfigured ? 'gemini' : 'preview');
  } catch {
    setTutorMode('preview');
    toast('Server connection unavailable. Start the app with npm start.');
  }
}

function renderSmallArray() {
  const target = $('#problem-array');
  target.replaceChildren();
  ARRAY.forEach((value, index) => {
    const cell = document.createElement('span');
    cell.textContent = value;
    cell.setAttribute('aria-label', `Index ${index}, value ${value}`);
    if (value === TARGET) cell.classList.add('target-cell');
    target.append(cell);
  });
}

const traceSteps = [
  {
    low: 0, high: 8, mid: 4, value: 23,
    message: '23 is smaller than 31. The target can only be in the right half, so move low to mid + 1 = 5.',
    range: 'SEARCH RANGE · 0—8',
    iteration: '01 / 03'
  },
  {
    low: 5, high: 8, mid: 6, value: 38,
    message: '38 is greater than 31. Keep the left side of this smaller range, so move high to mid − 1 = 5.',
    range: 'SEARCH RANGE · 5—8',
    iteration: '02 / 03'
  },
  {
    low: 5, high: 5, mid: 5, value: 31,
    message: 'The middle value equals the target. Binary Search finds 31 at index 5 after inspecting 3 middle elements.',
    range: 'SEARCH RANGE · 5—5',
    iteration: '03 / 03',
    found: true
  }
];

function renderTrace(stepIndex = 0) {
  state.traceStep = stepIndex;
  const step = traceSteps[stepIndex - 1];
  const array = $('#trace-array');
  array.replaceChildren();
  ARRAY.forEach((value, index) => {
    const cell = document.createElement('div');
    cell.className = 'trace-cell';
    const indexLabel = document.createElement('small');
    indexLabel.textContent = String(index).padStart(2, '0');
    const number = document.createElement('span');
    number.textContent = value;
    cell.append(indexLabel, number);
    if (step) {
      const inRange = index >= step.low && index <= step.high;
      if (inRange) cell.classList.add('active-range');
      else cell.classList.add('discarded');
      if (index === step.mid) cell.classList.add(step.found ? 'found-cell' : 'mid-cell');
    }
    array.append(cell);
  });
  $('#range-label').textContent = step?.range || 'SEARCH RANGE · 0—8';
  $('#trace-iteration').textContent = step?.iteration || 'READY';
  $('#trace-mid').textContent = step ? `${step.value}  /  INDEX ${step.mid}` : '—';
  $('#trace-explain').textContent = step?.message || 'Press play to see how each comparison narrows the possible range.';
  $('#trace-progress-bar').style.width = `${(stepIndex / 3) * 100}%`;
  $('#play-trace').innerHTML = stepIndex === 3 ? '↻ <span>Replay trace</span>' : '▶ <span>Play trace</span>';
}

function stopTrace() {
  if (state.traceTimer) window.clearTimeout(state.traceTimer);
  state.traceTimer = null;
}

function playTrace() {
  stopTrace();
  if (state.traceStep === 3) renderTrace(0);
  const next = () => {
    const upcoming = state.traceStep + 1;
    renderTrace(Math.min(upcoming, 3));
    if (upcoming < 3) state.traceTimer = window.setTimeout(next, 1650);
    else state.traceTimer = null;
  };
  state.traceTimer = window.setTimeout(next, 250);
}

function updateTurnUI() {
  const used = Math.min(3, state.turn);
  elements.turnCounter.querySelector('b').textContent = String(used);
  elements.turnProgress.style.width = `${(used / 3) * 100}%`;
  elements.newRun.disabled = !state.completed;
  elements.showSolution.disabled = state.completed || state.busy;
  elements.submit.disabled = state.completed || state.busy;
  elements.input.disabled = state.completed || state.busy;
  if (state.completed) {
    elements.turnNotice.innerHTML = '<span class="notice-icon">✓</span><span>This run is complete. Review your reflection or start a fresh run.</span>';
  } else {
    const left = 3 - state.turn;
    const hintText = `${2 - state.hints} hint${2 - state.hints === 1 ? '' : 's'} remaining`;
    elements.turnNotice.innerHTML = `<span class="notice-icon">◎</span><span><b>${left} turn${left === 1 ? '' : 's'}</b> remaining · <b>${hintText}</b>${state.clarificationUsed ? ' · clarification used' : ''}</span>`;
  }
}

function appendMessage(role, text, timeLabel = 'JUST NOW') {
  const wrapper = document.createElement('div');
  wrapper.className = `chat-message ${role === 'learner' ? 'learner-message' : 'tutor-message'}`;
  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = role === 'learner' ? 'YOU' : '✳';
  const content = document.createElement('div');
  content.className = 'message-content';
  const meta = document.createElement('span');
  meta.className = 'message-author';
  meta.textContent = role === 'learner' ? `YOU  ${timeLabel}` : `FORMA TUTOR  ${timeLabel}`;
  const paragraph = document.createElement('p');
  paragraph.textContent = escapeText(text);
  content.append(meta, paragraph);
  wrapper.append(avatar, content);
  elements.feed.append(wrapper);
  elements.feed.scrollTop = elements.feed.scrollHeight;
}

function appendSolutionTable(solution) {
  const wrap = document.createElement('div');
  wrap.className = 'solution-table-wrap';
  const table = document.createElement('table');
  table.className = 'solution-table';
  const headings = ['#', 'LOW', 'HIGH', 'MID', 'ARRAY[MID]', 'DECISION'];
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  headings.forEach(label => {
    const th = document.createElement('th');
    th.textContent = label;
    headRow.append(th);
  });
  thead.append(headRow);
  const tbody = document.createElement('tbody');
  (solution.rows || []).forEach(row => {
    const tr = document.createElement('tr');
    if (row.iteration === 3) tr.className = 'solution-found';
    [row.iteration, row.low, row.high, row.mid, row.value, row.decision].forEach(value => {
      const td = document.createElement('td');
      td.textContent = String(value);
      tr.append(td);
    });
    tbody.append(tr);
  });
  table.append(thead, tbody);
  wrap.append(table);
  const finalLine = document.createElement('p');
  finalLine.className = 'solution-final-line';
  finalLine.style.cssText = 'font-size:9px;color:#d9ff5f;margin:10px 0 0;line-height:1.6';
  finalLine.textContent = `Target 31 found at index ${solution.finalIndex}. Middle elements inspected: ${solution.inspected}.`;
  elements.feed.append(wrap, finalLine);
  elements.feed.scrollTop = elements.feed.scrollHeight;
}

function renderSummary(summary) {
  elements.summaryPanel.hidden = false;
  $('#summary-level').textContent = String(summary.label || 'GETTING STARTED').toUpperCase();
  const titles = {
    'Demonstrated Understanding': 'You found the logic on your own.',
    'Developing': 'You’re building the reasoning.',
    'Getting Started': 'The reference trace is your next learning step.'
  };
  $('#summary-title').textContent = titles[summary.label] || 'Keep building your understanding.';
  $('#summary-reason').textContent = summary.reason || '';
  $('#summary-gap-text').textContent = summary.gap || 'No major gap was observed in this run.';
  $('#summary-next-text').textContent = summary.recommendation || 'Try another trace with a target that is not present.';
  elements.summaryPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function finishRun(result) {
  state.completed = true;
  if (result.solution) appendSolutionTable(result.solution);
  renderSummary(result.summary || {});
  updateTurnUI();
  elements.newRun.disabled = false;
  elements.showSolution.disabled = true;
  elements.submit.disabled = true;
  elements.input.disabled = true;
}

function updateProvider(provider, warning) {
  if (provider === 'gemini') {
    setTutorMode('gemini');
  } else {
    setTutorMode('preview');
  }
  if (warning) {
    elements.aiNotice.innerHTML = '<span class="notice-pulse"></span><span>AI service unavailable. A labelled local preview response was used for this turn.</span><a href="#setup">Details ↗</a>';
    toast('AI unavailable — local preview fallback used.');
  }
}

async function submitTurn({ message = '', showSolution = false } = {}) {
  if (state.completed || state.busy) return;
  const nextTurn = state.turn + 1;
  if (nextTurn > 3) {
    toast('This run has ended. Start a new run to continue.');
    return;
  }
  state.turn = nextTurn;
  state.busy = true;
  updateTurnUI();
  if (showSolution) {
    appendMessage('learner', 'Show solution requested.');
  } else {
    appendMessage('learner', message || '(Empty response)');
  }
  state.history.push({ role: 'learner', text: showSolution ? 'Show Solution control' : message });
  elements.submit.innerHTML = 'Thinking <span>…</span>';
  elements.submit.disabled = true;
  elements.input.disabled = true;
  try {
    const response = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        showSolution,
        turnNumber: nextTurn,
        hintsUsed: state.hints,
        clarificationUsed: state.clarificationUsed,
        history: state.history.slice(-8),
        mode: state.mode
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The tutor could not process that turn.');
    updateProvider(data.provider, data.warning);
    const result = data.result || {};
    if (result.message) appendMessage('tutor', result.message);
    if (result.action === 'hint') {
      state.hints = Math.max(state.hints, Number(result.hintNumber) || state.hints + 1);
      appendHintTag(result.hintNumber);
    }
    if (result.action === 'clarify') state.clarificationUsed = true;
    state.history.push({ role: 'assistant', text: result.message || '' });
    if (result.action === 'final') {
      finishRun(result);
    } else {
      updateTurnUI();
      elements.input.disabled = false;
      elements.submit.disabled = false;
      elements.showSolution.disabled = false;
      elements.input.focus();
      if (result.action === 'hint') toast(`Progressive hint ${result.hintNumber} of 2`);
      if (result.action === 'clarify') toast('One neutral clarification used.');
    }
  } catch (error) {
    appendMessage('tutor', `I couldn’t complete this turn: ${error.message}. Your turn was counted. You can continue or start a new run.`);
    state.history.push({ role: 'assistant', text: error.message });
    if (state.turn >= 3) {
      finishRun({
        message: '',
        solution: {
          rows: [
            { iteration: 1, low: 0, high: 8, mid: 4, value: 23, decision: '31 is greater → low = 5' },
            { iteration: 2, low: 5, high: 8, mid: 6, value: 38, decision: '31 is smaller → high = 5' },
            { iteration: 3, low: 5, high: 5, mid: 5, value: 31, decision: 'Target found at index 5' }
          ], finalIndex: 5, inspected: 3
        },
        summary: { label: 'Getting Started', reason: 'The final turn could not be assessed because the tutor service was unavailable.', gap: 'The AI assessment did not complete.', recommendation: 'Check the AI server configuration, then start a fresh run and explain the complete trace.' }
      });
    } else {
      updateTurnUI();
      elements.input.disabled = false;
      elements.submit.disabled = false;
      elements.showSolution.disabled = false;
    }
  } finally {
    state.busy = false;
    elements.submit.innerHTML = 'Send answer <span>↗</span>';
    if (!state.completed) updateTurnUI();
  }
}

function appendHintTag(number) {
  const tag = document.createElement('div');
  tag.textContent = `GUIDED PROMPT · HINT ${number} OF 2`;
  tag.style.cssText = 'margin:0 0 0 34px;color:#d9ff5f;font:7px "DM Mono",monospace;letter-spacing:.1em';
  elements.feed.append(tag);
  elements.feed.scrollTop = elements.feed.scrollHeight;
}

function startNewRun() {
  state.turn = 0;
  state.hints = 0;
  state.clarificationUsed = false;
  state.completed = false;
  state.busy = false;
  state.history = [];
  elements.feed.replaceChildren();
  elements.summaryPanel.hidden = true;
  elements.input.value = '';
  elements.input.disabled = false;
  elements.submit.disabled = false;
  elements.showSolution.disabled = false;
  elements.newRun.disabled = true;
  elements.submit.innerHTML = 'Send answer <span>↗</span>';
  appendMessage('tutor', 'Fresh run ready. The practice array and target stay the same. Explain how you would locate 31 using Binary Search, including each comparison and boundary update.');
  state.history.push({ role: 'assistant', text: 'Fresh run. Explain how to locate 31 using Binary Search.' });
  updateTurnUI();
  elements.input.focus();
  toast('New run started. Counters and tutor context reset.');
}

elements.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const message = elements.input.value;
  elements.input.value = '';
  elements.charCount.textContent = '0 / 6000';
  submitTurn({ message });
});

elements.input.addEventListener('input', () => {
  elements.charCount.textContent = `${elements.input.value.length} / 6000`;
});

elements.showSolution.addEventListener('click', () => {
  submitTurn({ showSolution: true, message: '' });
});

elements.newRun.addEventListener('click', startNewRun);
elements.summaryNewRun.addEventListener('click', startNewRun);
$('#play-trace').addEventListener('click', playTrace);
$('#reset-trace').addEventListener('click', () => { stopTrace(); renderTrace(0); });

elements.menuToggle.addEventListener('click', () => {
  const open = elements.menu.classList.toggle('open');
  elements.menuToggle.setAttribute('aria-expanded', String(open));
});
elements.menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  elements.menu.classList.remove('open');
  elements.menuToggle.setAttribute('aria-expanded', 'false');
}));

renderSmallArray();
renderTrace(0);
updateTurnUI();
checkServerStatus();
