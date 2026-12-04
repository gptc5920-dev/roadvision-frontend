// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { apiFetch } from "../../services/api";
import { LiveCameraDetection } from "./LiveCameraDetection";

vi.mock("../../services/api", () => ({ apiFetch: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("analyzes camera frames and stops the camera on close", async () => {
  const stop = vi.fn();
  const track = { stop, getSettings: () => ({ deviceId: "usb" }) };
  vi.stubGlobal("URL", {
    createObjectURL: vi.fn(() => "blob:frame"),
    revokeObjectURL: vi.fn(),
  });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockResolvedValue({
        getTracks: () => [track],
        getVideoTracks: () => [track],
      }),
      enumerateDevices: vi
        .fn()
        .mockResolvedValue([
          { kind: "videoinput", deviceId: "usb", label: "Dashcam" },
        ]),
    },
  });
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(
    640,
  );
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(
    480,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (callback) => callback(new Blob(["frame"], { type: "image/jpeg" })),
  );
  apiFetch.mockResolvedValue({
    total_detections: 1,
    recommended_interval_ms: 60000,
    detections: [
      {
        label: "pothole",
        confidence: 0.8,
        bbox: { x1: 0.1, y1: 0.2, x2: 0.5, y2: 0.6 },
        segmentation_points: [
          [0.1, 0.2],
          [0.5, 0.2],
          [0.3, 0.6],
        ],
        mask_source: "estimated",
      },
    ],
  });
  const view = render(<LiveCameraDetection />);
  fireEvent.click(screen.getByRole("button", { name: "Start live detection" }));
  await screen.findByText(/Last analyzed frame/);
  expect(apiFetch).toHaveBeenCalledTimes(1);
  expect(apiFetch.mock.calls[0][0]).toContain("live-frame");
  expect(screen.getByLabelText("Camera device").value).toBe("usb");
  expect(
    screen.getByLabelText("Detection overlays").querySelectorAll("rect"),
  ).toHaveLength(1);
  expect(
    screen.getByLabelText("Detection overlays").querySelectorAll("polygon"),
  ).toHaveLength(1);
  expect(screen.getByText(/estimated outline/)).toBeTruthy();
  view.unmount();
  await waitFor(() => expect(stop).toHaveBeenCalled());
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:frame");
});

it("cancels a pending camera request and releases the late stream", async () => {
  let openCamera;
  const stop = vi.fn();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn(
        () =>
          new Promise((resolve) => {
            openCamera = resolve;
          }),
      ),
    },
  });
  render(<LiveCameraDetection />);
  fireEvent.click(screen.getByRole("button", { name: "Start live detection" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Cancel camera request" }),
  );
  openCamera({ getTracks: () => [{ stop }] });
  await waitFor(() => expect(stop).toHaveBeenCalledTimes(1));
  expect(
    screen.getByRole("button", { name: "Start live detection" }),
  ).toBeTruthy();
  expect(apiFetch).not.toHaveBeenCalled();
});

it("releases a camera that opens after the view is closed", async () => {
  let openCamera;
  const stop = vi.fn();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn(
        () =>
          new Promise((resolve) => {
            openCamera = resolve;
          }),
      ),
    },
  });
  const view = render(<LiveCameraDetection />);
  fireEvent.click(screen.getByRole("button", { name: "Start live detection" }));
  view.unmount();
  openCamera({ getTracks: () => [{ stop }] });
  await waitFor(() => expect(stop).toHaveBeenCalledTimes(1));
});
