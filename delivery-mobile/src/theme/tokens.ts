export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;

export const shadow = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;

export const typography = {
  heroNumber: { fontSize: 42, fontWeight: '800' as const, lineHeight: 50 },
  cardPay: { fontSize: 32, fontWeight: '800' as const, lineHeight: 38 },
  queuePay: { fontSize: 28, fontWeight: '800' as const, lineHeight: 34 },
  title: { fontSize: 20, fontWeight: '700' as const, lineHeight: 28 },
  cardTitle: { fontSize: 18, fontWeight: '700' as const, lineHeight: 24 },
  subtitle: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  bodyBold: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 1.0, lineHeight: 16 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
} as const;

export const iconSize = {
  inline: 16,
  card: 20,
  nav: 24,
} as const;

export const buttonHeight = {
  standard: 52,
} as const;

export const cardPadding = {
  sm: 14,
  md: 18,
  lg: 24,
} as const;

export const touchTarget = {
  minimum: 44,
} as const;
