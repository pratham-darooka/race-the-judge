interface IconProps {
  className?: string;
}

export function FlameIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2c2.5 3.6-.4 5.2-.4 8.2a3.3 3.3 0 0 0 6.6 0c0-2.6-1.3-4.1-2.7-5.6-.1 1.5-1 2.4-2.3 2.4C14.9 4.8 15.5 2.9 12 2Z" />
    </svg>
  );
}

export function HeartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 21s-7.3-4.7-9.6-8.9C.7 9.3 2.8 6 6.1 6c2.1 0 3.4 1.2 4.4 2.5C11.5 7.2 12.8 6 14.9 6c3.3 0 5.4 3.3 3.7 6.1C16.3 16.3 12 21 12 21Z" />
    </svg>
  );
}

export function HeartBrokenIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 21s-7.3-4.7-9.6-8.9C.7 9.3 2.8 6 6.1 6c2.1 0 3.4 1.2 4.4 2.5l1 1.3 1.1-1.2c.8-1.4 2.3-2.6 4.3-2.6 3.3 0 5.4 3.3 3.7 6.1C16.3 16.3 12 21 12 21Z"
        fill="currentColor"
      />
      <path
        d="M11.2 12.5l2.1-2.4 2.2 2 2-2.2"
        fill="none"
        stroke="#0b0e17"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChipIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2.6 20.9 11 12 19.4 3.1 11 12 2.6Zm0 3.2L7.6 11l4.4 3.9L16.4 11 12 5.8Z" />
    </svg>
  );
}

export function SpeakerOnIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z" fill="currentColor" />
      <path
        d="M15.5 8.5a4.6 4.6 0 0 1 0 7M18 6a8.2 8.2 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SpeakerOffIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z" fill="currentColor" />
      <path
        d="m16 9.5 5.5 5.5m0-5.5L16 15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CrosshairIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function TargetIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
    </svg>
  );
}

export function BoltIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M13.2 2 4.5 13.5h5.6L9.4 22l8.7-11.5h-5.6L13.2 2Z" />
    </svg>
  );
}
