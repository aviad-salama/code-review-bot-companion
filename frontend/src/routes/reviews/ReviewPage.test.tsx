import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CHAT_ROLE, CRITERION_STATUS, DEBATE_OUTCOME } from '../../config';
import { createMockReviewSession } from '../../test/fixtures';
import { server } from '../../test/mswServer';
import { renderWithProviders } from '../../test/renderWithProviders';
import { ReviewPage } from './ReviewPage';

describe('ReviewPage', () => {
  it('renders review criteria, supports chat, accept, and override flows with live score updates', async () => {
    const user = userEvent.setup();
    const initialSession = createMockReviewSession({
      id: 'review-123',
      initialOverallScore: 82.5,
      overallScore: 82.5,
    });

    const afterChatSession = createMockReviewSession({
      id: 'review-123',
      initialOverallScore: 82.5,
      overallScore: 91,
      discussions: {
        ...initialSession.discussions,
        security: {
          ...initialSession.discussions.security!,
          exchangeCount: 1,
          outcome: DEBATE_OUTCOME.CONSENSUS_UPDATED,
          messages: [
            {
              id: 'm1',
              role: CHAT_ROLE.USER,
              content: 'Zod middleware validates this route.',
              createdAt: '2026-12-23T10:01:00.000Z',
            },
            {
              id: 'm2',
              role: CHAT_ROLE.ASSISTANT,
              content: 'Verified upstream middleware, raising score.',
              createdAt: '2026-12-23T10:01:05.000Z',
            },
          ],
        },
      },
    });

    const afterAcceptSession = createMockReviewSession({
      ...afterChatSession,
      discussions: {
        ...afterChatSession.discussions,
        readability: {
          ...afterChatSession.discussions.readability!,
          outcome: DEBATE_OUTCOME.CONSENSUS_KEPT,
          isLocked: true,
        },
      },
    });

    const afterOverrideSession = createMockReviewSession({
      ...afterAcceptSession,
      overallScore: 100,
      evaluations: afterAcceptSession.evaluations.map((item) => {
        if (item.criterionId === 'security') {
          return {
            ...item,
            status: CRITERION_STATUS.NOT_APPLICABLE,
            score: null,
            findings: [],
          };
        }
        return item;
      }),
      discussions: {
        ...afterAcceptSession.discussions,
        security: {
          ...afterAcceptSession.discussions.security!,
          outcome: DEBATE_OUTCOME.REVIEWER_OVERRIDDEN,
          isLocked: true,
          overrideNote: 'Handled at API gateway.',
        },
      },
    });

    server.use(
      http.get('/api/reviews/review-123', () => HttpResponse.json(initialSession)),
      http.post('/api/reviews/review-123/criteria/security/chat', () => (
        HttpResponse.json(afterChatSession)
      )),
      http.post('/api/reviews/review-123/criteria/readability/accept', () => (
        HttpResponse.json(afterAcceptSession)
      )),
      http.post('/api/reviews/review-123/criteria/security/override', () => (
        HttpResponse.json(afterOverrideSession)
      )),
    );

    renderWithProviders(
      <Routes>
        <Route path="/reviews/:reviewId" element={<ReviewPage />} />
      </Routes>,
      { initialEntries: ['/reviews/review-123'] },
    );

    expect(await screen.findByText('Demo App')).toBeInTheDocument();
    expect(screen.getByText(/Security Vulnerabilities/i)).toBeInTheDocument();
    expect(screen.getByText('82.5')).toBeInTheDocument();

    // Expand file coverage panel in ScoreHeader.
    await user.click(screen.getByRole('button', { name: /view file coverage/i }));
    expect(screen.getByText('demo-app/src/utils.ts')).toBeInTheDocument();

    // Open discussion on the first criterion (Security) and send a chat message.
    const discussButtons = screen.getAllByRole('button', {
      name: /discuss \/ challenge criterion/i,
    });
    await user.click(discussButtons[0]!);

    const chatInput = screen.getByPlaceholderText(
      /ask a question, challenge a finding, or cite lines/i,
    );
    await user.type(chatInput, 'Zod middleware validates this route.{enter}');

    expect(
      await screen.findByText('Verified upstream middleware, raising score.'),
    ).toBeInTheDocument();
    expect(screen.getByText('91')).toBeInTheDocument();

    // Click "Agree with Bot" on the second criterion (Readability) to lock its verdict.
    const agreeButtons = screen.getAllByRole('button', { name: /agree with bot/i });
    await user.click(agreeButtons[1]!);
    expect(await screen.findByText('Agreed with Bot')).toBeInTheDocument();

    // Open Override Verdict on Security, switch to Not Applicable (disables score input), submit.
    const overrideButtons = screen.getAllByRole('button', { name: /override verdict/i });
    await user.click(overrideButtons[0]!);

    const statusSelect = screen.getByLabelText('Final Status');
    const scoreInput = screen.getByLabelText('Score (0–10)');
    const noteInput = screen.getByLabelText('Reason / Note (Optional)');

    await user.selectOptions(statusSelect, CRITERION_STATUS.NOT_APPLICABLE);
    expect(scoreInput).toBeDisabled();

    await user.type(noteInput, 'Handled at API gateway.');
    await user.click(screen.getByRole('button', { name: /lock overridden verdict/i }));

    expect(await screen.findByText('Overridden by Reviewer')).toBeInTheDocument();
    expect(screen.getByText('Handled at API gateway.')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('displays an error state when the requested review session is not found', async () => {
    server.use(
      http.get('/api/reviews/missing-id', () => HttpResponse.json(
        { error: 'Review session not found.' },
        { status: 404 },
      )),
    );

    renderWithProviders(
      <Routes>
        <Route path="/reviews/:reviewId" element={<ReviewPage />} />
      </Routes>,
      { initialEntries: ['/reviews/missing-id'] },
    );

    expect(await screen.findByText('Review session not found.')).toBeInTheDocument();
  });
});
