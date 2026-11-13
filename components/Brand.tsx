export function Mark() {
  return (
    <svg
      width="33"
      height="34"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 8.5 12.5 4v19.5l7.5 4.3 7.5-4.3V12l8.5-4.7v21L20 37.4 4 28.3Z"
        fill="#7853ef"
      />
      <path d="m16 6.8 8.2-4.5v18L16 25Z" fill="#aa91ff" />
    </svg>
  );
}
export default function Brand() {
  return (
    <a href="/" className="brand" aria-label="UTLIO home">
      <Mark />
      UTLIO
    </a>
  );
}
