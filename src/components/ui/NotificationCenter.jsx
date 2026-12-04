import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { endpoints } from "../../services/api";

export function NotificationCenter({ userId }) {
  const [open, setOpen] = useState(false);
  const storageKey = `roadvision-seen-notifications:${userId ?? "session"}`;
  const [seen, setSeen] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
      return saved && typeof saved === "object" && !Array.isArray(saved)
        ? saved
        : {};
    } catch {
      return {};
    }
  });
  const location = useLocation();
  const { data, error, loading, reload } = useApi(endpoints.notifications, {
    interval: 30000,
  });
  const items = data?.notifications || [];
  const unread = items.filter((item) => seen[item.id] !== item.message);
  useEffect(() => {
    if (!open || !data) return;
    const viewed = Object.fromEntries(
      items.map((item) => [item.id, item.message]),
    );
    setSeen(viewed);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(viewed));
    } catch {
      // The badge still works for this mounted session if storage is unavailable.
    }
  }, [open, data, storageKey]);
  useEffect(() => {
    setOpen(false);
  }, [location.key]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);
  return (
    <div className="notification-center">
      <button
        type="button"
        className="notification-center__toggle"
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={() => {
          setOpen(!open);
          if (!open) reload();
        }}
      >
        Notifications
        {!open && unread.length > 0 && (
          <span aria-label={`${unread.length} unread notifications`}>
            {unread.length}
          </span>
        )}
      </button>
      {open && (
        <section
          className="notification-center__panel"
          id="notification-panel"
          aria-label="Notifications"
        >
          <h2>Notifications</h2>
          <p>
            Critical defects needing review, up to five failed analyses, and up
            to five analyses completed in the last 24 hours.
          </p>
          {error ? (
            <p role="alert">
              Notifications are unavailable.{" "}
              <button type="button" onClick={reload}>
                Retry
              </button>
            </p>
          ) : loading ? (
            <p>Loading notifications…</p>
          ) : items.length ? (
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <Link to={item.href} onClick={() => setOpen(false)}>
                    {item.message}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>No current notifications.</p>
          )}
        </section>
      )}
    </div>
  );
}
