/**
 * Anuncios MEITIAN — Google AdMob en nativo, simulado en web.
 *
 * El consentimiento UMP se pide antes de initialize(). Sin `canRequestAds`
 * no se pide ningún anuncio. Los IDs viven solo en admob.config.ts.
 *
 * Web / PWA: registerSimulatedAds() (App.tsx) muestra los modales del juego.
 */
import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  MaxAdContentRating,
} from '@capacitor-community/admob';
import { useGame } from './store';
import { bindUntil } from './ads-events';
import {
  BANNER_BOTTOM_MARGIN,
  INTERSTITIAL_EVERY,
  adScreen,
  bannerVisibleFor,
  interstitialDue,
  resolveAdUnits,
  type AdScreen,
  type ResolvedAdUnits,
} from './admob.config';
import { isChildDirected } from './age';

export {
  INTERSTITIAL_EVERY,
  BANNER_BOTTOM_MARGIN,
  adScreen,
  bannerVisibleFor,
  interstitialDue,
  resolveAdUnits,
};
export type { AdScreen };

interface AdsBuildPlugin {
  isDebuggable(): Promise<{ debuggable: boolean }>;
}

const AdsBuild = registerPlugin<AdsBuildPlugin>('AdsBuild');

/** Fullscreen ads must not outlive a missed dismiss event. */
const FULLSCREEN_CLOSE_MS = 120_000;

interface SimulatedHandlers {
  rewarded: (label: string) => Promise<boolean>;
  interstitial: () => Promise<void>;
  banner: (visible: boolean) => void;
}

let sim: SimulatedHandlers | null = null;
export function registerSimulatedAds(h: SimulatedHandlers) { sim = h; }

interface ConsentSnapshot {
  privacyOptionsRequired: boolean;
}

let consentSnapshot: ConsentSnapshot = { privacyOptionsRequired: false };
const consentListeners = new Set<() => void>();

function publishPrivacy(required: boolean) {
  if (consentSnapshot.privacyOptionsRequired === required) return;
  consentSnapshot = { privacyOptionsRequired: required };
  consentListeners.forEach((fn) => fn());
}

function subscribeConsent(cb: () => void) {
  consentListeners.add(cb);
  return () => consentListeners.delete(cb);
}

export function useAdsConsent(): ConsentSnapshot {
  return useSyncExternalStore(subscribeConsent, () => consentSnapshot, () => consentSnapshot);
}

function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

function nativePlatform(): 'android' | 'ios' {
  return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
}

/** Debug APK/IPA, or Vite dev. Unknown native builds stay on test ads. */
export async function detectDebuggable(): Promise<boolean> {
  if (!isNative()) return import.meta.env.DEV;
  try {
    const result = await AdsBuild.isDebuggable();
    return result.debuggable === true;
  } catch (error) {
    console.warn('[ads] debug flag unavailable; requesting test ads', error);
    return true;
  }
}

let nativeReady = false;
let consentBlocked = false;
let pendingReady: Promise<boolean> | null = null;
let activeUnits: ResolvedAdUnits | null = null;

async function runConsentAndInit(): Promise<'ready' | 'blocked'> {
  const platform = nativePlatform();
  const units = resolveAdUnits({ platform, debuggable: await detectDebuggable() });
  const child = isChildDirected();

  let info = await AdMob.requestConsentInfo(child ? { tagForUnderAgeOfConsent: true } : {});
  if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) {
    info = await AdMob.showConsentForm();
  }
  publishPrivacy(info.privacyOptionsRequirementStatus === 'REQUIRED');
  if (!info.canRequestAds) return 'blocked';

  if (platform === 'ios') {
    const tracking = await AdMob.trackingAuthorizationStatus();
    if (tracking.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
  }

  await AdMob.initialize({
    initializeForTesting: units.isTesting,
    tagForChildDirectedTreatment: child,
    tagForUnderAgeOfConsent: child,
    ...(child ? { maxAdContentRating: MaxAdContentRating.General } : {}),
  });
  activeUnits = units;
  nativeReady = true;
  return 'ready';
}

/** UMP first, then the Mobile Ads SDK. Safe to call more than once. */
export function prepareAds(): Promise<boolean> {
  if (!isNative()) return Promise.resolve(false);
  if (nativeReady) return Promise.resolve(true);
  if (consentBlocked) return Promise.resolve(false);
  if (!pendingReady) {
    pendingReady = runConsentAndInit()
      .then((outcome) => {
        pendingReady = null;
        if (outcome === 'blocked') consentBlocked = true;
        return outcome === 'ready';
      })
      .catch((error) => {
        pendingReady = null;
        console.warn('[ads] consent or init failed', error);
        return false;
      });
  }
  return pendingReady;
}

/** Settings entry. Re-reads UMP and initializes if the user now allows ads. */
export async function openPrivacyOptions(): Promise<void> {
  if (!isNative()) return;
  try {
    await AdMob.showPrivacyOptionsForm();
    const info = await AdMob.requestConsentInfo();
    publishPrivacy(info.privacyOptionsRequirementStatus === 'REQUIRED');
    if (!info.canRequestAds) {
      consentBlocked = true;
      await applyBanner(false);
      return;
    }
    consentBlocked = false;
    if (!nativeReady) await prepareAds();
    if (nativeReady && wantedBanner) await applyBanner(true);
  } catch (error) {
    console.warn('[ads] privacy options form unavailable', error);
  }
}

let bannerChain: Promise<void> = Promise.resolve();
let bannerLoaded = false;
let bannerOnScreen = false;
let wantedBanner = false;

async function applyBanner(visible: boolean): Promise<void> {
  wantedBanner = visible;
  if (!isNative()) {
    sim?.banner(visible);
    return;
  }
  if (!visible) {
    if (!bannerOnScreen) return;
    try {
      await AdMob.hideBanner();
    } catch {
      /* Banner was already gone. */
    }
    bannerOnScreen = false;
    return;
  }
  const ok = await prepareAds();
  if (!wantedBanner || !ok || !activeUnits) return;
  try {
    if (bannerOnScreen) return;
    if (bannerLoaded) {
      await AdMob.resumeBanner();
      bannerOnScreen = true;
      return;
    }
    await AdMob.showBanner({
      adId: activeUnits.banner,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: BANNER_BOTTOM_MARGIN,
      isTesting: activeUnits.isTesting,
    });
    bannerLoaded = true;
    bannerOnScreen = true;
  } catch (error) {
    bannerLoaded = false;
    bannerOnScreen = false;
    console.warn('[ads] banner failed', error);
  }
}

export function syncBanner(input: { noAds: boolean; screen: AdScreen }): Promise<void> {
  const visible = bannerVisibleFor(input);
  bannerChain = bannerChain.then(() => applyBanner(visible), () => applyBanner(visible));
  return bannerChain;
}

export async function showRewardedAd(label: string): Promise<boolean> {
  if (!isNative()) return sim?.rewarded(label) ?? false;
  const ok = await prepareAds();
  if (!ok || !activeUnits) return false;
  try {
    await AdMob.prepareRewardVideoAd({
      adId: activeUnits.rewarded,
      isTesting: activeUnits.isTesting,
    });
    // Resolves only when the user earns the reward. Early dismiss rejects.
    await AdMob.showRewardVideoAd();
    return true;
  } catch {
    return false;
  }
}

export async function showInterstitialAd(): Promise<void> {
  if (!isNative()) {
    await sim?.interstitial();
    return;
  }
  const ok = await prepareAds();
  if (!ok || !activeUnits) return;
  const closed = bindUntil((cb) => AdMob.addListener(InterstitialAdPluginEvents.Dismissed, cb));
  const failed = bindUntil((cb) => AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => cb()));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await AdMob.prepareInterstitial({
      adId: activeUnits.interstitial,
      isTesting: activeUnits.isTesting,
    });
    await AdMob.showInterstitial();
    await Promise.race([
      closed.promise,
      failed.promise,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, FULLSCREEN_CLOSE_MS);
      }),
    ]);
  } catch {
    /* A missing interstitial must not block the map. */
  } finally {
    if (timer) clearTimeout(timer);
    closed.cancel();
    failed.cancel();
  }
}

export function useAds() {
  const { state } = useGame();
  const enabled = !state.noAds;
  return {
    enabled,
    /** true only when the user finishes the rewarded video. */
    rewarded: (label: string) => (enabled ? showRewardedAd(label) : Promise.resolve(false)),
    /**
     * After a won level, every INTERSTITIAL_EVERY wins.
     * Callers must invoke this only once the level has ended.
     */
    interstitialIfDue: (levelsWon: number) =>
      enabled && interstitialDue(levelsWon) ? showInterstitialAd() : Promise.resolve(),
    banner: (visible: boolean) => syncBanner({ noAds: !enabled, screen: visible ? 'map' : 'other' }),
  };
}
