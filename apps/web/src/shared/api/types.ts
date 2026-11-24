import type { components } from "./schema";

export type Task = components["schemas"]["TaskOut"];
export type TaskPage = components["schemas"]["TaskPage"];
export type TaskEvent = components["schemas"]["EventOut"];
export type EventPage = components["schemas"]["EventPage"];
export type Settings = components["schemas"]["SettingsOut"];
export type TaskCreate = components["schemas"]["TaskCreate"];
export type TaskPatch = components["schemas"]["TaskPatch"];
export type TaskStatus = components["schemas"]["TaskStatus"];
export type TaskPriority = components["schemas"]["Priority"];
export type TaskCategory = components["schemas"]["Category"];
export type TaskDeadline = NonNullable<Task["deadline"]>;
export type ActionBody = components["schemas"]["ActionBody"];
export type CancelBody = components["schemas"]["CancelBody"];
export type SettingsBody = components["schemas"]["SettingsBody"];
