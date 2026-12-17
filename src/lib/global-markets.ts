export type GlobalCountry = { code: string; name: string; dialCode: string; currency: string; locale: string; };

export const GLOBAL_COUNTRIES: GlobalCountry[] = [
  { code: "IN", name: "India", dialCode: "+91", currency: "INR", locale: "en-IN" },
  { code: "AE", name: "United Arab Emirates", dialCode: "+971", currency: "AED", locale: "en-AE" },
  { code: "GB", name: "United Kingdom", dialCode: "+44", currency: "GBP", locale: "en-GB" },
  { code: "US", name: "United States", dialCode: "+1", currency: "USD", locale: "en-US" },
  { code: "CA", name: "Canada", dialCode: "+1", currency: "CAD", locale: "en-CA" },
  { code: "AU", name: "Australia", dialCode: "+61", currency: "AUD", locale: "en-AU" },
];

export const DEFAULT_COUNTRY = GLOBAL_COUNTRIES[0];

export function getGlobalCountry(code?: string | null): GlobalCountry {
  return GLOBAL_COUNTRIES.find((country) => country.code === code?.toUpperCase()) ?? DEFAULT_COUNTRY;
}

export function formatGlobalCurrency(amountMinor: number, currency: string, locale?: string): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "INR";
  const resolvedLocale = locale ?? GLOBAL_COUNTRIES.find((country) => country.currency === safeCurrency)?.locale ?? "en";
  return new Intl.NumberFormat(resolvedLocale, {
    style: "currency",
    currency: safeCurrency,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

// This is display infrastructure only. A country/currency entry does not mean
// that HumanLink has enabled local checkout, donation collection, or payouts.
export const INTERNATIONAL_MARKETS_ENABLED = false;
