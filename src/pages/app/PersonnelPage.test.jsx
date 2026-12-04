// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PersonnelPage } from "./PersonnelPage";
import { useSession } from "../../app/SessionContext";

vi.mock("../../app/SessionContext", () => ({ useSession: vi.fn() }));
vi.mock("../../hooks/useApi", () => ({
  useApi: () => ({
    loading: false,
    data: {
      users: [
        {
          id: 1,
          name: "Admin",
          email: "admin@example.com",
          role: "admin",
          active: true,
        },
        {
          id: 2,
          name: "Engineer",
          email: "engineer@example.com",
          role: "engineer",
          active: true,
        },
        {
          id: 3,
          name: "Superuser",
          email: "root@example.com",
          role: "admin",
          active: true,
          isSuperuser: true,
        },
      ],
      roles: [
        { value: "admin", label: "admin" },
        { value: "engineer", label: "engineer" },
      ],
    },
  }),
  useAction: () => ({ pending: false }),
}));
afterEach(cleanup);

it("allows admins to manage other roles while protecting their own and superusers", () => {
  useSession.mockReturnValue({ user: { id: 1, isAdmin: true } });
  render(
    <MemoryRouter>
      <PersonnelPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Add personnel" })).toBeTruthy();
  expect(screen.getByLabelText("Role for Admin").disabled).toBe(true);
  expect(screen.getByLabelText("Role for Engineer").disabled).toBe(false);
  expect(screen.getByLabelText("Role for Superuser").disabled).toBe(true);
});

it("shows engineers read-only personnel information", () => {
  useSession.mockReturnValue({ user: { id: 2, isAdmin: false } });
  render(
    <MemoryRouter>
      <PersonnelPage />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("button", { name: "Add personnel" })).toBeNull();
  expect(screen.queryByLabelText("Role for Admin")).toBeNull();
  expect(screen.getByText(/Engineers can view personnel/)).toBeTruthy();
});
