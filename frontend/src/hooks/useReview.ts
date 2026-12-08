import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { analyzeCodebase, fetchReviewSession } from '../services';
import type { UploadableSourceFile } from '../services';

interface AnalyzeVariables {
  projectName: string;
  files: UploadableSourceFile[];
}

export function useAnalyzeCodebase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ projectName, files }: AnalyzeVariables) => analyzeCodebase(projectName, files),
    onSuccess: (session) => {
      queryClient.setQueryData(['review', session.id], session);
    },
  });
}

export function useReviewSession(reviewId: string | undefined) {
  return useQuery({
    queryKey: ['review', reviewId],
    queryFn: () => {
      if (!reviewId) {
        throw new Error('Missing review session ID.');
      }
      return fetchReviewSession(reviewId);
    },
    enabled: Boolean(reviewId),
    retry: false,
  });
}
