import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY, LEGACY_KEY, createProgress, loadProgress, saveProgress, restoreProgress,
  currentTrack, clearedLevels, attemptsForLevel, switchMode, selectColor, removeColor,
  submitGuess, retryLevel, advanceLevel,
} from '../campaign.js';

const random = () => 0.5;
const memoryStorage = () => {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
};
const guess = (state, colors) => {
  for (const color of colors) assert.equal(selectColor(state, color), true);
  assert.equal(submitGuess(state), true);
};
const wrongGuess = game => [game.secret[1], game.secret[0], ...game.secret.slice(2)];

test('difficulty progression uses eight, seven, then six attempts', () => {
  assert.deepEqual([1, 5, 6, 10, 11, 100].map(attemptsForLevel), [8, 8, 7, 7, 6, 6]);
});

test('winning unlocks exactly one next level and preserves other mode', () => {
  const state = createProgress(random);
  assert.equal(advanceLevel(state, random), false);
  guess(state, currentTrack(state).game.secret);
  assert.equal(currentTrack(state).game.status, 'won');
  assert.equal(clearedLevels(currentTrack(state)), 1);
  assert.equal(retryLevel(state, random), false);
  assert.equal(advanceLevel(state, random), true);
  assert.equal(advanceLevel(state, random), false);
  assert.equal(currentTrack(state).level, 2);
  assert.equal(currentTrack(state).game.guesses.length, 0);
  assert.equal(switchMode(state, 'dots'), true);
  assert.equal(currentTrack(state).level, 1);
  assert.equal(clearedLevels(currentTrack(state)), 0);
});

test('losing and retrying does not advance or erase prior levels', () => {
  const state = createProgress(random);
  currentTrack(state).level = 6;
  retryLevel(state, random);
  const game = currentTrack(state).game;
  for (let i = 0; i < 7; i++) guess(state, wrongGuess(game));
  assert.equal(game.status, 'lost');
  assert.equal(advanceLevel(state, random), false);
  assert.equal(clearedLevels(currentTrack(state)), 5);
  assert.equal(retryLevel(state, random), true);
  assert.equal(currentTrack(state).level, 6);
  assert.equal(currentTrack(state).game.maxAttempts, 7);
  assert.deepEqual(currentTrack(state).game.guesses, []);
});

test('reload preserves independent mode, secret, history, draft and won result', () => {
  const storage = memoryStorage(), state = createProgress(random);
  const game = currentTrack(state).game;
  guess(state, wrongGuess(game));
  selectColor(state, game.secret[0]);
  assert.equal(selectColor(state, game.secret[0]), false);
  assert.equal(removeColor(state, 9), false);
  switchMode(state, 'dots');
  guess(state, currentTrack(state).game.secret);
  assert.equal(saveProgress(storage, state), true);
  const restored = loadProgress(storage, random);
  assert.deepEqual(restored, state);
  assert.equal(advanceLevel(restored, random), true);
  switchMode(restored, 'line');
  assert.deepEqual(currentTrack(restored).game, game);
  assert.equal(removeColor(restored, 0), true);
  assert.equal(submitGuess(restored), false);
});

test('legacy save is migrated without discarding the active game', () => {
  const storage = memoryStorage(), state = createProgress(random);
  const game = state.tracks.dots.game;
  storage.setItem(LEGACY_KEY, JSON.stringify({ mode: 'dots', game: { ...game, maxAttempts: 7 } }));
  const restored = loadProgress(storage, random);
  assert.equal(restored.mode, 'dots');
  assert.equal(currentTrack(restored).game.maxAttempts, 7);
  assert.deepEqual(currentTrack(restored).game.secret, game.secret);
  assert.equal(currentTrack(restored).level, 1);
});

test('invalid saved game and unavailable storage are recoverable', () => {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, '{bad');
  assert.equal(currentTrack(loadProgress(storage, random)).game.status, 'playing');
  const state = createProgress(random);
  state.tracks.line.game.secret = ['red', 'red'];
  const recovered = restoreProgress(state, random);
  assert.equal(currentTrack(recovered).game.secret.length, 4);
  assert.equal(saveProgress(undefined, recovered), false);
  assert.equal(currentTrack(loadProgress(undefined, random)).level, 1);
});
