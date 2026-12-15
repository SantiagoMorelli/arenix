/**
 * The style directions shown in the lab.
 * `key` picks the token set in labStyles.css (.lab-<key>) and the layout
 * variant each lab component renders.
 */
export const DIRECTIONS = [
  {
    key: 'clean',
    name: 'Limpio',
    ref: 'Apple Sports',
    summary: 'Una sola letra (Inter), números grandes, casi sin bordes. Color solo para lo que importa.',
  },
  {
    key: 'dense',
    name: 'Denso',
    ref: 'Sofascore · FotMob',
    summary: 'Filas compactas, tabla completa y zona de clasificación marcada. Mucha info por pantalla.',
  },
  {
    key: 'beach',
    name: 'Playero',
    ref: 'Strava · Nike',
    summary: 'Títulos en Barlow Condensed, coral y turquesa, marcadores grandes. Más personalidad.',
  },
  {
    key: 'tidy',
    name: 'Arenix ordenado',
    ref: 'Arenix de hoy',
    summary: 'Mismos colores y letras de hoy, con 4 tamaños fijos y un solo tipo de tarjeta.',
  },
  {
    key: 'mix',
    name: 'Mixto',
    ref: 'Limpio + Arenix',
    summary: 'Estructura de Limpio con el azul y naranja de Arenix, DM Sans, y Bebas solo en marcadores y puntos.',
  },
]

/** Google Fonts the lab needs beyond the ones index.html already loads. */
export const LAB_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Barlow+Condensed:wght@500;600;700;800&display=swap'
