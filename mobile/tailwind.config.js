/** @type {import('tailwindcss').Config} */
// Brand tokens mirror constants/theme.ts — keep the two in sync (frontend.md).
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: '#FAFAFA',
        foreground: '#111111',
        accent: '#C8F135',
        accentDark: '#8FB020',
        muted: '#888888',
        card: '#FFFFFF',
        border: '#E5E5E5',
        danger: '#FF4D4D',
      },
      fontFamily: {
        heading: ['SpaceGrotesk-Bold'],
        body: ['Inter-Regular'],
        mono: ['JetBrainsMono-Regular'],
      },
    },
  },
  plugins: [],
};
