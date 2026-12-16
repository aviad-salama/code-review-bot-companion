import type {
  AnalysisProgressEvent,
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

interface SseFrame {
  event: string;
  data: string;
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

function parseSseBlock(block: string): SseFrame | null {
  const lines = block.split(/\r?\n/);
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  return {
    event: eventName,
    data: dataLines.join('\n'),
  };
}

async function consumeAnalysisStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  decoder: TextDecoder,
  pendingBuffer: string,
  onProgress?: (event: AnalysisProgressEvent) => void,
): Promise<ReviewSession> {
  const { done, value } = await reader.read();

  let combined = pendingBuffer;
  if (value) {
    combined += decoder.decode(value, { stream: !done });
  } else if (done) {
    combined += decoder.decode();
  }

  const normalized = combined.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  let nextPending = '';

  if (!done) {
    const trailing = blocks.pop();
    if (trailing !== undefined) {
      nextPending = trailing;
    }
  }

  for (const block of blocks) {
    const trimmed = block.trim();
    if (trimmed.length > 0) {
      const frame = parseSseBlock(trimmed);
      if (frame) {
        if (frame.event === 'progress' && onProgress) {
          const progressEvent = JSON.parse(frame.data) as AnalysisProgressEvent;
          onProgress(progressEvent);
        } else if (frame.event === 'error') {
          const errorBody = JSON.parse(frame.data) as ApiErrorBody;
          throw new Error(errorBody.error || 'Code analysis failed.');
        } else if (frame.event === 'complete') {
          return JSON.parse(frame.data) as ReviewSession;
        }
      }
    }
  }

  if (done) {
    throw new Error('Analysis stream ended unexpectedly before returning results.');
  }

  return consumeAnalysisStream(reader, decoder, nextPending, onProgress);
}

/** Uploads selected files, streams live SSE progress updates, and resolves the review session. */
export async function analyzeCodebase(
  projectName: string,
  files: UploadableSourceFile[],
  filteredOutFiles: FilteredOutFile[],
  forceIncludePaths: string[],
  onProgress?: (event: AnalysisProgressEvent) => void,
): Promise<ReviewSession> {
  const formData = new FormData();
  formData.append('projectName', projectName);
  formData.append('filteredOutFiles', JSON.stringify(filteredOutFiles));
  formData.append('forceIncludePaths', JSON.stringify(forceIncludePaths));

  for (const item of files) {
    formData.append('paths', item.relativePath);
    formData.append('files', item.file);
  }

  const response = await fetch('/api/reviews/analyze', {
    method: 'POST',
    headers: {
      Accept: 'text/event-stream',
    },
    body: formData,
  });

  if (!response.ok) {
    return parseJsonOrThrow<ReviewSession>(response, 'Code analysis failed');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('text/event-stream') && response.body) {
    const reader = response.body.getReader();
    try {
      return await consumeAnalysisStream(reader, new TextDecoder(), '', onProgress);
    } finally {
      reader.releaseLock();
    }
  }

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