// Client-side Reading Task Manager for long document, presentation, and slide deck playback
import { ReadingTask, ReadingSection } from '../types';
import { audioPlaybackManager } from './audioPlaybackManager';

type TaskChangeListener = (task: ReadingTask | null) => void;

class ClientReadingTaskManager {
  private activeTask: ReadingTask | null = null;
  private listeners: Set<TaskChangeListener> = new Set();
  private sendServerMessage?: (msg: any) => void;

  constructor() {
    try {
      const saved = localStorage.getItem('myra_reading_task');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Only restore if not completed or cancelled
        if (parsed && (parsed.status === 'speaking' || parsed.status === 'paused')) {
          parsed.status = 'paused'; // Default to paused on fresh restore
          this.activeTask = parsed;
        }
      }
    } catch {}
  }

  public setServerMessageSender(sender: (msg: any) => void) {
    this.sendServerMessage = sender;
  }

  public subscribe(listener: TaskChangeListener): () => void {
    this.listeners.add(listener);
    listener(this.activeTask);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    try {
      if (this.activeTask) {
        localStorage.setItem('myra_reading_task', JSON.stringify(this.activeTask));
      } else {
        localStorage.removeItem('myra_reading_task');
      }
    } catch {}
    for (const listener of this.listeners) {
      listener(this.activeTask ? { ...this.activeTask } : null);
    }
  }

  public getActiveTask(): ReadingTask | null {
    return this.activeTask ? { ...this.activeTask } : null;
  }

  public startTask(
    title: string,
    rawSections: Array<{ title?: string; text: string }>,
    voiceName: string = 'Kore',
    onSectionStart?: (section: ReadingSection, index: number, total: number) => void
  ): ReadingTask {
    const sections: ReadingSection[] = rawSections.map((s, idx) => ({
      id: idx + 1,
      title: s.title || `Section ${idx + 1}`,
      text: s.text.trim(),
    }));

    const taskId = `reading_${Date.now()}`;
    this.activeTask = {
      taskId,
      title,
      status: 'speaking',
      sections,
      currentSectionIndex: 0,
      currentText: sections[0]?.text || '',
      completedSections: [],
      remainingSections: sections.slice(1).map(s => s.id),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.notify();
    this.readCurrentSection(voiceName, onSectionStart);
    return this.activeTask;
  }

  public loadTask(task: ReadingTask, voiceName: string = 'Kore', onSectionStart?: (section: ReadingSection, index: number, total: number) => void) {
    this.activeTask = { ...task };
    this.notify();

    if (this.activeTask.status === 'speaking') {
      this.readCurrentSection(voiceName, onSectionStart);
    }
  }

  public updateTaskState(update: Partial<ReadingTask>) {
    if (!this.activeTask) return;
    this.activeTask = {
      ...this.activeTask,
      ...update,
      updatedAt: Date.now(),
    };
    this.notify();
  }

  public pause(): void {
    if (!this.activeTask) return;
    this.activeTask.status = 'paused';
    this.activeTask.updatedAt = Date.now();

    audioPlaybackManager.stop();

    this.notify();
    this.sendServerMessage?.({
      type: 'manage_reading_task',
      action: 'pause',
      taskId: this.activeTask.taskId,
    });
  }

  public resume(
    voiceName: string = 'Kore',
    onSectionStart?: (section: ReadingSection, index: number, total: number) => void
  ): void {
    if (!this.activeTask) return;
    this.activeTask.status = 'speaking';
    this.activeTask.updatedAt = Date.now();
    this.notify();

    this.sendServerMessage?.({
      type: 'manage_reading_task',
      action: 'resume',
      taskId: this.activeTask.taskId,
      sectionIndex: this.activeTask.currentSectionIndex + 1,
    });

    this.readCurrentSection(voiceName, onSectionStart);
  }

  public skip(
    voiceName: string = 'Kore',
    onSectionStart?: (section: ReadingSection, index: number, total: number) => void
  ): void {
    if (!this.activeTask) return;

    audioPlaybackManager.stop();

    if (this.activeTask.currentSectionIndex < this.activeTask.sections.length - 1) {
      const completedId = this.activeTask.sections[this.activeTask.currentSectionIndex].id;
      if (!this.activeTask.completedSections.includes(completedId)) {
        this.activeTask.completedSections.push(completedId);
      }
      this.activeTask.currentSectionIndex++;
      this.activeTask.status = 'speaking';
      const nextSec = this.activeTask.sections[this.activeTask.currentSectionIndex];
      this.activeTask.currentText = nextSec?.text || '';
      this.activeTask.remainingSections = this.activeTask.sections
        .slice(this.activeTask.currentSectionIndex + 1)
        .map(s => s.id);
      this.activeTask.updatedAt = Date.now();

      this.notify();
      this.readCurrentSection(voiceName, onSectionStart);
    } else {
      this.completeTask();
    }
  }

  public cancel(): void {
    if (!this.activeTask) return;
    this.activeTask.status = 'cancelled';
    this.activeTask.updatedAt = Date.now();

    audioPlaybackManager.stop();

    this.sendServerMessage?.({
      type: 'manage_reading_task',
      action: 'cancel',
      taskId: this.activeTask.taskId,
    });

    this.notify();
    this.activeTask = null;
    this.notify();
  }

  public onInterruption(): void {
    if (this.activeTask && this.activeTask.status === 'speaking') {
      console.log('[READING_TASK] Barge-in interruption detected. Preserving section position at:', this.activeTask.currentSectionIndex + 1);
      this.pause();
    }
  }

  private readCurrentSection(
    voiceName: string,
    onSectionStart?: (section: ReadingSection, index: number, total: number) => void
  ): void {
    if (!this.activeTask || this.activeTask.status !== 'speaking') return;

    const section = this.activeTask.sections[this.activeTask.currentSectionIndex];
    if (!section) {
      this.completeTask();
      return;
    }

    onSectionStart?.(section, this.activeTask.currentSectionIndex + 1, this.activeTask.sections.length);

    audioPlaybackManager.stop();

    fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: section.text,
        voiceName,
        language: 'en',
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.audio) {
          audioPlaybackManager.enqueueChunk(data.audio);
          audioPlaybackManager.onPlaybackEnd(() => {
            if (this.activeTask && this.activeTask.status === 'speaking') {
              console.log(`[READING_TASK] Section ${this.activeTask.currentSectionIndex + 1} finished naturally.`);
              this.advanceSection(voiceName, onSectionStart);
            }
          });
        } else {
          setTimeout(() => {
            if (this.activeTask && this.activeTask.status === 'speaking') {
              this.advanceSection(voiceName, onSectionStart);
            }
          }, 1500);
        }
      })
      .catch((err) => {
        console.warn(`[READING_TASK] Error speaking section:`, err);
        setTimeout(() => {
          if (this.activeTask && this.activeTask.status === 'speaking') {
            this.advanceSection(voiceName, onSectionStart);
          }
        }, 1500);
      });
  }

  private advanceSection(
    voiceName: string,
    onSectionStart?: (section: ReadingSection, index: number, total: number) => void
  ): void {
    if (!this.activeTask || this.activeTask.status !== 'speaking') return;

    const currentId = this.activeTask.sections[this.activeTask.currentSectionIndex]?.id;
    if (currentId && !this.activeTask.completedSections.includes(currentId)) {
      this.activeTask.completedSections.push(currentId);
    }

    if (this.activeTask.currentSectionIndex + 1 < this.activeTask.sections.length) {
      this.activeTask.currentSectionIndex++;
      const nextSec = this.activeTask.sections[this.activeTask.currentSectionIndex];
      this.activeTask.currentText = nextSec?.text || '';
      this.activeTask.remainingSections = this.activeTask.sections
        .slice(this.activeTask.currentSectionIndex + 1)
        .map(s => s.id);
      this.activeTask.updatedAt = Date.now();

      this.notify();
      // Brief pause between sections for natural cadence
      setTimeout(() => {
        if (this.activeTask && this.activeTask.status === 'speaking') {
          this.readCurrentSection(voiceName, onSectionStart);
        }
      }, 500);
    } else {
      this.completeTask();
    }
  }

  private completeTask(): void {
    if (!this.activeTask) return;
    this.activeTask.status = 'completed';
    this.activeTask.remainingSections = [];
    this.activeTask.updatedAt = Date.now();
    this.notify();
    console.log(`[READING_TASK] Completed reading "${this.activeTask.title}".`);
  }
}

export const clientReadingTaskManager = new ClientReadingTaskManager();
