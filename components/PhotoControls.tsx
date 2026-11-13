"use client";
import AdvancedColour from "./AdvancedColour";
import { controls, looks, type PhotoGrade } from "../lib/photo-settings";
export default function PhotoControls({
  grade = {},
  change,
  start,
}: {
  grade?: PhotoGrade;
  change: (grade: PhotoGrade) => void;
  start: string;
}) {
  const set = (v: Partial<PhotoGrade>) => change({ ...grade, ...v });
  return (
    <details
      className="photo-controls"
      open={
        start === "image-color-grading" ||
        start === "photo-effects" ||
        undefined
      }
    >
      <summary>Colour, effects and transforms</summary>
      <label>
        Filter
        <select
          value={grade.look || "Original"}
          onChange={(e) => set({ look: e.target.value as PhotoGrade["look"] })}
        >
          {looks.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {grade.look && grade.look !== "Original" && (
        <label>
          Filter intensity{" "}
          <input
            type="range"
            value={grade.strength ?? 100}
            onChange={(e) => set({ strength: +e.target.value })}
          />
        </label>
      )}
      <div className="creative-tools">
        <button
          aria-pressed={!!grade.flipX}
          onClick={() => set({ flipX: !grade.flipX })}
        >
          Flip horizontal
        </button>
        <button
          aria-pressed={!!grade.flipY}
          onClick={() => set({ flipY: !grade.flipY })}
        >
          Flip vertical
        </button>
      </div>
      <label>
        Straighten <output>{grade.straighten ?? 0}°</output>
        <input
          type="range"
          min="-30"
          max="30"
          step=".25"
          value={grade.straighten ?? 0}
          onChange={(e) => set({ straighten: +e.target.value })}
        />
      </label>
      {controls.map(([key, name, min, max, step]) => (
        <label key={key}>
          {name}
          <output>{grade[key] ?? 0}</output>
          <input
            type="range"
            aria-label={name}
            min={min}
            max={max}
            step={step}
            value={grade[key] ?? 0}
            onChange={(e) => set({ [key]: +e.target.value })}
          />
        </label>
      ))}
      <AdvancedColour grade={grade} change={set} />
      <button onClick={() => change({})}>Reset colour and effects</button>
    </details>
  );
}
