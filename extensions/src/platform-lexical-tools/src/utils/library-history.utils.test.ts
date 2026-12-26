import { describe, expect, it } from 'vitest';
import {
  canGoBack,
  canGoForward,
  createHistory,
  currentView,
  goBack,
  goForward,
  pushView,
  replaceView,
} from './library-history.utils';

describe('library history', () => {
  it('starts on its first view with nowhere to go', () => {
    const history = createHistory('a');
    expect(currentView(history)).toBe('a');
    expect(canGoBack(history)).toBe(false);
    expect(canGoForward(history)).toBe(false);
  });

  it('goes back and forward through the views it was shown', () => {
    let history = pushView(pushView(createHistory('a'), 'b'), 'c');
    history = goBack(history);
    expect(currentView(history)).toBe('b');
    history = goBack(history);
    expect(currentView(history)).toBe('a');
    expect(canGoBack(history)).toBe(false);
    expect(currentView(goBack(history))).toBe('a');
    history = goForward(history);
    expect(currentView(history)).toBe('b');
    expect(canGoForward(history)).toBe(true);
  });

  it('drops the forward views when a new view is shown after going back', () => {
    const history = pushView(goBack(pushView(createHistory('a'), 'b')), 'c');
    expect(currentView(history)).toBe('c');
    expect(canGoForward(history)).toBe(false);
    expect(currentView(goBack(history))).toBe('a');
  });

  it('replaces the current view without adding a step', () => {
    const history = replaceView(pushView(createHistory('a'), 'b'), 'B');
    expect(currentView(history)).toBe('B');
    expect(currentView(goBack(history))).toBe('a');
  });

  it('keeps no more than its limit of views', () => {
    let history = createHistory(0);
    for (let view = 1; view <= 150; view += 1) history = pushView(history, view);
    let steps = 0;
    while (canGoBack(history)) {
      history = goBack(history);
      steps += 1;
    }
    expect(steps).toBe(99);
    expect(currentView(history)).toBe(51);
  });
});
