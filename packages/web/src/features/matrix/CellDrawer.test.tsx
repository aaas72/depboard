import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { MatrixRow, Project } from '@depboard/shared';
import type { Activity } from '../activity/useActivity.js';
import { cell, fakeApi, project, row } from '../../testing/fixtures.js';
import { t } from '../../lib/i18n.js';
import { CellDrawer } from './CellDrawer.js';

const idle: Activity = { jobs: [], start: () => Promise.resolve(), isBusy: () => false };

function renderDrawer(drawerRow: MatrixRow, drawerProject: Project) {
  render(
    <CellDrawer
      row={drawerRow}
      project={drawerProject}
      projects={[drawerProject]}
      api={fakeApi()}
      activity={idle}
      onClose={vi.fn()}
    />,
  );
  return screen.getByRole('dialog');
}

describe('CellDrawer monorepo variants', () => {
  const repo = { ...project('m', 'monorepo'), manager: 'pnpm' as const };

  it('lists each workspace package that uses another version', () => {
    const dialog = renderDrawer(
      row(
        'react',
        [
          cell('m', {
            installed: '18.3.1',
            updateType: 'major',
            variants: [
              { member: '@acme/web', declared: '^19.0.0', installed: '19.1.0' },
              { member: '@acme/admin', declared: '^18.2.0', installed: '18.3.1' },
            ],
          }),
        ],
        { latest: '19.1.0' },
      ),
      repo,
    );
    const section = within(dialog).getByRole('region', { name: t('drawer.variants') });
    expect(within(section).getByText(t('drawer.variantsNote'))).toBeTruthy();
    expect(within(section).getByText('@acme/web').nextSibling?.textContent).toBe('19.1.0');
    expect(within(section).getByText('@acme/admin').nextSibling?.textContent).toBe('18.3.1');
  });

  it('shows the declared range for a package that is not installed', () => {
    const dialog = renderDrawer(
      row('zod', [
        cell('m', {
          variants: [{ member: '@acme/api', declared: '^3.22.0', installed: null }],
        }),
      ]),
      repo,
    );
    const section = within(dialog).getByRole('region', { name: t('drawer.variants') });
    expect(within(section).getByText('@acme/api').nextSibling?.textContent).toBe('^3.22.0');
  });

  it('has no monorepo section for an ordinary project', () => {
    const dialog = renderDrawer(row('zod', [cell('a')]), project('a', 'web-app'));
    expect(within(dialog).queryByRole('region', { name: t('drawer.variants') })).toBeNull();
  });
});
