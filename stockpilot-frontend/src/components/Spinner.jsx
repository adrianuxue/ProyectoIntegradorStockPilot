export function Spinner({ size = 28 }) {
  return (
    <span className="spinner" style={{ width: size, height: size }} aria-label="Loading">
      <svg viewBox="0 0 50 50" width="100%" height="100%">
        <circle
          cx="25"
          cy="25"
          r="20"
          fill="none"
          strokeWidth="5"
          stroke="currentColor"
          opacity="0.18"
        />
        <circle
          cx="25"
          cy="25"
          r="20"
          fill="none"
          strokeWidth="5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeDasharray="70 156"
        />
      </svg>
    </span>
  )
}
