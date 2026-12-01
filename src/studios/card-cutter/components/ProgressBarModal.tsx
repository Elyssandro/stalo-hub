import React from 'react';
import { Loader2 } from 'lucide-react';
import { ProgressState } from '../types/card';

interface ProgressBarModalProps {
  progress: ProgressState;
}

export const ProgressBarModal: React.FC<ProgressBarModalProps> = ({ progress }) => {
  if (!progress.active) return null;

  const percentage = progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-100">{progress.title}</h3>
            <p className="text-xs text-neutral-400 truncate max-w-[280px]">
              {progress.message || 'Processando em alta precisão no navegador...'}
            </p>
          </div>
        </div>

        {/* Progress Track */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-neutral-400 tabular-nums">
              {progress.current} / {progress.total}
            </span>
            <span className="text-amber-400 font-bold tabular-nums">{percentage}%</span>
          </div>

          <div className="w-full h-2.5 bg-neutral-950 rounded-full overflow-hidden border border-neutral-800">
            <div
              style={{ width: `${percentage}%` }}
              className="h-full bg-gradient-to-r from-amber-500 to-amber-400 rounded-full transition-all duration-150 ease-out"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
