import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        deep: '#050A1C',
        night: '#0B1437',
        indigoDeep: '#2B1F6B',
        auroraTeal: '#12B8A6',
        mint: '#5EEAD4',
        mint2: '#7CF2C9',
        peri: '#9DA8FF',
        lilac: '#C4A3FF',
        pinkSoft: '#F5A3D1',
        coral: '#FF6B7C',
        amber: '#F6B95B',
        ice: '#CFE8FF',
        snowText: '#F2F5FF',
        snowDim: '#A9B4D6',
        snowMute: '#7380A8',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '24px',
        input: '14px',
        pill: '999px',
      },
      boxShadow: {
        glass: '0 20px 60px rgba(3, 7, 24, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.16)',
        'glow-mint': '0 0 0 1px rgba(94, 234, 212, 0.55), 0 0 36px rgba(94, 234, 212, 0.22), inset 0 1px 0 rgba(255,255,255,0.22)',
        'glow-coral': '0 0 0 1px rgba(255, 107, 124, 0.5), 0 0 36px rgba(255, 107, 124, 0.22), inset 0 1px 0 rgba(255,255,255,0.16)',
        'glow-amber': '0 0 0 1px rgba(246, 185, 91, 0.45), 0 0 28px rgba(246, 185, 91, 0.18), inset 0 1px 0 rgba(255,255,255,0.16)',
        'cta': '0 10px 30px rgba(94, 234, 212, 0.28), 0 0 22px rgba(157, 168, 255, 0.25)',
      },
    },
  },
  plugins: [],
};

export default config;
