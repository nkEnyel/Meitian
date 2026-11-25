import { useEffect, useRef, useState } from 'react';
import { trpcVanilla } from '../providers/trpc';
import { purchaseAndVerify } from '../lib/billing';
import { Shuffle, Lightbulb, Hammer, Play, Gift, Check, Infinity as InfinityIcon, Palette, Eye, X, PawPrint } from 'lucide-react';
import Pearl from '../components/Pearl';
import ThemeIcon from '../components/ThemeIcon';
import Accordion from '../components/Accordion';
import { useGame, MAX_HEARTS, effectiveMaxHearts } from '../lib/store';
import { THEMES, applyTheme, preloadThemeAssets } from '../themes/themes';
import { sfx } from '../lib/audio';
import { useAds } from '../lib/ads';
import { useI18n } from '../i18n';
import { getAuth } from '../lib/auth';
import { isChildDirected } from '../lib/age';
import { loadPlayPrices } from '../lib/billing';
import Modal from '../components/Modal';
import BannerAd from '../components/BannerAd';
import Elephant from '../components/Elephant';
import { PetAvatar, usePerkText } from '../components/PetCompanion';
import { PETS, bondTier, BOND_TIER_KEY } from '../game/pets';

type Pending =
  | { kind: 'coins'; amount: number; price: string; label: string; productId: string }
  | { kind: 'noads'; price: string; productId: string };

/** TAREA-02 §IV.4.1: fondo de tarjeta según rareza (común/rara/épica). */
const RARITY_CARD: Record<string, string> = {
  comun: 'bg-sky-50/60',
  rara: 'bg-indigo-50/70 ring-1 ring-indigo-200',
  epica: 'bg-amber-50/80 ring-1 ring-amber-300',
};

export default function Shop() {
  const { state, spendCoins, addCoins, addBooster, addHearts, setNoAds, buyTheme, setTheme, buyPet, equipPet } = useGame();
  const { t } = useI18n();
  const perkText = usePerkText();
  const ads = useAds();
  const [pending, setPending] = useState<Pending | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [toast, setToast] = useState('');
  const [watchingHearts, setWatchingHearts] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<string | null>(null);
  const child = isChildDirected();
  const [playPrices, setPlayPrices] = useState<Record<string, string> | null>(null);
  const [pricesReady, setPricesReady] = useState(false);

  // FEAT-01: acordeones Temas/Mascotas — una sola abierta a la vez y estado
  // persistido entre sesiones (preferencia de UI del dispositivo, no va al save).
  type ShopSection = 'pets' | 'themes';
  const ACC_KEY = 'meitian-ui-shop-acc';
  const [openSection, setOpenSection] = useState<ShopSection | null>(() => {
    try {
      const v = localStorage.getItem(ACC_KEY);
      return v === 'pets' || v === 'themes' ? v : null;
    } catch { return null; }
  });
  const toggleSection = (id: ShopSection) => {
    sfx.select();
    setOpenSection((prev) => {
      const next = prev === id ? null : id;
      try {
        if (next) localStorage.setItem(ACC_KEY, next);
        else localStorage.removeItem(ACC_KEY);
      } catch { /* storage lleno/privado: la preferencia simplemente no persiste */ }
      return next;
    });
  };

  // FEAT-01 §6 / Doc. Maestro §III.8: "Probar 10s" — la vista previa del tema
  // se revierte sola a los 10 segundos (con cuenta atrás visible en la barra).
  const [previewLeft, setPreviewLeft] = useState(0);
  const previewEndRef = useRef(0);
  const previewTimerRef = useRef<number | undefined>(undefined);
  const stopPreviewTimer = () => { window.clearInterval(previewTimerRef.current); previewTimerRef.current = undefined; };
  const closePreview = () => { stopPreviewTimer(); setPreviewTheme(null); setPreviewLeft(0); };
  const startPreview = (id: string) => {
    setPreviewTheme(id); sfx.select();
    stopPreviewTimer();
    previewEndRef.current = Date.now() + 10_000;
    setPreviewLeft(10);
    previewTimerRef.current = window.setInterval(() => {
      const left = Math.ceil((previewEndRef.current - Date.now()) / 1000);
      if (left <= 0) closePreview();
      else setPreviewLeft(left);
    }, 250);
  };
  useEffect(() => () => stopPreviewTimer(), []);

  // TC-FIX-002 §3: precargar assets de TODOS los temas al entrar a la Tienda
  // (equipar/probar después no descarga nada: el cambio es instantáneo).
  useEffect(() => { preloadThemeAssets(); }, []);

  useEffect(() => {
    if (child) { setPlayPrices(null); setPricesReady(true); return; }
    let live = true;
    loadPlayPrices().then((prices) => {
      if (!live) return;
      setPlayPrices(prices);
      setPricesReady(true);
    });
    return () => { live = false; };
  }, [child]);

  // Vista previa de tema: aplica el data-theme temporalmente y lo
  // restaura al salir de la vista previa o desmontar la Tienda.
  // TC-FIX-002: el cleanup lee el tema SIEMPRE del ref (valor vigente) —
  // con deps [previewTheme] el closure capturaba el tema de montaje y al
  // salir de la Tienda REVERTÍA el tema recién equipado (BUG-02).
  const themeRef = useRef(state.theme);
  themeRef.current = state.theme;
  useEffect(() => {
    if (previewTheme) applyTheme(previewTheme);
    else applyTheme(themeRef.current);
    return () => { applyTheme(themeRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewTheme]);

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2200); };

  const buyBooster = (k: 'fan' | 'hint' | 'hammer', price: number) => {
    if (spendCoins(price)) { addBooster(k, 1); sfx.coin(); flash(t('shop.toastBought')); }
    else { sfx.wrong(); flash(t('shop.toastNoCoins')); }
  };

  const buyHearts = () => {
    if (state.hearts >= effectiveMaxHearts(state.pets)) { flash(t('shop.heartsFull')); return; }
    if (spendCoins(300)) { addHearts(MAX_HEARTS); sfx.heart(); flash(t('shop.toastBought')); }
    else { sfx.wrong(); flash(t('shop.toastNoCoins')); }
  };

  /** Vidas por video recompensado (AdMob rewarded / simulado en web). */
  const watchForHearts = async () => {
    if (watchingHearts) return;
    setWatchingHearts(true);
    const earned = await ads.rewarded(t('lives.watchCta'));
    setWatchingHearts(false);
    if (earned) { addHearts(MAX_HEARTS); sfx.heart(); flash(t('shop.toastBought')); }
  };

  // SEC-001: la compra SOLO se concede tras verificación del SERVIDOR.
  // El cliente ya no ejecuta addCoins/setNoAds por sí mismo: inicia la compra
  // nativa, envía el purchaseToken a trpc.billing.verifyPurchase y aplica el
  // beneficio únicamente con granted:true. Sin plugin nativo o sin verificación
  // del servidor → compra rechazada (la tienda deja de ser una maqueta).
  const confirmPurchase = async () => {
    if (!pending || purchasing) return;
    if (child || !getAuth()) {
      sfx.wrong();
      flash(child ? t('account.childBlocked') : t('shop.needAccount'));
      return;
    }
    setPurchasing(true);
    try {
      const grant = await purchaseAndVerify(pending.productId, (input) => trpcVanilla.billing.verifyPurchase.mutate(input));
      if (grant.kind === 'coins') {
        const amt = grant.amount || (pending.kind === 'coins' ? pending.amount : 0);
        addCoins(amt); flash(t('mg.coinsPlus', { n: amt }));
      }
      else { setNoAds(); flash(t('shop.premiumOwned')); }
      sfx.unlock();
      setPending(null);
    } catch (err) {
      sfx.wrong();
      flash(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setPurchasing(false);
    }
  };

  const COIN_PACKS = [
    { amount: 500, label: t('shop.pack1'), productId: 'coins_500' },
    { amount: 1500, label: t('shop.pack2'), productId: 'coins_1500' },
    { amount: 5000, label: t('shop.pack3'), productId: 'coins_5000' },
  ];

  const playPrice = (productId: string) => playPrices?.[productId] ?? null;
  const askPurchase = (pendingNext: Pending) => {
    if (child) { flash(t('account.childBlocked')); return; }
    if (!getAuth()) { sfx.wrong(); flash(t('shop.needAccount')); return; }
    setPending(pendingNext);
  };

  const BOOSTERS = [
    { k: 'fan' as const, icon: Shuffle, name: t('booster.fan'), price: 100, desc: t('shop.fanDesc') },
    { k: 'hint' as const, icon: Lightbulb, name: t('booster.hint'), price: 150, desc: t('shop.hintDesc') },
    { k: 'hammer' as const, icon: Hammer, name: t('booster.hammer'), price: 200, desc: t('shop.hammerDesc') },
  ];

  return (
    <div className="h-full overflow-y-auto pb-44 pt-20 bg-candy-sky">
      <div className="mx-auto max-w-md px-4">
        <h2 className="font-display font-extrabold text-2xl text-onbg text-center">{t('shop.title')}</h2>
        <p className="text-center text-sm font-semibold text-onbg/50 mt-1 mb-5 flex items-center justify-center gap-1.5">
          <Pearl className="w-4 h-4" /> {t('shop.youHave', { n: state.coins })}
        </p>

        {/* Premium: El Elefante Sabio — sin anuncios, vidas infinitas, minijuegos y multi-idioma */}
        <div className="card-float p-5 mb-4 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-candy-grape to-candy-choco flex items-center justify-center shrink-0 tile-3d overflow-hidden">
            <Elephant size={44} />
          </div>
          <div className="flex-1">
            <h3 className="font-display font-extrabold text-candy-choco">{t('shop.premium')}</h3>
            <p className="text-xs font-semibold text-candy-choco/55 leading-snug">{t('shop.premiumDesc')}</p>
          </div>
          {state.noAds ? (
            <span className="font-display font-bold text-sm text-candy-mint bg-emerald-50 rounded-full px-3 py-1.5 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> {t('shop.owned')}
            </span>
          ) : playPrice('premium_noads') ? (
            <button onClick={() => askPurchase({ kind: 'noads', price: playPrice('premium_noads')!, productId: 'premium_noads' })}
              className="btn-candy rounded-xl bg-gradient-to-b from-candy-grape to-slate-600 px-4 py-2.5 text-sm">
              {playPrice('premium_noads')}
            </button>
          ) : (
            <span className="font-display font-bold text-xs text-candy-choco/50 bg-slate-50 rounded-full px-3 py-2 text-center max-w-[9rem]">
              {pricesReady ? t('shop.unavailable') : '…'}
            </span>
          )}
        </div>

        {/* Vidas */}
        <div className="card-float p-5 mb-4">
          <h3 className="font-display font-extrabold text-candy-choco flex items-center gap-2 mb-3">
            <ThemeIcon name="heart" className="w-5 h-5" />
            {state.noAds ? t('shop.heartsInf') : t('shop.hearts', { n: state.hearts, m: effectiveMaxHearts(state.pets) })}
          </h3>
          {state.noAds ? (
            <p className="flex items-center gap-2 text-sm font-bold text-candy-choco/60 bg-slate-50 rounded-xl px-3 py-2.5">
              <InfinityIcon className="w-4 h-4 text-candy-grape" /> {t('lives.infDesc')}
            </p>
          ) : (
            <div className="flex gap-2">
              <button onClick={buyHearts}
                className="btn-candy flex-1 rounded-xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-2.5 text-sm">
                {t('shop.fill', { n: 300 })}
              </button>
              <button onClick={watchForHearts} disabled={watchingHearts}
                className="btn-candy flex-1 rounded-xl bg-gradient-to-b from-candy-blueberry to-blue-500 py-2.5 text-sm flex items-center justify-center gap-1.5 disabled:opacity-60">
                <Play className="w-4 h-4" /> {t('shop.watchAd')}
              </button>
            </div>
          )}
        </div>

        {/* Boosters */}
        <div className="card-float p-5 mb-4">
          <h3 className="font-display font-extrabold text-candy-choco flex items-center gap-2 mb-3">
            <Gift className="w-5 h-5 text-candy-orange" /> {t('shop.boosters')}
          </h3>
          <div className="space-y-2.5">
            {BOOSTERS.map(({ k, icon: Icon, name, price, desc }) => (
              <div key={k} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-candy-orange" />
                </div>
                <div className="flex-1">
                  <p className="font-display font-bold text-sm text-candy-choco">{name} <span className="text-candy-choco/40">×{state.boosters[k]}</span></p>
                  <p className="text-[11px] font-semibold text-candy-choco/50">{desc}</p>
                </div>
                <button onClick={() => buyBooster(k, price)}
                  className="btn-candy rounded-xl bg-gradient-to-b from-candy-mint to-candy-mintdark px-3 py-2 min-h-[44px] text-sm flex items-center gap-1">
                  {price} <Pearl className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Avatares: ELIMINADO en TAREA-02 (Meitian3) — el avatar del jugador
            ES la mascota equipada; no hay sistema paralelo. La migración
            retroactiva §IV.8.4 convierte avatares antiguos en mascotas. */}

        {/* Mascotas (Parte IV): perks con números exactos, vínculo visible — FEAT-01: acordeón */}
        <Accordion
          id="pets"
          title={t('shop.pets')}
          count={PETS.length}
          open={openSection === 'pets'}
          onToggle={() => toggleSection('pets')}
          icon={<PawPrint className="w-5 h-5 text-candy-orange" />}
          preview={
            <span className="flex -space-x-1.5">
              {(state.pets.equipped ? [state.pets.equipped, ...PETS.filter((p) => p.id !== state.pets.equipped).map((p) => p.id)] : PETS.map((p) => p.id))
                .slice(0, 3)
                .map((pid) => <PetAvatar key={pid} id={pid} size={26} tier={0} />)}
            </span>
          }
        >
          <div className="flex flex-col gap-3">
            {PETS.map((p) => {
              const owned = state.pets.owned.includes(p.id);
              const equipped = state.pets.equipped === p.id;
              const tier = bondTier(state.pets.bond[p.id] ?? 0);
              const name = t(`pet.name.${p.id}`);
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl p-3 flex items-center gap-3 transition-all ${
                    equipped
                      ? 'bg-emerald-50 ring-2 ring-candy-mint'
                      : RARITY_CARD[p.rarity]
                  }`}
                >
                  <PetAvatar id={p.id} size={56} tier={owned ? tier : 0} />
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-extrabold text-candy-choco text-sm leading-tight">
                      {name}
                      <span className={`ml-1.5 text-[10px] font-bold uppercase ${
                        p.rarity === 'epica' ? 'text-candy-grape' : p.rarity === 'rara' ? 'text-candy-blueberry' : 'text-candy-choco/40'
                      }`}>{t(`pet.rarity.${p.rarity}`)}</span>
                    </p>
                    <p className="text-[11px] font-semibold text-candy-choco/60 leading-snug">{t(`pet.lore.${p.id}`)}</p>
                    <p className="text-[11px] font-extrabold text-candy-mintdark mt-0.5">
                      {perkText(p.id, owned ? tier : 0)}
                      {owned && tier < 2 && (
                        <span className="text-candy-choco/45 font-bold"> → {perkText(p.id, tier + 1)}</span>
                      )}
                    </p>
                    {owned && (
                      <p className="text-[10px] font-bold text-candy-choco/45">
                        {t(BOND_TIER_KEY[tier])} · {t('pet.bondPts', { n: state.pets.bond[p.id] ?? 0 })}
                      </p>
                    )}
                  </div>
                  {equipped ? (
                    <span className="flex items-center gap-0.5 text-[11px] font-bold text-candy-mintdark shrink-0">
                      <Check className="w-3.5 h-3.5" /> {t('pet.equipped')}
                    </span>
                  ) : owned ? (
                    <button
                      onClick={() => { equipPet(p.id); sfx.select(); flash(t('shop.equipToast', { name })); }}
                      className="btn-candy rounded-xl bg-gradient-to-b from-candy-mint to-candy-mintdark px-3 py-2 text-xs shrink-0"
                    >
                      {t('pet.equip')}
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        if (buyPet(p.id)) { sfx.unlock(); flash(t('shop.yoursToast', { name })); }
                        else { sfx.wrong(); flash(t('shop.toastNoCoins')); }
                      }}
                      aria-label={`${t('pet.adopt')} ${name} (${p.price})`}
                      className="btn-candy rounded-xl bg-gradient-to-b from-candy-gold to-candy-orange px-3 py-2 min-h-[44px] text-xs flex items-center gap-1 shrink-0"
                    >
                      {p.price} <Pearl className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </Accordion>

        {/* Temas visuales — FEAT-01: acordeón con grid + "Probar 10s" */}
        <Accordion
          id="themes"
          title={t('shop.themes')}
          count={THEMES.length}
          open={openSection === 'themes'}
          onToggle={() => toggleSection('themes')}
          icon={<Palette className="w-5 h-5 text-candy-pink" />}
          preview={
            <span className="flex -space-x-1.5">
              {THEMES.slice(0, 3).map((th) => (
                <img
                  key={th.id}
                  src={th.preview}
                  alt=""
                  aria-hidden
                  className="w-6 h-9 rounded-md object-cover ring-2 ring-white"
                  loading="lazy"
                />
              ))}
            </span>
          }
        >
          <p className="text-xs font-semibold text-candy-choco/50 mb-3">{t('shop.themesDesc')}</p>
          <div className="flex flex-col gap-3">
            {THEMES.map((th) => {
              const owned = state.themesOwned.includes(th.id);
              const active = state.theme === th.id;
              return (
                <div
                  key={th.id}
                  className={`flex items-center gap-3 rounded-2xl p-2.5 transition-all ${
                    active ? 'bg-emerald-50 ring-2 ring-candy-mint' : 'bg-sky-50/60'
                  }`}
                >
                  <img
                    src={th.preview}
                    alt={t(`theme.${th.id}.name`)}
                    className="w-14 h-24 rounded-xl object-cover tile-3d shrink-0"
                    loading="lazy"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-extrabold text-sm text-candy-choco leading-tight">{t(`theme.${th.id}.name`)}</p>
                    <p className="text-[11px] font-semibold text-candy-choco/55 leading-snug mt-0.5">{t(`theme.${th.id}.desc`)}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      {active ? (
                        <span className="flex items-center gap-0.5 text-[11px] font-bold text-candy-mintdark">
                          <Check className="w-3.5 h-3.5" />{t('shop.equipped')}
                        </span>
                      ) : owned ? (
                        <button
                          onClick={() => { closePreview(); setTheme(th.id); sfx.select(); flash(t('theme.toastApplied')); }}
                          className="text-[11px] font-bold text-candy-mintdark bg-candy-mint/15 rounded-full px-2.5 py-1 min-h-[44px] inline-flex items-center cursor-pointer active:scale-95"
                        >
                          {t('theme.use')}
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              if (buyTheme(th.id, th.price)) { sfx.unlock(); closePreview(); flash(t('theme.toastBought')); }
                              else { sfx.wrong(); flash(t('shop.toastNoCoins')); }
                            }}
                            className="flex items-center gap-1 text-[11px] font-bold text-white bg-gradient-to-b from-candy-pink to-candy-pinkdark rounded-full px-2.5 py-1 min-h-[44px] cursor-pointer active:scale-95"
                          >
                            {th.price} <Pearl className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => startPreview(th.id)}
                            className="flex items-center gap-1 text-[11px] font-bold text-candy-choco/70 bg-white/80 rounded-full px-2.5 py-1 min-h-[44px] cursor-pointer active:scale-95"
                          >
                            <Eye className="w-3 h-3" /> {t('theme.try')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Accordion>

        {/* Paquetes de monedas */}
        <div className="card-float p-5">
          <h3 className="font-display font-extrabold text-candy-choco flex items-center gap-2 mb-3">
            <Pearl className="w-5 h-5" /> {t('shop.coinsSection')}
          </h3>
          <div className="space-y-2.5">
            {COIN_PACKS.map((p) => (
              <div key={p.amount} className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center font-display font-extrabold text-candy-pink text-xs">
                  {p.amount >= 1000 ? `${p.amount / 1000}k` : p.amount}
                </div>
                <p className="flex-1 font-display font-bold text-sm text-candy-choco">{p.label}</p>
                {playPrice(p.productId) ? (
                <button onClick={() => askPurchase({ kind: 'coins', amount: p.amount, price: playPrice(p.productId)!, label: p.label, productId: p.productId })}
                  className="btn-candy rounded-xl bg-gradient-to-b from-candy-gold to-candy-orange px-4 py-2 min-h-[44px] text-sm flex items-center">
                  {playPrice(p.productId)}
                </button>
                ) : (
                  <span className="font-display font-bold text-xs text-candy-choco/45 px-2">
                    {pricesReady ? t('shop.unavailable') : '…'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Banner AdMob inferior (oculto con Premium) */}
      <BannerAd />

      {/* Confirmación de compra: se verifica el recibo en el servidor antes de conceder nada */}
      <Modal open={!!pending} onClose={() => setPending(null)}>
        {pending && (
          <div className="text-center">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-candy-gold to-slate-400 flex items-center justify-center mb-3">
              <Pearl className="w-8 h-8" />
            </div>
            <h3 className="font-display font-extrabold text-2xl text-candy-choco">{t('shop.buyTitle')}</h3>
            <p className="font-semibold text-candy-choco/60 mt-1 text-sm">
              {pending.kind === 'coins'
                ? `${pending.label} (${t('mg.coinsPlus', { n: pending.amount })})`
                : t('shop.premium')} · {pending.price}
            </p>
            <p className="text-[11px] font-semibold text-candy-choco/40 mt-2">{t('shop.buyDesc')}</p>
            <div className="flex gap-2.5 mt-5">
              <button onClick={() => setPending(null)}
                className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-slate-300 to-slate-400 py-3">
                {t('common.cancel')}
              </button>
              <button onClick={confirmPurchase} disabled={purchasing}
                className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3 disabled:opacity-50">
                {purchasing ? '…' : t('shop.buyConfirm')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Barra de vista previa de tema */}
      {previewTheme && (
        <div className="fixed bottom-24 inset-x-0 z-50 flex justify-center px-4">
          <div className="anim-pop flex items-center gap-2 bg-candy-choco/95 text-white rounded-full pl-4 pr-1.5 py-1.5 shadow-2xl">
            <Eye className="w-4 h-4 opacity-80" />
            <span className="font-display font-bold text-xs">
              {t('theme.previewing')}: {t(`theme.${previewTheme}.name`)} · <span className="tabular-nums">{previewLeft}s</span>
            </span>
            {!state.themesOwned.includes(previewTheme) && (
              <button
                onClick={() => {
                  const th = THEMES.find((x) => x.id === previewTheme);
                  if (th && buyTheme(th.id, th.price)) { sfx.unlock(); closePreview(); flash(t('theme.toastBought')); }
                  else { sfx.wrong(); flash(t('shop.toastNoCoins')); }
                }}
                className="flex items-center gap-1 font-display font-bold text-xs bg-candy-mint text-candy-choco rounded-full px-3 py-1.5 cursor-pointer active:scale-95"
              >
                {THEMES.find((x) => x.id === previewTheme)?.price} <Pearl className="w-3 h-3" />
              </button>
            )}
            <button
              onClick={closePreview}
              aria-label={t('theme.exitPreview')}
              className="w-7 h-7 flex items-center justify-center rounded-full bg-white/15 cursor-pointer active:scale-95"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-40 inset-x-0 z-40 flex justify-center pointer-events-none">
          <span className="anim-pop bg-candy-choco text-white font-display font-bold text-sm rounded-full px-5 py-2.5 shadow-xl">{toast}</span>
        </div>
      )}
    </div>
  );
}
