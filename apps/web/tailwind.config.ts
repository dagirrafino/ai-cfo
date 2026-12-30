import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const color = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        border: color('border'),
        ring: color('ring'),
        background: color('background'),
        foreground: color('foreground'),
        card: color('card'),
        accent: color('accent'),
        destructive: color('destructive'),
        good: color('good'),
        warning: color('warning'),
        critical: color('critical'),
        primary: { DEFAULT: color('primary'), foreground: color('primary-foreground') },
        muted: { DEFAULT: color('muted'), foreground: color('muted-foreground') },
        ink: {
          DEFAULT: color('ink'),
          foreground: color('ink-foreground'),
          muted: color('ink-muted'),
          hover: color('ink-hover'),
        },
        series: { in: color('series-in'), out: color('series-out'), base: color('series-base') },
      },
    },
  },
  plugins: [animate],
};

export default config;
