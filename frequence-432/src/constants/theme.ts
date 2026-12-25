export const colors = {
  background: '#0F1516',
  surface: '#172022',
  raised: '#212D2F',
  line: '#2E3D3F',
  text: '#E8EEEB',
  muted: '#9BADAA',
  /** Bleu froid : tout ce qui concerne l'original. */
  original: '#8DB8C7',
  /** Ambre : tout ce qui concerne la version convertie, et l'action principale. */
  converted: '#E6B566',
  onAccent: '#1D1608',
  danger: '#F29C8B',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 10, md: 16, pill: 999 } as const;

/** Hauteur tactile minimale recommandée sur Android et iOS. */
export const TOUCH = 48;
