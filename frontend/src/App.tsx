import { useState } from 'react';

export function App() {
  const [status] = useState<'idle' | 'analyzing' | 'done'>('idle');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">
            Code Review Bot Companion
          </h1>
          <p className="text-xs text-slate-400">
            13-Criteria AI Code Inspection & Interactive Review
          </p>
        </div>
        <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          Status: {status}
        </span>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center">
          <h2 className="text-lg font-semibold mb-2">
            Upload a Codebase to Begin Review
          </h2>
          <p className="text-sm text-slate-400 mb-6">
            Select a local project folder or provide a GitHub / Colab repository link.
          </p>
          <button
            type="button"
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition"
          >
            Select Folder or Repository
          </button>
        </div>
      </main>
    </div>
  );
}

export default App;