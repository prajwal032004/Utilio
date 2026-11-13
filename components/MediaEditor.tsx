"use client";

import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileAudio,
  Film,
  FolderOpen,
  Play,
  ShieldCheck,
} from "lucide-react";
import { downloadImage, imageBytes } from "../lib/image-processing";
import { wavHeader } from "../public/image-engine/wav.mjs";
import "./image-editor.css";

const time = (n: number) =>
  Math.floor(n / 60) + ":" + (n % 60).toFixed(2).padStart(5, "0");
function chunk(
  worker: Worker,
  planes: Float32Array<ArrayBuffer>[],
): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    worker.onmessage = (e) => resolve(e.data as ArrayBuffer);
    worker.onerror = () =>
      reject(new Error("Audio encoding failed. Try a shorter selection."));
    worker.postMessage(
      planes,
      planes.map((p) => p.buffer),
    );
  });
}
async function wav(
  buffer: AudioBuffer,
  start: number,
  end: number,
  progress: (value: string) => void,
  signal: AbortSignal,
) {
  const a = Math.min(buffer.length - 1, Math.floor(start * buffer.sampleRate)),
    b = Math.min(buffer.length, Math.ceil(end * buffer.sampleRate));
  if (b <= a) throw new Error("End time must be after start time.");
  const bytes = (b - a) * buffer.numberOfChannels * 2;
  if (bytes > 256 * 1024 * 1024)
    throw new Error("Choose a shorter range. WAV output is limited to 256 MB.");
  const parts: ArrayBuffer[] = [
    wavHeader(b - a, buffer.numberOfChannels, buffer.sampleRate),
  ];
  const worker = new Worker("/image-engine/wav-worker.mjs", { type: "module" });
  try {
    for (let i = a; i < b; i += 262144) {
      signal.throwIfAborted();
      const len = Math.min(262144, b - i);
      const planes = Array.from({ length: buffer.numberOfChannels }, (_, c) =>
        buffer.getChannelData(c).slice(i, i + len),
      );
      parts.push(await chunk(worker, planes));
      progress("Encoding " + Math.round(((i + len - a) / (b - a)) * 100) + "%");
    }
    signal.throwIfAborted();
    return new Blob(parts, { type: "audio/wav" });
  } finally {
    worker.terminate();
  }
}
export default function MediaEditor({ tool }: { tool: string }) {
  const video = tool === "video-frame";
  const [file, setFile] = useState<File | null>(null),
    [url, setUrl] = useState(""),
    [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0),
    [end, setEnd] = useState(0),
    [position, setPosition] = useState(0);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false);
  const [dimensions, setDimensions] = useState(""),
    [frame, setFrame] = useState<{
      url: string;
      blob: Blob;
      time: number;
    } | null>(null);
  const input = useRef<HTMLInputElement>(null),
    player = useRef<HTMLMediaElement | null>(null),
    audio = useRef<AudioBuffer | null>(null);
  const controller = useRef<AbortController | null>(null),
    audition = useRef(false);
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  useEffect(
    () => () => {
      if (frame) URL.revokeObjectURL(frame.url);
    },
    [frame],
  );
  useEffect(
    () => () => {
      controller.current?.abort();
      audio.current = null;
    },
    [],
  );
  async function open(f: File) {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setFrame(null);
    setError("");
    setReady(false);
    setPosition(0);
    setDuration(0);
    setStart(0);
    setEnd(0);
    audio.current = null;
    setFile(null);
    if (f.size > (video ? 512 : 48) * 1048576) {
      setError("Choose a file smaller than " + (video ? "512" : "48") + " MB.");
      setBusy("");
      return;
    }
    setFile(f);
    setBusy(video ? "Opening video…" : "Decoding audio…");
    if (video) return;
    let ctx: AudioContext | undefined;
    try {
      ctx = new AudioContext();
      const data = await ctx.decodeAudioData(await f.arrayBuffer());
      if (c.signal.aborted) return;
      if (data.length * data.numberOfChannels > 64_000_000)
        throw new Error(
          "Decoded audio exceeds the 64-million-sample limit. Try a shorter recording.",
        );
      audio.current = data;
      setDuration(data.duration);
      setEnd(data.duration);
      setDimensions(
        data.numberOfChannels +
          " channels · " +
          data.sampleRate.toLocaleString() +
          " Hz",
      );
      setReady(true);
    } catch (err) {
      if (!c.signal.aborted)
        setError(
          err instanceof Error && err.message.includes("limit")
            ? err.message
            : "Your browser could not decode this audio. Try a supported WAV, MP3, AAC or Ogg file.",
        );
    } finally {
      if (ctx) await ctx.close();
      if (!c.signal.aborted) setBusy("");
    }
  }
  function seek(n: number) {
    if (!Number.isFinite(n)) return;
    const t = Math.max(0, Math.min(n, duration));
    if (player.current) {
      player.current.pause();
      player.current.currentTime = t;
    }
    setPosition(t);
  }
  async function capture() {
    const el = player.current as HTMLVideoElement | null;
    if (!el || !ready || el.seeking) return;
    el.pause();
    const captured = el.currentTime;
    const canvas = document.createElement("canvas");
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    const signal = controller.current?.signal;
    try {
      if (canvas.width * canvas.height > 48_000_000)
        throw new Error("Frames above 48 megapixels exceed the export limit.");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is unavailable.");
      ctx.drawImage(el, 0, 0);
      const blob = await new Promise<Blob | null>((r) =>
        canvas.toBlob(r, "image/png"),
      );
      if (!blob) throw new Error("Frame encoding failed.");
      if (!signal?.aborted)
        setFrame({ url: URL.createObjectURL(blob), blob, time: captured });
    } catch (err) {
      if (!signal?.aborted) setError((err as Error).message);
    } finally {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
  async function save() {
    if (!file) return;
    const name = file.name.replace(/\.[^.]*$/, "");
    if (video) {
      if (frame)
        downloadImage(
          frame.blob,
          name + "-frame-" + frame.time.toFixed(2) + "s.png",
        );
      return;
    }
    if (!audio.current || end <= start) return;
    const c = controller.current;
    if (!c) return;
    setError("");
    setBusy("Encoding WAV…");
    try {
      const blob = await wav(audio.current, start, end, setBusy, c.signal);
      if (!c.signal.aborted) downloadImage(blob, name + "-trimmed.wav");
    } catch (err) {
      if (!c.signal.aborted) setError((err as Error).message);
    } finally {
      if (!c.signal.aborted) setBusy("");
    }
  }
  function mediaError() {
    setError(
      "This browser cannot play the file. Try another codec or container.",
    );
    if (video) {
      setReady(false);
      setBusy("");
    }
  }
  return (
    <section
      className="ie me"
      aria-label={video ? "Video frame capture" : "Audio trimmer"}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files[0]) void open(e.dataTransfer.files[0]);
      }}
    >
      <header className="ie-head">
        <div className="ie-brand">
          <span className="ie-headicon">
            {video ? <Film size={20} /> : <FileAudio size={20} />}
          </span>
          <strong>{video ? "Video frame capture" : "Audio trimmer"}</strong>
        </div>
        <span className="ie-local">
          <ShieldCheck size={15} />
          On-device
        </span>
      </header>
      <input
        type="file"
        aria-label={video ? "Choose video" : "Choose audio"}
        hidden
        ref={input}
        accept={video ? "video/*" : "audio/*"}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void open(f);
        }}
      />
      {error && (
        <div role="alert" className="ie-errors">
          {error}
        </div>
      )}
      {busy && (
        <div role="status" className="ie-busy">
          <span className="ie-spin" />
          {busy}
        </div>
      )}
      {!file ? (
        <div className="ie-empty">
          {video ? <Film size={35} /> : <FileAudio size={35} />}
          <h2>{video ? "Choose a video frame" : "Trim an audio file"}</h2>
          <p>
            {video
              ? "Open a local video and export a paused frame as PNG."
              : "Preview a selected time range and export it as a WAV file."}
          </p>
          <button
            className="ie-primary"
            type="button"
            onClick={() => input.current?.click()}
          >
            <FolderOpen size={16} />
            Choose {video ? "video" : "audio"}
          </button>
          <small>
            {video ? "Up to 512 MB" : "Up to 48 MB"} · Browser-supported codecs
          </small>
        </div>
      ) : (
        <>
          <div className="ie-filebar">
            <div>
              <strong>{file.name}</strong>
              <small>
                {imageBytes(file.size)}
                {ready ? " · " + dimensions : ""}
              </small>
            </div>
            <button type="button" onClick={() => input.current?.click()}>
              Change file
            </button>
          </div>
          <div className="me-body">
            {url &&
              (video ? (
                <video
                  key={url}
                  ref={(el) => {
                    player.current = el;
                  }}
                  src={url}
                  controls
                  playsInline
                  preload="auto"
                  onLoadedData={(e) => {
                    const v = e.currentTarget;
                    if (!v.videoWidth) {
                      mediaError();
                      return;
                    }
                    setDuration(Number.isFinite(v.duration) ? v.duration : 0);
                    setDimensions(v.videoWidth + " × " + v.videoHeight);
                    setReady(true);
                    setBusy("");
                  }}
                  onDurationChange={(e) => {const n=e.currentTarget.duration;if(Number.isFinite(n))setDuration(n)}}
                  onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
                  onSeeking={() => setReady(false)}
                  onSeeked={() => setReady(true)}
                  onError={mediaError}
                />
              ) : (
                <audio
                  key={url}
                  ref={(el) => {
                    player.current = el;
                  }}
                  src={url}
                  controls
                  preload="metadata"
                  onTimeUpdate={(e) => {
                    if (
                      audition.current &&
                      e.currentTarget.currentTime >= end
                    ) {
                      e.currentTarget.pause();
                      audition.current = false;
                    }
                  }}
                  onError={mediaError}
                />
              ))}
            {ready || duration > 0 ? (
              video ? (
                <>
                  <label>
                    Frame time <output>{time(position)}</output>
                    <input
                      disabled={duration <= 0}
                      aria-label="Frame time"
                      type="range"
                      min="0"
                      max={duration}
                      step=".01"
                      value={position}
                      onChange={(e) => seek(+e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void capture()}
                    disabled={!ready}
                  >
                    Capture current frame
                  </button>
                  {frame && (
                    <div className="me-frame">
                      <img
                        src={frame.url}
                        alt={"Captured frame at " + time(frame.time)}
                      />
                      <button
                        type="button"
                        className="ie-primary"
                        onClick={() => void save()}
                      >
                        <Download size={16} />
                        Download frame · {time(frame.time)}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="me-times">
                    {(
                      [
                        ["Start", start, setStart],
                        ["End", end, setEnd],
                      ] as const
                    ).map(([name, value, set]) => (
                      <label key={name}>
                        {name} (seconds)
                        <input
                          aria-label={name + " time in seconds"}
                          type="number"
                          min="0"
                          max={duration}
                          step=".01"
                          value={+value.toFixed(3)}
                          onChange={(e) =>
                            set(
                              Math.min(
                                duration,
                                Math.max(0, Number(e.target.value)),
                              ),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <div className="me-selected">
                    {end > start
                      ? "Selected " +
                        time(end - start) +
                        " of " +
                        time(duration)
                      : "End time must be after start time."}
                  </div>
                  <div className="ie-actions">
                    <button
                      type="button"
                      disabled={!ready || end <= start}
                      onClick={() => {
                        if (player.current) {
                          player.current.currentTime = start;
                          audition.current = true;
                          void player.current
                            .play()
                            .catch(() =>
                              setError(
                                "Could not play the selection in this browser.",
                              ),
                            );
                        }
                      }}
                    >
                      <Play size={15} />
                      Play selection
                    </button>
                    <button
                      type="button"
                      className="ie-primary"
                      disabled={!ready || !!busy || end <= start}
                      onClick={() => void save()}
                    >
                      <Download size={16} />
                      Download WAV
                    </button>
                  </div>
                </>
              )
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
