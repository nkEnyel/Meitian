import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGS } from '../../src/i18n';
import { bindUntil } from '../../src/lib/ads-events';
import {
  GOOGLE_TEST_ADS,
  PRODUCTION_ADMOB,
  adScreen,
  bannerVisibleFor,
  interstitialDue,
  productionUnitsReady,
  resolveAdUnits,
  type AdUnitSet,
} from '../../src/lib/admob.config';

const OWNER_UNITS = [
  PRODUCTION_ADMOB.android.banner,
  PRODUCTION_ADMOB.android.interstitial,
  PRODUCTION_ADMOB.android.rewarded,
];

describe('resolveAdUnits', () => {
  it('uses Google demo units and isTesting on Android debug builds', () => {
    const ads = resolveAdUnits({ platform: 'android', debuggable: true });
    expect(ads.usingTestUnits).toBe(true);
    expect(ads.isTesting).toBe(true);
    expect(ads.banner).toBe(GOOGLE_TEST_ADS.android.banner);
    expect(ads.interstitial).toBe(GOOGLE_TEST_ADS.android.interstitial);
    expect(ads.rewarded).toBe(GOOGLE_TEST_ADS.android.rewarded);
    for (const id of OWNER_UNITS) expect(ads.banner + ads.interstitial + ads.rewarded).not.toContain(id);
    expect(ads.appId).toBe(PRODUCTION_ADMOB.android.appId);
  });

  it('uses the owner units only on an Android release build', () => {
    const ads = resolveAdUnits({ platform: 'android', debuggable: false });
    expect(ads.usingTestUnits).toBe(false);
    expect(ads.isTesting).toBe(false);
    expect(ads).toMatchObject(PRODUCTION_ADMOB.android);
  });

  it('keeps iOS on Google demo units while the iOS placeholders are empty', () => {
    expect(productionUnitsReady(PRODUCTION_ADMOB.ios)).toBe(false);
    for (const debuggable of [true, false]) {
      const ads = resolveAdUnits({ platform: 'ios', debuggable });
      expect(ads.usingTestUnits).toBe(true);
      expect(ads.isTesting).toBe(false);
      expect(ads.appId).toBe(GOOGLE_TEST_ADS.ios.appId);
      expect(ads.banner).toBe(GOOGLE_TEST_ADS.ios.banner);
      expect(ads.interstitial).toBe(GOOGLE_TEST_ADS.ios.interstitial);
      expect(ads.rewarded).toBe(GOOGLE_TEST_ADS.ios.rewarded);
    }
  });

  it('switches a filled iOS app to real units only in release', () => {
    const ios: AdUnitSet = {
      appId: 'ca-app-pub-0000000000000000~1111111111',
      banner: 'ca-app-pub-0000000000000000/2222222222',
      interstitial: 'ca-app-pub-0000000000000000/3333333333',
      rewarded: 'ca-app-pub-0000000000000000/4444444444',
    };
    const production = { android: PRODUCTION_ADMOB.android, ios };
    const debug = resolveAdUnits({ platform: 'ios', debuggable: true }, production);
    const release = resolveAdUnits({ platform: 'ios', debuggable: false }, production);
    expect(debug.banner).toBe(GOOGLE_TEST_ADS.ios.banner);
    expect(debug.isTesting).toBe(false);
    expect(release).toMatchObject({ ...ios, isTesting: false, usingTestUnits: false });
  });

  it('never requests owner units from web', () => {
    const ads = resolveAdUnits({ platform: 'web', debuggable: false });
    expect(ads.usingTestUnits).toBe(true);
    expect(ads.isTesting).toBe(true);
    expect(ads.banner).toBe(GOOGLE_TEST_ADS.android.banner);
  });
});

describe('ad placement', () => {
  it('shows a banner on the lobby and the shop only', () => {
    expect(bannerVisibleFor({ noAds: false, screen: 'map' })).toBe(true);
    expect(bannerVisibleFor({ noAds: false, screen: 'shop' })).toBe(true);
    expect(bannerVisibleFor({ noAds: false, screen: 'gameplay' })).toBe(false);
    expect(bannerVisibleFor({ noAds: false, screen: 'other' })).toBe(false);
    expect(bannerVisibleFor({ noAds: true, screen: 'map' })).toBe(false);
    expect(bannerVisibleFor({ noAds: true, screen: 'shop' })).toBe(false);
  });

  it('treats a level and an exam as gameplay, and other tabs as other', () => {
    expect(adScreen({ inApp: true, playing: true, exam: false, tab: 'map' })).toBe('gameplay');
    expect(adScreen({ inApp: true, playing: false, exam: true, tab: 'map' })).toBe('gameplay');
    expect(adScreen({ inApp: true, playing: false, exam: false, tab: 'map' })).toBe('map');
    expect(adScreen({ inApp: true, playing: false, exam: false, tab: 'shop' })).toBe('shop');
    expect(adScreen({ inApp: true, playing: false, exam: false, tab: 'minigames' })).toBe('other');
    expect(adScreen({ inApp: false, playing: false, exam: false, tab: 'map' })).toBe('other');
  });

  it('caps interstitials to every third win and never mid-progress at zero', () => {
    expect(interstitialDue(0)).toBe(false);
    expect(interstitialDue(1)).toBe(false);
    expect(interstitialDue(2)).toBe(false);
    expect(interstitialDue(3)).toBe(true);
    expect(interstitialDue(4)).toBe(false);
    expect(interstitialDue(6)).toBe(true);
    expect(interstitialDue(-3)).toBe(false);
  });
});

describe('fullscreen ad listeners', () => {
  it('does not remove the dismiss listener until the ad closes', async () => {
    let fire: (() => void) | null = null;
    const removed: string[] = [];
    const bound = bindUntil(async (cb) => {
      fire = cb;
      return { remove: () => { removed.push('removed'); } };
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fire).toEqual(expect.any(Function));
    expect(removed).toEqual([]);
    fire!();
    await bound.promise;
    expect(removed).toEqual(['removed']);
  });
});

describe('native AdMob wiring', () => {
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  const plist = readFileSync('ios/App/App/Info.plist', 'utf8');

  it('puts the real Android App ID in the manifest and delays measurement', () => {
    expect(manifest).toContain('com.google.android.gms.ads.APPLICATION_ID');
    expect(manifest).toContain(PRODUCTION_ADMOB.android.appId);
    expect(manifest).toContain('com.google.android.gms.ads.DELAY_APP_MEASUREMENT_INIT');
    expect(manifest).not.toContain(GOOGLE_TEST_ADS.android.appId);
  });

  it('links the Capacitor AdMob plugin into the Android and iOS projects', () => {
    const gradle = readFileSync('android/capacitor.settings.gradle', 'utf8');
    const appGradle = readFileSync('android/app/capacitor.build.gradle', 'utf8');
    const podfile = readFileSync('ios/App/Podfile', 'utf8');
    expect(gradle).toContain("include ':capacitor-community-admob'");
    expect(appGradle).toContain("implementation project(':capacitor-community-admob')");
    expect(podfile).toContain("pod 'CapacitorCommunityAdmob'");
  });

  it('keeps iOS on the demo App ID, with SKAdNetwork and tracking text, until iOS IDs exist', () => {
    expect(plist).toContain('GADApplicationIdentifier');
    expect(plist).toContain(GOOGLE_TEST_ADS.ios.appId);
    expect(plist).not.toContain(PRODUCTION_ADMOB.android.appId);
    expect(plist).toContain('GADDelayAppMeasurementInit');
    expect(plist).toContain('NSUserTrackingUsageDescription');
    expect(plist).toContain('SKAdNetworkItems');
    expect(plist).toContain('cstr6suwn9.skadnetwork');
  });
});

const DENIALS = [
  'no mostramos publicidad de terceros',
  'redes publicitarias',
  'we show no third-party ads',
  'no ad networks',
  'niente pubblicità di terze parti',
  'sem anúncios de terceiros',
  'aucune publicité tierce',
  'keine drittwerbung',
  'никакой сторонней рекламы',
  'لا إعلانات طرف ثالث',
  '无第三方广告',
];

describe('privacy policy discloses AdMob', () => {
  const policy = readFileSync('src/pages/PrivacyPolicy.tsx', 'utf8');
  const blocks = [...policy.matchAll(/^\s{2}(es|en|it|pt|fr|de|ru|ar|zh): \{([\s\S]*?)\n {2}\},/gm)];

  it('covers every launch language and no longer claims there are no ads', () => {
    expect(blocks.map((m) => m[1]).sort()).toEqual([...LANGS].sort());
    for (const [, lang, body] of blocks) {
      const text = body.toLowerCase();
      expect(text, lang).toContain('admob');
      expect(text, lang).toContain('ump');
      for (const denial of DENIALS) expect(text, `${lang} still says “${denial}”`).not.toContain(denial);
    }
  });
});
