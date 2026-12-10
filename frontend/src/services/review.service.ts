import type {
  CriterionOverridePayload,
  FilteredOutFile,
  ReviewSession,
} from '../types';

export interface UploadableSourceFile {
  relativePath: string;
  file: File;
}

interface ApiErrorBody {
  error?: string;
}

async function parseJsonOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as ApiErrorBody;
    if (errorData.error) {
      throw new Error(errorData.error);
    }
    throw new Error(`${fallbackMessage} (status ${response.status})`);
  }

  return response.json() as Promise<T>;
}

export async function analyzeCodebase(
  projectName: string,
  files: UploadableSourceFile[],
  filteredOutFiles: FilteredOutFile[],
): Promise<ReviewSession> {
  const formData = new FormData();
  formData.append('projectName', projectName);
  formData.append('filteredOutFiles', JSON.stringify(filteredOutFiles));

  for (const item of files) {
    formData.append('paths', item.relativePath);
    formData.append('files', item.file);
  }

  const response = await fetch('/api/reviews/analyze', {
    method: 'POST',
    body: formData,
  });

  return parseJsonOrThrow<ReviewSession>(response, 'Code analysis failed');
}

export async function fetchReviewSession(reviewId: string): Promise<ReviewSession> {
  const response = await fetch(`/api/reviews/${reviewId}`);
  return parseJsonOrThrow<ReviewSession>(response, 'Failed to load review session');
}

export async function sendCriterionChat(
  reviewId: string,
  criterionId: string,
  message: string,
): Promise<ReviewSession> {
  const response = await fetch(`/api/reviews/${reviewId}/criteria/${criterionId}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message }),
  });

  return parseJsonOrThrow<ReviewSession>(response, 'Failed to send chat message');
}

export async function acceptBotVerdict(
  reviewId: string,
  criterionId: string,
): Promise<ReviewSession> {
  const response = await fetch(`/api/reviews/${reviewId}/criteria/${criterionId}/accept`, {
    method: 'POST',
  });

  return parseJsonOrThrow<ReviewSession>(response, 'Failed to accept bot verdict');
}

export async function overrideCriterion(
  reviewId: string,
  criterionId: string,
  payload: CriterionOverridePayload,
): Promise<ReviewSession> {
  const response = await fetch(`/api/reviews/${reviewId}/criteria/${criterionId}/override`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  return parseJsonOrThrow<ReviewSession>(response, 'Failed to override criterion verdict');
}