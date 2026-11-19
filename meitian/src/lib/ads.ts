/**
 * Capa de anuncios MEITIAN — lista para Google AdMob vía Capacitor.
 *
 * Arquitectura:
 *  - En la app NATIVA (Capacitor + @capacitor-community/admob instalado) los
 *    anuncios son reales: banner inferior, intersticial y video recompensado.
 *    Los IDs de abajo son los de PRUEBA oficiales de Google: sustituirlos por
 *    los de tu cuenta AdMob antes de publicar (y quitar isTesting).
 *  - En WEB (desarrollo / PWA) se usa un proveedor simulado que muestra los
 *    modales de anuncio del propio juego. App.tsx registra esos handlers con
 *    registerSimulatedAds().
 *
 * Compilación nativa:
 *   npm install @capacitor/core @capacitor/cli @capacitor-community/admob
 *   npx cap add android && npx cap add ios && npx cap sync
 *   (el import dinámico lleva @vite-ignore: la web compila sin el plugin)
 */
import { useGame } from './store';

/** IDs de prueba oficiales de Google AdMob (Android). Añade los de iOS al publicar. */
export const ADMOB_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
};

/** Un intersticial cada N niveles superados (frecuencia controlada). */
export const INTERSTITIAL_EVERY = 3;

interface SimulatedHandlers {
  rewarded: (label: string) => Promise<boolean>;
  interstitial: () => Promise<void>;
  banner: (visible: boolean) => void;
}

let sim: SimulatedHandlers | null = null;
export function registerSimulatedAds(h: SimulatedHandlers) { sim = h; }

function isNativeApp(): boolean {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
async function admob(): Promise<any | null> {
  if (!isNativeApp()) return null;
  try {
    // Especificador en variable: TS/Vite no lo resuelven en el build web;
    // solo existe en el build nativo tras `npm install @capacitor-community/admob`.
    const pkg = '@capacitor-community/admob';
    return await import(/* @vite-ignore */ pkg);
  } catch {
    return null;
  }
}

/* ---------------- API pública ---------------- */

/** Video recompensado. Resuelve true solo si el usuario gana la recompensa. */
export async function showRewardedAd(label: string): Promise<boolean> {
  const mod = await admob();
  if (mod) {
    const { AdMob, RewardAdPluginEvents } = mod;
    try {
      await AdMob.initialize();
      let earned = false;
      const h1 = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { earned = true; });
      const dismissed = new Promise<void>((resolve) => {
        AdMob.addListener(RewardAdPluginEvents.Dismissed, () => resolve())
          .then((h: { remove: () => void }) => h.remove());
      });
      await AdMob.prepareRewardVideoAd({ adId: ADMOB_IDS.rewarded, isTesting: true });
      await AdMob.showRewardVideoAd();
      await dismissed;
      h1.remove();
      return earned;
    } catch {
      return false;
    }
  }
  return sim?.rewarded(label) ?? false;
}

/** Intersticial de pantalla completa entre niveles. */
export async function showInterstitialAd(): Promise<void> {
  const mod = await admob();
  if (mod) {
    const { AdMob, AdMobPluginEvents } = mod;
    try {
      await AdMob.initialize();
      const closed = new Promise<void>((resolve) => {
        AdMob.addListener(AdMobPluginEvents.InterstitialAdDismissed, () => resolve())
          .then((h: { remove: () => void }) => h.remove());
      });
      await AdMob.prepareInterstitial({ adId: ADMOB_IDS.interstitial, isTesting: true });
      await AdMob.showInterstitial();
      await closed;
      return;
    } catch {
      return;
    }
  }
  await sim?.interstitial();
}

/** Banner inferior (Lobby y Tienda). En nativo lo pinta AdMob; en web, un placeholder. */
export async function setBannerVisible(visible: boolean): Promise<void> {
  const mod = await admob();
  if (mod) {
    const { AdMob, BannerAdSize, BannerAdPosition } = mod;
    try {
      await AdMob.initialize();
      if (visible) {
        await AdMob.showBanner({
          adId: ADMOB_IDS.banner,
          adSize: BannerAdSize.ADAPTIVE_BANNER,
          position: BannerAdPosition.BOTTOM_CENTER,
          margin: 0,
          isTesting: true,
        });
      } else {
        await AdMob.hideBanner();
      }
      return;
    } catch {
      return;
    }
  }
  sim?.banner(visible);
}

/* ---------------- Hook ---------------- */

export function useAds() {
  const { state } = useGame();
  const enabled = !state.noAds; // Premium elimina TODA la publicidad
  return {
    enabled,
    /** true si el usuario ganó la recompensa (video visto completo). */
    rewarded: (label: string) => (enabled ? showRewardedAd(label) : Promise.resolve(false)),
    /** Muestra intersticial solo si toca por frecuencia (cada INTERSTITIAL_EVERY niveles). */
    interstitialIfDue: (levelsWon: number) =>
      enabled && levelsWon > 0 && levelsWon % INTERSTITIAL_EVERY === 0 ? showInterstitialAd() : Promise.resolve(),
    banner: (visible: boolean) => { if (enabled) void setBannerVisible(visible); else void setBannerVisible(false); },
  };
}
