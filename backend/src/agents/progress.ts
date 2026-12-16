import type { ProgressStatus } from '../config/index.js';

/** Live progress update emitted during multi-step codebase analysis. */
export interface AnalysisProgressEvent {
  message: string;
  status: ProgressStatus;
  timestamp: string;
  model?: string;
}

export type ProgressCallback = (event: AnalysisProgressEvent) => void;

/** Creates a timestamped progress event for live streaming to the client. */
export function createProgressEvent(
  message: string,
  status: ProgressStatus,
  model?: string,
): AnalysisProgressEvent {
  const event: AnalysisProgressEvent = {
    message,
    status,
    timestamp: new Date().toISOString(),
  };

  if (model) {
    event.model = model;
  }

  return event;
}