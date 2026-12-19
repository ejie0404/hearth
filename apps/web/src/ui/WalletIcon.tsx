import type { WalletKind } from "../solana/walletClient.js";

export function WalletIcon({
  kind,
  size = 20,
}: {
  kind: Exclude<WalletKind, "demo">;
  size?: number;
}) {
  if (kind === "phantom") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0, borderRadius: 6 }}
      >
        <rect width="24" height="24" rx="6" fill="#AB9FF2" />
        <path
          d="M19.2 12.1c-.2 3.8-3.4 6.6-7.6 6.6H7.2c-1.4 0-2.4-1.2-2.2-2.6.5-4.3 3.7-9.6 8.8-9.6 3.2 0 5.6 2.2 5.4 5.6Z"
          fill="#FFFFFF"
        />
        <circle cx="11.4" cy="11.4" r="1.25" fill="#2C234D" />
        <circle cx="15.1" cy="11.4" r="1.25" fill="#2C234D" />
      </svg>
    );
  }

  if (kind === "solflare") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0, borderRadius: 6 }}
      >
        <defs>
          <linearGradient id="solflare-g" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFB82E" />
            <stop offset="100%" stopColor="#FC5C1E" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="6" fill="url(#solflare-g)" />
        <path
          d="M12.2 4.8c2.9 2.2 4.6 4.7 4.6 7.4 0 3.1-2.2 5.9-5.3 6.8 1.4-1.6 1.8-3.2 1.1-4.8-.6-1.4-2.1-2.2-3.7-2.9 1.3-1.7 2.4-3.7 3.3-6.5Z"
          fill="#FFF7E6"
        />
        <path
          d="M9.7 13.5c-1.5 1-2.3 2.3-2.3 3.8 0 .7.2 1.3.5 1.8 1.9-.6 3.2-1.8 3.5-3.4.2-1-.6-1.8-1.7-2.2Z"
          fill="#FFE08A"
        />
      </svg>
    );
  }

  if (kind === "backpack") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0, borderRadius: 6 }}
      >
        <rect width="24" height="24" rx="6" fill="#E33E3F" />
        <path
          d="M9.5 6.8a2.5 2.5 0 0 1 5 0v.8h-5v-.8Z"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />
        <rect x="6.5" y="7.8" width="11" height="10.8" rx="3.4" fill="#FFFFFF" />
        <circle cx="12" cy="11.6" r="1.7" fill="#E33E3F" />
        <rect x="8.6" y="14.7" width="6.8" height="2.2" rx="1.1" fill="#E33E3F" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, borderRadius: 6 }}
    >
      <defs>
        <linearGradient id="solana-g" x1="4" y1="5" x2="20" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9945FF" />
          <stop offset="100%" stopColor="#14F195" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill="#1C1E2A" />
      <path d="M6.8 8.2h10.8l-1.6 1.9H5.2l1.6-1.9Z" fill="url(#solana-g)" />
      <path d="M5.2 11.9h10.8l1.6 1.9H6.8l-1.6-1.9Z" fill="url(#solana-g)" />
      <path d="M6.8 15.6h10.8l-1.6 1.9H5.2l1.6-1.9Z" fill="url(#solana-g)" />
    </svg>
  );
}
