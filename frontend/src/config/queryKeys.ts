/** Centralized TanStack Query cache keys to avoid duplicated magic strings. */
export const QUERY_KEYS = {
  health: ['health'] as const,
  review: (reviewId: string | undefined) => ['review', reviewId] as const,
};