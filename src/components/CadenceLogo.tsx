export interface CadenceLogoProps {
  size?: number;
  className?: string;
}

export function CadenceLogo({ size = 26, className }: CadenceLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="0.5" y="0.5" width="15" height="15" rx="4" fill="#0f172a" />
      <circle cx="8" cy="8" r="5" stroke="#312e81" strokeWidth="2" />
      <path
        d="M8 3a5 5 0 1 1-4.33 7.5"
        stroke="#6366F1"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="8" cy="8" r="1.75" fill="#10B981" />
    </svg>
  );
}
