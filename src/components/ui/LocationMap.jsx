import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export function LocationMap({
  value,
  onChange,
  disabled = false,
  descriptionId,
}) {
  const container = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const tiles = useRef(null);
  const initial = useRef(value);
  const change = useRef(onChange);
  const locked = useRef(disabled);
  const [tileError, setTileError] = useState(false);
  change.current = onChange;
  locked.current = disabled;

  function selectPoint(point) {
    if (locked.current) return;
    const lat = Math.max(-90, Math.min(90, point.lat));
    const lng =
      point.lng >= -180 && point.lng <= 180
        ? point.lng
        : ((((point.lng + 180) % 360) + 360) % 360) - 180;
    change.current({ lat, lng });
  }

  useEffect(() => {
    const point = initial.current;
    const instance = L.map(container.current, {
      scrollWheelZoom: false,
      worldCopyJump: true,
    }).setView(
      point ? [point.lat, point.lng] : [14.5995, 120.9842],
      point ? 16 : 11,
    );
    map.current = instance;
    tiles.current = L.tileLayer(
      import.meta.env.VITE_MAP_TILE_URL ||
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          import.meta.env.VITE_MAP_ATTRIBUTION ||
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(instance);
    tiles.current.on("tileerror", () => setTileError(true));
    tiles.current.on("tileload", () => setTileError(false));
    instance.on("click", (event) => selectPoint(event.latlng));
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      marker.current = null;
      tiles.current = null;
    };
  }, []);

  useEffect(() => {
    if (!map.current) return;
    if (!value) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const point = [value.lat, value.lng];
    if (!marker.current) {
      marker.current = L.marker(point, {
        icon: L.divIcon({
          className: "location-picker__pin",
          html: "<span></span>",
          iconSize: [30, 38],
          iconAnchor: [15, 38],
        }),
        title: "Selected report location",
        alt: "Selected report location",
        draggable: !disabled,
      }).addTo(map.current);
      marker.current.on("dragend", () =>
        selectPoint(marker.current.getLatLng()),
      );
    } else {
      marker.current.setLatLng(point);
    }
    if (disabled) marker.current.dragging.disable();
    else marker.current.dragging.enable();
    map.current.panTo(point);
  }, [value, disabled]);

  return (
    <>
      <div
        ref={container}
        className="location-picker__map"
        role="region"
        aria-label="Report location map"
        aria-describedby={descriptionId}
        tabIndex={0}
      />
      <div className="location-picker__tools">
        <button
          type="button"
          className="button button--secondary"
          disabled={disabled}
          onClick={() => selectPoint(map.current.getCenter())}
        >
          Use map center
        </button>
        {tileError && (
          <>
            <p role="status">
              Map tiles could not load. Check your connection and try again.
            </p>
            <button
              type="button"
              className="button button--secondary"
              disabled={disabled}
              onClick={() => tiles.current.redraw()}
            >
              Retry map
            </button>
          </>
        )}
      </div>
    </>
  );
}
