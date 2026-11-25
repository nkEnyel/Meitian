/**
 * MEITIAN — the only place AdMob IDs are configured.
 *
 * Android production IDs below are the owner's real AdMob app and units.
 * They are requested only from an Android RELEASE build.
 *
 * Debug builds (Android Studio / `cap run` debug) and `vite` dev always
 * request Google's official demo units with `isTesting`, so clicks cannot
 * count as invalid traffic on the owner's account.
 *
 * iOS has no AdMob app yet. Leave `PRODUCTION_ADMOB.ios` empty.
 * Empty iOS fields keep every iOS build on Google's iOS demo units.
 * When an iOS app exists, paste its App ID and the three unit IDs here,
 * then set `GADApplicationIdentifier` in `ios/App/App/Info.plist` to that
 * App ID (today the plist holds Google's demo App ID on purpose).
 * A unit test fails if the plist and this file disagree.
 *
 * `isTesting` is sent on Android test requests. On iOS, plugin 8.4.2
 * ignores the unit you pass when `isTesting` is true and substitutes
 * Android demo units, which do not fill on iOS. iOS demo requests
 * therefore send Google's iOS demo unit IDs with `isTesting: false`.
 */

export const INTERSTITIAL_EVERY = 3;

/** Clears the floating bottom nav. The plugin adds the safe-area inset itself. */
export const BANNER_BOTTOM_MARGIN = 72;

/** Google's published demo App IDs and ad unit IDs. Do not replace these. */
export const GOOGLE_TEST_ADS = {
  android: {
    appId: 'ca-app-pub-3940256099942544~3347511713',
    banner: 'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  ios: {
    appId: 'ca-app-pub-3940256099942544~1458002511',
    banner: 'ca-app-pub-3940256099942544/2934735716',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
} as const;

export interface AdUnitSet {
  appId: string;
  banner: string;
  interstitial: string;
  rewarded: string;
}

/**
 * Production IDs. Android is filled. iOS stays blank until the owner
 * creates the iOS app in the AdMob console.
 */
export const PRODUCTION_ADMOB: { android: AdUnitSet; ios: AdUnitSet } = {
  android: {
    appId: 'ca-app-pub-8321358262163540~5652816654',
    banner: 'ca-app-pub-8321358262163540/1978576784',
    interstitial: 'ca-app-pub-8321358262163540/6313281303',
    rewarded: 'ca-app-pub-8321358262163540/2182464603',
  },
  ios: {
    appId: '',
    banner: '',
    interstitial: '',
    rewarded: '',
  },
};

export type AdPlatform = 'android' | 'ios' | 'web';

export interface ResolvedAdUnits extends AdUnitSet {
  /** Forwarded to the native plugin. True only for Android test requests. */
  isTesting: boolean;
  usingTestUnits: boolean;
}

export type AdScreen = 'map' | 'shop' | 'gameplay' | 'other';

export function productionUnitsReady(units: AdUnitSet): boolean {
  return units.appId !== '' && units.banner !== '' && units.interstitial !== '' && units.rewarded !== '';
}

export function resolveAdUnits(
  opts: { platform: AdPlatform; debuggable: boolean },
  production: { android: AdUnitSet; ios: AdUnitSet } = PRODUCTION_ADMOB,
): ResolvedAdUnits {
  if (opts.platform === 'web') {
    return { ...GOOGLE_TEST_ADS.android, isTesting: true, usingTestUnits: true };
  }
  const test = GOOGLE_TEST_ADS[opts.platform];
  const prod = production[opts.platform];
  const useTest = opts.debuggable || !productionUnitsReady(prod);
  if (useTest) {
    return {
      appId: opts.platform === 'android' && prod.appId ? prod.appId : test.appId,
      banner: test.banner,
      interstitial: test.interstitial,
      rewarded: test.rewarded,
      isTesting: opts.platform === 'android',
      usingTestUnits: true,
    };
  }
  return {
    appId: prod.appId,
    banner: prod.banner,
    interstitial: prod.interstitial,
    rewarded: prod.rewarded,
    isTesting: false,
    usingTestUnits: false,
  };
}

/** Lobby and shop only. Hidden during a level, an exam, and every other tab. */
export function adScreen(input: {
  inApp: boolean;
  playing: boolean;
  exam: boolean;
  tab: string;
}): AdScreen {
  if (!input.inApp) return 'other';
  if (input.playing || input.exam) return 'gameplay';
  if (input.tab === 'map' || input.tab === 'shop') return input.tab;
  return 'other';
}

export function bannerVisibleFor(input: { noAds: boolean; screen: AdScreen }): boolean {
  if (input.noAds) return false;
  return input.screen === 'map' || input.screen === 'shop';
}

/** After a finished level, and only every Nth win. Never at zero. */
export function interstitialDue(levelsWon: number, every = INTERSTITIAL_EVERY): boolean {
  if (!Number.isFinite(levelsWon) || levelsWon <= 0) return false;
  return levelsWon % every === 0;
}
