import { COLORS, evaluate, randomSecret, validateCode } from './game.js';

export const STORAGE_KEY = 'color-code-campaign-v3';
export const LEGACY_KEY = 'color-code-progress-v2';
export const MODES = ['line', 'dots'];

export function attemptsForLevel(level) {
  return level <= 5 ? 8 : level <= 10 ? 7 : 6;
}

export function freshGame(level = 1, random = Math.random) {
  return { secret: randomSecret(random), maxAttempts: attemptsForLevel(level), guesses: [], selected: [], status: 'playing' };
}

const freshTrack = (random) => ({ level: 1, game: freshGame(1, random) });

export function createProgress(random = Math.random) {
  return { version: 3, mode: 'line', tracks: { line: freshTrack(random), dots: freshTrack(random) } };
}

function validSelection(selected) {
  return Array.isArray(selected) && selected.length <= 4 && new Set(selected).size === selected.length && selected.every(c => COLORS.includes(c));
}

function restoreGame(game, level, random) {
  if (!game || !validateCode(game.secret) || !Array.isArray(game.guesses) ||
      !Number.isInteger(game.maxAttempts) || game.maxAttempts < 1 || game.maxAttempts > 8 ||
      game.guesses.length > game.maxAttempts || !game.guesses.every(validateCode)) {
    return freshGame(level, random);
  }
  const wins = game.guesses.findIndex(guess => evaluate(game.secret, guess, 'dots').green === 4);
  if (wins !== -1 && wins !== game.guesses.length - 1) return freshGame(level, random);
  const status = wins !== -1 ? 'won' : game.guesses.length === game.maxAttempts ? 'lost' : 'playing';
  return {
    secret: [...game.secret], maxAttempts: game.maxAttempts, guesses: game.guesses.map(g => [...g]),
    selected: status === 'playing' && validSelection(game.selected) ? [...game.selected] : [], status,
  };
}

export function restoreProgress(raw, random = Math.random) {
  const state = createProgress(random);
  if (!raw || typeof raw !== 'object') return state;
  if (MODES.includes(raw.mode)) state.mode = raw.mode;
  if (raw.version === 3 && raw.tracks) {
    for (const mode of MODES) {
      const track = raw.tracks[mode];
      if (!track || !Number.isSafeInteger(track.level) || track.level < 1) continue;
      state.tracks[mode] = { level: track.level, game: restoreGame(track.game, track.level, random) };
    }
  } else if (raw.game) {
    // Migrate the original single-game save to the corresponding first level.
    state.tracks[state.mode].game = restoreGame(raw.game, 1, random);
  }
  return state;
}

export function loadProgress(storage, random = Math.random) {
  try {
    const current = storage.getItem(STORAGE_KEY);
    if (current !== null) {
      try { return restoreProgress(JSON.parse(current), random); } catch { /* try legacy */ }
    }
    const legacy = storage.getItem(LEGACY_KEY);
    if (legacy !== null) return restoreProgress(JSON.parse(legacy), random);
  } catch { /* unavailable or malformed storage */ }
  return createProgress(random);
}

export function saveProgress(storage, state) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}

export const currentTrack = state => state.tracks[state.mode];
export const clearedLevels = track => track.level - 1 + Number(track.game.status === 'won');

export function switchMode(state, mode) {
  if (!MODES.includes(mode)) return false;
  state.mode = mode;
  return true;
}

export function selectColor(state, color) {
  const game = currentTrack(state).game;
  if (game.status !== 'playing' || !COLORS.includes(color) || game.selected.includes(color) || game.selected.length >= 4) return false;
  game.selected.push(color);
  return true;
}

export function removeColor(state, index) {
  const game = currentTrack(state).game;
  if (game.status !== 'playing' || !Number.isInteger(index) || index < 0 || index >= game.selected.length) return false;
  game.selected.splice(index, 1);
  return true;
}

export function submitGuess(state) {
  const game = currentTrack(state).game;
  if (game.status !== 'playing' || !validateCode(game.selected)) return false;
  game.guesses.push([...game.selected]);
  game.selected = [];
  if (evaluate(game.secret, game.guesses.at(-1), 'dots').green === 4) game.status = 'won';
  else if (game.guesses.length >= game.maxAttempts) game.status = 'lost';
  return true;
}

export function retryLevel(state, random = Math.random) {
  const track = currentTrack(state);
  if (track.game.status === 'won') return false;
  track.game = freshGame(track.level, random);
  return true;
}

export function advanceLevel(state, random = Math.random) {
  const track = currentTrack(state);
  if (track.game.status !== 'won' || track.level >= Number.MAX_SAFE_INTEGER) return false;
  track.level++;
  track.game = freshGame(track.level, random);
  return true;
}
