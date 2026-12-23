export const theme = {
  colors: {
    canvas: '#06070A',
    chrome: '#090B10',
    surface: '#0E1117',
    surfaceElevated: '#161B22',
    glassBg: 'rgba(14, 17, 23, 0.82)',
    glassBorder: 'rgba(255, 255, 255, 0.07)',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    textSubtle: '#64748B',
    brandCyan: '#38BDF8',
    brandBlue: '#2563EB',
    // Legacy aliases preserved for type compatibility while unified to brand cyan/blue
    violet: '#2563EB',
    violetLight: '#38BDF8',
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
    smooth: { type: 'spring' as const, stiffness: 320, damping: 30, mass: 0.9 },
    tilt: { stiffness: 220, damping: 24, mass: 0.6 },
  },
} as const;

export const SURFACE_GLASS =
  'bg-[#0E1117]/82 backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]';

export const SURFACE_ELEVATED =
  'bg-[#0E1117] border border-white/[0.07]';
