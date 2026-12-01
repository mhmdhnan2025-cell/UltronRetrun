import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Pause, SkipForward, X, BookOpen, ExternalLink, Loader2 } from 'lucide-react';
import { clientReadingTaskManager } from '../services/readingTaskManager';
import { globalTaskManager } from '../services/taskManager';
import { ReadingTask, ActiveTaskState } from '../types';

interface TaskStatusBarProps {
  onSendMessage?: (text: string) => void;
  voiceName?: string;
}

export const TaskStatusBar: React.FC<TaskStatusBarProps> = ({ voiceName = 'Kore' }) => {
  const [readingTask, setReadingTask] = useState<ReadingTask | null>(null);
  const [activeTasks, setActiveTasks] = useState<ActiveTaskState[]>([]);

  useEffect(() => {
    const unsubReading = clientReadingTaskManager.subscribe((task) => {
      setReadingTask(task);
    });

    const unsubGlobal = globalTaskManager.subscribe((tasks) => {
      setActiveTasks(tasks);
    });

    return () => {
      unsubReading();
      unsubGlobal();
    };
  }, []);

  // Determine what to display: reading task has priority, then most recent active task
  const hasReadingTask = readingTask && readingTask.status !== 'completed' && readingTask.status !== 'cancelled';
  const transientTask = activeTasks.find((t) => t.type !== 'reading' && t.status === 'running');

  if (!hasReadingTask && !transientTask) {
    return null;
  }

  if (hasReadingTask && readingTask) {
    const currentNum = readingTask.currentSectionIndex + 1;
    const totalNum = readingTask.sections.length;
    const progressPercent = Math.min(100, Math.round((currentNum / totalNum) * 100));
    const isPaused = readingTask.status === 'paused';
    const currentSection = readingTask.sections[readingTask.currentSectionIndex];

    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="relative mx-auto w-full max-w-xl px-4 py-1.5 z-30 pointer-events-auto"
        >
          <div className="bg-[#121214]/90 backdrop-blur-md border border-white/10 rounded-xl p-2.5 shadow-xl flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="p-1 rounded-md bg-cyan-500/10 text-cyan-400">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <div className="truncate">
                  <span className="font-medium text-white/90">
                    {isPaused ? 'Reading Paused' : 'Reading'}:{' '}
                  </span>
                  <span className="text-white/70">{readingTask.title}</span>
                  {currentSection?.title && (
                    <span className="text-white/50 ml-1">({currentSection.title})</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono text-cyan-400 font-medium px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20">
                  {currentNum}/{totalNum}
                </span>

                {isPaused ? (
                  <button
                    onClick={() => clientReadingTaskManager.resume(voiceName)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-colors"
                    title="Resume Reading"
                  >
                    <Play className="w-3 h-3 fill-emerald-300" />
                    Resume
                  </button>
                ) : (
                  <button
                    onClick={() => clientReadingTaskManager.pause()}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-medium transition-colors"
                    title="Pause Reading"
                  >
                    <Pause className="w-3 h-3 fill-amber-300" />
                    Pause
                  </button>
                )}

                {currentNum < totalNum && (
                  <button
                    onClick={() => clientReadingTaskManager.skip(voiceName)}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors"
                    title="Skip Section"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => clientReadingTaskManager.cancel()}
                  className="p-1 rounded-lg hover:bg-rose-500/20 text-white/50 hover:text-rose-400 transition-colors"
                  title="Cancel Task"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    );
  }

  // Transient active task banner (e.g. "Opening Chrome...", "Searching YouTube...")
  if (transientTask) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="mx-auto w-full max-w-md px-4 py-1 z-30 pointer-events-auto"
        >
          <div className="bg-[#121214]/90 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 shadow-lg flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 truncate">
              <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin shrink-0" />
              <span className="font-medium text-white/90 truncate">{transientTask.title}</span>
              {transientTask.detail && (
                <span className="text-white/50 text-[11px] truncate">({transientTask.detail})</span>
              )}
            </div>

            <button
              onClick={() => globalTaskManager.removeTask(transientTask.id)}
              className="p-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    );
  }

  return null;
};
