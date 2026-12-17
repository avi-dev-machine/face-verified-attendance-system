import { useTheme } from '../context/ThemeContext';

export default function BrandLogo({ className = 'h-9 w-auto' }) {
  const { isDark } = useTheme();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 64"
      fill="none"
      role="img"
      aria-label="Inner Eye Consultancy Services"
      className={className}
    >
      <rect
        x="4"
        y="8"
        width="48"
        height="48"
        rx="10"
        fill={isDark ? '#141417' : '#09090B'}
        stroke={isDark ? 'rgba(255,255,255,0.14)' : 'none'}
        strokeWidth={isDark ? '1' : '0'}
      />

      <path
        d="M12.5 32C16.8 24.4 22.4 21 28 21C33.6 21 39.2 24.4 43.5 32C39.2 39.6 33.6 43 28 43C22.4 43 16.8 39.6 12.5 32Z"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="28" cy="32" r="5.2" stroke="#94A3B8" strokeWidth="1.1" />
      <circle cx="28" cy="32" r="2.2" fill="#FFFFFF" />

      <text
        x="68"
        y="32"
        fill={isDark ? '#FFFFFF' : '#09090B'}
        fontFamily="Instrument Sans, Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="21"
        fontWeight="600"
        letterSpacing="0.12em"
      >
        INNER
        <tspan fill={isDark ? '#94A3B8' : '#64748B'} fontWeight="300">
          {' '}
          EYE
        </tspan>
      </text>

      <line
        x1="69"
        y1="39"
        x2="294"
        y2="39"
        stroke={isDark ? '#27272A' : '#CBD5E1'}
        strokeWidth="0.75"
      />
      <text
        x="69"
        y="50"
        fill={isDark ? '#94A3B8' : '#64748B'}
        fontFamily="Instrument Sans, Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="8"
        fontWeight="500"
        letterSpacing="0.26em"
      >
        CONSULTANCY SERVICES
      </text>
    </svg>
  );
}
