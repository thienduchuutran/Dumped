// Brand tokens. Mirrored in tailwind.config.js — keep the two in sync.
// See docs/agents/frontend.md (the microcopy bible lives there too).

export const colors = {
  background: '#FAFAFA',
  foreground: '#111111',
  accent: '#C8F135', // electric lime — primary CTA color
  accentDark: '#8FB020',
  muted: '#888888',
  card: '#FFFFFF',
  border: '#E5E5E5',
  danger: '#FF4D4D',
};

export const typography = {
  heading: 'SpaceGrotesk-Bold',
  body: 'Inter-Regular',
  mono: 'JetBrainsMono-Regular',
};

// Reaction emojis, in display order. Must match the DB CHECK constraint.
export const REACTIONS = ['💀', '🤯', '👀', '🔥', '😭'] as const;

export const CATEGORIES = [
  'furniture',
  'electronics',
  'textbooks',
  'clothing',
  'dorm',
  'other',
] as const;

export const CONDITIONS = ['new', 'like_new', 'good', 'fair', 'rough'] as const;
