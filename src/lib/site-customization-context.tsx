import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createDefaultSiteCustomization,
  mergeSiteCustomization,
  SITE_THEME_PRESETS,
  type SiteCustomizationConfig,
} from './site-customization';

interface SiteCustomizationContextValue {
  config: SiteCustomizationConfig;
  setConfig: (next: SiteCustomizationConfig | Partial<SiteCustomizationConfig>) => void;
  resetToDefaults: () => void;
}

const DEFAULT_CONFIG = createDefaultSiteCustomization();

const SiteCustomizationContext = createContext<SiteCustomizationContextValue>({
  config: DEFAULT_CONFIG,
  setConfig: () => {},
  resetToDefaults: () => {},
});

function radiusValue(radius: SiteCustomizationConfig['theme']['buttonRadius']): string {
  switch (radius) {
    case 'sharp':
      return '6px';
    case 'rounded':
      return '12px';
    case 'pill':
      return '9999px';
    default:
      return '12px';
  }
}

export function SiteCustomizationProvider({
  children,
  initialConfig,
}: {
  children: ReactNode;
  initialConfig?: SiteCustomizationConfig | null;
}) {
  const [config, setConfigState] = useState<SiteCustomizationConfig>(() =>
    mergeSiteCustomization(initialConfig ?? undefined)
  );

  const setConfig = useCallback(
    (next: SiteCustomizationConfig | Partial<SiteCustomizationConfig>) => {
      setConfigState((prev) => mergeSiteCustomization(next, prev));
    },
    []
  );

  const resetToDefaults = useCallback(() => {
    setConfigState(createDefaultSiteCustomization());
  }, []);

  useEffect(() => {
    if (initialConfig) {
      setConfigState(mergeSiteCustomization(initialConfig));
    }
  }, [initialConfig]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const preset =
      SITE_THEME_PRESETS.find((item) => item.id === config.theme.preset) ||
      SITE_THEME_PRESETS[0];
    root.style.setProperty('--site-primary', config.theme.primaryColor || preset.primaryColor);
    root.style.setProperty('--site-gold', config.theme.accentColor || preset.accentColor);
    root.style.setProperty('--site-canvas', config.theme.canvasColor || preset.canvasColor);
    root.style.setProperty('--site-btn-radius', radiusValue(config.theme.buttonRadius));
    root.dataset.themePreset = config.theme.preset;
  }, [config.theme]);

  const value = useMemo(
    () => ({ config, setConfig, resetToDefaults }),
    [config, setConfig, resetToDefaults]
  );

  return (
    <SiteCustomizationContext.Provider value={value}>
      {children}
    </SiteCustomizationContext.Provider>
  );
}

export function useSiteCustomization() {
  return useContext(SiteCustomizationContext);
}
