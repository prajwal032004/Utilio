"use client";
import { useId } from "react";
import "./image-wave.css";
/** The overlay is clipped to the preview and never drawn into exported pixels. */
export default function ImageWave({
  src,
  progress = 0,
  label = "Processing image",
}: {
  src?: string;
  progress?: number;
  label?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const percent = Math.max(0, Math.min(100, Math.round(progress)));
  const shape = (
    <span
      className="image-wave"
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg
        aria-hidden="true"
        className="image-wave-front"
        viewBox="0 0 180 240"
        preserveAspectRatio="none"
        focusable="false"
      >
        <defs>
          <linearGradient id={"mist" + id}>
            <stop stopColor="#337df7" stopOpacity="0" />
            <stop offset=".53" stopColor="#5998ff" stopOpacity=".23" />
            <stop offset=".82" stopColor="#a0efff" stopOpacity=".49" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={"crest" + id} x2=".1" y2="1">
            <stop stopColor="#b6b7ff" stopOpacity=".2" />
            <stop offset=".44" stopColor="#fff" />
            <stop offset=".65" stopColor="#c0faff" />
            <stop offset="1" stopColor="#beb1ff" stopOpacity=".2" />
          </linearGradient>
        </defs>
        <path
          d="M35-25C143 37 12 70 69 128S135 198 70 265H145C202 197 143 158 124 128S180 36 105-25Z"
          fill={"url(#mist" + id + ")"}
        />
        <path
          d="M99-20C177 40 65 78 112 131S166 200 109 260"
          fill="none"
          stroke={"url(#crest" + id + ")"}
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M85-20C162 42 51 78 99 133S151 199 96 260"
          fill="none"
          stroke="#92d9ff"
          opacity=".38"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="image-wave-meter" aria-hidden="true">
        <b>
          {percent}
          <small>%</small>
        </b>
        <span>{label}</span>
      </span>
    </span>
  );
  if (src)
    return (
      <div className="wave-preview">
        <span className="wave-surface">
          {src && <img src={src} alt="" draggable={false} />} {shape}
        </span>
      </div>
    );
  return shape;
}
