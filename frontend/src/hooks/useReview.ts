import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '../config';
import {
  acceptBotVerdict,
  analyzeCodebase,
  fetchReviewSession,
  overrideCriterion,
  sendCriterionChat,
} from '../services';
import type { UploadableSourceFile } from '../services';
import type {
  AnalysisProgressEvent,
  CriterionOverridePayload,
  FilteredOutFile,
} from '../types';

interface AnalyzeVariables {
  projectName: string;
  files: UploadableSourceFile[];
  filteredOutFiles: FilteredOutFile[];
  forceIncludePaths: string[];
  onProgress?: ((event: AnalysisProgressEvent) => void) | undefined;
}

interface CriterionChatVariables {
  reviewId: string;
  criterionId: string;
  message: string;
}

interface AcceptVerdictVariables {
  reviewId: string;
  criterionId: string;
}

interface CriterionOverrideVariables {
  reviewId: string;
  criterionId: string;
  payload: CriterionOverridePayload;
}

export function useAnalyzeCodebase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      projectName,
      files,
      filteredOutFiles,
      forceIncludePaths,
      onProgress,
    }: AnalyzeVariables) => (
      analyzeCodebase(projectName, files, filteredOutFiles, forceIncludePaths, onProgress)
    ),
    onSuccess: (session) => {
      queryClient.setQueryData(QUERY_KEYS.review(session.id), session);
    },
  });
}

export function useReviewSession(reviewId: string | undefined) {
  return useQuery({
    queryKey: QUERY_KEYS.review(reviewId),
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

export function useSendCriterionChat() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reviewId, criterionId, message }: CriterionChatVariables) => (
      sendCriterionChat(reviewId, criterionId, message)
    ),
    onSuccess: (updatedSession) => {
      queryClient.setQueryData(QUERY_KEYS.review(updatedSession.id), updatedSession);
    },
  });
}

export function useAcceptBotVerdict() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reviewId, criterionId }: AcceptVerdictVariables) => (
      acceptBotVerdict(reviewId, criterionId)
    ),
    onSuccess: (updatedSession) => {
      queryClient.setQueryData(QUERY_KEYS.review(updatedSession.id), updatedSession);
    },
  });
}

export function useOverrideCriterion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ reviewId, criterionId, payload }: CriterionOverrideVariables) => (
      overrideCriterion(reviewId, criterionId, payload)
    ),
    onSuccess: (updatedSession) => {
      queryClient.setQueryData(QUERY_KEYS.review(updatedSession.id), updatedSession);
    },
  });
}