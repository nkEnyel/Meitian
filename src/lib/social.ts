import type { GameState } from './store';

/**
 * Capa social MEITIAN: ranking global de Perlas de Sabiduría entre contactos.
 * En nativo sincroniza contactos reales vía @capacitor-community/contacts
 * (permiso 'read' ya declarado en capacitor.config.json); en web/PWA usa
 * rivales simulados deterministas para prototipar la competición.
 */

export interface RankEntry {
  name: string;
  flag: string;
  pearls: number;
  you: boolean;
}

const MOCK_RIVALS: Array<{ name: string; flag: string }> = [
  { name: 'Lucía', flag: '🇪🇸' },
  { name: 'James', flag: '🇬🇧' },
  { name: 'Giulia', flag: '🇮🇹' },
  { name: 'Mateus', flag: '🇵🇹' },
  { name: 'Chloé', flag: '🇫🇷' },
  { name: 'Lukas', flag: '🇩🇪' },
  { name: 'Anya', flag: '🇷🇺' },
  { name: 'Omar', flag: '🇸🇦' },
  { name: 'Mei', flag: '🇨🇳' },
];

const FLAG_CYCLE = ['🇪🇸', '🇬🇧', '🇮🇹', '🇵🇹', '🇫🇷', '🇩🇪', '🇷🇺', '🇸🇦', '🇨🇳'];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Ranking actual: rivales anclados a las perlas reales del jugador (±60%,
 * dispersión determinista por semilla de cuenta) para que la posición sea
 * competitiva y evolucione con el progreso. Si hay contactos sincronizados,
 * sus nombres sustituyen a los rivales simulados.
 */
export function leaderboard(state: GameState, contactNames: string[] = []): RankEntry[] {
  const seed = state.profile?.email ?? 'invitado';
  const base = state.coins;
  const source = contactNames.length > 0
    ? contactNames.map((name, i) => ({ name, flag: FLAG_CYCLE[i % FLAG_CYCLE.length] }))
    : MOCK_RIVALS;
  const rivals: RankEntry[] = source.map((r) => ({
    ...r,
    you: false,
    pearls: Math.max(0, Math.round(base * (0.4 + ((hash(seed + r.name) % 1000) / 1000) * 1.2))),
  }));
  const me: RankEntry = { name: '', flag: '', pearls: base, you: true }; // nombre se resuelve con i18n en la UI
  return [...rivals, me].sort((a, b) => b.pearls - a.pearls);
}

/**
 * Sincronización de contactos (solo nativo, capa preparada).
 * Devuelve nombres de la agenda para el ranking; en web o sin permiso, [].
 */
export async function syncContactNames(): Promise<string[]> {
  try {
    const cap = (window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: Record<string, {
          getContacts?: (o: unknown) => Promise<{ contacts: Array<{ name?: { display?: string } }> }>;
        }>;
      };
    }).Capacitor;
    if (!cap?.isNativePlatform?.()) return [];
    const contacts = cap.Plugins?.Contacts;
    if (!contacts?.getContacts) return [];
    const res = await contacts.getContacts({ projection: { name: true } });
    return res.contacts
      .map((c) => c.name?.display ?? '')
      .filter((n) => n.length > 0)
      .slice(0, 20);
  } catch {
    return []; // permiso denegado o plugin ausente: se mantiene el ranking simulado
  }
}
