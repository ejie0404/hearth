export function SeasonIcon({ season, size = 16 }: { season: number; size?: number }) {
  if (season === 0) {
    // Spring blossom
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="4.2" r="2.6" fill="#f7a1c4" stroke="#6a2c44" strokeWidth="1" />
        <circle cx="11.6" cy="7.2" r="2.6" fill="#f7a1c4" stroke="#6a2c44" strokeWidth="1" />
        <circle cx="10.2" cy="11.4" r="2.6" fill="#f7a1c4" stroke="#6a2c44" strokeWidth="1" />
        <circle cx="5.8" cy="11.4" r="2.6" fill="#f7a1c4" stroke="#6a2c44" strokeWidth="1" />
        <circle cx="4.4" cy="7.2" r="2.6" fill="#f7a1c4" stroke="#6a2c44" strokeWidth="1" />
        <circle cx="8" cy="8.2" r="2" fill="#ffe169" />
      </svg>
    );
  }
  if (season === 1) {
    // Summer sun
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="3.8" fill="#ffd24c" stroke="#8a4b12" strokeWidth="1.2" />
        <path
          d="M8 1.4v2M8 12.6v2M1.4 8h2M12.6 8h2M3.3 3.3l1.4 1.4M11.3 11.3l1.4 1.4M12.7 3.3l-1.4 1.4M4.7 11.3l-1.4 1.4"
          stroke="#d97a16"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (season === 2) {
    // Autumn maple leaf
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 1.8L9.8 5.2L13.4 4.8L11.2 8.2L13.2 10.6L9.4 10.8L8.6 13.8H7.4L6.6 10.8L2.8 10.6L4.8 8.2L2.6 4.8L6.2 5.2L8 1.8Z"
          fill="#e26d2d"
          stroke="#6b280c"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  // Winter snowflake
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1.8v12.4M1.8 8h12.4M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8"
        stroke="#7bc9f6"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="8" cy="8" r="2" fill="#e6f7ff" stroke="#3c7ca8" strokeWidth="1" />
    </svg>
  );
}

export function WeatherIcon({
  weather,
  isNight,
  size = 16,
}: {
  weather: string;
  isNight: boolean;
  size?: number;
}) {
  const lower = weather.toLowerCase();
  if (lower.includes("rain")) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M4.5 9.8h7.2a2.5 2.5 0 0 0 .3-4.97A3.6 3.6 0 0 0 5 5.2a2.4 2.4 0 0 0-.5 4.6Z"
          fill="#9ab5cc"
          stroke="#39526b"
          strokeWidth="1.1"
        />
        <path d="M5.5 11.6l-.8 2.2M8.4 11.6l-.8 2.2M11.2 11.6l-.8 2.2" stroke="#4ba3e3" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (lower.includes("snow")) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M4.5 9.5h7.2a2.5 2.5 0 0 0 .3-4.97A3.6 3.6 0 0 0 5 4.9a2.4 2.4 0 0 0-.5 4.6Z"
          fill="#dcebf7"
          stroke="#5c7d99"
          strokeWidth="1.1"
        />
        <circle cx="5.4" cy="12.6" r="1" fill="#8fd6ff" />
        <circle cx="8.4" cy="13.4" r="1" fill="#8fd6ff" />
        <circle cx="11.2" cy="12.4" r="1" fill="#8fd6ff" />
      </svg>
    );
  }
  if (isNight) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M11.8 10.6A5.2 5.2 0 0 1 6.2 3.1a5.4 5.4 0 1 0 7.1 7.1c-.5.2-1 .4-1.5.4Z"
          fill="#ffe484"
          stroke="#7d5816"
          strokeWidth="1.1"
        />
      </svg>
    );
  }
  return <SeasonIcon season={1} size={size} />;
}

export function CoinIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="8" cy="8" r="6.4" fill="#f7c948" stroke="#7c470b" strokeWidth="1.3" />
      <circle cx="8" cy="8" r="4.2" fill="#ffe17d" stroke="#c88116" strokeWidth="0.9" />
      <text x="8" y="10.8" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#7c470b" fontFamily="sans-serif">
        G
      </text>
    </svg>
  );
}

export function HearthLeafIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M13.2 2.8C8 2.8 3.6 5.6 3.2 12.2c2.8.4 6.6-.4 8.6-3.2 1.2-1.7 1.6-4 1.4-6.2Z"
        fill="#53c96e"
        stroke="#1b5e2e"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M3.6 12.4L9.8 6.4" stroke="#1b5e2e" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function JournalIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3" y="2" width="10" height="12" rx="1.6" fill="#f5dca8" stroke="#5a2e12" strokeWidth="1.3" />
      <path d="M5.5 5.4h5M5.5 8h5M5.5 10.6h3.2" stroke="#7b4822" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function MapIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2 3.8l4-1.3 4 1.3 4-1.3v9.7l-4 1.3-4-1.3-4 1.3V3.8Z"
        fill="#e7d6a5"
        stroke="#5a2e12"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M6 2.6v9.6M10 3.8v9.6" stroke="#8a5a2b" strokeWidth="1.1" />
      <circle cx="8" cy="7.6" r="1.4" fill="#d9453a" />
    </svg>
  );
}

export function FriendsIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 13.4s-5-3.2-5-6.9A3 3 0 0 1 8 4.4a3 3 0 0 1 5 2.1c0 3.7-5 6.9-5 6.9Z"
        fill="#e64b65"
        stroke="#6e1928"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LivestockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3.2" y="4.8" width="9.6" height="7.4" rx="2.6" fill="#fff7ea" stroke="#5a2e12" strokeWidth="1.2" />
      <path d="M2.4 5.4l1.8.8M13.6 5.4l-1.8.8" stroke="#5a2e12" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="4.6" y="8.6" width="6.8" height="3.2" rx="1.4" fill="#f3b0b8" stroke="#5a2e12" strokeWidth="1" />
      <circle cx="6.2" cy="7" r="0.9" fill="#3a2010" />
      <circle cx="9.8" cy="7" r="0.9" fill="#3a2010" />
    </svg>
  );
}

export function MarketIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.2 6.2l1.2-3.4h9.2l1.2 3.4H2.2Z" fill="#d94f3d" stroke="#5a2e12" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="3.2" y="6.2" width="9.6" height="7" fill="#f7e2b4" stroke="#5a2e12" strokeWidth="1.2" />
      <rect x="6.5" y="8.8" width="3" height="4.4" fill="#8b4f24" />
    </svg>
  );
}

export function RentalsIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="5.6" cy="7.2" r="3" fill="#f5c542" stroke="#6c3e0c" strokeWidth="1.2" />
      <path d="M8.4 7.2h5.4v2M11.6 7.2v1.6" stroke="#6c3e0c" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HorseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.2 13V7.6L6.6 3.4l2.4 1 3.2 2.4-.8 2.4-2.2-.4V13H4.2Z"
        fill="#b86b35"
        stroke="#4f260d"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="8.6" cy="6.2" r="0.8" fill="#2d1408" />
    </svg>
  );
}

export function BagIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M7 5.5a3 3 0 0 1 6 0" stroke="#4d260e" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="3.5" y="6" width="13" height="11" rx="2.8" fill="#a85e2a" stroke="#4d260e" strokeWidth="1.5" />
      <path d="M3.5 9.5h13" stroke="#4d260e" strokeWidth="1.3" />
      <rect x="8.6" y="8.4" width="2.8" height="3" rx="0.8" fill="#f5c542" stroke="#4d260e" strokeWidth="1.1" />
    </svg>
  );
}

export function MusicIcon({ muted, size = 16 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6.4 11.4V4.2l6-1.2v7.2"
        stroke={muted ? "#8b725e" : "#5a2e12"}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="4.8" cy="11.6" r="1.8" fill={muted ? "#b8a391" : "#e28b2c"} stroke="#5a2e12" strokeWidth="1.1" />
      <circle cx="10.8" cy="10.4" r="1.8" fill={muted ? "#b8a391" : "#e28b2c"} stroke="#5a2e12" strokeWidth="1.1" />
      {muted && <path d="M2.6 2.6l10.8 10.8" stroke="#c93a32" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
}

export function SettingsIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="2.4" fill="#f7e2b4" stroke="#5a2e12" strokeWidth="1.3" />
      <path
        d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M3.9 3.9l1.1 1.1M11 11l1.1 1.1M12.1 3.9L11 5M5 11l-1.1 1.1"
        stroke="#5a2e12"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WaterDropIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 2.2C5.2 6 3.8 8.3 3.8 10.4a4.2 4.2 0 1 0 8.4 0C12.2 8.3 10.8 6 8 2.2Z"
        fill="#4fb8f5"
        stroke="#1b4d78"
        strokeWidth="1.2"
      />
      <path d="M6.4 10.4c0 1 .6 1.8 1.4 2" stroke="#dff5ff" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}
