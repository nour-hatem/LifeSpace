import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QuickAdd } from "./QuickAdd";

function jsonResponse(body: unknown, status = 200, contentType = "application/json"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": contentType },
  });
}

function renderQuickAdd() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const onCreated = vi.fn();
  const onAnnounce = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <QuickAdd
        open
        timeZone="UTC"
        onOpenChange={onOpenChange}
        onCreated={onCreated}
        onAnnounce={onAnnounce}
      />
    </QueryClientProvider>,
  );
  return { onCreated, onAnnounce, onOpenChange };
}

describe("QuickAdd", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a server field error beside the title and keeps the typed values", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse(
          { code: "validation_failed", detail: "Title must be shorter.", field: "title" },
          422,
          "application/problem+json",
        ),
      ),
    );
    const { onAnnounce } = renderQuickAdd();

    const title = screen.getByLabelText("Title");
    fireEvent.change(title, { target: { value: "A very long draft title" } });
    fireEvent.change(screen.getByLabelText("Estimate (minutes)"), { target: { value: "45" } });

    const buttons = screen.getAllByRole("button", { name: "Add task" });
    const submit = buttons[buttons.length - 1];
    if (!submit) {
      throw new Error("Submit button not found");
    }
    fireEvent.click(submit);

    const message = await screen.findByText("Title must be shorter.");
    expect(title).toHaveValue("A very long draft title");
    expect(screen.getByLabelText("Estimate (minutes)")).toHaveValue(45);
    expect(title.getAttribute("aria-describedby")).toBe(message.id);
    await waitFor(() => expect(onAnnounce).toHaveBeenCalledWith("Title must be shorter.", "error"));
  });
});
