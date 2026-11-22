const AVATAR_PALETTE: [string, string][] = [
  ['#5865f2', '#7c83f5'],
  ['#7c3aed', '#a78bfa'],
  ['#db2777', '#f472b6'],
  ['#0891b2', '#38bdf8'],
  ['#059669', '#34d399'],
  ['#d97706', '#fbbf24'],
  ['#dc2626', '#f87171'],
  ['#7e22ce', '#c084fc'],
  ['#0369a1', '#60a5fa'],
  ['#be185d', '#f9a8d4'],
  ['#065f46', '#6ee7b7'],
  ['#9a3412', '#fb923c'],
];

export function avatarColorFor(str: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function avatarGradient(str: string): string {
  const [a, b] = avatarColorFor(str);
  return `linear-gradient(135deg, ${a}, ${b})`;
}
