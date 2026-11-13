export default function Loading() {
  return (
    <section
      className="bound inner"
      aria-busy="true"
      aria-label="Loading workspace"
    >
      <p role="status" className="workspace-loading">
        Opening workspace…
      </p>
    </section>
  );
}
