interface BrandMarkProps {
  light?: boolean;
}

export function BrandMark({ light = false }: BrandMarkProps) {
  return (
    <span className={`brand ${light ? 'brand-light' : ''}`}>
      <span className="brand-symbol" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeWidth="1.5" />
          <line x1="10" y1="1.75" x2="10" y2="18.25" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </span>
      <span>Meridian Bank</span>
      <span className="brand-dot" aria-hidden="true" />
    </span>
  );
}
