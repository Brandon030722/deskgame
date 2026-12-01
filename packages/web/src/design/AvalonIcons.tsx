export function HolyGrailIcon({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="grailGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <path
        d="M10 6H26L24.5 14.5C24 18.2 21.5 21 18 21C14.5 21 12 18.2 11.5 14.5L10 6Z"
        fill="url(#grailGold)"
        stroke="#FEF3C7"
        strokeWidth="1.4"
      />
      <path d="M10 8H7C5.8 8 5 9 5 10.5C5 12.5 7 14 9.5 14" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M26 8H29C30.2 8 31 9 31 10.5C31 12.5 29 14 26.5 14" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="16" y="21" width="4" height="6" fill="url(#grailGold)" />
      <path d="M11 30H25L23 27H13L11 30Z" fill="url(#grailGold)" stroke="#FEF3C7" strokeWidth="1.2" />
      <circle cx="18" cy="13" r="2.2" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="0.9" />
    </svg>
  );
}

export function BrokenChaliceIcon({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M9 6H27L25 16L20 14L18 20L15 15L11 16L9 6Z"
        fill="#9F1239"
        stroke="#FDA4AF"
        strokeWidth="1.4"
      />
      <path d="M16 21H20V27H16V21Z" fill="#881337" />
      <path d="M11 30H25L23 27H13L11 30Z" fill="#881337" stroke="#FDA4AF" strokeWidth="1.2" />
      <path d="M14 9L22 18M22 9L14 18" stroke="#FEF08A" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function ExcaliburSwordIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M16 3L19 7V19H13V7L16 3Z" fill="#E0F2FE" stroke="#FBBF24" strokeWidth="1.2" />
      <path d="M16 5V18" stroke="#60A5FA" strokeWidth="1.1" />
      <path d="M8 19H24L22 22H10L8 19Z" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1" />
      <rect x="14.5" y="22" width="3" height="5" fill="#1E3A8A" stroke="#FBBF24" strokeWidth="0.8" />
      <circle cx="16" cy="28" r="2.2" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="0.9" />
    </svg>
  );
}

export function LadyOfLakeIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <ellipse cx="16" cy="16" rx="10" ry="12" fill="#0EA5E9" fillOpacity="0.22" stroke="#BAE6FD" strokeWidth="1.8" />
      <path
        d="M16 7C19.5 11.5 21 14 21 17C21 19.8 18.8 22 16 22C13.2 22 11 19.8 11 17C11 14 12.5 11.5 16 7Z"
        fill="#38BDF8"
        stroke="#E0F2FE"
        strokeWidth="1.3"
      />
      <circle cx="16" cy="17" r="2" fill="#FEF08A" />
    </svg>
  );
}

export function WaxVoteSealIcon({
  variant,
  size = 24,
  className = '',
}: {
  variant: 'approve' | 'reject';
  size?: number;
  className?: string;
}) {
  const isApprove = variant === 'approve';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle
        cx="16"
        cy="16"
        r="13"
        fill={isApprove ? '#F8FAFC' : '#1E293B'}
        stroke={isApprove ? '#38BDF8' : '#F43F5E'}
        strokeWidth="2.2"
      />
      <circle
        cx="16"
        cy="16"
        r="9.5"
        fill="none"
        stroke={isApprove ? '#0284C7' : '#FB7185'}
        strokeDasharray="2 2"
        strokeWidth="1"
      />
      {isApprove ? (
        <path d="M10.5 16.5L14.2 20L21.5 12" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M11.5 11.5L20.5 20.5M20.5 11.5L11.5 20.5" stroke="#FB7185" strokeWidth="2.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function AssassinDaggerIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M25 5L19 16L15 12L25 5Z" fill="#E2E8F0" stroke="#F43F5E" strokeWidth="1.2" />
      <path d="M12 11L20 19L18 21L10 13L12 11Z" fill="#F59E0B" />
      <path d="M14 17L9 22L10 25L15 18" fill="#881337" stroke="#FDA4AF" strokeWidth="1" />
      <circle cx="8" cy="24" r="2" fill="#F43F5E" />
    </svg>
  );
}

export function MerlinEyeIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M3 16C6.5 10 11 7 16 7C21 7 25.5 10 29 16C25.5 22 21 25 16 25C11 25 6.5 22 3 16Z"
        fill="#1E3A8A"
        stroke="#FBBF24"
        strokeWidth="1.8"
      />
      <circle cx="16" cy="16" r="5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
      <circle cx="16" cy="16" r="2" fill="#FEF08A" />
    </svg>
  );
}
