import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resetPointerArrivalForTesting,
  resolveTabDrop,
  startRecordingPointerArrival,
  waitForPointerSince,
} from '@renderer/services/tab-drop-target.service';

describe('pointer arrival for a cross-window tab drop', () => {
  let stopRecording: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    resetPointerArrivalForTesting();
    stopRecording = startRecordingPointerArrival(document);
  });

  afterEach(() => {
    stopRecording();
    vi.useRealTimers();
  });

  it('counts a pointer event that arrived before the question was asked', async () => {
    // The drag began at 9 000; the OS handed the pointer over at 10 000, before main asked
    document.dispatchEvent(new Event('pointerover'));

    await expect(waitForPointerSince(9_000, 100)).resolves.toBe(true);
  });

  it('counts an event stamped earlier than main recorded the release, as long as the drag had begun', async () => {
    // Main's own release stamp would be 10 004; this process stamped the event at 10 000
    document.dispatchEvent(new Event('mouseover'));

    const { pointerArrived } = await resolveTabDrop('session', { x: 1, y: 2 }, 9_500, 100);

    expect(pointerArrived).toBe(true);
  });

  it('does not count an event from before the drag began', async () => {
    document.dispatchEvent(new Event('pointermove'));
    vi.setSystemTime(12_000);

    const answer = waitForPointerSince(11_000, 100);
    await vi.advanceTimersByTimeAsync(100);

    await expect(answer).resolves.toBe(false);
  });

  it('waits for an event that has not come yet, and answers as soon as it does', async () => {
    const answer = waitForPointerSince(9_000, 100);
    await vi.advanceTimersByTimeAsync(5);
    await expect(Promise.race([answer, Promise.resolve('still waiting')])).resolves.toBe(
      'still waiting',
    );

    document.dispatchEvent(new Event('mousemove'));

    await expect(answer).resolves.toBe(true);
  });

  it('reports the pointer as arrived when its event comes while main is waiting for it', async () => {
    const answer = resolveTabDrop('session', { x: 1, y: 2 }, 9_000, 100);
    await vi.advanceTimersByTimeAsync(4);

    document.dispatchEvent(new Event('pointerover'));

    await expect(answer).resolves.toEqual({ pointerArrived: true });
  });

  it('answers false once the wait is over with no event (another application covers the point)', async () => {
    const answer = resolveTabDrop('session', { x: 1, y: 2 }, 9_000, 100);
    await vi.advanceTimersByTimeAsync(100);

    await expect(answer).resolves.toEqual({ pointerArrived: false });
  });

  it('stops recording when told to', async () => {
    stopRecording();
    document.dispatchEvent(new Event('pointerover'));

    await expect(waitForPointerSince(9_000, 0)).resolves.toBe(false);
  });
});
