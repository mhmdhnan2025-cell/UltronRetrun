export interface ReadingSection {
  id: number;
  title?: string;
  text: string;
}

export interface ReadingTask {
  taskId: string;
  title: string;
  status: 'idle' | 'speaking' | 'paused' | 'completed' | 'cancelled';
  sections: ReadingSection[];
  currentSectionIndex: number;
  currentText: string;
  completedSections: number[];
  remainingSections: number[];
  createdAt: number;
  updatedAt: number;
}

class ReadingTaskManager {
  private activeTask: ReadingTask | null = null;

  public startTask(title: string, rawSections: Array<{ title?: string; text: string }>): {
    task: ReadingTask;
    currentSection: ReadingSection;
  } {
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

    return {
      task: this.activeTask,
      currentSection: sections[0],
    };
  }

  public manageTask(
    action: 'resume' | 'pause' | 'skip' | 'cancel' | 'status',
    targetSectionIndex?: number
  ): { success: boolean; message: string; task: ReadingTask | null; currentSection?: ReadingSection } {
    if (!this.activeTask) {
      return {
        success: false,
        message: "No active reading task currently exists.",
        task: null,
      };
    }

    this.activeTask.updatedAt = Date.now();

    switch (action) {
      case 'pause': {
        this.activeTask.status = 'paused';
        const curr = this.activeTask.sections[this.activeTask.currentSectionIndex];
        return {
          success: true,
          message: `Reading paused at section ${this.activeTask.currentSectionIndex + 1} of ${this.activeTask.sections.length} ("${curr?.title || 'Current Section'}").`,
          task: this.activeTask,
          currentSection: curr,
        };
      }

      case 'resume': {
        if (targetSectionIndex !== undefined && targetSectionIndex >= 1 && targetSectionIndex <= this.activeTask.sections.length) {
          this.activeTask.currentSectionIndex = targetSectionIndex - 1;
        }
        this.activeTask.status = 'speaking';
        const curr = this.activeTask.sections[this.activeTask.currentSectionIndex];
        this.activeTask.currentText = curr?.text || '';
        this.updateRemainingSections();

        return {
          success: true,
          message: `Resuming reading of "${this.activeTask.title}" from section ${this.activeTask.currentSectionIndex + 1} of ${this.activeTask.sections.length}.`,
          task: this.activeTask,
          currentSection: curr,
        };
      }

      case 'skip': {
        if (this.activeTask.currentSectionIndex < this.activeTask.sections.length - 1) {
          if (!this.activeTask.completedSections.includes(this.activeTask.currentSectionIndex + 1)) {
            this.activeTask.completedSections.push(this.activeTask.currentSectionIndex + 1);
          }
          this.activeTask.currentSectionIndex++;
          this.activeTask.status = 'speaking';
          const nextSec = this.activeTask.sections[this.activeTask.currentSectionIndex];
          this.activeTask.currentText = nextSec?.text || '';
          this.updateRemainingSections();

          return {
            success: true,
            message: `Skipped to section ${this.activeTask.currentSectionIndex + 1}: "${nextSec?.title || 'Next Section'}".`,
            task: this.activeTask,
            currentSection: nextSec,
          };
        } else {
          this.activeTask.status = 'completed';
          return {
            success: true,
            message: `Reached the end of "${this.activeTask.title}".`,
            task: this.activeTask,
          };
        }
      }

      case 'cancel': {
        this.activeTask.status = 'cancelled';
        const finalTask = { ...this.activeTask };
        this.activeTask = null;
        return {
          success: true,
          message: `Cancelled reading task "${finalTask.title}".`,
          task: finalTask,
        };
      }

      case 'status':
      default: {
        const curr = this.activeTask.sections[this.activeTask.currentSectionIndex];
        return {
          success: true,
          message: `Reading "${this.activeTask.title}" — Section ${this.activeTask.currentSectionIndex + 1}/${this.activeTask.sections.length} (${this.activeTask.status}).`,
          task: this.activeTask,
          currentSection: curr,
        };
      }
    }
  }

  public completeCurrentSection(): {
    hasMore: boolean;
    nextSection?: ReadingSection;
    task: ReadingTask;
  } {
    if (!this.activeTask) {
      throw new Error("No active reading task.");
    }

    const currentIdx = this.activeTask.currentSectionIndex;
    const currentId = this.activeTask.sections[currentIdx]?.id;
    if (currentId && !this.activeTask.completedSections.includes(currentId)) {
      this.activeTask.completedSections.push(currentId);
    }

    if (currentIdx + 1 < this.activeTask.sections.length) {
      this.activeTask.currentSectionIndex = currentIdx + 1;
      const nextSec = this.activeTask.sections[this.activeTask.currentSectionIndex];
      this.activeTask.currentText = nextSec?.text || '';
      this.updateRemainingSections();
      this.activeTask.updatedAt = Date.now();

      return {
        hasMore: true,
        nextSection: nextSec,
        task: this.activeTask,
      };
    } else {
      this.activeTask.status = 'completed';
      this.activeTask.remainingSections = [];
      this.activeTask.updatedAt = Date.now();

      return {
        hasMore: false,
        task: this.activeTask,
      };
    }
  }

  public pauseOnInterruption(): ReadingTask | null {
    if (this.activeTask && this.activeTask.status === 'speaking') {
      this.activeTask.status = 'paused';
      this.activeTask.updatedAt = Date.now();
      return this.activeTask;
    }
    return null;
  }

  public getActiveTask(): ReadingTask | null {
    return this.activeTask;
  }

  private updateRemainingSections() {
    if (!this.activeTask) return;
    this.activeTask.remainingSections = this.activeTask.sections
      .slice(this.activeTask.currentSectionIndex + 1)
      .map(s => s.id);
  }
}

export const serverReadingTaskManager = new ReadingTaskManager();
