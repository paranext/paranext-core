import { describe, expect, it } from 'vitest';
import { isTabDropPlacement } from '@shared/models/tab-drag.model';

describe('isTabDropPlacement', () => {
  it.each([
    [{ kind: 'join', tabGroupId: 'group-1' }],
    [{ kind: 'join', tabGroupId: 'group-1', nextTo: { tabId: 'tab-1', position: 'before-tab' } }],
    [{ kind: 'join', tabGroupId: 'group-1', nextTo: { tabId: 'tab-1', position: 'after-tab' } }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'left' }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'bottom' }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'bottom', depth: 0 }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'bottom', depth: 3 }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'left', depth: undefined }],
  ])('accepts %j', (placement) => {
    expect(isTabDropPlacement(placement)).toBe(true);
  });

  it.each([
    [undefined],
    ['group-1'],
    [{ kind: 'join' }],
    [{ kind: 'join', tabGroupId: '' }],
    [{ kind: 'join', tabGroupId: 7 }],
    [{ kind: 'float', tabGroupId: 'group-1' }],
    [{ kind: 'split', tabGroupId: 'group-1' }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'middle' }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'left', depth: -1 }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'left', depth: 1.5 }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'left', depth: '1' }],
    [{ kind: 'split', tabGroupId: 'group-1', side: 'left', depth: Number.NaN }],
    [{ kind: 'join', tabGroupId: 'group-1', nextTo: { tabId: 'tab-1', position: 'middle' } }],
    [{ kind: 'join', tabGroupId: 'group-1', nextTo: { position: 'before-tab' } }],
    [{ kind: 'join', tabGroupId: 'group-1', nextTo: 'tab-1' }],
  ])('rejects %j', (placement) => {
    expect(isTabDropPlacement(placement)).toBe(false);
  });
});
