export const COLORS = {
  dark: {
    background: '#111215',
    panel: '#17181C',
    primary: '#F5F5F7',
    secondary: '#B5B6BF',
    muted: '#9496A1',
    hairline: '#25272D',
    accent: '#0A84FF',
    scrim: 'rgba(0, 0, 0, 0.56)',
  },
  light: {
    background: '#F5F5F7',
    panel: '#FFFFFF',
    primary: '#1D1D1F',
    secondary: '#525257',
    muted: '#636366',
    hairline: '#D2D2D7',
    accent: '#0062CC',
    scrim: 'rgba(0, 0, 0, 0.24)',
  },
} as const;

export type AppColors = (typeof COLORS)['dark'] | (typeof COLORS)['light'];
