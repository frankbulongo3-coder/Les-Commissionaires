import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { PropertyListing, Neighborhood } from '../types';
import { PropertyCard } from '../components/PropertyCard';
import {
  Building2,
  Filter,
  Search,
  MapPin,
  SlidersHorizontal,
  X,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';

interface ImmobilierPageProps {
  onNavigate: (tab: string, param?: string) => void;
  initialQuery?: string;
}

export const ImmobilierPage: React.FC<ImmobilierPageProps> = ({ onNavigate, initialQuery = '' }) => {
  const { cities, provinces, t, tr } = useApp();
  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Filters state
  const [search, setSearch] = useState(initialQuery);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('');
  const [transactionType, setTransactionType] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [isFurnished, setIsFurnished] = useState(false);
  const [hasWater, setHasWater] = useState(false);
  const [hasElectricity, setHasElectricity] = useState(false);
  const [hasParking, setHasParking] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [sort, setSort] = useState('newest');

  const fetchProperties = () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (selectedCity) params.city = selectedCity;
    if (selectedNeighborhood) params.neighborhood = selectedNeighborhood;
    if (transactionType) params.transaction_type = transactionType;
    if (category) params.category = category;
    if (minPrice) params.min_price = minPrice;
    if (maxPrice) params.max_price = maxPrice;
    if (bedrooms) params.bedrooms = bedrooms;
    if (isFurnished) params.is_furnished = 'true';
    if (hasWater) params.has_water = 'true';
    if (hasElectricity) params.has_electricity = 'true';
    if (hasParking) params.has_parking = 'true';
    if (isVerified) params.is_verified = 'true';
    if (sort) params.sort = sort;

    api.properties.getAll(params)
      .then(res => {
        if (res.success && res.properties) {
          setProperties(res.properties);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!selectedCity) {
      setNeighborhoods([]);
      setSelectedNeighborhood('');
      return;
    }
    const cityObj = cities.find(c => c.name === selectedCity || c.id === selectedCity);
    api.geography.getNeighborhoods(cityObj?.id)
      .then(res => {
        if (res.success && Array.isArray(res.neighborhoods)) {
          setNeighborhoods(res.neighborhoods);
          if (selectedNeighborhood && !res.neighborhoods.some((n: Neighborhood) => n.name === selectedNeighborhood || n.id === selectedNeighborhood)) {
            setSelectedNeighborhood('');
          }
        }
      })
      .catch(() => {});
  }, [selectedCity, cities]);

  useEffect(() => {
    fetchProperties();
  }, [selectedCity, selectedNeighborhood, transactionType, category, minPrice, maxPrice, bedrooms, isFurnished, hasWater, hasElectricity, hasParking, isVerified, sort]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedProvince('');
    setSelectedCity('');
    setSelectedNeighborhood('');
    setTransactionType('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setBedrooms('');
    setIsFurnished(false);
    setHasWater(false);
    setHasElectricity(false);
    setHasParking(false);
    setIsVerified(false);
    setSort('newest');
  };

  const selectedProvinceObj = provinces.find(province => province.id === selectedProvince);
  const citiesForProvince = cities.filter(city =>
    !selectedProvince ||
    city.province_id === selectedProvince ||
    (selectedProvinceObj && city.province === selectedProvinceObj.name)
  );
  const selectedCityName = cities.find(city => city.id === selectedCity)?.name || selectedCity;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

      {/* Header & Quick stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
            <Building2 className="w-4 h-4" />
            <span>{tr('Secteur 1', 'Sector 1', 'Sekta 1')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {tr('Marché Immobilier', 'Real Estate Market', 'Soko la Nyumba na Viwanja')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {tr('Maisons, villas, appartements, bureaux et terrains vérifiés à Goma, Bukavu, Kinshasa et Lubumbashi.', 'Verified houses, villas, apartments, offices, and plots in Goma, Bukavu, Kinshasa, and Lubumbashi.', 'Nyumba, vila, fleti, ofisi na viwanja vilivyothibitishwa mjini Goma, Bukavu, Kinshasa na Lubumbashi.')}
          </p>
        </div>

        {/* Search & Mobile Filter Toggle */}
        <div className="flex items-center gap-2">
          <form
            onSubmit={e => { e.preventDefault(); fetchProperties(); }}
            className="flex-1 sm:w-64 relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tr('Recherche par mot-clé...', 'Search by keyword...', 'Tafuta kwa neno...')}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-emerald-600 shadow-xs"
            />
          </form>

          <button
            onClick={() => setFilterDrawerOpen(!filterDrawerOpen)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{t('common.filters')}</span>
          </button>
        </div>
      </div>

      {/* Filter Drawer / Dropdown */}
      {filterDrawerOpen && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg space-y-4 text-xs sm:text-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-emerald-600" />
              <span>{tr('Affiner les résultats immobiliers', 'Refine real estate results', 'Chuja matokeo ya nyumba')}</span>
            </h3>
            <button
              onClick={handleResetFilters}
              className="text-xs text-slate-500 hover:text-emerald-700 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr('Réinitialiser', 'Reset', 'Anza upya')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Province */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Province', 'Province', 'Mkoa')}</label>
              <select
                value={selectedProvince}
                onChange={e => {
                  const nextProvince = e.target.value;
                  setSelectedProvince(nextProvince);
                  const province = provinces.find(p => p.id === nextProvince);
                  const currentCity = cities.find(c => c.id === selectedCity);
                  if (currentCity && nextProvince &&
                      !(currentCity.province_id === nextProvince || currentCity.province === province?.name)) {
                    setSelectedCity('');
                    setNeighborhoods([]);
                  }
                  setSelectedNeighborhood('');
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Toutes les provinces', 'All provinces', 'Mikoa yote')}</option>
                {provinces.map(province => (
                  <option key={province.id} value={province.id}>{province.name}</option>
                ))}
              </select>
            </div>

            {/* City */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Ville / Territoire', 'City / Territory', 'Mji / Wilaya')}</label>
              <select
                value={selectedCity}
                onChange={e => {
                  const nextCityId = e.target.value;
                  setSelectedCity(nextCityId);
                  const city = cities.find(c => c.id === nextCityId);
                  if (city?.province_id) setSelectedProvince(city.province_id);
                  setSelectedNeighborhood('');
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{t('common.all_cities')}</option>
                {citiesForProvince.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.type === 'territoire' ? ' (Territoire)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Quartier / Neighborhood */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Quartier', 'Neighborhood / Quartier', 'Mtaa')}</label>
              <select
                value={selectedNeighborhood}
                onChange={e => setSelectedNeighborhood(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Tous les quartiers', 'All neighborhoods', 'Mitaa yote')}</option>
                {neighborhoods.map(n => (
                  <option key={n.id} value={n.id}>
                    {n.name}{n.commune ? ` (${n.commune})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Transaction Type */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr("Type d'opération", 'Transaction Type', 'Aina ya Biashara')}</label>
              <select
                value={transactionType}
                onChange={e => setTransactionType(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Tous types', 'All types', 'Aina zote')}</option>
                <option value="long_term_rental">{t('common.rent')}</option>
                <option value="sale">{t('common.sale')}</option>
              </select>
            </div>

            {/* Category */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Catégorie de bien', 'Property Category', 'Aina ya Mali')}</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Toutes catégories', 'All categories', 'Aina zote')}</option>
                <option value="house">{tr('Maison', 'House', 'Nyumba')}</option>
                <option value="villa">Villa</option>
                <option value="apartment">{tr('Appartement', 'Apartment', 'Fleti')}</option>
                <option value="furnished_apartment">{tr('Appartement meublé', 'Furnished Apartment', 'Fleti yenye samani')}</option>
                <option value="studio">Studio</option>
                <option value="office">{tr('Bureau commercial', 'Commercial Office', 'Ofisi ya biashara')}</option>
                <option value="warehouse">{tr('Entrepôt', 'Warehouse', 'Ghala')}</option>
                <option value="land_residential">{tr('Terrain résidentiel', 'Residential Land', 'Kiwanja cha makazi')}</option>
              </select>
            </div>

            {/* Bedrooms */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Chambres min.', 'Min. Bedrooms', 'Vyumba visivyopungua')}</label>
              <select
                value={bedrooms}
                onChange={e => setBedrooms(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Indifférent', 'Any', 'Yoyote')}</option>
                <option value="1">1+ {tr('chambre', 'bedroom', 'chumba')}</option>
                <option value="2">2+ {tr('chambres', 'bedrooms', 'vyumba')}</option>
                <option value="3">3+ {tr('chambres', 'bedrooms', 'vyumba')}</option>
                <option value="4">4+ {tr('chambres', 'bedrooms', 'vyumba')}</option>
              </select>
            </div>

            {/* Price Min / Max */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Prix Min ($)', 'Min Price ($)', 'Bei ya Chini ($)')}</label>
              <input
                type="number"
                value={minPrice}
                onChange={e => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Prix Max ($)', 'Max Price ($)', 'Bei ya Juu ($)')}</label>
              <input
                type="number"
                value={maxPrice}
                onChange={e => setMaxPrice(e.target.value)}
                placeholder="Ex: 5000"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              />
            </div>

            {/* Sorting */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Trier par', 'Sort by', 'Panga kwa')}</label>
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="newest">{tr('Plus récent', 'Newest', 'Mpya zaidi')}</option>
                <option value="price_asc">{tr('Prix croissant', 'Price: Low to High', 'Bei: Chini hadi Juu')}</option>
                <option value="price_desc">{tr('Prix décroissant', 'Price: High to Low', 'Bei: Juu hadi Chini')}</option>
              </select>
            </div>

            {/* Verified Only */}
            <div className="flex items-center gap-2 pt-6">
              <label className="flex items-center gap-2 cursor-pointer select-none font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={isVerified}
                  onChange={e => setIsVerified(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{tr('Certifié LC uniquement', 'LC Verified only', 'Imethibitishwa LC pekee')}</span>
              </label>
            </div>
          </div>

          {/* Quick amenity checkboxes */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFurnished}
                onChange={e => setIsFurnished(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>{tr('Meublé', 'Furnished', 'Yenye samani')}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hasWater}
                onChange={e => setHasWater(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>{tr('Eau courante', 'Running Water', 'Maji ya bomba')}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hasElectricity}
                onChange={e => setHasElectricity(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>{tr('Électricité disponible', 'Electricity', 'Umeme upo')}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hasParking}
                onChange={e => setHasParking(e.target.checked)}
                className="rounded text-emerald-600"
              />
              <span>{tr('Parking privé', 'Private Parking', 'Maegesho binafsi')}</span>
            </label>
          </div>
        </div>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
        <span>{properties.length} {tr('annonces immobilières trouvées', 'properties found', 'nyumba zimepatikana')}</span>
        {selectedCity && <span>{tr('Filtré sur :', 'Filtered by:', 'Kwa mji:')} <strong>{selectedCityName}</strong></span>}
      </div>

      {/* Property Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <div key={n} className="bg-white h-72 rounded-2xl animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 text-lg">{tr('Aucune annonce immobilière correspondante', 'No matching properties found', 'Hakuna nyumba zilizopatikana')}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {tr("Essayez d'élargir vos critères de recherche ou réinitialisez les filtres.", 'Try broadening your search criteria or reset the filters.', 'Jaribu kupanua utafutaji wako au anza upya vichujio.')}
          </p>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
          >
            {tr('Réinitialiser les filtres', 'Reset Filters', 'Anza upya vichujio')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map(property => (
            <PropertyCard
              key={property.id}
              property={property}
              onClick={() => onNavigate('property_detail', property.id)}
            />
          ))}
        </div>
      )}

    </div>
  );
};
