/**
 * Foundrix — Design tokens
 * Fonte: export do Claude Design (foundrix-tailwind-tokens.js), com um bug
 * corrigido (spacing[5] tinha vírgula sobrando dentro do valor: '20px,').
 * Consumido diretamente pelo apps/web/tailwind.config.ts.
 */
module.exports = {
  colors: {
    // Ação / marca — laranja (CTAs, preço, destaque). Nunca usar como bg de blocos grandes.
    orange: {
      50: '#FFF3EA',
      100: '#FFE4CC',
      200: '#FFC694',
      300: '#FFA35C',
      400: '#FF8A3D',
      500: '#FF6A00', // primária
      600: '#E65E00',
      700: '#B84B00',
      800: '#8A3800',
      900: '#5C2600',
    },
    // Base — grafite/navy (fundo do app mobile, admin, superfícies escuras)
    graphite: {
      50: '#F5F6F7',
      100: '#DDE0E4',
      200: '#A8ADB3', // texto secundário sobre fundo escuro
      300: '#7A828C',
      400: '#565C66',
      500: '#3A3F49',
      600: '#2E323B', // borda / superfície elevada escura
      700: '#22262E', // card escuro
      800: '#1A1D23', // fundo principal escuro
      900: '#0F1115', // fundo mais escuro (viewer 3D, preview)
    },
    // Superfície clara — usada em catálogo e checkout para não cansar a leitura
    surface: {
      light: '#F5F3EF',
      card: '#FFFFFF',
      border: '#E4E1DA',
      text: '#1A1D23',
      textMuted: '#565C66',
    },
    // Funcionais
    success: { 500: '#4A9D6E' },
    warning: { 500: '#C9A227' },
    danger: { 500: '#E5484D' },
  },
  fontFamily: {
    // Reservada para logo, títulos de tela e headlines de destaque — nunca corpo de texto
    display: ['Orbitron', 'sans-serif'],
    // Todo o resto: labels, corpo, botões, formulários, dados de painel
    sans: ['Inter', 'system-ui', 'sans-serif'],
  },
  fontSize: {
    'display-lg': ['28px', { lineHeight: '1.2', fontWeight: '700' }],
    'display-md': ['22px', { lineHeight: '1.3', fontWeight: '700' }],
    'display-sm': ['17px', { lineHeight: '1.35', fontWeight: '700' }],
    'body-lg': ['15px', { lineHeight: '1.55', fontWeight: '400' }],
    'body-md': ['13.5px', { lineHeight: '1.55', fontWeight: '400' }],
    'body-sm': ['12px', { lineHeight: '1.5', fontWeight: '400' }],
    label: ['11px', { lineHeight: '1.3', fontWeight: '600' }],
    'data-lg': ['24px', { lineHeight: '1.2', fontWeight: '800' }],
  },
  spacing: {
    1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px',
    6: '24px', 7: '28px', 8: '32px', 10: '40px', 12: '48px',
  },
  borderRadius: {
    sm: '8px',
    DEFAULT: '10px',
    md: '11px',
    lg: '14px',
    xl: '16px',
    '2xl': '20px',
    full: '9999px',
  },
  boxShadow: {
    // Único uso decorativo: glow embaixo de botões primários laranja
    cta: '0 4px 14px rgba(255,106,0,.35)',
    'card-dark': '0 8px 24px rgba(0,0,0,.35)',
    'card-light': '0 1px 3px rgba(0,0,0,.08)',
    modal: '0 8px 30px rgba(0,0,0,.15)',
  },
};
