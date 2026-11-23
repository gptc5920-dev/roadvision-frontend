// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import L from "leaflet";
import { LocationPicker } from "./LocationPicker";

let width;
let height;
let map;
let marker;
let tiles;
beforeEach(() => {
  width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  height = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientHeight",
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => 800,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 300,
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const createMap = L.map;
  const createMarker = L.marker;
  const createTiles = L.tileLayer;
  vi.spyOn(L, "map").mockImplementation((...args) => {
    map = createMap(...args);
    return map;
  });
  vi.spyOn(L, "marker").mockImplementation((...args) => {
    marker = createMarker(...args);
    return marker;
  });
  vi.spyOn(L, "tileLayer").mockImplementation((...args) => {
    tiles = createTiles(...args);
    return tiles;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (width) Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
  else delete HTMLElement.prototype.clientWidth;
  if (height)
    Object.defineProperty(HTMLElement.prototype, "clientHeight", height);
  else delete HTMLElement.prototype.clientHeight;
});
function Form({ initial = null, disabled = false }) {
  const [value, setValue] = useState(initial);
  return (
    <form aria-label="Report form">
      <LocationPicker value={value} onChange={setValue} disabled={disabled} />
    </form>
  );
}
function coordinates() {
  const body = new FormData(screen.getByRole("form", { name: "Report form" }));
  return [Number(body.get("lat")), Number(body.get("lng"))];
}

describe("report location picker", () => {
  it("requires a deliberate selection, then submits map clicks and dragged pins", async () => {
    render(<Form />);
    await screen.findByRole("region", { name: "Report location map" });
    const body = new FormData(
      screen.getByRole("form", { name: "Report form" }),
    );
    expect(body.get("lat")).toBe("");
    expect(body.get("lng")).toBe("");
    act(() => map.fire("click", { latlng: L.latLng(14.4, 121.2) }));
    expect(coordinates()).toEqual([14.4, 121.2]);
    expect(marker.getLatLng()).toEqual(L.latLng(14.4, 121.2));
    act(() => {
      marker.setLatLng([14.5, 121.3]);
      marker.fire("dragend");
    });
    expect(coordinates()).toEqual([14.5, 121.3]);
    expect(
      screen.getByText("Location selected. Move the pin to adjust it."),
    ).toBeTruthy();
  });

  it("loads the saved pin and supports selecting the map center with a keyboard-accessible button", async () => {
    render(<Form initial={{ lat: 14.6, lng: 121 }} />);
    await screen.findByRole("region", { name: "Report location map" });
    expect(marker.getLatLng()).toEqual(L.latLng(14.6, 121));
    act(() => map.setView([14.7, 121.1], 16));
    fireEvent.click(screen.getByRole("button", { name: "Use map center" }));
    expect(coordinates()[0]).toBeCloseTo(14.7, 5);
    expect(coordinates()[1]).toBeCloseTo(121.1, 5);
  });

  it("locks selection while saving and cleans up before another form opens", async () => {
    const view = render(<Form initial={{ lat: 14.6, lng: 121 }} />);
    await screen.findByRole("region", { name: "Report location map" });
    view.rerender(<Form initial={{ lat: 14.6, lng: 121 }} disabled />);
    expect(marker.dragging.enabled()).toBe(false);
    expect(
      screen.getByRole("button", { name: "Use map center" }).disabled,
    ).toBe(true);
    act(() => map.fire("click", { latlng: L.latLng(14.4, 121.2) }));
    expect(marker.getLatLng()).toEqual(L.latLng(14.6, 121));
    view.unmount();
    render(<Form />);
    expect(
      await screen.findByRole("region", { name: "Report location map" }),
    ).toBeTruthy();
  });

  it("reports unavailable tiles and allows retry without losing the saved location", async () => {
    render(<Form initial={{ lat: 14.6, lng: 121 }} />);
    await screen.findByRole("region", { name: "Report location map" });
    act(() => tiles.fire("tileerror"));
    const redraw = vi.spyOn(tiles, "redraw");
    fireEvent.click(screen.getByRole("button", { name: "Retry map" }));
    expect(redraw).toHaveBeenCalledOnce();
    expect(coordinates()).toEqual([14.6, 121]);
    act(() => tiles.fire("tileload"));
    expect(screen.queryByRole("button", { name: "Retry map" })).toBeNull();
  });
});
