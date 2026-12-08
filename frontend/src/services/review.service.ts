import type { ReviewSession } from '../types';

export interface UploadableSourceFile {
  relativePath: string;
  file: File;
}

interface ApiErrorBody {
  error?: string;
}

export async function analyzeCodebase(
  projectName: string,
  files: UploadableSourceFile[],
): Promise<ReviewSession> {
  const formData = new FormData();
  formData.append('projectName', projectName);

  for (const item of files) {
    formData.append('paths', item.relativePath);
    formData.append('files', item.file);
  }

  const response = await fetch('/api/reviews/analyze', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as ApiErrorBody;
    if (errorData.error) {
      throw new Error(errorData.error);
    }
    throw new Error(`Code analysis failed with status ${response.status}`);
  }

  return response.json() as Promise<ReviewSession>;
}

export async function fetchReviewSession(reviewId: string): Promise<ReviewSession> {
  const response = await fetch(`/api/reviews/${reviewId}`);

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as ApiErrorBody;
    if (errorData.error) {
      throw new Error(errorData.error);
    }
    throw new Error(`Failed to load review session (${response.status})`);
  }

  return response.json() as Promise<ReviewSession>;
}
