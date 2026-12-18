import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { VehicleListing } from '../types';
import { VehicleCard } from '../components/VehicleCard';
import {
  Car,
  Filter,
  Search,
  SlidersHorizontal,
  X,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';

interface AutomobilePageProps {
  onNavigate: (tab: string, param?: string) => void;
  initialQuery?: string;
}

export const AutomobilePage: React.FC<AutomobilePageProps> = ({ onNavigate, initialQuery = '' }) => {
  const { cities, provinces, t, tr } = useApp();
  const [vehicles, setVehicles] = useState<VehicleListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Filters
  const [search, setSearch] = useState(initialQuery);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState('');
  const [transmission, setTransmission] = useState('');
  const [fuelType, setFuelType] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedDocument, setSelectedDocument] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [sort, setSort] = useState('newest');

  const popularBrands = [
    'Toyota',
    'Mercedes-Benz',
    'BMW',
    'Nissan',
    'Hyundai',
    'Kia',
    'Mitsubishi',
    'Land Rover',
    'Lexus',
    'Ford',
    'Suzuki'
  ];

  const fetchVehicles = () => {
    setLoading(true);
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (selectedCity) params.city = selectedCity;
    if (brand) params.brand = brand;
    if (category) params.category = category;
    if (condition) params.condition = condition;
    if (transmission) params.transmission = transmission;
    if (fuelType) params.fuel_type = fuelType;
    if (minPrice) params.min_price = minPrice;
    if (maxPrice) params.max_price = maxPrice;
    if (selectedDocument) params.document = selectedDocument;
    if (isVerified) params.is_verified = 'true';
    if (sort) params.sort = sort;

    api.vehicles.getAll(params)
      .then(res => {
        if (res.success && res.vehicles) {
          setVehicles(res.vehicles);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchVehicles();
  }, [selectedCity, brand, category, condition, transmission, fuelType, minPrice, maxPrice, selectedDocument, isVerified, sort]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedProvince('');
    setSelectedCity('');
    setBrand('');
    setCategory('');
    setCondition('');
    setTransmission('');
    setFuelType('');
    setMinPrice('');
    setMaxPrice('');
    setSelectedDocument('');
    setIsVerified(false);
    setSort('newest');
  };

  const selectedProvinceObj = provinces.find(province => province.id === selectedProvince);
  const citiesForProvince = cities.filter(city =>
    !selectedProvince ||
    city.province_id === selectedProvince ||
    (selectedProvinceObj && city.province === selectedProvinceObj.name)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">
            <Car className="w-4 h-4" />
            <span>{tr('Secteur 2', 'Sector 2', 'Sekta 2')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {tr('Marché Automobile', 'Automotive Market', 'Soko la Magari')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {tr('4x4, SUV, pick-ups, berlines et engins vérifiés par nos commissionnaires automobiles agréés.', '4x4s, SUVs, pickups, sedans, and machinery verified by our accredited automotive brokers.', '4x4, SUV, pikapu, magari madogo na mitambo iliyokaguliwa na makomisioneri wetu wa magari.')}
          </p>
        </div>

        {/* Search & Filter button */}
        <div className="flex items-center gap-2">
          <form
            onSubmit={e => { e.preventDefault(); fetchVehicles(); }}
            className="flex-1 sm:w-64 relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={tr('Marque, modèle...', 'Brand, model...', 'Aina, modeli...')}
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

      {/* Filter Drawer */}
      {filterDrawerOpen && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-lg space-y-4 text-xs sm:text-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-emerald-600" />
              <span>{tr('Affiner les résultats automobiles', 'Refine vehicle results', 'Chuja matokeo ya magari')}</span>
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
                  }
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

            {/* Brand */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Marque', 'Brand', 'Chapa')}</label>
              <select
                value={brand}
                onChange={e => setBrand(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Toutes les marques', 'All brands', 'Chapa zote')}</option>
                {popularBrands.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Category */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Catégorie', 'Category', 'Aina')}</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Toutes catégories', 'All categories', 'Aina zote')}</option>
                <option value="4x4">4x4 & Off-Road</option>
                <option value="suv">SUV</option>
                <option value="pickup">Pick-up</option>
                <option value="sedan">{tr('Berline', 'Sedan', 'Saloon')}</option>
                <option value="truck">{tr('Camion', 'Truck', 'Lori')}</option>
                <option value="van">Van / Minibus</option>
              </select>
            </div>

            {/* Transmission */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Boîte de vitesses', 'Transmission', 'Gia')}</label>
              <select
                value={transmission}
                onChange={e => setTransmission(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Indifférent', 'Any', 'Yoyote')}</option>
                <option value="automatic">{tr('Automatique', 'Automatic', 'Otomatiki')}</option>
                <option value="manual">{tr('Manuelle', 'Manual', 'Gia ya mkono')}</option>
              </select>
            </div>

            {/* Fuel */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Carburant', 'Fuel Type', 'Mafuta')}</label>
              <select
                value={fuelType}
                onChange={e => setFuelType(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Tous carburants', 'All fuels', 'Aina zote')}</option>
                <option value="diesel">Diesel</option>
                <option value="petrol">{tr('Essence', 'Petrol', 'Petroli')}</option>
                <option value="hybrid">{tr('Hybride', 'Hybrid', 'Mseto')}</option>
                <option value="electric">{tr('Électrique', 'Electric', 'Umeme')}</option>
              </select>
            </div>

            {/* Condition */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('État du véhicule', 'Condition', 'Hali ya gari')}</label>
              <select
                value={condition}
                onChange={e => setCondition(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Tous états', 'All conditions', 'Hali zote')}</option>
                <option value="excellent">{tr('Excellent état', 'Excellent', 'Hali bora sana')}</option>
                <option value="good">{tr('Bon état', 'Good', 'Hali nzuri')}</option>
                <option value="new">{tr('Neuf', 'New', 'Jipya')}</option>
              </select>
            </div>

            {/* Price Max */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Prix Max ($)', 'Max Price ($)', 'Bei ya Juu ($)')}</label>
              <input
                type="number"
                value={maxPrice}
                onChange={e => setMaxPrice(e.target.value)}
                placeholder="Ex: 50000"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              />
            </div>

            {/* Documents available */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">{tr('Documents disponibles', 'Documents Available', 'Nyaraka zilizopo')}</label>
              <select
                value={selectedDocument}
                onChange={e => setSelectedDocument(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
              >
                <option value="">{tr('Tous documents', 'All documents', 'Nyaraka zote')}</option>
                <option value="carte_rose">Carte Rose</option>
                <option value="declaration">{tr('Déclaration en douane', 'Customs Declaration', 'Tamko la Forodha')}</option>
                <option value="plaque">{tr("Plaque d'immatriculation", 'License Plate', 'Namba ya Usajili (Plaque)')}</option>
              </select>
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
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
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
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
        <span>{vehicles.length} {tr('véhicules disponibles', 'vehicles available', 'magari yanapatikana')}</span>
        {brand && <span>{tr('Marque :', 'Brand:', 'Chapa:')} <strong>{brand}</strong></span>}
      </div>

      {/* Vehicles Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(n => (
            <div key={n} className="bg-white h-72 rounded-2xl animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
          <Car className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 text-lg">{tr('Aucun véhicule correspondant', 'No matching vehicles found', 'Hakuna magari yaliyopatikana')}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {tr('Modifiez vos filtres ou effectuez une demande de sourcing direct auprès de notre commissionnaire automobile.', 'Adjust your filters or request direct vehicle sourcing from our automotive broker.', 'Badilisha vichujio vyako au omba gari moja kwa moja kutoka kwa komisioneri wetu.')}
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
          {vehicles.map(vehicle => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              onClick={() => onNavigate('vehicle_detail', vehicle.id)}
            />
          ))}
        </div>
      )}

    </div>
  );
};
