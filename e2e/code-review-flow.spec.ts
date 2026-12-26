import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SAMPLE_PROJECT_DIR = path.resolve(process.cwd(), 'e2e/fixtures/sample-project');

interface MockSession {
  id: string;
  projectName: string;
  modelUsed: string;
  analyzedFilesCount: number;
  analyzedFilePaths: string[];
  skippedFiles: Array<{ path: string; reason: string }>;
  filteredOutFiles: Array<{ path: string; reason: string; detail: string }>;
  initialOverallScore: number;
  overallScore: number;
  evaluations: Array<{
    criterionId: string;
    criterionName: string;
    weight: number;
    score: number | null;
    status: 'needs_fix' | 'passed' | 'not_applicable';
    summary: string;
    findings: Array<{
      file: string;
      startLine: number;
      endLine: number;
      severity: 'minor' | 'major' | 'critical';
      explanation: string;
      suggestion: string;
    }>;
  }>;
  discussions: Record<string, {
    criterionId: string;
    messages: Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      createdAt: string;
    }>;
    exchangeCount: number;
    maxExchanges: number;
    outcome: string;
    isLocked: boolean;
    overrideNote: string | null;
  }>;
  createdAt: string;
}

function buildInitialSession(): MockSession {
  return {
    id: 'e2e-review-1',
    projectName: 'sample-project',
    modelUsed: 'gemini-3.5-flash-lite',
    analyzedFilesCount: 1,
    analyzedFilePaths: ['sample-project/src/server.ts'],
    skippedFiles: [],
    filteredOutFiles: [
      {
        path: 'sample-project/src/styles.css',
        reason: 'stylesheet',
        detail: 'Stylesheet (.css) excluded from logic review by default',
      },
    ],
    initialOverallScore: 82.5,
    overallScore: 82.5,
    evaluations: [
      {
        criterionId: 'security',
        criterionName: 'Security Vulnerabilities',
        weight: 12,
        score: 6,
        status: 'needs_fix',
        summary: 'Input validation should be enforced on public functions.',
        findings: [
          {
            file: 'sample-project/src/server.ts',
            startLine: 1,
            endLine: 3,
            severity: 'major',
            explanation: 'Missing length limit on greeting input.',
            suggestion: 'Validate and bound the name parameter.',
          },
        ],
      },
      {
        criterionId: 'readability',
        criterionName: 'Readability',
        weight: 6,
        score: 10,
        status: 'passed',
        summary: 'Function naming and formatting are clear.',
        findings: [],
      },
    ],
    discussions: {
      security: {
        criterionId: 'security',
        messages: [],
        exchangeCount: 0,
        maxExchanges: 5,
        outcome: 'open',
        isLocked: false,
        overrideNote: null,
      },
      readability: {
        criterionId: 'readability',
        messages: [],
        exchangeCount: 0,
        maxExchanges: 5,
        outcome: 'open',
        isLocked: false,
        overrideNote: null,
      },
    },
    createdAt: '2026-12-26T12:00:00.000Z',
  };
}

test.describe('Code Review Bot E2E User Journeys', () => {
  test('completes full workflow: upload folder, SSE analysis, debate, override, summary, and .md export', async ({ page }) => {
    let currentSession = buildInitialSession();

    await page.route('**/api/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          service: 'Code Review Bot Companion API',
          timestamp: '2026-12-26T12:00:00.000Z',
        }),
      });
    });

    // Return a realistic SSE payload containing progress events followed by complete.
    await page.route('**/api/reviews/analyze', async (route) => {
      const progressPayload = JSON.stringify({
        message: 'Prepared 1 files for 13-criteria inspection.',
        status: 'success',
        timestamp: '2026-12-26T12:00:01.000Z',
      });
      const completePayload = JSON.stringify(currentSession);
      const sseBody = [
        `event: progress\ndata: ${progressPayload}\n\n`,
        `event: complete\ndata: ${completePayload}\n\n`,
      ].join('');

      await route.fulfill({
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        body: sseBody,
      });
    });

    await page.route('**/api/reviews/e2e-review-1', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(currentSession),
      });
    });

    await page.route('**/api/reviews/e2e-review-1/criteria/security/chat', async (route) => {
      currentSession = {
        ...currentSession,
        overallScore: 91,
        discussions: {
          ...currentSession.discussions,
          security: {
            ...currentSession.discussions.security,
            exchangeCount: 1,
            outcome: 'consensus_updated',
            messages: [
              {
                id: 'msg-user-1',
                role: 'user',
                content: 'Upstream controller already validates input length.',
                createdAt: '2026-12-26T12:01:00.000Z',
              },
              {
                id: 'msg-bot-1',
                role: 'assistant',
                content: 'Acknowledged upstream validation; raising the security score.',
                createdAt: '2026-12-26T12:01:02.000Z',
              },
            ],
          },
        },
      };

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(currentSession),
      });
    });

    await page.route('**/api/reviews/e2e-review-1/criteria/readability/accept', async (route) => {
      currentSession = {
        ...currentSession,
        discussions: {
          ...currentSession.discussions,
          readability: {
            ...currentSession.discussions.readability,
            outcome: 'consensus_kept',
            isLocked: true,
          },
        },
      };

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(currentSession),
      });
    });

    await page.route('**/api/reviews/e2e-review-1/criteria/security/override', async (route) => {
      currentSession = {
        ...currentSession,
        overallScore: 100,
        evaluations: currentSession.evaluations.map((item) => {
          if (item.criterionId === 'security') {
            return {
              ...item,
              status: 'not_applicable',
              score: null,
              findings: [],
            };
          }
          return item;
        }),
        discussions: {
          ...currentSession.discussions,
          security: {
            ...currentSession.discussions.security,
            outcome: 'reviewer_overridden',
            isLocked: true,
            overrideNote: 'Enforced by gateway middleware.',
          },
        },
      };

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(currentSession),
      });
    });

    // 1. Open Dashboard and confirm backend health badge.
    await page.goto('/');
    await expect(page.getByText('Backend Connected')).toBeVisible();

    const runButton = page.getByRole('button', { name: /run 13-criteria review/i });
    await expect(runButton).toBeDisabled();

    // 2. Select local project directory via webkitdirectory input and verify pre-filtering.
    await page.locator('input[type="file"]').setInputFiles(SAMPLE_PROJECT_DIR);
    await expect(page.getByLabel('Project Name')).toHaveValue('sample-project');
    await expect(page.getByText('Will Be Inspected (1)')).toBeVisible();
    await expect(page.getByText('Excluded Files (1)')).toBeVisible();

    // Manually include stylesheet, confirm Manual badge, then reset to default filter.
    await page.getByTitle('Include in scan').click();
    await expect(page.getByText('Will Be Inspected (2)')).toBeVisible();
    await expect(page.getByText('Manual')).toBeVisible();

    await page.getByRole('button', { name: /reset to default filter/i }).click();
    await expect(page.getByText('Will Be Inspected (1)')).toBeVisible();

    // 3. Start review and verify automatic navigation to ReviewPage.
    await runButton.click();
    await expect(page).toHaveURL(/\/reviews\/e2e-review-1$/);
    await expect(page.getByText('82.5')).toBeVisible();

    // 4. Open discussion on Security and send a message.
    await page.getByRole('button', { name: /discuss \/ challenge criterion/i }).first().click();
    const chatInput = page.getByPlaceholder(/ask a question, challenge a finding, or cite lines/i);
    await chatInput.fill('Upstream controller already validates input length.');
    await chatInput.press('Enter');

    await expect(
      page.getByText('Acknowledged upstream validation; raising the security score.'),
    ).toBeVisible();
    await expect(page.getByText('91')).toBeVisible();

    // 5. Agree with Bot on Readability.
    await page.getByRole('button', { name: /agree with bot/i }).nth(1).click();
    await expect(page.getByText('Agreed with Bot')).toBeVisible();

    // 6. Override Security verdict to Not Applicable with a note.
    await page.getByRole('button', { name: /override verdict/i }).first().click();
    await page.getByLabel('Final Status').selectOption('not_applicable');
    await expect(page.getByLabel('Score (0–10)')).toBeDisabled();
    await page.getByLabel('Reason / Note (Optional)').fill('Enforced by gateway middleware.');
    await page.getByRole('button', { name: /lock overridden verdict/i }).click();

    await expect(page.getByText('Overridden by Reviewer')).toBeVisible();
    await expect(page.getByText('Enforced by gateway middleware.')).toBeVisible();
    await expect(page.getByText('100 / 100', { exact: true })).toBeVisible();

    // 7. Navigate to Final Summary and verify exported Markdown download.
    await page.getByRole('link', { name: /final summary/i }).click();
    await expect(page).toHaveURL(/\/reviews\/e2e-review-1\/summary$/);
    await expect(page.getByText('Final Review Summary Report')).toBeVisible();
    await expect(page.getByText('+17.5 pts after discussion')).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /download \.md/i }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('sample-project-review-summary.md');
    const downloadedPath = await download.path();
    expect(downloadedPath).not.toBeNull();
    if (downloadedPath) {
      const markdownContent = await readFile(downloadedPath, 'utf-8');
      expect(markdownContent).toContain('# Code Review Summary — sample-project');
      expect(markdownContent).toContain('**Final Quality Score:** 100 / 100 (Change: +17.5)');
    }
  });

  test('handles API errors, missing review IDs, and unknown route redirects gracefully', async ({ page }) => {
    await page.route('**/api/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          service: 'Code Review Bot Companion API',
          timestamp: '2026-12-26T12:00:00.000Z',
        }),
      });
    });

    await page.route('**/api/reviews/does-not-exist', async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Review session not found.' }),
      });
    });

    await page.route('**/api/reviews/analyze', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Gemini API rate limit reached. Please wait 30–60 seconds and try again.',
        }),
      });
    });

    // Missing review ID renders a clean error view without crashing.
    await page.goto('/reviews/does-not-exist');
    await expect(page.getByText('Review session not found.')).toBeVisible();

    // Unknown route redirects cleanly to the Dashboard.
    await page.goto('/unknown/nested/route');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Start a New Code Review')).toBeVisible();

    // Analysis API error renders an error alert and stays on the Dashboard.
    await page.locator('input[type="file"]').setInputFiles(SAMPLE_PROJECT_DIR);
    await page.getByRole('button', { name: /run 13-criteria review/i }).click();
    await expect(
      page.getByText('Gemini API rate limit reached. Please wait 30–60 seconds and try again.'),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});
