interface BookmarkCheckIconProps {
  className?: string;
}

export function BookmarkCheckIcon({
  className = 'h-9 w-9',
}: BookmarkCheckIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#0F1E36" />
      <polygon points="23,11 41,11 43,17 21,17" fill="#8C1515" />
      <polygon points="18,16 46,16 46,53 32,44.5 18,53" fill="#F8F7F4" />
      <polygon points="23,11 41,11 39.5,20.5 24.5,20.5" fill="#B91C1C" />
      <path
        d="M24.5 33 L29.5 38 L39.5 28"
        stroke="#0F1E36"
        strokeWidth="4.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
