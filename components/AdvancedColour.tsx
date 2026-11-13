import type { PhotoGrade } from "../lib/photo-settings";
export default function AdvancedColour({
  grade,
  change,
}: {
  grade: PhotoGrade;
  change: (v: Partial<PhotoGrade>) => void;
}) {
  const curve = grade.curve || [0, 64, 128, 192, 255],
    levels = grade.levels || [0, 255],
    select = grade.selective || {
      source: "#ce5942",
      target: "#4378ac",
      width: 28,
      amount: 0,
      splash: false,
    };
  return (
    <details>
      <summary>Curves, levels and selective colour</summary>
      <svg
        role="img"
        aria-label="Tone curve from shadows to highlights"
        viewBox="0 0 256 96"
        style={{ width: "100%", background: "var(--ie-tint)", borderRadius: 6 }}
      >
        <path
          d="M0 24h256M0 48h256M0 72h256M64 0v96M128 0v96M192 0v96"
          stroke="var(--ie-border)"
          fill="none"
        />
        <polyline
          points={curve
            .map((v, i) => i * 63.75 + "," + (95 - (v / 255) * 94))
            .join(" ")}
          fill="none"
          stroke="var(--ie-accent)"
          strokeWidth="3"
        />
      </svg>
      {[
        "Black point",
        "Lower midtones",
        "Midtones",
        "Upper midtones",
        "White point",
      ].map((n, i) => (
        <label key={n}>
          {n} <output>{curve[i]}</output>
          <input
            type="range"
            min="0"
            max="255"
            value={curve[i]}
            onChange={(e) =>
              change({
                curve: curve.map((v, j) => (i === j ? +e.target.value : v)),
              })
            }
          />
        </label>
      ))}
      <label>
        Input black level
        <input
          type="range"
          min="0"
          max={levels[1] - 1}
          value={levels[0]}
          onChange={(e) => change({ levels: [+e.target.value, levels[1]] })}
        />
      </label>
      <label>
        Input white level
        <input
          type="range"
          min={levels[0] + 1}
          max="255"
          value={levels[1]}
          onChange={(e) => change({ levels: [levels[0], +e.target.value] })}
        />
      </label>
      <label>
        Select colour
        <input
          type="color"
          value={select.source}
          onChange={(e) =>
            change({ selective: { ...select, source: e.target.value } })
          }
        />
      </label>
      <label>
        Replacement colour
        <input
          type="color"
          value={select.target}
          onChange={(e) =>
            change({ selective: { ...select, target: e.target.value } })
          }
        />
      </label>
      <label>
        Hue tolerance
        <input
          type="range"
          min="1"
          max="180"
          value={select.width}
          onChange={(e) =>
            change({ selective: { ...select, width: +e.target.value } })
          }
        />
      </label>
      <label>
        Replacement strength
        <input
          type="range"
          value={select.amount}
          onChange={(e) =>
            change({ selective: { ...select, amount: +e.target.value } })
          }
        />
      </label>
      <button
        aria-pressed={select.splash}
        onClick={() =>
          change({ selective: { ...select, splash: !select.splash } })
        }
      >
        Isolate selected colour
      </button>
    </details>
  );
}
