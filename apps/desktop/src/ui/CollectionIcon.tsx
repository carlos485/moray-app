export function CollectionIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      className="shrink-0"
    >
      <rect x="2" y="3" width="12" height="10" rx="2" />
      <path d="M2 6h12" />
    </svg>
  );
}
