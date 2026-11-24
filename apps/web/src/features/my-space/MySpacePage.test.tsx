import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../../App";
import type { Task } from "../../shared/api/types";
import { makeTask } from "../../test/fixtures";

function jsonResponse(body: unknown, status = 200, contentType = "application/json"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": contentType },
  });
}

function mockApi(tasks: Task[] | "error") {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.includes("/api/v1/settings")) {
      return jsonResponse({ timezone: "UTC" });
    }
    if (url.includes("/api/v1/tasks")) {
      if (tasks === "error") {
        return jsonResponse(
          { code: "failed", detail: "The task service is unavailable." },
          503,
          "application/problem+json",
        );
      }
      return jsonResponse({ items: tasks, next_cursor: null });
    }
    return jsonResponse({ detail: "Not found" }, 404, "application/problem+json");
  });
  vi.stubGlobal("fetch", fetchMock);
}

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
}

describe("My Space page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("shows skeletons and then bubbles with accessible names", async () => {
    mockApi([
      makeTask({
        title: "Write the project report",
        category: "work",
        priority: "high",
        estimate_minutes: 60,
      }),
    ]);

    renderApp();

    expect(screen.getByRole("status", { name: "Loading tasks" })).toBeInTheDocument();

    const bubble = await screen.findByRole("button", {
      name: "Task: Write the project report, Planned, High, not overdue",
    });
    expect(bubble).toBeInTheDocument();
  });

  it("shows the empty state when there are no active tasks", async () => {
    mockApi([]);

    renderApp();

    expect(await screen.findByRole("heading", { name: "Your space is clear" })).toBeInTheDocument();
    expect(
      screen.getByText("For example: write the project report by Thursday"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a task" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(
      await screen.findByText("For example: write the project report by Thursday"),
    ).toBeInTheDocument();
  });

  it("shows the problem message and a Retry button on error", async () => {
    mockApi("error");

    renderApp();

    expect(await screen.findByText("The task service is unavailable.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
