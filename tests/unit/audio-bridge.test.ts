import { describe, it, expect, vi, afterEach } from 'vitest';
import { speakTarget } from '../../src/lib/audio';

/**
 * En el APK (Android WebView) la Web Speech API no existe: la pronunciación
 * pasa por el puente nativo window.MeitianTTS inyectado por MainActivity.
 * Estos tests fijan ese contrato: si el puente existe, se usa SIEMPRE con el
 * código BCP-47 correcto para cada idioma de destino.
 */

interface Bridge { speak: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }

function installBridge(): Bridge {
  const bridge: Bridge = { speak: vi.fn(), stop: vi.fn() };
  (globalThis as Record<string, unknown>).MeitianTTS = bridge;
  return bridge;
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).MeitianTTS;
});

describe('Puente TTS nativo (APK)', () => {
  it('usa window.MeitianTTS cuando está disponible', () => {
    const bridge = installBridge();
    speakTarget('你好', 'zh');
    expect(bridge.speak).toHaveBeenCalledTimes(1);
    expect(bridge.speak).toHaveBeenCalledWith('你好', 'zh-CN', 0.82);
  });

  it('mapea todos los idiomas de destino a su voz BCP-47', () => {
    const bridge = installBridge();
    const cases: Array<[string, string]> = [
      ['zh', 'zh-CN'], ['en', 'en-US'], ['es', 'es-ES'], ['it', 'it-IT'],
      ['pt', 'pt-PT'], ['fr', 'fr-FR'], ['de', 'de-DE'], ['ru', 'ru-RU'], ['ar', 'ar-SA'],
    ];
    for (const [lang, bcp] of cases) {
      bridge.speak.mockClear();
      speakTarget('hola', lang);
      expect(bridge.speak).toHaveBeenCalledWith('hola', bcp, 0.82);
    }
  });

  it('respeta la velocidad indicada y el idioma desconocido pasa tal cual', () => {
    const bridge = installBridge();
    speakTarget('Bonjour', 'fr', 0.6);
    expect(bridge.speak).toHaveBeenCalledWith('Bonjour', 'fr-FR', 0.6);
    speakTarget('x', 'xx');
    expect(bridge.speak).toHaveBeenCalledWith('x', 'xx', 0.82);
  });

  it('sin puente y sin Web Speech (WebView antiguo) no lanza errores', () => {
    expect(() => speakTarget('你好', 'zh')).not.toThrow();
  });
});
