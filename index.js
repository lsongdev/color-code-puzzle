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
function update() {
  saved = saveProgress(storage, state);
  render();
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

function render() {
  const app = document.querySelector('#app'); app.replaceChildren();
  const game = ensureGame(), mode = currentMode();
  const remaining = game.maxAttempts - game.guesses.length;
  const shell = el('div', 'page-shell');
  const header = el('header', 'hero');
  header.innerHTML = '<div><p class="eyebrow">COLOR CODE</p><h1>密码破解</h1><p class="subtitle">破解颜色密码，逐关挑战你的推理能力。</p></div>';
  const help = el('button', 'icon-button', '?'); help.type = 'button'; help.title = '查看规则'; help.setAttribute('aria-label', '查看游戏规则');
  help.onclick = () => document.querySelector('#rules').showModal(); header.append(help); shell.append(header);

  const switcher = el('div', 'mode-switch campaign-switch');
  [['line', '简单', '逐格提示'], ['dots', '高级', '圆点统计']].forEach(([value, name, description]) => {
    const track = state.tracks[value];
    const btn = el('button', mode === value ? 'is-active' : '');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(mode === value));
    btn.append(el('strong', '', name), el('small', '', description), el('span', 'mode-progress', `已通关 ${clearedLevels(track)} 关`));
    btn.onclick = () => { if (switchMode(state, value)) update(); };
    switcher.append(btn);
  });
  shell.append(switcher);

  const panel = el('section', 'game-panel'), toolbar = el('div', 'toolbar'), identity = el('div', 'identity');
  identity.append(el('span', 'mode-badge', mode === 'line' ? '简单' : '高级'));
  identity.append(el('strong', 'level-title', `第 ${currentTrack(state).level} 关`)); toolbar.append(identity);
  const attempts = el('div', 'attempts'); attempts.innerHTML = `<span>剩余机会</span><strong>${remaining}</strong><small>/ ${game.maxAttempts}</small>`;
  toolbar.append(attempts); panel.append(toolbar);

  const level = currentTrack(state).level;
  const stageStart = Math.floor((level - 1) / 5) * 5 + 1;
  const levelStrip = el('div', 'level-strip');
  for (let i = stageStart; i < stageStart + 5; i++) {
    const completed = i <= clearedLevels(currentTrack(state));
    const marker = el('span', 'level-marker' + (completed ? ' is-cleared' : i === level ? ' is-current' : ''), completed ? '✓' : String(i));
    marker.title = `第 ${i} 关 · ${completed ? '已通关' : i === level ? '当前关卡' : '未解锁'}`;
    marker.setAttribute('aria-label', marker.title);
    if (i === level) marker.setAttribute('aria-current', 'step');
    levelStrip.append(marker);
  }
  panel.append(levelStrip);

  const history = el('ol', 'history');
  if (game.guesses.length) {
    panel.append(el('div', 'section-label', '你的验证'));
    game.guesses.forEach((guess, i) => history.append(historyRow(guess, mode, `#${i + 1}`)));
  }
  if (!history.children.length) {
    const empty = el('div', 'empty-state'); empty.innerHTML = '<span>◇</span><p>还没有验证记录<br><small>从下方选择四种不同颜色</small></p>'; panel.append(empty);
  } else panel.append(history);

  if (game.status !== 'playing') renderResult(panel, game);
  else renderPicker(panel);
  renderActions(panel, game);
  const saveStatus = el('p', 'save-status', saved ? '进度已自动保存至此浏览器' : '无法保存进度，请检查浏览器存储设置');
  saveStatus.setAttribute('role', 'status');
  shell.append(panel, saveStatus, buildLegend(mode)); app.append(shell, buildRules());
}

function renderResult(panel, game) {
  const result = el('section', `result result--${game.status}`); result.append(el('div', 'result-icon', game.status === 'won' ? '✓' : '×'));
  const copy = el('div', 'result-copy'); copy.append(el('h2', '', game.status === 'won' ? `第 ${currentTrack(state).level} 关通过！` : '挑战失败'));
  copy.append(el('p', '', game.status === 'won' ? `你用了 ${game.guesses.length} 次验证，下一关已解锁。` : '正确答案如下。重试将生成新密码，关卡进度不变。'));
  const answer = el('div', 'answer'); game.secret.forEach(c => answer.append(colorPeg(c, { small: true }))); copy.append(answer); result.append(copy); panel.append(result);
}

function renderPicker(panel) {
  panel.append(el('div', 'section-label choose-label', '当前猜测 · 点击槽位可移除'));
  const selected = ensureGame().selected;
  const slots = el('div', 'slots');
  for (let i = 0; i < 4; i++) {
    if (selected[i]) { const peg = colorPeg(selected[i], { button: true }); peg.onclick = () => { if (removeColor(state, i)) update(); }; slots.append(peg); }
    else slots.append(el('span', 'slot', String(i + 1)));
  }
  panel.append(slots); const palette = el('div', 'palette');
  COLORS.forEach(color => {
    const btn = colorPeg(color, { button: true }); btn.disabled = selected.includes(color) || selected.length === 4;
    btn.onclick = () => { if (selectColor(state, color)) update(); };
    const item = el('div', 'palette-item'); item.append(btn, el('span', '', COLOR_META[color].name)); palette.append(item);
  }); panel.append(palette);
}

function renderActions(panel, game) {
  const actions = el('div', 'actions');
  if (game.status === 'playing') {
    const submit = el('button', 'button button-primary', game.selected.length === 4 ? '提交验证 →' : `还需选择 ${4 - game.selected.length} 种颜色`);
    submit.type = 'button'; submit.disabled = game.selected.length !== 4;
    submit.onclick = () => { if (submitGuess(state)) update(); };
    actions.append(submit);
  }
  const won = game.status === 'won';
  const reset = el('button', 'button ' + (game.status === 'playing' ? 'button-secondary' : 'button-primary'), won ? '下一关 →' : game.status === 'lost' ? '重试本关' : '重新挑战本关');
  reset.type = 'button';
  reset.onclick = () => {
    if (won) { if (advanceLevel(state)) update(); return; }
    if (game.status === 'playing' && (game.guesses.length || game.selected.length) && !window.confirm('重新挑战将清除本关的猜测记录，确定继续？')) return;
    if (retryLevel(state)) update();
  };
  actions.append(reset);
  panel.append(actions);
}

function buildLegend(mode) {
  const section = el('section', 'legend'); section.append(el('h2', '', mode === 'line' ? '提示条说明' : '2 × 2 圆点说明'));
  const list = el('div', 'legend-list');
  [['green', '✓', '颜色、位置都正确'], ['white', '↔', '颜色正确，位置错误'], ['black', '×', '密码中没有此颜色']].forEach(([kind, symbol, text]) => {
    const item = el('div', 'legend-item'); item.append(el('span', `legend-mark legend-mark--${kind}`, symbol), el('span', '', text)); list.append(item);
  }); section.append(list); return section;
}
function buildRules() {
  const dialog = el('dialog', 'rules-dialog'); dialog.id = 'rules';
  dialog.innerHTML = '<button class="dialog-close" aria-label="关闭">×</button><p class="eyebrow">HOW TO PLAY</p><h2>如何破解密码</h2><p>密码由四种不重复的颜色组成。每次也要选择四种不同颜色，每关有有限次验证机会：第 1–5 关 8 次，第 6–10 关 7 次，第 11 关起 6 次。</p><p><strong>简单模式</strong>在每个色块下方显示对应提示；<strong>高级模式</strong>只在右侧显示 2 × 2 圆点统计，圆点与色块没有位置对应关系。</p><p>破解后解锁下一关，失败可重试当前关。两种模式独立闯关，切换模式不会清除进度，当前猜测也会自动保存。</p>';
  dialog.querySelector('button').onclick = () => dialog.close(); dialog.onclick = e => { if (e.target === dialog) dialog.close(); }; return dialog;
}
if (typeof document !== 'undefined') render();
