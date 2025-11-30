// NRSgirls Design System - Color Scheme and Design Tokens
// Based on the pink/magenta themed mockup design

export const colors = {
  // Primary brand colors (pink/magenta theme)
  primary: '#FF00FF',        // Hot pink/magenta (main accent)
  primaryLight: '#FF66FF',   // Lighter pink
  primaryDark: '#CC00CC',    // Darker magenta

  // Background colors
  background: '#E8E8E8',     // Light gray background
  backgroundDark: '#1a1a1a', // Dark sections
  cardBackground: '#D3D3D3', // Card/grid item background

  // Border colors
  border: '#FF00FF',         // Pink borders
  borderLight: '#FF99FF',    // Light pink borders

  // Text colors
  textPrimary: '#000000',    // Black text
  textSecondary: '#666666',  // Gray text
  textLight: '#FFFFFF',      // White text
  textAccent: '#FF00FF',     // Pink accent text

  // UI states
  success: '#4ade80',
  error: '#ff4444',
  warning: '#fbbf24',

  // Gradient for header/logo area
  gradientStart: '#FFB6C1',  // Light pink
  gradientEnd: '#87CEEB',    // Light blue
};

export const fonts = {
  primary: "'Segoe UI', Roboto, 'Helvetica Neue', sans-serif",
  display: "'Comic Sans MS', cursive, sans-serif", // For the tagline style
  heading: "Georgia, serif",
};

export const spacing = {
  xs: '0.25rem',
  sm: '0.5rem',
  md: '1rem',
  lg: '1.5rem',
  xl: '2rem',
  xxl: '3rem',
};

export const borderRadius = {
  sm: '4px',
  md: '8px',
  lg: '16px',
  xl: '24px',
  round: '50%',
};

export const shadows = {
  sm: '0 1px 2px rgba(0, 0, 0, 0.1)',
  md: '0 4px 6px rgba(0, 0, 0, 0.1)',
  lg: '0 10px 15px rgba(0, 0, 0, 0.1)',
  pink: '0 4px 15px rgba(255, 0, 255, 0.3)',
};

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
};

export default {
  colors,
  fonts,
  spacing,
  borderRadius,
  shadows,
  breakpoints,
};
