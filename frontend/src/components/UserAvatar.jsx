import { useState, useEffect } from 'react';

/**
 * Shared avatar component used in Navbar, Sidebar, and anywhere a small
 * user avatar is displayed.
 *
 * Props:
 *   photoUrl  – the profile_photo_url from AuthContext (null/undefined → initials)
 *   name      – user's display name (used to derive initials)
 *   size      – diameter in px (default 34)
 *   border    – optional CSS border string for the <img> variant
 *   lightBg   – true when rendered on a dark background (sidebar); uses a lighter fallback ring
 */
export default function UserAvatar({ photoUrl, name, size = 34, border, lightBg = false }) {
  const [broken, setBroken] = useState(false);

  // Reset the broken flag whenever the URL is updated (e.g. after a fresh upload).
  useEffect(() => {
    setBroken(false);
  }, [photoUrl]);

  const initials = name
    ? name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const base = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };

  if (photoUrl && !broken) {
    return (
      <img
        src={photoUrl}
        alt={name ?? 'avatar'}
        style={{
          ...base,
          objectFit: 'cover',
          border: border ?? '2px solid #e5e7eb',
        }}
        onError={() => setBroken(true)}
      />
    );
  }

  const fontSize = size <= 28 ? 10 : size <= 36 ? 12 : size <= 50 ? 16 : 22;

  return (
    <div
      style={{
        ...base,
        background: lightBg
          ? 'rgba(255,255,255,0.2)'
          : 'linear-gradient(135deg, #1e3a5f, #2d6a9f)',
        color: '#fff',
        fontSize,
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {initials}
    </div>
  );
}
