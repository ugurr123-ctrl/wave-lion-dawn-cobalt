import { Capacitor } from '@capacitor/core';
import { Purchases, type CustomerInfo, type PurchasesPackage } from '@revenuecat/purchases-capacitor';

export type PremiumPlanId = 'week' | 'month' | 'year';
export type PremiumReceipt = { plan: PremiumPlanId; until: string };
export type StorePlan = { id: PremiumPlanId; name: string; price: string; period: string; package: PurchasesPackage };
export const PREMIUM_INCLUDES = [
  { title: 'Rehber', text: 'Beslenme, egzersiz, ses, nefes, cilt ve günlük yaşam rehberleri.' },
  { title: 'PDF özet', text: 'Döngü ve belirti kayıtlarından kişisel özet.' },
  { title: 'Reklamsız', text: 'Aktif abonelik boyunca reklamsız kullanım.' },
];
export const FREE_LINE = 'Bugün, döngü takvimi, su, belirti ve rapor rakamları ücretsiz kalır.';
let receipt: PremiumReceipt | null = null;
let managementURL: string | null = null;
let configured: Promise<boolean> | undefined;
let checked = false;
let available: StorePlan[] = [];
export function premiumConfigured(): boolean {
  return Capacitor.isNativePlatform() && Boolean(Capacitor.getPlatform() === 'ios'
    ? import.meta.env.VITE_REVENUECAT_IOS_API_KEY : import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY);
}
export function premiumChecked(): boolean { return checked; }
export function premiumSalesEnabled(): boolean { return available.length > 0; }
export function readReceipt(): PremiumReceipt | null { return isPremiumActive() ? receipt : null; }
export function isPremiumActive(now = new Date()): boolean {
  return Boolean(receipt && new Date(receipt.until).getTime() > now.getTime());
}
export function formatUntil(iso: string): string { return new Date(iso).toLocaleDateString('tr-TR'); }
export function planName(id: PremiumPlanId): string { return { week: 'Haftalık', month: 'Aylık', year: 'Yıllık' }[id]; }
function applyCustomer(info: CustomerInfo) {
  const active = info.entitlements.active.floria_premium;
  const match = available.find(p => p.package.product.identifier === active?.productIdentifier);
  // Only the store SDK grants access; localStorage cannot activate a subscription.
  receipt = active?.isActive && active.expirationDate
    ? { plan: match?.id ?? 'month', until: active.expirationDate } : null;
  managementURL = info.managementURL;
  checked = true;
  window.dispatchEvent(new Event('flora-premium'));
}
async function configure(): Promise<boolean> {
  if (!premiumConfigured()) {
    if (!checked) { checked = true; window.dispatchEvent(new Event('flora-premium')); }
    return false;
  }
  if (!configured) configured = (async () => {
    await Purchases.configure({ apiKey: Capacitor.getPlatform() === 'ios'
      ? import.meta.env.VITE_REVENUECAT_IOS_API_KEY : import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY });
    await Purchases.addCustomerInfoUpdateListener(applyCustomer);
    return true;
  })().catch(error => { configured = undefined; throw error; });
  return configured;
}
export async function refreshPremium(): Promise<void> {
  if (!await configure()) return;
  applyCustomer((await Purchases.getCustomerInfo()).customerInfo);
}
export async function loadStorePlans(): Promise<StorePlan[]> {
  if (!await configure()) return [];
  const offerings = await Purchases.getOfferings();
  available = (offerings.current?.availablePackages ?? []).flatMap(pkg => {
    const id: PremiumPlanId | undefined = pkg.packageType === 'WEEKLY' ? 'week'
      : pkg.packageType === 'MONTHLY' ? 'month' : pkg.packageType === 'ANNUAL' ? 'year' : undefined;
    return id ? [{ id, name: planName(id), price: pkg.product.priceString,
      period: { week: 'hafta', month: 'ay', year: 'yıl' }[id], package: pkg }] : [];
  });
  await refreshPremium();
  return available;
}
export async function purchasePlan(id: PremiumPlanId): Promise<PremiumReceipt | null> {
  const plan = available.find(p => p.id === id);
  if (!await configure() || !plan) throw new Error('Mağaza ürünleri henüz kullanıma hazır değil.');
  applyCustomer((await Purchases.purchasePackage({ aPackage: plan.package })).customerInfo);
  return readReceipt();
}
export async function restorePlan(): Promise<PremiumReceipt | null> {
  if (!await configure()) throw new Error('Satın almaları uygulamanın mağaza sürümünde geri yükleyebilirsin.');
  applyCustomer((await Purchases.restorePurchases()).customerInfo);
  return readReceipt();
}
export function subscriptionManagementURL(): string {
  return managementURL ?? (Capacitor.getPlatform() === 'ios' ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions');
}
