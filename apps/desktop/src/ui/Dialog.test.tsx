import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

describe('Dialog', () => {
  it('should_close_only_the_topmost_dialog_on_escape', () => {
    const closeBelow = vi.fn();
    const closeAbove = vi.fn();
    render(
      <>
        <Dialog title="below" onClose={closeBelow}>
          a
        </Dialog>
        <Dialog title="above" onClose={closeAbove}>
          b
        </Dialog>
      </>,
    );

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(closeAbove).toHaveBeenCalledOnce();
    expect(closeBelow).not.toHaveBeenCalled();
  });
});
