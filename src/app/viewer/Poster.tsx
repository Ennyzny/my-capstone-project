/** Static stand-in for the 3D scene: same framing, zero JavaScript cost. */
export function Poster() {
  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label="Illustration of a woven reed vase on a wooden base"
      className="h-full w-full"
    >
      <ellipse cx="200" cy="352" rx="120" ry="14" fill="#000" opacity="0.15" />
      <rect x="92" y="330" width="216" height="20" rx="4" fill="#5c4026" />
      <path
        d="M158 70 C150 110 100 160 100 235 C100 300 140 330 200 330 C260 330 300 300 300 235 C300 160 250 110 242 70 Z"
        fill="#c7a161"
      />
      <g stroke="#a98240" strokeWidth="3" opacity="0.7" fill="none">
        <path d="M153 100 C180 108 220 108 247 100" />
        <path d="M130 150 C170 162 230 162 270 150" />
        <path d="M108 200 C160 214 240 214 292 200" />
        <path d="M104 250 C160 266 240 266 296 250" />
        <path d="M118 295 C170 308 230 308 282 295" />
      </g>
      <ellipse cx="200" cy="70" rx="43" ry="9" fill="#2e6b3a" />
    </svg>
  );
}
