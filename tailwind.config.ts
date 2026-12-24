import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Thirupathi Steels Industrial Brand Palette
        brand: {
          DEFAULT: '#008C84',
          50: '#F0F9F8',
          100: '#D5F0ED',
          200: '#AEE1DC',
          300: '#7ECDC6',
          400: '#40B2A9',
          500: '#008C84', // Primary brand color
          600: '#007A73',
          700: '#00655F',
          800: '#00524D',
          900: '#003E3A',
          950: '#002523',
        },
        steel: {
          DEFAULT: '#A7B0B7', // Secondary steel gray
          50: '#F5F7F7',      // Neutral background
          100: '#E9ECEE',
          200: '#D8DEE2',
          300: '#C2CBD1',
          400: '#A7B0B7',     // Approved Secondary
          500: '#616E77', // lightest grey that stays readable as text
          600: '#5F6C75',
          700: '#465158',
          800: '#263238',     // Approved Accent Dark Slate
          900: '#1A2327',
          950: '#0F161A',
        },
        accent: {
          DEFAULT: '#12191D', // Blackened steel
          dark: '#0A0F12',
          light: '#1F2A30',
        },
        field: '#E9EDEB', // pale mill grey: the page's resting colour
        hazard: {
          DEFAULT: '#FFB000', // Safety yellow: used sparingly for marks and active states
          dark: '#E09A00',
        },
        neutral: {
          DEFAULT: '#F5F7F7', // Light Industrial Neutral
          50: '#FFFFFF',
          100: '#F5F7F7',
          200: '#EBEFEF',
          300: '#DDE2E2',
          400: '#C7CECE',
          500: '#9BA3A3',
        },
        status: {
          instock: '#0F8758',
          lowstock: '#D97706',
          outstock: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['var(--font-display)', 'Impact', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      boxShadow: {
        // Hard offset shadows: plate-and-bolt look instead of soft blur
        'card': '0 0 0 1px rgba(18, 25, 29, 0.06)',
        'card-hover': '4px 4px 0 0 #12191D',
        'brand': '3px 3px 0 0 #00524D',
        'brand-hover': '5px 5px 0 0 #00524D',
      },
      // Squared corners everywhere; rounded-full is still a full circle for dots and avatars
      borderRadius: {
        panel: '1.75rem',
        none: '0',
        sm: '1px',
        DEFAULT: '2px',
        md: '2px',
        lg: '3px',
        xl: '3px',
        '2xl': '4px',
        '3xl': '4px',
        brand: '2px',
      },
    },
  },
  plugins: [],
};

export default config;
