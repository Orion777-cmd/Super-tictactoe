// X and O drawn as SVG strokes that animate in, as if plotted on a vector
// display.
const Glyph: React.FC<{ mark: "X" | "O"; className?: string }> = ({
  mark,
  className = "",
}) => (
  <svg
    viewBox="0 0 100 100"
    className={`glyph glyph-${mark} ${className}`}
    aria-label={mark}
    role="img"
  >
    {mark === "X" ? (
      <>
        <line x1="22" y1="22" x2="78" y2="78" pathLength={1} />
        <line x1="78" y1="22" x2="22" y2="78" pathLength={1} />
      </>
    ) : (
      <circle cx="50" cy="50" r="29" pathLength={1} />
    )}
  </svg>
);

export default Glyph;
