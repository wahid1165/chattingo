/**
 * Chattingo Warm Studio Palette (Dark default + Light Warm Paper synced with web)
 */
export const DARK_COLORS = {
  mode: 'dark',
  bgDeep: '#12110f',
  bgBase: '#161513',
  bgCard: '#1c1a18',
  bgRaised: '#262421',
  hairline: 'rgba(239, 233, 222, 0.1)',
  hairlineStrong: 'rgba(239, 233, 222, 0.18)',
  inkPrimary: '#efe9de',
  inkSecondary: '#aaa398',
  inkMuted: '#8a847a',
  accent: '#e87b35',
  accentInk: '#12110f',
  accentSoft: 'rgba(232, 123, 53, 0.16)',
  positive: '#4cc38a',
  positiveSoft: 'rgba(76, 195, 138, 0.16)',
  amber: '#d4a359',
  negative: '#e5484d',
  negativeSoft: 'rgba(229, 72, 77, 0.16)',
  scrim: 'rgba(10, 9, 8, 0.72)',
};

export const LIGHT_COLORS = {
  mode: 'light',
  bgDeep: '#efe9df',
  bgBase: '#f7f4ee',
  bgCard: '#fdfbf7',
  bgRaised: '#ebe4d8',
  hairline: 'rgba(31, 27, 22, 0.1)',
  hairlineStrong: 'rgba(31, 27, 22, 0.18)',
  inkPrimary: '#1f1b16',
  inkSecondary: '#5e554a',
  inkMuted: '#7b7266',
  accent: '#cf621d',
  accentInk: '#fdfbf7',
  accentSoft: 'rgba(207, 98, 29, 0.14)',
  positive: '#16a34a',
  positiveSoft: 'rgba(22, 163, 74, 0.14)',
  amber: '#b7791f',
  negative: '#dc2626',
  negativeSoft: 'rgba(220, 38, 38, 0.14)',
  scrim: 'rgba(18, 16, 14, 0.36)',
};

export function getThemeColors(themeName) {
  return themeName === 'light' ? LIGHT_COLORS : DARK_COLORS;
}

export const COLORS = DARK_COLORS;

export const SERVER_COLORS = ['#e87b35', '#4cc38a', '#7fa8c9', '#d4a359'];
