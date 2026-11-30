import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { cell, project, row } from '../../testing/fixtures.js';
import { MatrixGrid } from './MatrixGrid.js';

const projects = [project('a', 'web-app'), project('b', 'api'), project('c', 'admin')];
// Enough rows for PageUp/PageDown to move by a full page.
const rows = Array.from({ length: 50 }, (_, i) =>
  row(`pkg-${String(i).padStart(2, '0')}`, [cell('a'), cell('b'), cell('c')]),
);
// Columns 0 and 1 are the package name and "Latest"; projects start at column 2.
const LAST_COL = projects.length + 1;

function renderGrid(gridRows = rows) {
  const onOpenCell = vi.fn();
  render(
    <MatrixGrid
      rows={gridRows}
      projects={projects}
      onOpenCell={onOpenCell}
      openCell={null}
      nameWidth={200}
    />,
  );
  const grid = screen.getByRole('grid');
  const press = (key: string, init: { ctrlKey?: boolean } = {}) => {
    fireEvent.keyDown(grid, { key, ...init });
  };
  /** The active cell as [row, column], read from aria-activedescendant. */
  const active = () => {
    const id = grid.getAttribute('aria-activedescendant') ?? '';
    const match = /-c-(\d+)-(\d+)$/.exec(id);
    return match ? [Number(match[1]), Number(match[2])] : null;
  };
  return { grid, press, active, onOpenCell };
}

afterEach(() => {
  document.documentElement.dir = '';
});

describe('MatrixGrid keyboard', () => {
  it('starts on the first project cell and stops at the edges', () => {
    const { press, active } = renderGrid();
    expect(active()).toEqual([0, 2]);
    press('ArrowUp');
    expect(active()).toEqual([0, 2]);
    press('ArrowRight');
    press('ArrowRight');
    press('ArrowRight');
    expect(active()).toEqual([0, LAST_COL]);
  });

  it('jumps a page with PageDown/PageUp, without leaving the grid', () => {
    const { press, active } = renderGrid();
    press('PageDown');
    const [afterOnePage] = active() ?? [];
    expect(afterOnePage).toBeGreaterThan(1);
    press('PageDown');
    press('PageDown');
    press('PageDown');
    expect(active()?.[0]).toBe(rows.length - 1);
    press('PageUp');
    expect(active()?.[0]).toBe(rows.length - 1 - (afterOnePage ?? 0));
    press('PageUp');
    press('PageUp');
    press('PageUp');
    expect(active()?.[0]).toBe(0);
  });

  it('moves along the row with Home/End, and to the corners with Ctrl', () => {
    const { press, active } = renderGrid();
    press('ArrowDown');
    press('End');
    expect(active()).toEqual([1, LAST_COL]);
    press('Home');
    expect(active()).toEqual([1, 0]);
    press('End', { ctrlKey: true });
    expect(active()).toEqual([rows.length - 1, LAST_COL]);
    press('Home', { ctrlKey: true });
    expect(active()).toEqual([0, 0]);
  });

  it('opens the active cell with Enter or Space, but not the name column', () => {
    const { press, onOpenCell } = renderGrid();
    press('Enter');
    expect(onOpenCell).toHaveBeenLastCalledWith(
      expect.objectContaining({ project: projects[0], row: rows[0] }),
    );
    press('ArrowRight');
    press(' ');
    expect(onOpenCell).toHaveBeenLastCalledWith(expect.objectContaining({ project: projects[1] }));
    expect(onOpenCell).toHaveBeenCalledTimes(2);
    press('Home');
    press('Enter');
    expect(onOpenCell).toHaveBeenCalledTimes(2);
  });

  it('mirrors left and right in a right-to-left page', () => {
    document.documentElement.dir = 'rtl';
    const { press, active } = renderGrid();
    press('ArrowLeft');
    expect(active()).toEqual([0, 3]);
    press('ArrowRight');
    press('ArrowRight');
    expect(active()).toEqual([0, 1]);
  });

  it('announces no active cell and ignores keys when there are no rows', () => {
    const { grid, press, onOpenCell } = renderGrid([]);
    expect(grid.hasAttribute('aria-activedescendant')).toBe(false);
    press('ArrowDown');
    press('Enter');
    expect(onOpenCell).not.toHaveBeenCalled();
  });
});
