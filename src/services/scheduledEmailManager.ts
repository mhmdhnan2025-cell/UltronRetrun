export interface ScheduledTaskClient {
  id: string;
  recipient: string;
  recipientName?: string;
  subject: string;
  body: string;
  account: 'personal' | 'university';
  attachments: string[];
  scheduledTime: string;
  status: 'pending' | 'overdue' | 'sent' | 'cancelled' | 'failed';
  autoSendAuthorized: boolean;
  createdAt: string;
  sentAt?: string;
}

type OverdueListener = (tasks: ScheduledTaskClient[]) => void;

class ScheduledEmailClientManager {
  private overdueListeners: Set<OverdueListener> = new Set();
  private lastAlertedTaskIds: Set<string> = new Set();

  public subscribeOverdue(listener: OverdueListener) {
    this.overdueListeners.add(listener);
    return () => this.overdueListeners.delete(listener);
  }

  public async fetchTasks(): Promise<{
    overdueTasks: ScheduledTaskClient[];
    pendingTasks: ScheduledTaskClient[];
    allTasks: ScheduledTaskClient[];
  }> {
    try {
      const res = await fetch('/api/email/scheduled');
      if (!res.ok) throw new Error('Failed to fetch tasks');
      const data = await res.json();
      const overdue: ScheduledTaskClient[] = data.overdueTasks || [];

      // Check if new overdue tasks appeared
      const newlyOverdue = overdue.filter((t) => !this.lastAlertedTaskIds.has(t.id));
      if (newlyOverdue.length > 0) {
        newlyOverdue.forEach((t) => this.lastAlertedTaskIds.add(t.id));
        this.overdueListeners.forEach((fn) => fn(overdue));
      }

      return {
        overdueTasks: overdue,
        pendingTasks: data.pendingTasks || [],
        allTasks: data.allTasks || [],
      };
    } catch (err) {
      console.warn('[SCHEDULED_CLIENT_FETCH_ERROR]', err);
      return { overdueTasks: [], pendingTasks: [], allTasks: [] };
    }
  }

  public async scheduleEmail(payload: {
    recipient: string;
    recipientName?: string;
    subject: string;
    body: string;
    account?: 'personal' | 'university';
    scheduledTime: string;
    attachments?: string[];
    autoSendAuthorized?: boolean;
  }): Promise<{ success: boolean; task?: ScheduledTaskClient; error?: string }> {
    try {
      const res = await fetch('/api/email/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async executeTask(taskId: string, token?: string): Promise<{ success: boolean; message: string }> {
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/email/scheduled/${taskId}/execute`, {
        method: 'POST',
        headers,
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  }

  public async deleteTask(taskId: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/email/scheduled/${taskId}`, { method: 'DELETE' });
      const data = await res.json();
      return Boolean(data.success);
    } catch {
      return false;
    }
  }
}

export const scheduledEmailManager = new ScheduledEmailClientManager();
