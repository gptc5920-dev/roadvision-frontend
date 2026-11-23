import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useApi } from "../../hooks/useApi";
import { endpoints } from "../../services/api";

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { data, error, loading, reload } = useApi(endpoints.notifications, {
    interval: 30000,
  });
  const items = data?.notifications || [];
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
        {items.length > 0 && (
          <span aria-label={`${items.length} current notifications`}>
            {items.length}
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
