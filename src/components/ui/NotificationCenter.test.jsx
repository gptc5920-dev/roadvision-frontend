// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { NotificationCenter } from "./NotificationCenter";

vi.mock("../../hooks/useApi", () => ({ useApi: vi.fn() }));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
it("shows current notifications and links to the analysis", () => {
  const reload = vi.fn();
  useApi.mockReturnValue({
    data: {
      notifications: [
        {
          id: "failed-3",
          message: "Video analysis 3 failed.",
          href: "/app/analyzer?analysis=3",
        },
      ],
    },
    reload,
  });
  render(
    <MemoryRouter>
      <NotificationCenter />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("1 unread notifications")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
  expect(screen.queryByLabelText(/unread notifications/)).toBeNull();
  expect(reload).toHaveBeenCalled();
  expect(
    screen
      .getByRole("link", { name: "Video analysis 3 failed." })
      .getAttribute("href"),
  ).toBe("/app/analyzer?analysis=3");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(
    screen.queryByRole("link", { name: "Video analysis 3 failed." }),
  ).toBeNull();
  expect(screen.queryByLabelText(/unread notifications/)).toBeNull();
});

it("keeps viewed notifications clear on remount and badges new notifications", () => {
  const first = {
    id: "analysis-1",
    message: "Analysis 1 completed",
    href: "/app/analyzer",
  };
  const second = {
    id: "analysis-2",
    message: "Analysis 2 completed",
    href: "/app/analyzer",
  };
  useApi.mockReturnValue({ data: { notifications: [first] }, reload: vi.fn() });
  const view = render(
    <MemoryRouter>
      <NotificationCenter userId={7} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
  view.unmount();
  const remounted = render(
    <MemoryRouter>
      <NotificationCenter userId={7} />
    </MemoryRouter>,
  );
  expect(screen.queryByLabelText(/unread notifications/)).toBeNull();
  useApi.mockReturnValue({
    data: { notifications: [first, second] },
    reload: vi.fn(),
  });
  remounted.rerender(
    <MemoryRouter>
      <NotificationCenter userId={7} />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("1 unread notifications")).toBeTruthy();
});
