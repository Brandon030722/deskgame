export function OarsIcon({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 23L18 10M18 10L22.5 5.5C23.5 4.5 24.5 5.5 23.5 6.5L19 11M18 10L19 11"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23 23L10 10M10 10L5.5 5.5C4.5 4.5 3.5 5.5 4.5 6.5L9 11M10 10L9 11"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LifePreserverIcon({
  size = 20,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="#FFFFFF" strokeWidth="4.2" />
      <circle cx="12" cy="12" r="8.5" stroke="#EF4444" strokeWidth="4.2" strokeDasharray="6.8 6.8" strokeDashoffset="3.4" />
      <circle cx="12" cy="12" r="10.4" stroke="#0C4A6E" strokeWidth="1" />
      <circle cx="12" cy="12" r="6.3" stroke="#0C4A6E" strokeWidth="1" />
    </svg>
  );
}

export function SeagullIcon({ size = 20, active = true }: { size?: number; active?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={active ? 'text-white drop-shadow-[0_2px_6px_rgba(255,255,255,0.85)]' : 'text-sky-200/30'}
    >
      <path
        d="M2 12.5C5.5 7 9.5 7 12 11.5C14.5 7 18.5 7 22 12.5C18.5 10.5 15.2 11 12 14.5C8.8 11 5.5 10.5 2 12.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function SharkFinIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 19C6.5 11.5 12 5 17.5 4C15.8 9.8 16.8 14.5 21 19H3Z"
        fill="#38BDF8"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BoatHookIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 20L15 10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M14.5 10.5C16.5 8.5 19.5 8.5 20 11C20.3 12.6 19 14 17.5 13.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M15 10L17 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function ParasolIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M3 12C4.5 6.8 8 4.5 12 4.5C16 4.5 19.5 6.8 21 12H3Z" fill="#BAE6FD" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 4.5V19.5C12 20.8 13.5 21.5 14.5 20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function MedkitIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="7" width="17" height="13" rx="2.5" fill="#FFFFFF" stroke="#0C4A6E" strokeWidth="1.5" />
      <path d="M9 7V5.5C9 4.7 9.7 4 10.5 4H13.5C14.3 4 15 4.7 15 5.5V7" stroke="#0C4A6E" strokeWidth="1.5" />
      <path d="M12 10.5V16.5M9 13.5H15" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function WaterDropIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3.5C12 3.5 6 10.6 6 14.8C6 18.2 8.7 21 12 21C15.3 21 18 18.2 18 14.8C18 10.6 12 3.5 12 3.5Z"
        fill="#38BDF8"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      />
      <path d="M9.5 15.5C9.7 17 10.8 18 12.2 18.2" stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function RumBottleIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 3H14V6.5L16.5 9.5V19.5C16.5 20.3 15.8 21 15 21H9C8.2 21 7.5 20.3 7.5 19.5V9.5L10 6.5V3Z"
        fill="#F59E0B"
        stroke="#0C4A6E"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="9.5" y="12.5" width="5" height="4.5" rx="0.8" fill="#FFFBEB" />
    </svg>
  );
}
