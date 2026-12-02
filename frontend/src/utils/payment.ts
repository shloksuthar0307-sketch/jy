export const isSafeCheckoutUrl = (urlStr: string): boolean => {
  try {
    const parsed = new URL(urlStr);
    const configuredHost =
      (import.meta as any).env?.VITE_YOUPI_CHECKOUT_HOST || 'checkout.youpi.in';
    const isDev = Boolean((import.meta as any).env?.DEV);

    if (parsed.protocol === 'https:' && parsed.hostname === configuredHost) {
      return true;
    }
    if (
      isDev &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === configuredHost)
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
};
