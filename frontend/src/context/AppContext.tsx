import React, { createContext, useContext, useState, useEffect } from 'react';
import { Currency, City, Province } from '../types';
import { api } from '../lib/api';

type Language = 'fr' | 'en' | 'sw';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  currency: Currency;
  setCurrency: (curr: Currency) => void;
  exchangeRate: number;
  formatPrice: (amount: number, origCurrency?: Currency) => string;
  t: (key: string) => string;
  tr: (fr: string, en: string, sw: string) => string;
  provinces: Province[];
  cities: City[];
  selectedCity: string;
  setSelectedCity: (cityId: string) => void;
  favorites: Set<string>;
  toggleFavorite: (listingType: 'property' | 'vehicle', id: string) => Promise<void>;
  isFavorite: (id: string) => boolean;
}

const translations: Record<Language, Record<string, string>> = {
  fr: {
    'brand.name': 'Les Commissionaires',
    'brand.slogan': '« Votre confiance, notre commission. »',
    'nav.home': 'Accueil',
    'nav.immobilier': 'Immobilier',
    'nav.automobile': 'Automobile',
    'nav.publish': 'Déposer une annonce',
    'nav.messages': 'Messages',
    'nav.dashboard': 'Mon Espace',
    'nav.admin': 'Administration',
    'nav.login': 'Connexion',
    'nav.logout': 'Déconnexion',
    'hero.title': 'La référence de l’Immobilier et de l’Automobile en RD Congo',
    'hero.subtitle': 'Maisons, parcelles, villas et véhicules certifiés par nos commissionnaires agréés à Goma, Bukavu, Kinshasa et Lubumbashi.',
    'sec.real_estate': 'IMMOBILIER',
    'sec.automotive': 'AUTOMOBILE',
    'common.all_cities': 'Toutes les villes',
    'common.search': 'Rechercher',
    'common.filters': 'Filtres',
    'common.sale': 'Vente',
    'common.rent': 'Location',
    'common.verified': 'Certifié LC',
    'common.book_visit': 'Réserver une visite',
    'common.book_inspection': 'Demander une inspection',
    'common.test_drive': 'Essai routier',
    'common.make_offer': 'Faire une offre',
    'common.contact_agent': 'Contacter le commissionnaire',
    'common.per_month': '/mois',
    'common.view_details': 'Voir les détails'
  },
  en: {
    'brand.name': 'Les Commissionaires',
    'brand.slogan': '“Your trust, our commission.”',
    'nav.home': 'Home',
    'nav.immobilier': 'Real Estate',
    'nav.automobile': 'Automotive',
    'nav.publish': 'Post Listing',
    'nav.messages': 'Messages',
    'nav.dashboard': 'My Account',
    'nav.admin': 'Administration',
    'nav.login': 'Sign In',
    'nav.logout': 'Sign Out',
    'hero.title': 'The Trusted Real Estate & Automotive Marketplace in DR Congo',
    'hero.subtitle': 'Houses, apartments, plots, and certified vehicles inspected by accredited commissionaires in Goma, Bukavu, Kinshasa, and Lubumbashi.',
    'sec.real_estate': 'REAL ESTATE',
    'sec.automotive': 'AUTOMOBILE',
    'common.all_cities': 'All Cities',
    'common.search': 'Search',
    'common.filters': 'Filters',
    'common.sale': 'For Sale',
    'common.rent': 'For Rent',
    'common.verified': 'LC Verified',
    'common.book_visit': 'Schedule a Visit',
    'common.book_inspection': 'Request Inspection',
    'common.test_drive': 'Test Drive',
    'common.make_offer': 'Make an Offer',
    'common.contact_agent': 'Contact Commissionaire',
    'common.per_month': '/month',
    'common.view_details': 'View Details'
  },
  sw: {
    'brand.name': 'Les Commissionaires',
    'brand.slogan': '« Uaminifu wenu, kamisheni yetu. »',
    'nav.home': 'Mwanzo',
    'nav.immobilier': 'Nyumba na Viwanja',
    'nav.automobile': 'Magari',
    'nav.publish': 'Weka Tangazo',
    'nav.messages': 'Ujumbe',
    'nav.dashboard': 'Akaunti Yangu',
    'nav.admin': 'Utawala',
    'nav.login': 'Ingia',
    'nav.logout': 'Toka',
    'hero.title': 'Soko Kuu la Nyumba na Magari Jamhuri ya Kidemokrasia ya Kongo',
    'hero.subtitle': 'Nyumba, viwanja, na magari yaliyothibitishwa na makomisioneri wetu mjini Goma, Bukavu, Kinshasa na Lubumbashi.',
    'sec.real_estate': 'NYUMBA NA VIWANJA',
    'sec.automotive': 'MAGARI',
    'common.all_cities': 'Miji Yote',
    'common.search': 'Tafuta',
    'common.filters': 'Chuja',
    'common.sale': 'Kuuza',
    'common.rent': 'Kupangisha',
    'common.verified': 'Imethibitishwa LC',
    'common.book_visit': 'Panga Ziara',
    'common.book_inspection': 'Omba Ukaguzi',
    'common.test_drive': 'Jaribu Gari',
    'common.make_offer': 'Toa Bei Yako',
    'common.contact_agent': 'Ongea na Komisioneri',
    'common.per_month': '/mwezi',
    'common.view_details': 'Angalia Zaidi'
  }
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(
    (localStorage.getItem('lc_language') as Language) || 'fr'
  );
  const [currency, setCurrencyState] = useState<Currency>(
    (localStorage.getItem('lc_currency') as Currency) || 'USD'
  );
  const [cities, setCities] = useState<City[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [exchangeRate, setExchangeRate] = useState(2850); // 1 USD = X CDF, refreshed from platform settings

  useEffect(() => {
    api.settings.getPublic().then(res => {
      const configuredRate = Number(res?.settings?.exchange_rate_usd_to_cdf);
      if (res?.success && Number.isFinite(configuredRate) && configuredRate > 0) {
        setExchangeRate(configuredRate);
      }
    }).catch(() => {});
    api.geography.getProvinces().then(res => {
      if (res.success && res.provinces) {
        setProvinces(res.provinces);
      }
    });
    api.geography.getCities().then(res => {
      if (res.success && res.cities) {
        setCities(res.cities);
      }
    });

    // Load initial favorites if user is logged in
    const token = localStorage.getItem('lc_auth_token');
    if (token) {
      api.favorites.getMyFavorites().then(res => {
        if (res.success) {
          const ids = new Set<string>();
          res.properties?.forEach((p: any) => ids.add(p.id));
          res.vehicles?.forEach((v: any) => ids.add(v.id));
          setFavorites(ids);
        }
      });
    }
  }, []);

  const setLanguage = (lang: Language) => {
    localStorage.setItem('lc_language', lang);
    setLanguageState(lang);
  };

  const setCurrency = (curr: Currency) => {
    localStorage.setItem('lc_currency', curr);
    setCurrencyState(curr);
  };

  const t = (key: string): string => {
    return translations[language]?.[key] || translations.fr[key] || key;
  };

  const tr = (fr: string, en: string, sw: string): string => {
    if (language === 'en') return en;
    if (language === 'sw') return sw;
    return fr;
  };

  const formatPrice = (amount: number, origCurrency: Currency = 'USD'): string => {
    let finalAmount = amount;
    if (currency === 'CDF' && origCurrency === 'USD') {
      finalAmount = amount * exchangeRate;
      return `${finalAmount.toLocaleString('fr-CD')} CDF`;
    } else if (currency === 'USD' && origCurrency === 'CDF') {
      finalAmount = amount / exchangeRate;
      return `$ ${finalAmount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
    }

    if (currency === 'CDF') {
      return `${amount.toLocaleString('fr-CD')} CDF`;
    }
    return `$ ${amount.toLocaleString('en-US')}`;
  };

  const isFavorite = (id: string) => favorites.has(id);

  const toggleFavorite = async (listingType: 'property' | 'vehicle', id: string) => {
    const updated = new Set(favorites);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setFavorites(updated);
    try {
      await api.favorites.toggle(listingType, id);
    } catch {
      // ignore
    }
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        currency,
        setCurrency,
        exchangeRate,
        formatPrice,
        t,
        tr,
        provinces,
        cities,
        selectedCity,
        setSelectedCity,
        favorites,
        toggleFavorite,
        isFavorite
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
