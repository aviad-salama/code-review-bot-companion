import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  createMockFile,
  createMockFileList,
  createMockReviewSession,
} from '../../test/fixtures';
import { server } from '../../test/mswServer';
import { renderWithProviders } from '../../test/renderWithProviders';
import { DashboardPage } from './DashboardPage';

function selectFolderInDashboard(container: HTMLElement, files: File[]): void {
  const input = container.querySelector('input[type="file"]');
  if (!input) {
    throw new Error('Hidden folder input element was not rendered.');
  }

  Object.defineProperty(input, 'files', {
    value: createMockFileList(files),
    configurable: true,
  });

  fireEvent.change(input);
}

describe('DashboardPage', () => {
  const sampleFolderFiles = [
    createMockFile('server.ts', 'export const port = 3001;', 'my-express-api/src/server.ts'),
    createMockFile('styles.css', 'body { color: #fff; }', 'my-express-api/src/styles.css'),
    createMockFile('dep.js', 'module.exports = {};', 'my-express-api/node_modules/pkg/dep.js'),
  ];

  it('pre-filters selected folder, lets reviewer toggle/reset files, and navigates after review', async () => {
    const user = userEvent.setup();
    const session = createMockReviewSession({ id: 'review-777', projectName: 'my-express-api' });

    server.use(
      http.post('/api/reviews/analyze', () => HttpResponse.json(session, { status: 201 })),
    );

    const { container } = renderWithProviders(
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/reviews/:reviewId" element={<div>Review Destination Loaded</div>} />
      </Routes>,
    );

    const runButton = screen.getByRole('button', { name: /run 13-criteria review/i });
    expect(runButton).toBeDisabled();

    selectFolderInDashboard(container, sampleFolderFiles);

    // Project name is auto-detected from the selected root folder.
    expect(screen.getByLabelText('Project Name')).toHaveValue('my-express-api');
    expect(screen.getByText('Will Be Inspected (1)')).toBeInTheDocument();
    expect(screen.getByText('Excluded Files (2)')).toBeInTheDocument();
    expect(runButton).toBeEnabled();

    // Manually include the stylesheet, verify Manual badge appears, then reset defaults.
    await user.click(screen.getByTitle('Include in scan'));
    expect(screen.getByText('Will Be Inspected (2)')).toBeInTheDocument();
    expect(screen.getByText('Manual')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset to default filter/i }));
    expect(screen.getByText('Will Be Inspected (1)')).toBeInTheDocument();

    await user.click(runButton);

    expect(await screen.findByText('Review Destination Loaded')).toBeInTheDocument();
  });

  it('displays an error banner when the backend rejects analysis', async () => {
    const user = userEvent.setup();

    server.use(
      http.post('/api/reviews/analyze', () => HttpResponse.json(
        { error: 'Gemini API rate limit reached.' },
        { status: 429 },
      )),
    );

    const { container } = renderWithProviders(
      <Routes>
        <Route path="/" element={<DashboardPage />} />
      </Routes>,
    );

    selectFolderInDashboard(container, sampleFolderFiles);
    await user.click(screen.getByRole('button', { name: /run 13-criteria review/i }));

    expect(await screen.findByText('Gemini API rate limit reached.')).toBeInTheDocument();
  });
});
