import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { COPIED_FEEDBACK_MS, CopyButton, CopyCommand } from './CopyCommand.js';

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  vi.useRealTimers();
});

async function click(button: HTMLElement) {
  fireEvent.click(button);
  // Let the clipboard promise settle.
  await act(async () => {
    await Promise.resolve();
  });
}

describe('CopyButton', () => {
  it('copies the command and says "Copied" for a moment', async () => {
    render(<CopyCommand command="npm i react@19.1.0" />);
    const button = screen.getByRole('button', { name: 'Copy' });
    await click(button);
    expect(writeText).toHaveBeenCalledWith('npm i react@19.1.0');
    expect(button.textContent).toBe('Copied');

    act(() => {
      vi.advanceTimersByTime(COPIED_FEEDBACK_MS);
    });
    expect(button.textContent).toBe('Copy');
  });

  it('restarts the countdown when copied again', async () => {
    render(<CopyButton command="x" />);
    const button = screen.getByRole('button');
    await click(button);
    act(() => {
      vi.advanceTimersByTime(COPIED_FEEDBACK_MS - 200);
    });
    await click(button);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    // The first timer would have reset it by now.
    expect(button.textContent).toBe('Copied');
    act(() => {
      vi.advanceTimersByTime(COPIED_FEEDBACK_MS);
    });
    expect(button.textContent).toBe('Copy');
  });

  it('leaves no timer behind when it unmounts', async () => {
    const { unmount } = render(<CopyButton command="x" />);
    await click(screen.getByRole('button'));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stays on "Copy" when the clipboard is blocked', async () => {
    writeText.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    render(<CopyButton command="x" />);
    const button = screen.getByRole('button');
    await click(button);
    expect(button.textContent).toBe('Copy');
    expect(vi.getTimerCount()).toBe(0);
  });
});
