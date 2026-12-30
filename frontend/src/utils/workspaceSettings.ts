export type CurrencyCode = 'INR' | 'USD';

export interface MetaAdsSettings {
  monthlyBudget: number;
  amountSpent: number;
  currency: CurrencyCode;
  activeCampaign: string;
  updatedAt: string | null;
}

export interface AdminProfileSettings {
  phone: string;
  email: string;
  location: string;
  organization: string;
}

export interface IntegrationConnectionItem {
  connected: boolean;
  account: string;
  detail: string;
}

export interface IntegrationConnections {
  gmail: IntegrationConnectionItem;
  whatsapp: IntegrationConnectionItem;
  metaAds: IntegrationConnectionItem;
}

const META_STORAGE_KEY = 'bizleap_meta_ads_settings_v1';
const PROFILE_STORAGE_KEY = 'bizleap_admin_profile_v1';
const INTEGRATIONS_STORAGE_KEY = 'bizleap_integrations_v1';

const DEFAULT_META_SETTINGS: MetaAdsSettings = {
  monthlyBudget: 0,
  amountSpent: 0,
  currency: 'INR',
  activeCampaign: 'Meta Lead Generation',
  updatedAt: null,
};

const DEFAULT_ADMIN_PROFILE: AdminProfileSettings = {
  phone: '',
  email: 'admin@bizleap.in',
  location: 'India',
  organization: 'BizLeap',
};

const DEFAULT_INTEGRATIONS: IntegrationConnections = {
  gmail: {
    connected: true,
    account: '',
    detail: 'Inbound Gmail enquiry sync via n8n',
  },
  whatsapp: {
    connected: false,
    account: '',
    detail: 'WhatsApp Business outreach & consent',
  },
  metaAds: {
    connected: false,
    account: '',
    detail: 'Facebook & Instagram Lead Ads account',
  },
};

export function loadMetaAdsSettings(): MetaAdsSettings {
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return DEFAULT_META_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MetaAdsSettings>;
    return {
      monthlyBudget:
        typeof parsed.monthlyBudget === 'number' && parsed.monthlyBudget >= 0
          ? parsed.monthlyBudget
          : 0,
      amountSpent:
        typeof parsed.amountSpent === 'number' && parsed.amountSpent >= 0
          ? parsed.amountSpent
          : 0,
      currency: parsed.currency === 'USD' ? 'USD' : 'INR',
      activeCampaign:
        typeof parsed.activeCampaign === 'string' && parsed.activeCampaign.trim()
          ? parsed.activeCampaign.trim()
          : DEFAULT_META_SETTINGS.activeCampaign,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return DEFAULT_META_SETTINGS;
  }
}

export function saveMetaAdsSettings(next: MetaAdsSettings): MetaAdsSettings {
  const normalized: MetaAdsSettings = {
    monthlyBudget: Math.max(0, Number(next.monthlyBudget) || 0),
    amountSpent: Math.max(0, Number(next.amountSpent) || 0),
    currency: next.currency === 'USD' ? 'USD' : 'INR',
    activeCampaign: next.activeCampaign.trim() || DEFAULT_META_SETTINGS.activeCampaign,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function resetMetaAdsSettings(): MetaAdsSettings {
  try {
    window.localStorage.removeItem(META_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_META_SETTINGS;
}

export function loadAdminProfileSettings(): AdminProfileSettings {
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_PROFILE;
    const parsed = JSON.parse(raw) as Partial<AdminProfileSettings>;
    return {
      phone: typeof parsed.phone === 'string' ? parsed.phone.trim() : DEFAULT_ADMIN_PROFILE.phone,
      email:
        typeof parsed.email === 'string' && parsed.email.trim()
          ? parsed.email.trim()
          : DEFAULT_ADMIN_PROFILE.email,
      location:
        typeof parsed.location === 'string' && parsed.location.trim()
          ? parsed.location.trim()
          : DEFAULT_ADMIN_PROFILE.location,
      organization:
        typeof parsed.organization === 'string' && parsed.organization.trim()
          ? parsed.organization.trim()
          : DEFAULT_ADMIN_PROFILE.organization,
    };
  } catch {
    return DEFAULT_ADMIN_PROFILE;
  }
}

export function saveAdminProfileSettings(next: AdminProfileSettings): AdminProfileSettings {
  const normalized: AdminProfileSettings = {
    phone: next.phone.trim(),
    email: next.email.trim() || DEFAULT_ADMIN_PROFILE.email,
    location: next.location.trim() || DEFAULT_ADMIN_PROFILE.location,
    organization: next.organization.trim() || DEFAULT_ADMIN_PROFILE.organization,
  };
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function loadIntegrationConnections(): IntegrationConnections {
  try {
    const raw = window.localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) return DEFAULT_INTEGRATIONS;
    const parsed = JSON.parse(raw) as Partial<IntegrationConnections>;
    return {
      gmail: { ...DEFAULT_INTEGRATIONS.gmail, ...(parsed.gmail || {}) },
      whatsapp: { ...DEFAULT_INTEGRATIONS.whatsapp, ...(parsed.whatsapp || {}) },
      metaAds: { ...DEFAULT_INTEGRATIONS.metaAds, ...(parsed.metaAds || {}) },
    };
  } catch {
    return DEFAULT_INTEGRATIONS;
  }
}

export function saveIntegrationConnections(
  next: IntegrationConnections
): IntegrationConnections {
  const normalized: IntegrationConnections = {
    gmail: {
      connected: Boolean(next.gmail.connected),
      account: next.gmail.account.trim(),
      detail: next.gmail.detail.trim() || DEFAULT_INTEGRATIONS.gmail.detail,
    },
    whatsapp: {
      connected: Boolean(next.whatsapp.connected),
      account: next.whatsapp.account.trim(),
      detail: next.whatsapp.detail.trim() || DEFAULT_INTEGRATIONS.whatsapp.detail,
    },
    metaAds: {
      connected: Boolean(next.metaAds.connected),
      account: next.metaAds.account.trim(),
      detail: next.metaAds.detail.trim() || DEFAULT_INTEGRATIONS.metaAds.detail,
    },
  };
  try {
    window.localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function formatCurrencyAmount(amount: number, currency: CurrencyCode): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
