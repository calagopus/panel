export interface BrandingSettings {
  icon?: string | null;
  iconLight?: string | null;
  banner?: string | null;
  bannerLight?: string | null;
}

const LEGACY_ICON = '/icon.svg';
const REGEX_ICON = '/regex-mark.png';
const REGEX_ICON_LIGHT = '/regex-mark-light.png';

/** Resolve the configured artwork without replacing custom or explicitly empty banners. */
export function resolveAppIcon(settings: BrandingSettings, isLight: boolean): string {
  const legacyIcon = !settings.icon || settings.icon === LEGACY_ICON;

  if (!isLight) return legacyIcon ? REGEX_ICON : settings.icon!;

  if (settings.iconLight && settings.iconLight !== LEGACY_ICON) return settings.iconLight;
  if (settings.iconLight === LEGACY_ICON || legacyIcon) return REGEX_ICON_LIGHT;

  // A missing light variant follows the configured dark icon, as AppIcon does.
  return settings.icon || REGEX_ICON;
}

/** Resolve a banner for the active color scheme. Null means no banner was configured. */
export function resolveAppBanner(settings: BrandingSettings, isLight: boolean): string | null {
  return (isLight ? settings.bannerLight || settings.banner : settings.banner) || null;
}
