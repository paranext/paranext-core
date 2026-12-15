import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TAB_DRAG_END_REQUEST_TYPE } from '@shared/models/tab-drag.model';
import { request } from '@shared/services/network.service';
import { sendTabDragEnd } from '@renderer/services/tab-drag-request.service';

vi.mock('@shared/services/network.service', () => ({ request: vi.fn() }));

const requestMock = vi.mocked(request);

describe('sendTabDragEnd', () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValue(undefined);
  });

  it.each([true, false])(
    "sends whether the release was inside the source window (%s) as the end request's third param",
    async (releasedInSourceWindow) => {
      await sendTabDragEnd('session-1', 'released', releasedInSourceWindow);

      expect(requestMock).toHaveBeenCalledTimes(1);
      // The whole argument list: the main process reads the flag positionally, and a `false` it does
      // not receive reads as "not seen", which decides the release from the pointer instead
      expect(requestMock.mock.calls[0]).toStrictEqual([
        TAB_DRAG_END_REQUEST_TYPE,
        'session-1',
        'released',
        releasedInSourceWindow,
      ]);
    },
  );

  it('leaves the param out for a cancelled drag or a release the source window did not see', async () => {
    await sendTabDragEnd('session-1', 'cancelled');

    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(requestMock.mock.calls[0]).toStrictEqual([
      TAB_DRAG_END_REQUEST_TYPE,
      'session-1',
      'cancelled',
    ]);
  });
});
