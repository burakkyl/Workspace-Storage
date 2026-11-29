export function BrandMark({ size = 32, light = false }: { size?: number; light?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden
      style={{ borderRadius: size * 0.24 }}
    >
      <rect
        width="64"
        height="64"
        rx="15"
        fill={light ? '#ffffff' : 'url(#brandGrad)'}
      />
      <g stroke={light ? '#4f46e5' : '#ffffff'} strokeWidth="4.5" strokeLinecap="round">
        <line x1="32" y1="24" x2="18" y2="42" />
        <line x1="32" y1="24" x2="46" y2="42" />
        <line x1="18" y1="42" x2="46" y2="42" />
      </g>
      <circle cx="32" cy="24" r="7" fill={light ? '#4f46e5' : '#ffffff'} />
      <circle cx="18" cy="42" r="7" fill={light ? '#4f46e5' : '#ffffff'} />
      <circle cx="46" cy="42" r="7" fill={light ? '#4f46e5' : '#ffffff'} />
      <defs>
        <linearGradient id="brandGrad" x1="0" y1="0" x2="64" y2="64">
          <stop stopColor="#4f46e5" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
    </svg>
  );
}
