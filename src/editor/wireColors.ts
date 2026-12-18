/** Couleurs des fils (nom → couleur affichée), partagées par les vues 2D et 3D. */
export const WIRE_COLORS: Record<string, string> = {
  green: '#22c55e',
  red: '#ef4444',
  black: '#111827',
  blue: '#3b82f6',
  orange: '#f59e0b',
  yellow: '#eab308',
  purple: '#a855f7',
  white: '#e5e7eb',
};

/** Couleur d'un fil : nom connu ou couleur CSS libre. */
export const wireColor = (color?: string) => WIRE_COLORS[color ?? 'green'] ?? color ?? WIRE_COLORS.green;
