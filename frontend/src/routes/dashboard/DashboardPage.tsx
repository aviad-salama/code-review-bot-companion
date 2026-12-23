import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Loader2,
  Play,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { FILTER_REASON, PROGRESS_STATUS } from '../../config';
import { useAnalyzeCodebase } from '../../hooks';
import type { UploadableSourceFile } from '../../services';
import type {
  AnalysisProgressEvent,
  FilteredOutFile,
  PreScanFileEntry,
} from '../../types';
import { filterSelectedFolderFiles } from '../../utils';
import { AnalysisProgressPanel, FileSelectionPanel } from './components';

/** Lets reviewers select a folder, customize file scope, and watch live 13-criteria analysis. */
export function DashboardPage() {
  const navigate = useNavigate();
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [projectName, setProjectName] = useState('');
  const [fileEntries, setFileEntries] = useState<PreScanFileEntry[]>([]);
  const [isFileListOpen, setIsFileListOpen] = useState(true);
  const [progressEvents, setProgressEvents] = useState<AnalysisProgressEvent[]>([]);

  const {
    mutate,
    isPending,
    isError,
    error,
  } = useAnalyzeCodebase();

  // Apply the non-standard directory attribute via DOM API to avoid unsafe JSX type assertions.
  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
    }
  }, []);

  const handleProjectNameChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setProjectName(event.target.value);
  }, []);

  const handleSelectFolderClick = useCallback(() => {
    if (folderInputRef.current) {
      folderInputRef.current.click();
    }
  }, []);

  const handleToggleFileList = useCallback(() => {
    setIsFileListOpen((prev) => !prev);
  }, []);

  const handleFolderChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const filtered = filterSelectedFolderFiles(fileList);
    setFileEntries(filtered.entries);
    setIsFileListOpen(true);
    setProgressEvents([]);

    if (filtered.detectedProjectName) {
      setProjectName(filtered.detectedProjectName);
    }

    if (folderInputRef.current) {
      folderInputRef.current.value = '';
    }
  }, []);

  const handleToggleFile = useCallback((filePath: string) => {
    setFileEntries((prev) => prev.map((entry) => {
      if (entry.path !== filePath || !entry.canToggle) {
        return entry;
      }

      if (entry.included) {
        const nextReason = entry.defaultReason ?? FILTER_REASON.MANUALLY_EXCLUDED;
        const nextDetail = entry.defaultDetail ?? 'Manually excluded by reviewer';
        return {
          ...entry,
          included: false,
          currentReason: nextReason,
          currentDetail: nextDetail,
        };
      }

      return {
        ...entry,
        included: true,
        currentReason: null,
        currentDetail: null,
      };
    }));
  }, []);

  const handleResetDefaults = useCallback(() => {
    setFileEntries((prev) => prev.map((entry) => ({
      ...entry,
      included: entry.autoIncluded,
      currentReason: entry.defaultReason,
      currentDetail: entry.defaultDetail,
    })));
  }, []);

  const { includedCount, excludedCount } = useMemo(() => {
    let included = 0;
    let excluded = 0;

    for (const entry of fileEntries) {
      if (entry.included) {
        included += 1;
      } else {
        excluded += 1;
      }
    }

    return { includedCount: included, excludedCount: excluded };
  }, [fileEntries]);

  const handleStartReview = useCallback(() => {
    const uploadFiles: UploadableSourceFile[] = [];
    const filteredOutFiles: FilteredOutFile[] = [];
    const forceIncludePaths: string[] = [];

    for (const entry of fileEntries) {
      if (entry.included && entry.file) {
        uploadFiles.push({
          relativePath: entry.path,
          file: entry.file,
        });
        if (!entry.autoIncluded) {
          forceIncludePaths.push(entry.path);
        }
      } else if (!entry.included && entry.currentReason && entry.currentDetail) {
        filteredOutFiles.push({
          path: entry.path,
          reason: entry.currentReason,
          detail: entry.currentDetail,
        });
      }
    }

    if (uploadFiles.length === 0) {
      return;
    }

    let finalName = projectName.trim();
    if (!finalName) {
      finalName = 'Uploaded Project';
    }

    setProgressEvents([
      {
        message: `Uploading ${uploadFiles.length} selected files to backend...`,
        status: PROGRESS_STATUS.INFO,
        timestamp: new Date().toISOString(),
      },
    ]);

    mutate(
      {
        projectName: finalName,
        files: uploadFiles,
        filteredOutFiles,
        forceIncludePaths,
        onProgress: (progressEvent) => {
          setProgressEvents((prev) => [...prev, progressEvent]);
        },
      },
      {
        onSuccess: (session) => {
          navigate(`/reviews/${session.id}`);
        },
      },
    );
  }, [fileEntries, mutate, navigate, projectName]);

  let errorMessage = '';
  if (isError && error instanceof Error) {
    errorMessage = error.message;
  } else if (isError) {
    errorMessage = 'An unexpected error occurred during analysis.';
  }

  const hasEntries = fileEntries.length > 0;
  const canRunReview = includedCount > 0 && !isPending;

  return (
    <div className="space-y-6">
      <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
        <CardHeader>
          <CardTitle className="text-xl text-white">Start a New Code Review</CardTitle>
          <CardDescription className="text-slate-400">
            Select a local project folder, review or customize which files to inspect, and run
            a 13-criteria analysis with live model progress.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <label htmlFor="project-name-input" className="block space-y-2 max-w-md">
            <span className="block text-xs font-medium text-slate-300">
              Project Name
            </span>
            <Input
              id="project-name-input"
              value={projectName}
              onChange={handleProjectNameChange}
              placeholder="e.g. my-express-api"
              disabled={isPending}
              className="bg-slate-950 border-slate-800 text-slate-100"
            />
          </label>

          <input
            ref={folderInputRef}
            type="file"
            multiple
            onChange={handleFolderChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleSelectFolderClick}
              className="border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100"
            >
              <FolderOpen className="w-4 h-4 mr-2 text-indigo-400" />
              Select Local Folder
            </Button>

            {hasEntries && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleToggleFileList}
                className="text-xs text-slate-200 bg-slate-800/80 hover:bg-slate-800 border-slate-700"
              >
                <span>
                  {includedCount} files ready ({excludedCount} excluded)
                </span>
                {isFileListOpen && <ChevronUp className="w-3.5 h-3.5 ml-2" />}
                {!isFileListOpen && <ChevronDown className="w-3.5 h-3.5 ml-2" />}
              </Button>
            )}
          </div>

          {hasEntries && isFileListOpen && (
            <FileSelectionPanel
              entries={fileEntries}
              disabled={isPending}
              onToggleFile={handleToggleFile}
              onResetDefaults={handleResetDefaults}
            />
          )}

          <AnalysisProgressPanel
            events={progressEvents}
            isRunning={isPending}
          />

          {errorMessage && (
            <div className="flex items-center gap-2 text-sm text-red-400 bg-red-950/40 border border-red-800/60 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="pt-2">
            <Button
              type="button"
              disabled={!canRunReview}
              onClick={handleStartReview}
              className="bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              {isPending && (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing 13 Criteria...
                </>
              )}
              {!isPending && (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Run 13-Criteria Review
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
