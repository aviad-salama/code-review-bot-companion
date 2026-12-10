import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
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
import { useAnalyzeCodebase } from '../../hooks';
import type { UploadableSourceFile } from '../../services';
import type { FilteredOutFile } from '../../types';
import { filterSelectedFolderFiles } from '../../utils';

interface FolderSelectionState {
  files: UploadableSourceFile[];
  filteredOutFiles: FilteredOutFile[];
  ignoredTotalCount: number;
}

const INITIAL_FOLDER_SELECTION: FolderSelectionState = {
  files: [],
  filteredOutFiles: [],
  ignoredTotalCount: 0,
};

/** Lets reviewers select a local project folder and launch a 13-criteria analysis. */
export function DashboardPage() {
  const navigate = useNavigate();
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [projectName, setProjectName] = useState('');
  const [folderSelection, setFolderSelection] = useState<FolderSelectionState>(
    INITIAL_FOLDER_SELECTION,
  );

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

  const handleFolderChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const filtered = filterSelectedFolderFiles(fileList);
    setFolderSelection({
      files: filtered.files,
      filteredOutFiles: filtered.filteredOutFiles,
      ignoredTotalCount: filtered.ignoredTotalCount,
    });

    if (!projectName && filtered.detectedProjectName) {
      setProjectName(filtered.detectedProjectName);
    }
  }, [projectName]);

  const handleStartReview = useCallback(() => {
    if (folderSelection.files.length === 0) {
      return;
    }

    let finalName = projectName.trim();
    if (!finalName) {
      finalName = 'Uploaded Project';
    }

    mutate(
      {
        projectName: finalName,
        files: folderSelection.files,
        filteredOutFiles: folderSelection.filteredOutFiles,
      },
      {
        onSuccess: (session) => {
          navigate(`/reviews/${session.id}`);
        },
      },
    );
  }, [
    folderSelection.files,
    folderSelection.filteredOutFiles,
    mutate,
    navigate,
    projectName,
  ]);

  let errorMessage = '';
  if (isError && error instanceof Error) {
    errorMessage = error.message;
  } else if (isError) {
    errorMessage = 'An unexpected error occurred during analysis.';
  }

  const hasSelectedFiles = folderSelection.files.length > 0;

  return (
    <div className="space-y-6">
      <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
        <CardHeader>
          <CardTitle className="text-xl text-white">Start a New Code Review</CardTitle>
          <CardDescription className="text-slate-400">
            Select a local project folder to inspect its source files against all 13 quality
            criteria using Gemini.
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

            {hasSelectedFiles && (
              <span className="text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-md border border-slate-700">
                {folderSelection.files.length} source files ready
                {' '}
                ({folderSelection.ignoredTotalCount} non-code/boilerplate files filtered out)
              </span>
            )}
          </div>

          {errorMessage && (
            <div className="flex items-center gap-2 text-sm text-red-400 bg-red-950/40 border border-red-800/60 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="pt-2">
            <Button
              type="button"
              disabled={!hasSelectedFiles || isPending}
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