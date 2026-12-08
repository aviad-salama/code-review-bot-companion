/** Health-check response returned by the backend API. */
export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
}

/** Requests the API health endpoint and rejects non-success responses. */
export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health');

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return response.json() as Promise<HealthResponse>;
}
