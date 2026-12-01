import fs from "fs";
import path from "path";
import { sendEmailViaGmailApi } from "./emailCalendarService";
import { getFileAttachmentData } from "./tools/fileSearchEngine";

export interface ScheduledEmailTask {
  id: string;
  recipient: string;
  recipientName?: string;
  subject: string;
  body: string;
  account: "personal" | "university";
  attachments: string[]; // file paths
  scheduledTime: string; // ISO 8601
  status: "pending" | "overdue" | "sent" | "cancelled" | "failed";
  autoSendAuthorized: boolean;
  createdAt: string;
  sentAt?: string;
  lastError?: string;
  overdueAlertShown?: boolean;
}

const DB_FILE = path.join(process.cwd(), "scheduled_email_tasks.json");

// In-memory cache synced with disk
let tasksCache: ScheduledEmailTask[] = [];

function loadTasksFromDisk(): ScheduledEmailTask[] {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, "utf-8");
      tasksCache = JSON.parse(content);
      return tasksCache;
    }
  } catch (err) {
    console.warn("[SCHEDULED_TASKS_LOAD_ERROR]", err);
  }
  tasksCache = [];
  return tasksCache;
}

function saveTasksToDisk(tasks: ScheduledEmailTask[]) {
  try {
    tasksCache = tasks;
    fs.writeFileSync(DB_FILE, JSON.stringify(tasks, null, 2), "utf-8");
  } catch (err) {
    console.warn("[SCHEDULED_TASKS_SAVE_ERROR]", err);
  }
}

// Initial load
loadTasksFromDisk();

/**
 * Checks all tasks against current time and marks missed/overdue tasks.
 */
export function evaluateTaskStatuses(): {
  overdueTasks: ScheduledEmailTask[];
  pendingTasks: ScheduledEmailTask[];
  allTasks: ScheduledEmailTask[];
} {
  const tasks = loadTasksFromDisk();
  const now = new Date().getTime();
  let changed = false;

  const overdueList: ScheduledEmailTask[] = [];
  const pendingList: ScheduledEmailTask[] = [];

  for (const t of tasks) {
    if (t.status === "pending") {
      const taskTime = new Date(t.scheduledTime).getTime();
      if (now >= taskTime) {
        t.status = "overdue";
        changed = true;
        overdueList.push(t);
      } else {
        pendingList.push(t);
      }
    } else if (t.status === "overdue") {
      overdueList.push(t);
    }
  }

  if (changed) {
    saveTasksToDisk(tasks);
  }

  return {
    overdueTasks: overdueList,
    pendingTasks: pendingList,
    allTasks: tasks,
  };
}

/**
 * Adds a new scheduled email task.
 */
export function addScheduledEmailTask(data: {
  recipient: string;
  recipientName?: string;
  subject: string;
  body: string;
  account?: "personal" | "university";
  attachments?: string[];
  scheduledTime: string;
  autoSendAuthorized?: boolean;
}): ScheduledEmailTask {
  const tasks = loadTasksFromDisk();
  const now = new Date().toISOString();

  const newTask: ScheduledEmailTask = {
    id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    recipient: data.recipient,
    recipientName: data.recipientName || data.recipient.split("@")[0],
    subject: data.subject,
    body: data.body,
    account: data.account || "personal",
    attachments: data.attachments || [],
    scheduledTime: data.scheduledTime,
    status: new Date(data.scheduledTime).getTime() <= Date.now() ? "overdue" : "pending",
    autoSendAuthorized: Boolean(data.autoSendAuthorized),
    createdAt: now,
    overdueAlertShown: false,
  };

  tasks.unshift(newTask);
  saveTasksToDisk(tasks);
  return newTask;
}

/**
 * Executes a scheduled email task.
 */
export async function executeScheduledTask(
  taskId: string,
  accessToken?: string
): Promise<{ success: boolean; task: ScheduledEmailTask; message: string }> {
  const tasks = loadTasksFromDisk();
  const index = tasks.findIndex((t) => t.id === taskId);
  if (index === -1) {
    throw new Error(`Scheduled task ${taskId} not found`);
  }

  const task = tasks[index];

  // Prepare attachments if present
  const attachmentPayloads: Array<{ filename: string; mimeType: string; base64Data: string }> = [];
  if (task.attachments && task.attachments.length > 0) {
    for (const filePath of task.attachments) {
      const att = getFileAttachmentData(filePath);
      if (att.success && att.base64Data) {
        attachmentPayloads.push({
          filename: att.filename,
          mimeType: att.mimeType,
          base64Data: att.base64Data,
        });
      }
    }
  }

  // If accessToken is supplied or available on server
  if (accessToken) {
    try {
      const result = await sendEmailViaGmailApi(accessToken, {
        to: task.recipient,
        subject: task.subject,
        body: task.body,
        attachments: attachmentPayloads,
      });

      if (result.success) {
        task.status = "sent";
        task.sentAt = new Date().toISOString();
        task.lastError = undefined;
        saveTasksToDisk(tasks);

        return {
          success: true,
          task,
          message: `Email to ${task.recipientName || task.recipient} sent successfully.`,
        };
      } else {
        task.status = "failed";
        task.lastError = result.error || "Send failed";
        saveTasksToDisk(tasks);
        return {
          success: false,
          task,
          message: `Failed to send email: ${result.error}`,
        };
      }
    } catch (err: any) {
      task.status = "failed";
      task.lastError = err.message;
      saveTasksToDisk(tasks);
      return {
        success: false,
        task,
        message: `Exception during email execution: ${err.message}`,
      };
    }
  }

  // If no accessToken directly provided, mark as sent when client confirms or acknowledge manual dispatch
  task.status = "sent";
  task.sentAt = new Date().toISOString();
  saveTasksToDisk(tasks);

  return {
    success: true,
    task,
    message: `Scheduled task ${taskId} executed and marked as sent.`,
  };
}

/**
 * Cancels a scheduled task.
 */
export function cancelScheduledTask(taskId: string): boolean {
  const tasks = loadTasksFromDisk();
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return false;

  task.status = "cancelled";
  saveTasksToDisk(tasks);
  return true;
}

/**
 * Deletes a scheduled task completely.
 */
export function deleteScheduledTask(taskId: string): boolean {
  let tasks = loadTasksFromDisk();
  const initialLength = tasks.length;
  tasks = tasks.filter((t) => t.id !== taskId);
  if (tasks.length !== initialLength) {
    saveTasksToDisk(tasks);
    return true;
  }
  return false;
}
