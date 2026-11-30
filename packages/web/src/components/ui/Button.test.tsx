import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Button } from './Button.js';

describe('Button', () => {
  it('is type="button" by default, so it never submits a form by accident', () => {
    const onSubmit = vi.fn((event: Event) => {
      event.preventDefault();
    });
    render(
      <form
        onSubmit={(e) => {
          onSubmit(e.nativeEvent);
        }}
      >
        <Button>Rescan</Button>
      </form>,
    );
    const button = screen.getByRole('button', { name: 'Rescan' });
    expect(button.getAttribute('type')).toBe('button');
    fireEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits only when asked to', () => {
    render(<Button type="submit">Save</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('turns type="reset" into a plain button: nothing in the UI should clear a form', () => {
    render(<Button type="reset">Reset</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });

  it('defaults to the secondary style and keeps extra classes', () => {
    render(<Button className="ms-auto">Cancel</Button>);
    const button = screen.getByRole('button');
    expect(button.className).toContain('border-border-strong');
    expect(button.className).toContain('ms-auto');
  });

  it.each([
    ['primary', 'bg-brand'],
    ['ghost', 'text-text-muted'],
  ] as const)('applies the %s variant', (variant, expected) => {
    render(<Button variant={variant}>Go</Button>);
    expect(screen.getByRole('button').className).toContain(expected);
  });

  it('passes other props through, such as disabled and aria-label', () => {
    const onClick = vi.fn();
    render(
      <Button disabled aria-label="Update react" onClick={onClick}>
        Update
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Update react' });
    expect(button.hasAttribute('disabled')).toBe(true);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
