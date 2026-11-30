import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialog } from './ConfirmDialog.js';

function renderDialog() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const onOuterKeyDown = vi.fn();
  render(
    // Stands in for the drawer behind the dialog, which also listens for Escape.
    <div onKeyDown={onOuterKeyDown}>
      <ConfirmDialog
        title="Major update"
        confirmLabel="Update anyway"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        <p>react 18 → 19 may break your build.</p>
      </ConfirmDialog>
    </div>,
  );
  return {
    onConfirm,
    onCancel,
    onOuterKeyDown,
    dialog: screen.getByRole('alertdialog'),
    cancel: screen.getByRole('button', { name: 'Cancel' }),
    confirm: screen.getByRole('button', { name: 'Update anyway' }),
  };
}

describe('ConfirmDialog', () => {
  it('is a labelled modal alert dialog', () => {
    const { dialog } = renderDialog();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('alertdialog', { name: 'Major update' })).toBe(dialog);
    expect(screen.getByRole('alertdialog', { description: /may break/ })).toBe(dialog);
  });

  it('starts with focus on Cancel, the safe choice', () => {
    const { cancel } = renderDialog();
    expect(document.activeElement).toBe(cancel);
  });

  it('keeps Tab and Shift+Tab inside the two buttons', () => {
    const { dialog, cancel, confirm } = renderDialog();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(confirm);
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(document.activeElement).toBe(cancel);
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirm);
  });

  it('cancels on Escape without closing whatever is behind it', () => {
    const { dialog, onCancel, onConfirm, onOuterKeyDown } = renderDialog();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOuterKeyDown).not.toHaveBeenCalled();
  });

  it('calls the matching callback for each button', () => {
    const { cancel, confirm, onCancel, onConfirm } = renderDialog();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(cancel);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
