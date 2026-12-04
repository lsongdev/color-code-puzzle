import { COLORS, evaluate } from './game.js';
export { COLORS, evaluate, randomSecret, validateCode } from './game.js';
import {
  loadProgress, saveProgress, currentTrack, clearedLevels, switchMode,
  selectColor, removeColor, submitGuess, retryLevel, advanceLevel,
} from './campaign.js';

const COLOR_META = {
  red: { name: '红', symbol: 'R' }, yellow: { name: '黄', symbol: 'Y' },
  green: { name: '绿', symbol: 'G' }, blue: { name: '蓝', symbol: 'B' },
  purple: { name: '紫', symbol: 'P' }, orange: { name: '橙', symbol: 'O' },
};
const getStorage = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const storage = getStorage();
const state = loadProgress(storage);
const ensureGame = () => currentTrack(state).game;
const currentMode = () => state.mode;
let saved = saveProgress(storage, state);
function update(latest = false) {
  saved = saveProgress(storage, state);
  render(latest);
}
const el = (tag, className, text) => {
  const node = document.createElement(tag); if (className) node.className = className;
  if (text !== undefined) node.textContent = text; return node;
};
function colorPeg(color, { small = false, button = false } = {}) {
  const node = el(button ? 'button' : 'span', `peg peg--${color}${small ? ' peg--small' : ''}`, COLOR_META[color].symbol);
  node.setAttribute('aria-label', `${COLOR_META[color].name}色`); node.title = `${COLOR_META[color].name}色`;
  if (button) node.type = 'button'; return node;
}
function feedbackView(result, mode) {
  if (mode === 'line') {
    const wrap = el('div', 'line-feedback');
    const names = { green: '颜色及位置正确', white: '颜色正确、位置错误', black: '颜色不存在' };
    result.forEach(item => { const mark = el('span', `line-mark line-mark--${item}`, { green: '✓', white: '↔', black: '×' }[item]); mark.title = names[item]; wrap.append(mark); });
    wrap.setAttribute('aria-label', result.map(x => names[x]).join('，')); return wrap;
  }
  const wrap = el('div', 'dot-feedback');
  [['green', result.green, '✓'], ['white', result.white, '↔'], ['black', result.black, '×']].forEach(([kind, count, symbol]) => {
    for (let i = 0; i < count; i++) wrap.append(el('span', `hint-dot hint-dot--${kind}`, symbol));
  });
  wrap.setAttribute('aria-label', `位置正确 ${result.green}，颜色正确位置错误 ${result.white}，不存在 ${result.black}`); return wrap;
}
function historyRow(guess, mode, label) {
  const row = el('li', `history-row history-row--${mode}`); row.append(el('span', 'row-label', label));
  const pegs = el('div', 'guess-pegs'); guess.forEach(color => pegs.append(colorPeg(color, { small: true })));
  const feedback = feedbackView(evaluate(ensureGame().secret, guess, mode), mode);
  if (mode === 'line') {
    const alignedGuess = el('div', 'aligned-guess'); alignedGuess.append(pegs, feedback); row.append(alignedGuess);
  } else row.append(pegs, feedback);
  return row;
}

function button(className, label, action) {
  const node = el('button', className, label);
  node.type = 'button'; node.onclick = action; return node;
}
function heading(title, detail) {
  const node = el('div', 'section-heading');
  node.append(el('h2', '', title), el('span', 'micro', detail));
  return node;
}
function restart() {
  const game = ensureGame();
  if (game.status === 'playing' && (game.guesses.length || game.selected.length) &&
      !window.confirm('重新挑战将清除本关的猜测记录，确定继续？')) return;
  if (retryLevel(state)) update(true);
}
function render(latest = true) {
  const app = document.querySelector('#app');
  const previousScroll = app.querySelector('.board-scroll')?.scrollTop ?? 0;
  const focusKey = document.activeElement?.dataset?.focusKey;
  const track = currentTrack(state), game = track.game, mode = currentMode();
  const remaining = game.maxAttempts - game.guesses.length;
  const shell = el('div', 'page-shell');

  const header = el('header', 'game-header');
  const brand = el('div', 'game-brand');
  const logo = el('span', 'game-logo');
  logo.setAttribute('aria-hidden', 'true');
  for (const color of ['red', 'yellow', 'green', 'blue']) logo.append(el('i', 'logo-dot logo-dot--' + color));
  const title = el('div', 'game-title');
  title.append(el('p', 'eyebrow', 'COLOR CODE'), el('h1', '', '密码破解'));
  brand.append(logo, title);
  const help = button('quiet-button help-button', '玩法 ?', () => app.querySelector('#rules').showModal());
  help.dataset.focusKey = 'help';
  header.append(brand, help); shell.append(header);

  const switcher = el('div', 'mode-switch');
  switcher.setAttribute('role', 'group'); switcher.setAttribute('aria-label', '难度模式');
  for (const [value, name] of [['line', '简单模式'], ['dots', '高级模式']]) {
    const btn = button('mode-option' + (mode === value ? ' is-active' : ''), '', () => {
      if (value !== mode && switchMode(state, value)) update(true);
    });
    btn.dataset.focusKey = value;
    btn.setAttribute('aria-pressed', String(mode === value));
    btn.append(el('span', '', name), el('span', 'mode-count', '已通关 ' + clearedLevels(state.tracks[value])));
    switcher.append(btn);
  }
  shell.append(switcher);

  const stage = el('section', 'stage-card');
  stage.setAttribute('aria-label', '当前关卡');
  const top = el('div', 'stage-top'), identity = el('div', 'stage-identity');
  identity.append(el('span', 'stage-kicker', 'LEVEL'), el('strong', 'stage-number', String(track.level).padStart(2, '0')));
  const attempts = el('div', 'attempts');
  attempts.append(el('span', 'stage-kicker', '剩余机会'));
  const count = el('div', 'attempt-count');
  count.append(el('strong', '', String(remaining)), el('span', '', ' / ' + game.maxAttempts));
  attempts.append(count);
  const meter = el('div', 'attempt-meter'); meter.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < game.maxAttempts; i++) meter.append(el('i', i < remaining ? 'is-available' : ''));
  attempts.append(meter); top.append(identity, attempts); stage.append(top);
  const strip = el('div', 'level-strip');
  const stageStart = Math.floor((track.level - 1) / 5) * 5 + 1;
  for (let offset = 0; offset < 5; offset++) {
    const i = stageStart + offset, complete = i <= clearedLevels(track);
    const step = el('div', 'level-step' + (complete ? ' is-cleared' : i === track.level ? ' is-current' : ''));
    step.append(el('span', 'level-marker', complete ? '✓' : String(i)));
    step.title = '第 ' + i + ' 关 · ' + (complete ? '已通关' : i === track.level ? '当前关卡' : '未解锁');
    step.setAttribute('aria-label', step.title);
    if (i === track.level) step.setAttribute('aria-current', 'step');
    strip.append(step);
  }
  stage.append(strip); shell.append(stage);

  const workspace = el('div', 'workspace'), board = el('section', 'surface board');
  board.append(heading('推理记录', game.guesses.length + ' / ' + game.maxAttempts + ' 次'));
  const scroller = el('div', 'board-scroll'), history = el('ol', 'history');
  game.guesses.forEach((guess, i) => {
    const row = historyRow(guess, mode, String(i + 1).padStart(2, '0'));
    if (i === game.guesses.length - 1) row.classList.add('is-latest');
    history.append(row);
  });
  if (game.guesses.length) scroller.append(history);
  else {
    const empty = el('div', 'empty-state'), mystery = el('div', 'mystery-code');
    mystery.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i++) mystery.append(el('span', '', '?'));
    empty.append(mystery, el('strong', '', '密码已锁定'), el('p', '', '选择四种不同的颜色开始推理'));
    scroller.append(empty);
  }
  board.append(scroller, buildLegend(mode)); workspace.append(board);
  const controls = el('section', 'surface controls');
  if (game.status === 'playing') {
    controls.append(heading('当前猜测', game.selected.length + ' / 4'));
    renderPicker(controls);
  } else renderResult(controls, game);
  renderActions(controls, game);
  workspace.append(controls); shell.append(workspace);

  const footer = el('div', 'game-footer');
  const saveStatus = el('span', 'save-status' + (saved ? '' : ' is-error'), saved ? '✓ 进度已保存' : '无法保存进度');
  saveStatus.setAttribute('role', 'status'); footer.append(saveStatus);
  if (game.status === 'playing') {
    const reset = button('quiet-button', '↻ 重新挑战', restart);
    reset.dataset.focusKey = 'restart'; footer.append(reset);
  }
  shell.append(footer); app.replaceChildren(shell, buildRules());
  scroller.scrollTop = latest ? scroller.scrollHeight : previousScroll;
  if (focusKey) {
    const next = [...app.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === focusKey && !node.disabled);
    if (next) next.focus({ preventScroll: true });
  }
}

function renderResult(panel, game) {
  const result = el('section', `result result--${game.status}`); result.append(el('div', 'result-icon', game.status === 'won' ? '✓' : '×'));
  const copy = el('div', 'result-copy'); copy.append(el('h2', '', game.status === 'won' ? `第 ${currentTrack(state).level} 关通过！` : '挑战失败'));
  copy.append(el('p', '', game.status === 'won' ? `你用了 ${game.guesses.length} 次验证，下一关已解锁。` : '正确答案如下。重试将生成新密码，关卡进度不变。'));
  const answer = el('div', 'answer'); game.secret.forEach(c => answer.append(colorPeg(c, { small: true }))); copy.append(answer); result.append(copy); panel.append(result);
}

function renderPicker(panel) {
  const selected = ensureGame().selected, slots = el('div', 'slots');
  for (let i = 0; i < 4; i++) {
    if (selected[i]) {
      const peg = colorPeg(selected[i], { button: true });
      peg.setAttribute('aria-label', '移除' + COLOR_META[selected[i]].name + '色');
      peg.dataset.focusKey = 'slot-' + i;
      peg.onclick = () => { if (removeColor(state, i)) update(); };
      slots.append(peg);
    } else slots.append(el('span', 'slot', String(i + 1).padStart(2, '0')));
  }
  panel.append(slots, el('p', 'picker-note', '点击色块可移除'));
  const palette = el('div', 'palette');
  palette.setAttribute('role', 'group'); palette.setAttribute('aria-label', '选择颜色');
  COLORS.forEach(color => {
    const btn = colorPeg(color, { button: true });
    btn.dataset.focusKey = 'color-' + color;
    btn.disabled = selected.includes(color) || selected.length === 4;
    btn.onclick = () => { if (selectColor(state, color)) update(); };
    const item = el('div', 'palette-item');
    item.append(btn, el('span', '', COLOR_META[color].name)); palette.append(item);
  });
  panel.append(palette);
}
function renderActions(panel, game) {
  const actions = el('div', 'actions');
  if (game.status === 'playing') {
    const submit = button('primary-action', '验证密码 →', () => { if (submitGuess(state)) update(true); });
    submit.dataset.focusKey = 'submit'; submit.disabled = game.selected.length !== 4;
    actions.append(submit);
  } else {
    const won = game.status === 'won';
    const next = button('primary-action', won ? '下一关 →' : '重试本关 ↻', () => {
      if (won) { if (advanceLevel(state)) update(true); } else restart();
    });
    next.dataset.focusKey = 'next'; actions.append(next);
  }
  panel.append(actions);
}

function buildLegend(mode) {
  const section = el('section', 'legend'); section.setAttribute('aria-label', mode === 'line' ? '逐格提示说明' : '统计提示说明');
  const list = el('div', 'legend-list');
  [['green', '✓', '位置正确'], ['white', '↔', '颜色正确，位置错'], ['black', '×', '颜色不存在']].forEach(([kind, symbol, text]) => {
    const item = el('div', 'legend-item'); item.append(el('span', `legend-mark legend-mark--${kind}`, symbol), el('span', '', text)); list.append(item);
  }); section.append(list); return section;
}
function buildRules() {
  const dialog = el('dialog', 'rules-dialog'); dialog.id = 'rules';
  dialog.innerHTML = '<button class="dialog-close" aria-label="关闭">×</button><p class="eyebrow">HOW TO PLAY</p><h2>如何破解密码</h2><p>密码由四种不重复的颜色组成。每次也要选择四种不同颜色，每关有有限次验证机会：第 1–5 关 8 次，第 6–10 关 7 次，第 11 关起 6 次。</p><p><strong>简单模式</strong>在每个色块下方显示对应提示；<strong>高级模式</strong>只在右侧显示 2 × 2 圆点统计，圆点与色块没有位置对应关系。</p><p>破解后解锁下一关，失败可重试当前关。两种模式独立闯关，切换模式不会清除进度，当前猜测也会自动保存。</p>';
  dialog.querySelector('button').onclick = () => dialog.close(); dialog.onclick = e => { if (e.target === dialog) dialog.close(); }; return dialog;
}
if (typeof document !== 'undefined') render();
