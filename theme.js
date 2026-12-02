import { colors as tokens } from './theme/tokens';

// Compatibility names for existing presentation components. Values live only in tokens.ts.
export const colors = {
  ...tokens, canvas: tokens.background, paper: tokens.background,
  ink: tokens.textPrimary, muted: tokens.textSecondary, primaryDark: tokens.positive,
  mint: tokens.primarySoft, yellow: tokens.surface, peach: tokens.negativeSoft,
  line: tokens.border, neutral: tokens.surface,
};
