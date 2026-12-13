import { translateDisplay } from '../i18n';
import React, { useEffect, useState } from 'react';
import { adFreePurchaseAvailable, adPrivacyRequired, openAdPrivacy } from '../admob';
import { FREE_LINE, formatUntil, isPremiumActive, planName, PREMIUM_INCLUDES, loadStorePlans, purchasePlan, readReceipt, restorePlan, subscriptionManagementURL, type StorePlan } from '../premium';

export function PremiumGarden({
  compact = false,
  showToast,
  onChange,
}: {
  compact?: boolean;
  showToast?: (title: string, message: string, type?: 'success' | 'info' | 'water') => void;
  onChange?: () => void;
}) {
  const [receipt, setReceipt] = useState(readReceipt);
  const [note, setNote] = useState('');
  const [plans, setPlans] = useState<StorePlan[]>([]);
  const [busy, setBusy] = useState(true);
  const [privacyOptions, setPrivacyOptions] = useState(adPrivacyRequired);
  useEffect(() => {
    let mounted = true;
    const sync = () => setReceipt(readReceipt());
    window.addEventListener('flora-premium', sync);
    const privacySync = () => setPrivacyOptions(adPrivacyRequired());
    window.addEventListener('flora-ad-privacy', privacySync);
    loadStorePlans().then(items => { if (mounted) { setPlans(items); sync(); } })
      .catch(() => { if (mounted) setNote('Mağazaya bağlanılamadı. Biraz sonra tekrar dene.'); })
      .finally(() => { if (mounted) setBusy(false); });
    return () => { mounted = false; window.removeEventListener('flora-premium', sync); window.removeEventListener('flora-ad-privacy', privacySync); };
  }, []);
  const active = isPremiumActive();
  const canBuy = adFreePurchaseAvailable();

  const buy = async (id: StorePlan['id']) => {
    if (busy || active || !adFreePurchaseAvailable()) return;
    setBusy(true);
    try {
    const next = await purchasePlan(id);
    setReceipt(next);
    const message = next ? `Premium açıldı. ${formatUntil(next.until)} tarihine kadar.` : 'Ödemenin mağazada tamamlanması bekleniyor.';
    setNote(message);
    showToast?.('Premium', message, 'success');
    onChange?.();
    } catch (error) {
      if (!(error as { userCancelled?: boolean }).userCancelled) setNote('Satın alma tamamlanamadı. Ücret ve abonelik durumunu mağazadan kontrol edebilirsin.');
    } finally { setBusy(false); }
  };

  const restore = async () => {
    if (busy) return;
    setBusy(true);
    try {
    const found = await restorePlan();
    setReceipt(readReceipt());
    const message = found
      ? `${planName(found.plan)} geri yüklendi. ${formatUntil(found.until)} tarihine kadar.`
      : 'Mağaza hesabında aktif bir abonelik bulunamadı.';
    setNote(message);
    showToast?.(found ? 'Geri yüklendi' : 'Satın alma yok', message, 'info');
    onChange?.();
    } catch { setNote('Satın almalar geri yüklenemedi. Mağaza hesabını ve bağlantını kontrol et.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-b from-[#4a1230] via-[#8e2458] to-[#f3b7c9] text-white p-5 shadow-[0_18px_40px_rgba(142,36,88,0.28)]">
      <span className="absolute left-3 top-3 text-lg">🌸</span>
      <span className="absolute right-4 top-6 text-base">🌺</span>
      <span className="absolute left-6 bottom-5 text-base">🌼</span>
      <span className="absolute right-5 bottom-4 text-lg">🌷</span>
      <span className="absolute left-1/2 top-2 -translate-x-1/2 text-xs opacity-80">✿</span>
      <div className="relative flex flex-col items-center text-center pt-4">
        <div className="w-16 h-16 rounded-full bg-white/15 border border-white/30 flex items-center justify-center text-3xl shadow-[0_0_24px_rgba(255,214,140,0.45)]">
          👑
        </div>
        <p className="mt-3 text-[11px] tracking-[0.22em] uppercase text-rose-100">{translateDisplay("Kraliçe")}</p>
        <h3 className="text-2xl font-semibold tracking-tight">{translateDisplay("Floria Premium")}</h3>
        <p className="mt-2 text-sm text-white/80 max-w-[32ch] leading-relaxed">
          {translateDisplay(active && receipt
            ? `${planName(receipt.plan)} açık. ${formatUntil(receipt.until)} tarihine kadar reklamsız kullanım açık.`
            : 'Premium yalnızca reklamları kaldırır.')}
        </p>
        <ul className="mt-4 w-full space-y-2 text-left">
          {translateDisplay(PREMIUM_INCLUDES.map((item) => (
            <li key={item.title} className="rounded-2xl bg-white/10 border border-white/20 px-3 py-2">
              <p className="text-xs font-semibold">👑 {translateDisplay(item.title)}</p>
              <p className="text-[11px] text-white/80 mt-0.5 leading-relaxed">{translateDisplay(item.text)}</p>
            </li>
          )))}
        </ul>
        <p className="mt-3 text-[11px] text-white/75 leading-relaxed">{translateDisplay(FREE_LINE)}</p>
      </div>
      {translateDisplay(canBuy && plans.length > 0 && <>
      <div className={`relative mt-4 grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-3'}`}>
        {translateDisplay(plans.map((plan) => (
          <button
            key={plan.id}
            type="button"
            disabled={busy || active}
            onClick={() => buy(plan.id)}
            className={`rounded-2xl px-3 py-3 text-left cursor-pointer border ${
              plan.id === 'year' ? 'bg-white text-[#4a1230] border-white' : 'bg-white/10 border-white/25'
            }`}
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wide opacity-70">{translateDisplay("Otomatik yenilenir")}</span>
            <span className="block text-sm font-semibold mt-1">{translateDisplay(plan.name)}</span>
            <span className="block text-lg font-semibold">{translateDisplay(plan.price)} / {translateDisplay(plan.period)}</span>
          </button>
        )))}
      </div>
      <p className="relative mt-3 text-xs text-center">{translateDisplay("Ödeme mağaza hesabından alınır. Abonelik iptal edilene kadar seçilen dönem ve mağazada gösterilen fiyatla yenilenir. İptali mağazanın abonelik ayarlarından yapabilirsin.")}</p>
      </>)}
      {!canBuy && !active && <p className="relative mt-3 text-center text-xs text-white/85">{translateDisplay("Şu anda reklam gösterilmiyor. Reklam kaldırmak için ödeme gerekmez.")}</p>}
      <button type="button" disabled={busy} onClick={restore} className="relative mt-3 min-h-11 w-full text-xs font-semibold underline underline-offset-4 cursor-pointer">{translateDisplay("Satın almayı geri yükle")}</button>
      {translateDisplay(busy && <p className="relative mt-4 text-center text-sm" role="status">{translateDisplay("Mağaza işlemi sürüyor…")}</p>)}
      {translateDisplay(!busy && canBuy && plans.length === 0 && <p className="relative mt-4 text-center text-sm">{translateDisplay("Premium yakında mağazada kullanıma açılacak.")}</p>)}
      <div className="relative mt-3 flex flex-wrap justify-center gap-4 text-xs underline">
        {translateDisplay(active && <a href={subscriptionManagementURL()} target="_blank" rel="noreferrer">{translateDisplay("Aboneliği yönet")}</a>)}
        <a href="https://floria.business/gizlilik/" target="_blank" rel="noreferrer">{translateDisplay("Gizlilik")}</a>
        <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noreferrer">{translateDisplay("Kullanım koşulları")}</a>
      </div>
      {translateDisplay(privacyOptions && <button type="button" className="relative mt-3 min-h-11 w-full text-xs underline" onClick={() => { void openAdPrivacy().catch(() => setNote('Gizlilik seçenekleri açılamadı. Daha sonra tekrar dene.')); }}>{translateDisplay("Reklam gizlilik tercihleri")}</button>)}
      {translateDisplay(note && <p className="relative mt-2 text-center text-[11px] text-white/85">{translateDisplay(note)}</p>)}
    </div>
  );
}

export function PremiumRibbon({ active, onOpen }: { active: boolean; onOpen: () => void }) {
  const receipt = readReceipt();
  if (active && receipt) {
    return (
      <button type="button" onClick={onOpen} className="w-full rounded-[24px] bg-[#4a1230] text-white px-4 py-3 text-left cursor-pointer">
        <p className="text-sm font-semibold">{translateDisplay("👑 Kraliçe açık")}</p>
        <p className="text-[11px] text-white/75 mt-0.5">{translateDisplay(planName(receipt.plan))} · {translateDisplay(formatUntil(receipt.until))}{translateDisplay(" tarihine kadar reklamsız.")}</p>
      </button>
    );
  }
  return (
    <button type="button" onClick={onOpen} className="w-full rounded-[24px] bg-white border border-[#f3c3d4] px-4 py-3 text-left cursor-pointer">
      <p className="text-sm font-semibold text-[#4a1230]">{translateDisplay("👑 Kraliçe planı")}</p>
      <p className="text-[11px] text-[#805062] mt-1">{translateDisplay(FREE_LINE)}</p>
    </button>
  );
}
