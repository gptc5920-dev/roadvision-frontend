import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../services/api";

const LIVE_FRAME_URL = "/_authenticated/admin/video-analyzer/live-frame/";

export function LiveCameraDetection() {
  const video = useRef(null);
  const stream = useRef(null);
  const controller = useRef(null);
  const timer = useRef(null);
  const generation = useRef(0);
  const imageUrl = useRef("");
  const [running, setRunning] = useState(false);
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
            Math.max(300, data.recommended_interval_ms || 900),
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
      <p>
        Live frames are sent to the detector. This preview is not saved as a
        survey or engineering report.
      </p>
      {error && <p role="alert">{error}</p>}
      {devices.length > 0 && (
        <label>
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
      <div className="live-camera-detection__views">
        <div>
          <strong>Live camera</strong>
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            aria-label="Live camera preview"
          />
        </div>
        {snapshot && (
          <div>
            <strong>
              Last analyzed frame · {result.total_detections} detections
            </strong>
            <div className="live-camera-detection__frame">
              <img src={snapshot} alt="Last analyzed camera frame" />
              <svg
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                aria-label="Detection boxes"
              >
                {result.detections.map((item, index) => (
                  <rect
                    key={index}
                    x={item.bbox.x1}
                    y={item.bbox.y1}
                    width={item.bbox.x2 - item.bbox.x1}
                    height={item.bbox.y2 - item.bbox.y1}
                    fill="none"
                    stroke="#ff4136"
                    strokeWidth="0.004"
                  />
                ))}
              </svg>
            </div>
            <small>Results may lag behind the live camera.</small>
            <ul>
              {result.detections.map((item, index) => (
                <li key={index}>
                  {item.label} · {(item.confidence * 100).toFixed(1)}%
                  confidence
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <button
        type="button"
        className="button button--primary"
        onClick={() => (running ? stop() : start())}
      >
        {running ? "Stop live detection" : "Start live detection"}
      </button>
    </div>
  );
}
