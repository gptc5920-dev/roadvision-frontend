// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { NotificationCenter } from "./NotificationCenter";

vi.mock("../../hooks/useApi", () => ({ useApi: vi.fn() }));
afterEach(cleanup);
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
  fireEvent.click(screen.getByRole("button", { name: /Notifications/ }));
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
});
