import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { DEBATE_OUTCOME } from '../../../config';
import { createMockReviewSession } from '../../../test/fixtures';
import { server } from '../../../test/mswServer';
import { renderWithProviders } from '../../../test/renderWithProviders';
import * as utils from '../../../utils';
import { SummaryPage } from './SummaryPage';

describe('SummaryPage', () => {
  it('renders score comparison, action items, breakdown table, and supports Markdown export', async () => {
    const user = userEvent.setup();
    const session = createMockReviewSession({
      id: 'review-123',
      initialOverallScore: 80,
      overallScore: 88.5,
    });
    const securityDiscussion = session.discussions.security;
    if (securityDiscussion) {
      session.discussions.security = {
        ...securityDiscussion,
        outcome: DEBATE_OUTCOME.CONSENSUS_UPDATED,
      };
    }

    server.use(
      http.get('/api/reviews/review-123', () => HttpResponse.json(session)),
    );

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    const downloadSpy = vi.spyOn(utils, 'downloadSummaryMarkdown').mockImplementation(() => {});

    renderWithProviders(
      <Routes>
        <Route path="/reviews/:reviewId/summary" element={<SummaryPage />} />
      </Routes>,
      { initialEntries: ['/reviews/review-123/summary'] },
    );

    expect(await screen.findByText('Final Review Summary Report')).toBeInTheDocument();
    expect(screen.getByText('+8.5 pts after discussion')).toBeInTheDocument();
    expect(screen.getByText('User input is concatenated without validation.')).toBeInTheDocument();

    // Test Copy Markdown clipboard action.
    await user.click(screen.getByRole('button', { name: /copy markdown/i }));
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Copied Markdown')).toBeInTheDocument();

    // Test Download .md trigger.
    await user.click(screen.getByRole('button', { name: /download \.md/i }));
    expect(downloadSpy).toHaveBeenCalledWith('Demo App', expect.stringContaining('# Code Review Summary'));
  });

  it('shows a helpful fallback message when clipboard access is rejected', async () => {
    const user = userEvent.setup();
    const session = createMockReviewSession({ id: 'review-123' });

    server.use(
      http.get('/api/reviews/review-123', () => HttpResponse.json(session)),
    );

    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
      configurable: true,
    });

    renderWithProviders(
      <Routes>
        <Route path="/reviews/:reviewId/summary" element={<SummaryPage />} />
      </Routes>,
      { initialEntries: ['/reviews/review-123/summary'] },
    );

    await user.click(await screen.findByRole('button', { name: /copy markdown/i }));
    expect(
      await screen.findByText('Could not access clipboard. Use Download .md instead.'),
    ).toBeInTheDocument();
  });
});
