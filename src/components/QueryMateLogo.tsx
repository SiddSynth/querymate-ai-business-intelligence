export function QueryMateLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        fill="#182137"
        stroke="rgba(241, 244, 251, 0.16)"
        strokeWidth="1.2"
      />
      {/* Branching discovery paths */}
      <path
        d="M11 18H17.5C19.5 18 20.5 11.5 24.5 11.5"
        stroke="#537CFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M17.5 18C19.5 18 20.5 24.5 24.5 24.5"
        stroke="#C8F65D"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Root question node */}
      <circle cx="9.5" cy="18" r="3.2" fill="#F1F4FB" />
      {/* Secondary discovery nodes */}
      <circle cx="25.5" cy="11.5" r="3" fill="#537CFF" />
      <circle cx="25.5" cy="24.5" r="3.2" fill="#C8F65D" />
    </svg>
  );
}
