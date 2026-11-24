import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { SettingsBody, TaskCreate, TaskPatch } from "../../shared/api/types";
import {
  cancelTask,
  createTask,
  deleteTask,
  getSettings,
  getTask,
  getTaskHistory,
  listTasks,
  runLifecycleAction,
  updateSettings,
  updateTask,
} from "./taskApi";
import type { TaskAction } from "./taskPresentation";

/** React Query keys for the task cache (ADR 0003 item 12). */
export const taskKeys = {
  all: ["tasks"] as const,
  detail: (id: string) => ["tasks", id] as const,
  history: (id: string) => ["tasks", id, "history"] as const,
};

/** Loads every task once and shares it with the space, list, and panel. */
export function useTasksQuery() {
  return useQuery({
    queryKey: taskKeys.all,
    queryFn: listTasks,
  });
}

/** Reads one task directly when it is not in the list cache yet. */
export function useTaskQuery(id: string | null) {
  return useQuery({
    queryKey: taskKeys.detail(id ?? "none"),
    queryFn: () => getTask(id as string),
    enabled: Boolean(id),
  });
}

/** Reads the first page of a task's status history (ADR 0003 item 10). */
export function useTaskHistoryQuery(id: string | null) {
  return useQuery({
    queryKey: taskKeys.history(id ?? "none"),
    queryFn: () => getTaskHistory(id as string),
    enabled: Boolean(id),
  });
}

/** Creates a task and refreshes the task cache. */
export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { body: TaskCreate; idempotencyKey: string }) =>
      createTask(input.body, input.idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  });
}

/** Patches a task and refreshes the task cache. */
export function useUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; patch: TaskPatch }) => updateTask(input.id, input.patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  });
}

/** Runs a lifecycle action and refreshes the task cache. */
export function useLifecycleAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; action: TaskAction; version: number; reason?: string }) => {
      if (input.action === "cancel") {
        return cancelTask(input.id, input.version, input.reason);
      }
      if (
        input.action === "start" ||
        input.action === "plan" ||
        input.action === "complete" ||
        input.action === "reopen"
      ) {
        return runLifecycleAction(input.id, input.action, input.version);
      }
      throw new Error(`Not a lifecycle action: ${input.action}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  });
}

/** Deletes a task and refreshes the task cache. */
export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; version: number }) => deleteTask(input.id, input.version),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taskKeys.all }),
  });
}

/** Loads the stored settings, currently the IANA time zone. */
export function useSettingsQuery() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: getSettings,
  });
}

/** Saves the IANA time zone and refreshes settings. */
export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SettingsBody) => updateSettings(body),
    onSuccess: (settings) => queryClient.setQueryData(["settings"], settings),
  });
}
