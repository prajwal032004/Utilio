"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Clipboard,
  Download,
  RotateCcw,
} from "lucide-react";
import { runUtility, specBySlug } from "../lib/catalog";
import "./utility.css";

interface Result {
  output?: string;
  error?: string;
}
export default function Utility({ slug }: { slug: string }) {
  const spec = specBySlug(slug);
  if (!spec) return <p>This utility could not be loaded.</p>;
  return <Workspace key={slug} slug={slug} />;
}

function Workspace({ slug }: { slug: string }) {
  const spec = specBySlug(slug)!;
  const initial = spec.fields.map((f) => f.initial);
  const [values, setValues] = useState(initial);
  const [asyncResult, setAsyncResult] = useState<Result>({});
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const large = values.some((v) => v.length > 6000);
  const empty = values.some(
    (v, i) => !v && spec.fields[i].kind !== "multiline",
  );
  useEffect(() => {
    if (!large || empty) return;
    let worker: Worker | undefined;
    const id = setTimeout(() => {
      try {
        worker = new Worker(
          new URL("../workers/utility.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker.onmessage = (event: MessageEvent<Result>) =>
          setAsyncResult(event.data);
        worker.onerror = () =>
          setAsyncResult({
            error:
              "The background worker could not start. Refresh the page or try a smaller input.",
          });
        worker.postMessage({ slug, values });
      } catch {
        setAsyncResult({
          error: "Your browser could not start a background worker.",
        });
      }
    }, 100);
    return () => {
      clearTimeout(id);
      worker?.terminate();
    };
  }, [slug, values, large, empty]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function update(next: string[]) {
    setValues(next);
    setAsyncResult({});
    setFeedback("");
    setCopied(false);
  }
  let result: Result = {};
  if (!empty) {
    if (large) result = asyncResult;
    else
      try {
        result = { output: runUtility(slug, values) };
      } catch (cause) {
        result = {
          error: cause instanceof Error ? cause.message : "Check your input.",
        };
      }
  }
  const valid = typeof result.output === "string";
  const output = valid
    ? result.output + (spec.outputUnit ? " " + spec.outputUnit : "")
    : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setFeedback("Copied.");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setCopied(false);
        setFeedback("");
      }, 1800);
    } catch {
      setFeedback("Select the result to copy it manually.");
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([output], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = slug + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const changed = values.some((v, i) => v !== initial[i]);
  return (
    <section className="util-workspace" aria-label="Interactive tool">
      <div className="util-inputs">
        <div className="util-heading">
          <h2>Input</h2>
          <button
            type="button"
            className="util-quiet"
            disabled={!changed}
            onClick={() => update(initial)}
          >
            <RotateCcw size={15} />
            Restore example
          </button>
        </div>
        {spec.fields.map((f, i) => (
          <div className="util-field" key={f.label}>
            <label htmlFor={"utility-input-" + i}>{f.label}</label>
            {f.kind === "multiline" ? (
              <textarea
                id={"utility-input-" + i}
                value={values[i]}
                spellCheck={false}
                maxLength={250000}
                rows={6}
                onChange={(event) =>
                  update(
                    values.map((v, j) => (j === i ? event.target.value : v)),
                  )
                }
              />
            ) : (
              <input
                id={"utility-input-" + i}
                type="text"
                inputMode={f.kind === "number" ? "decimal" : "text"}
                autoComplete="off"
                spellCheck={false}
                value={values[i]}
                maxLength={250000}
                onChange={(event) =>
                  update(
                    values.map((v, j) => (j === i ? event.target.value : v)),
                  )
                }
              />
            )}
          </div>
        ))}
      </div>
      <div className="util-output">
        <div className="util-heading">
          <h2>Result</h2>
          {spec.inverse && (
            <a className="util-quiet" href={"/tools/" + spec.inverse + "/"}>
              <ArrowLeftRight size={16} />
              Reverse units
            </a>
          )}
        </div>
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="util-resultbox"
        >
          {valid ? (
            <pre
              className={spec.outputUnit ? "util-scalar" : ""}
              tabIndex={0}
              aria-label="Calculated result"
            >
              {result.output}
              {spec.outputUnit && <small> {spec.outputUnit}</small>}
            </pre>
          ) : (
            <p className={result.error ? "util-error" : ""}>
              {result.error ||
                (empty ? "Enter a value to see your result." : "Processing…")}
            </p>
          )}
        </div>
        {spec.precision && (
          <small className="util-precision">{spec.precision}</small>
        )}
        <div className="util-actions">
          <button type="button" disabled={!valid} onClick={copy}>
            {copied ? <Check size={16} /> : <Clipboard size={16} />}{" "}
            {copied ? "Copied" : "Copy result"}
          </button>
          <button type="button" disabled={!valid} onClick={download}>
            <Download size={16} />
            Save text
          </button>
          <span role="status" className="util-feedback">
            {feedback}
          </span>
        </div>
      </div>
    </section>
  );
}
