// Global Client Task Manager tracking both long-running tasks and quick automation actions
import { ActiveTaskState } from '../types';

type TaskListener = (tasks: ActiveTaskState[]) => void;

class GlobalTaskManager {
  private tasks: Map<string, ActiveTaskState> = new Map();
  private listeners: Set<TaskListener> = new Set();

  public subscribe(listener: TaskListener): () => void {
    this.listeners.add(listener);
    listener(this.getAllTasks());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const list = this.getAllTasks();
    for (const listener of this.listeners) {
      listener(list);
    }
  }

  public getAllTasks(): ActiveTaskState[] {
    return Array.from(this.tasks.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public getPrimaryTask(): ActiveTaskState | null {
    // Reading task or ongoing running task takes precedence
    const tasks = this.getAllTasks();
    const runningOrPaused = tasks.find(t => t.status === 'running' || t.status === 'paused');
    return runningOrPaused || tasks[0] || null;
  }

  public setTask(task: ActiveTaskState, autoDismissMs?: number): void {
    this.tasks.set(task.id, { ...task, updatedAt: Date.now() });
    this.notify();

    if (autoDismissMs) {
      setTimeout(() => {
        this.removeTask(task.id);
      }, autoDismissMs);
    }
  }

  public updateTask(id: string, update: Partial<ActiveTaskState>, autoDismissMs?: number): void {
    const existing = this.tasks.get(id);
    if (!existing) return;

    this.tasks.set(id, {
      ...existing,
      ...update,
      updatedAt: Date.now(),
    });
    this.notify();

    if (autoDismissMs) {
      setTimeout(() => {
        this.removeTask(id);
      }, autoDismissMs);
    }
  }

  public removeTask(id: string): void {
    if (this.tasks.has(id)) {
      this.tasks.delete(id);
      this.notify();
    }
  }

  public clear(): void {
    this.tasks.clear();
    this.notify();
  }
}

export const globalTaskManager = new GlobalTaskManager();
