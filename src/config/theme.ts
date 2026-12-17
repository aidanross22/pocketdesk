export const theme = {
  colors: {
    canvas: '#07080D',
    surface: '#11131D',
    surfaceElevated: '#171A27',
    glassBg: 'rgba(255, 255, 255, 0.03)',
    glassBorder: 'rgba(255, 255, 255, 0.10)',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    textSubtle: '#64748B',
    violet: '#7C3AED',
    violetLight: '#A78BFA',
    emerald: '#10B981',
    amber: '#F59E0B',
    red: '#EF4444',
  },
  radii: {
    card: '1rem',
    panel: '1.25rem',
    pill: '9999px',
  },
  springs: {
    snappy: { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 },
    smooth: { type: 'spring' as const, stiffness: 260, damping: 28, mass: 0.9 },
    tilt: { stiffness: 220, damping: 24, mass: 0.6 },
  },
} as const;

export const SURFACE_GLASS =
  'bg-white/[0.03] backdrop-blur-xl border border-white/10';

export const SURFACE_ELEVATED =
  'bg-[#11131D]/95 border border-white/10 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)]';
