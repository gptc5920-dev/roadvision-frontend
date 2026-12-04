// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DashboardPage } from "./DashboardPage";

vi.mock("../../hooks/useApi", () => ({
  useApi: () => ({
    loading: false,
    data: {
      metrics: {
        openReports: 2,
        criticalReports: 1,
        confirmedDefects: 4,
        unresolvedDefects: 1,
        onlineVehicles: 3,
        averageFleetFps: 10,
        reports: 8,
      },
      cityCounts: [],
      recentReports: [
        {
          id: 7,
          city: "Manila",
          notes: "Main road",
          severity: "high",
          status: "open",
          detectedAt: "2026-01-01T00:00:00Z",
        },
      ],
      recentAnalyses: [],
    },
  }),
}));

afterEach(cleanup);

it("links dashboard cards and report rows to their corresponding pages", async () => {
  render(
    <MemoryRouter initialEntries={["/app/dashboard"]}>
      <Routes>
        <Route path="/app/dashboard" element={<DashboardPage />} />
        <Route path="/app/detections" element={<h1>Defect inventory</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: /open reports/i }).getAttribute("href"),
  ).toBe("/app/reports");
  expect(
    screen.getByRole("link", { name: /fleet online/i }).getAttribute("href"),
  ).toBe("/app/fleet");
  expect(
    screen
      .getByRole("link", { name: /reports recorded/i })
      .getAttribute("href"),
  ).toBe("/app/reports");
  expect(
    screen
      .getByRole("link", { name: /manila.*open video analysis/i })
      .getAttribute("href"),
  ).toBe("/app/analyzer?report=7");
  await userEvent.click(
    screen.getByRole("link", { name: /confirmed defects/i }),
  );
  expect(
    screen.getByRole("heading", { name: "Defect inventory" }),
  ).toBeTruthy();
});
