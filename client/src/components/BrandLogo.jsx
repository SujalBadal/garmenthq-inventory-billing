export default function BrandLogo({ className = "brand-mark" }) {
  return (
    <div className={className} aria-label="GarmentHQ">
      <span className="brand-icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" role="presentation" focusable="false">
          <path d="M16 7.2a2.55 2.55 0 0 0-2.55 2.55c0 .85.42 1.64 1.12 2.12l1.43.97v2.1L5.2 22.05c-.74.54-.36 1.72.56 1.72h20.48c.92 0 1.3-1.18.56-1.72L16 14.94" />
          <path d="M16 14.94 5.2 22.05M16 14.94l10.8 7.11" />
        </svg>
      </span>
      <span className="brand-wordmark">Garment<span className="brand-light">HQ</span></span>
    </div>
  );
}
