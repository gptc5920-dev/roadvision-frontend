import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../services/api";
import { Icon } from "../icons/Icon";

const LIVE_FRAME_URL = "/_authenticated/admin/video-analyzer/live-frame/";

export function LiveCameraDetection() {
  const video = useRef(null);
  const stream = useRef(null);
  const controller = useRef(null);
  const timer = useRef(null);
  const generation = useRef(0);
  const imageUrl = useRef("");
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState("");
  const [result, setResult] = useState(null);
  const [snapshot, setSnapshot] = useState("");
  const [error, setError] = useState("");

  function stop() {
    generation.current += 1;
    clearTimeout(timer.current);
    controller.current?.abort();
    stream.current?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
    imageUrl.current = "";
    setSnapshot("");
    setResult(null);
    setRunning(false);
    setStarting(false);
  }

  useEffect(
    () => () => {
      generation.current += 1;
      clearTimeout(timer.current);
      controller.current?.abort();
      stream.current?.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
    },
    [],
  );

  async function start(nextDevice = deviceId) {
    stop();
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera access requires HTTPS or localhost and a supported browser.",
      );
      return;
    }
    const request = ++generation.current;
    setStarting(true);
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: nextDevice
          ? { deviceId: { exact: nextDevice } }
          : { facingMode: { ideal: "environment" } },
      });
      if (request !== generation.current) {
        opened.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = opened;
      const track = opened.getVideoTracks()[0];
      setDeviceId(track?.getSettings?.().deviceId || nextDevice);
      if (track)
        track.onended = () => {
          stop();
          setError("The camera disconnected.");
        };
      video.current.srcObject = opened;
      setStarting(false);
      setRunning(true);
      navigator.mediaDevices
        .enumerateDevices?.()
        .then((items) => {
          if (request === generation.current)
            setDevices(items.filter((item) => item.kind === "videoinput"));
        })
        .catch(() => {});

      async function analyze() {
        if (request !== generation.current) return;
        const frameStarted = performance.now();
        const current = video.current;
        if (!current?.videoWidth || !current?.videoHeight) {
          timer.current = setTimeout(analyze, 300);
          return;
        }
        const canvas = document.createElement("canvas");
        const scale = Math.min(
          1,
          1280 / Math.max(current.videoWidth, current.videoHeight),
        );
        canvas.width = Math.round(current.videoWidth * scale);
        canvas.height = Math.round(current.videoHeight * scale);
        let blob;
        try {
          canvas
            .getContext("2d")
            .drawImage(current, 0, 0, canvas.width, canvas.height);
          blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.8),
          );
        } catch {
          if (request === generation.current) {
            stop();
            setError("Could not capture a camera frame.");
          }
          return;
        }
        if (request !== generation.current) return;
        if (!blob) {
          stop();
          setError("Could not capture a camera frame.");
          return;
        }
        const body = new FormData();
        body.append("frame", blob, "camera.jpg");
        controller.current = new AbortController();
        try {
          const data = await apiFetch(LIVE_FRAME_URL, {
            method: "POST",
            body,
            signal: controller.current.signal,
          });
          if (request !== generation.current) return;
          const nextUrl = URL.createObjectURL(blob);
          if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
          imageUrl.current = nextUrl;
          setSnapshot(nextUrl);
          setResult(data);
          timer.current = setTimeout(
            analyze,
            Math.max(
              100,
              (data.recommended_interval_ms || 900) -
                (performance.now() - frameStarted),
            ),
          );
        } catch (failure) {
          if (request !== generation.current || failure.name === "AbortError")
            return;
          if (failure.status === 429) {
            timer.current = setTimeout(
              analyze,
              Math.max(300, failure.payload?.retry_after_ms || 900),
            );
          } else {
            stop();
            setError(failure.message || "Live detection failed.");
          }
        }
      }
      analyze();
    } catch (failure) {
      if (request !== generation.current) return;
      stop();
      setError(
        failure.name === "NotAllowedError"
          ? "Camera permission was denied."
          : "The camera could not be opened. Check its connection and browser permissions.",
      );
    }
  }

  return (
    <div className="live-camera-detection">
      <div className="live-camera-detection__topline">
        <div>
          <span className="live-camera-detection__eyebrow">ROAD MONITOR</span>
          <strong>Dashcam view</strong>
          <p>Connect a camera to monitor road conditions.</p>
        </div>
        <span
          className={`live-camera-detection__status${running ? " is-live" : ""}`}
          role="status"
        >
          {starting ? "Connecting" : running ? "Live" : "Camera off"}
        </span>
      </div>
      {error && (
        <p className="live-camera-detection__error" role="alert">
          {error}
        </p>
      )}
      <div className="live-camera-detection__controls">
        {devices.length > 0 && (
          <label className="live-camera-detection__device">
            Camera device
            <select
              value={deviceId}
              onChange={(event) => {
                setDeviceId(event.target.value);
                if (running) start(event.target.value);
              }}
            >
              {devices.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || `Camera ${index + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className={`button ${running || starting ? "button--secondary" : "button--primary"}`}
          onClick={() => (running || starting ? stop() : start())}
        >
          <Icon name={running || starting ? "close" : "camera"} size={17} />
          {starting
            ? "Cancel camera request"
            : running
              ? "Stop live detection"
              : "Start live detection"}
        </button>
      </div>
      <div className="live-camera-detection__views">
        <div className="live-camera-detection__view">
          <div className="live-camera-detection__view-header">
            <strong>
              <Icon name="video" size={17} /> Live camera
            </strong>
            <span className="live-camera-detection__view-label">
              CAMERA FEED
            </span>
          </div>
          <div className="live-camera-detection__video">
            <video
              ref={video}
              autoPlay
              muted
              playsInline
              aria-label="Live camera preview"
            />
            {!running && (
              <span>
                <Icon name="camera" size={28} />
                {starting ? "Connecting to camera…" : "Camera preview is off"}
              </span>
            )}
            {running && (
              <span className="live-camera-detection__hud">LIVE CAMERA</span>
            )}
          </div>
        </div>
        {snapshot && (
          <div className="live-camera-detection__view">
            <div className="live-camera-detection__view-header">
              <strong>
                <Icon name="activity" size={17} /> Last analyzed frame
              </strong>
              <span className="live-camera-detection__count">
                {result.total_detections} detected
              </span>
            </div>
            <div className="live-camera-detection__frame">
              <img src={snapshot} alt="Last analyzed camera frame" />
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-label="Detection overlays"
              >
                {result.detections.map((item, index) => (
                  <g key={index}>
                    {item.segmentation_points?.length >= 3 && (
                      <polygon
                        points={item.segmentation_points
                          .map((point) => point.join(","))
                          .join(" ")}
                        fill={
                          item.mask_source === "estimated"
                            ? "#ff851b"
                            : "#d946ef"
                        }
                        fillOpacity="0.3"
                        stroke={
                          item.mask_source === "estimated"
                            ? "#ff851b"
                            : "#d946ef"
                        }
                        strokeWidth="0.003"
                      />
                    )}
                    <rect
                      x={item.bbox.x1}
                      y={item.bbox.y1}
                      width={item.bbox.x2 - item.bbox.x1}
                      height={item.bbox.y2 - item.bbox.y1}
                      fill="none"
                      stroke="#ff4136"
                      strokeWidth="0.004"
                    />
                  </g>
                ))}
              </svg>
            </div>
            <small className="live-camera-detection__hint">
              Results are shown on the analyzed frame and may lag behind the
              live camera.
            </small>
            {result.inference_ms != null && (
              <small className="live-camera-detection__hint">
                Detector processing: {result.inference_ms} ms per frame
              </small>
            )}
            <ul className="live-camera-detection__results">
              {result.detections.map((item, index) => (
                <li key={index}>
                  {item.label} · {(item.confidence * 100).toFixed(1)}%
                  confidence
                  {item.mask_source === "estimated" && " · estimated outline"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="live-camera-detection__notice">
        <Icon name="shield" size={17} /> Live frames are sent to the detector.
        This preview is not saved as a survey or engineering report.
      </p>
    </div>
  );
}
