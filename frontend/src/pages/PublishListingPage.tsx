import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Commune, Neighborhood } from '../types';
import {
  Building2,
  Car,
  Upload,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  ShieldCheck,
  ArrowRight,
  MapPin,
  Zap,
  Navigation,
  Camera,
  Smartphone
} from 'lucide-react';

interface PublishListingPageProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const PublishListingPage: React.FC<PublishListingPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { cities, provinces, t, tr } = useApp();

  const [sector, setSector] = useState<'property' | 'vehicle'>('property');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedItem, setPublishedItem] = useState<any | null>(null);

  // Common fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [cityId, setCityId] = useState(cities[0]?.id || 'city-goma');
  const [provinceId, setProvinceId] = useState('');
  const [communeId, setCommuneId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [avenue, setAvenue] = useState('');
  const [communes, setCommunes] = useState<Commune[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [pendingPreviews, setPendingPreviews] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number; percent: number } | null>(null);
  const [newImageUrl, setNewImageUrl] = useState('');

  // Property specific
  const [propCategory, setPropCategory] = useState('apartment');
  const [propTransaction, setPropTransaction] = useState('long_term_rental');
  const [approxAddress, setApproxAddress] = useState('Quartier Les Volcans, Goma');
  const [exactAddress, setExactAddress] = useState('Avenue de la Paix, Parcelle 12');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('2');
  const [surfaceM2, setSurfaceM2] = useState('140');
  const [isFurnished, setIsFurnished] = useState(false);
  const [hasWater, setHasWater] = useState(true);
  const [hasElectricity, setHasElectricity] = useState(true);
  const [cashPowerType, setCashPowerType] = useState<'individual' | 'shared' | 'none'>('individual');
  const [cashPowerSharedCount, setCashPowerSharedCount] = useState('2');
  const [exactGpsLat, setExactGpsLat] = useState('');
  const [exactGpsLng, setExactGpsLng] = useState('');
  const [detectingGps, setDetectingGps] = useState(false);
  const [hasParking, setHasParking] = useState(true);
  const [visitFee, setVisitFee] = useState('10');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [uploadPromptOpen, setUploadPromptOpen] = useState(false);

  // Vehicle specific
  const [brand, setBrand] = useState('Toyota');
  const [model, setModel] = useState('Land Cruiser Prado');
  const [year, setYear] = useState('2021');
  const [vehCategory, setVehCategory] = useState('4x4');
  const [vehTransaction, setVehTransaction] = useState('sale');
  const [condition, setCondition] = useState('excellent');
  const [mileageKm, setMileageKm] = useState('45000');
  const [transmission, setTransmission] = useState('automatic');
  const [fuelType, setFuelType] = useState('diesel');
  const [color, setColor] = useState('Blanc');
  const [inspectionFee, setInspectionFee] = useState('15');
  const [vehDocuments, setVehDocuments] = useState<string[]>(['carte_rose', 'plaque']);

  useEffect(() => {
    if (!cities.length || provinceId) return;
    const initialCity = cities.find(c => c.id === cityId) || cities.find(c => c.type === 'ville') || cities[0];
    if (initialCity) {
      setCityId(initialCity.id);
      if (initialCity.province_id) setProvinceId(initialCity.province_id);
    }
  }, [cities, provinceId, cityId]);

  useEffect(() => {
    if (!cityId) {
      setCommunes([]);
      setNeighborhoods([]);
      return;
    }
    let cancelled = false;
    api.geography.getCommunes(cityId)
      .then(res => { if (!cancelled) setCommunes(res.communes || []); })
      .catch(() => { if (!cancelled) setCommunes([]); });
    api.geography.getNeighborhoods(cityId)
      .then(res => { if (!cancelled) setNeighborhoods(res.neighborhoods || []); })
      .catch(() => { if (!cancelled) setNeighborhoods([]); });
    setCommuneId('');
    setNeighborhoodId('');
    return () => { cancelled = true; };
  }, [cityId]);

  useEffect(() => {
    const city = cities.find(c => c.id === cityId);
    const commune = communes.find(c => c.id === communeId);
    const quartier = neighborhoods.find(n => n.id === neighborhoodId);
    const location = [quartier?.name, commune?.name, city?.name].filter(Boolean).join(', ');
    if (location) setApproxAddress(location);
  }, [cityId, communeId, neighborhoodId, cities, communes, neighborhoods]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <Building2 className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">{tr('Connexion Requise', 'Login Required', 'Ingia Kwanza')}</h2>
        <p className="text-xs text-slate-500">
          {tr('Veuillez vous connecter pour publier une annonce immobilière ou automobile sur la plateforme Les Commissionaires.', 'Please sign in to post a real estate or vehicle listing on Les Commissionaires.', 'Tafadhali ingia ili kuweka tangazo la nyumba au gari kwenye Les Commissionaires.')}
        </p>
        <button
          onClick={() => onNavigate('login')}
          className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-md hover:bg-emerald-500 transition"
        >
          {t('nav.login')}
        </button>
      </div>
    );
  }

  const selectedProvince = provinces.find(province => province.id === provinceId);
  const citiesForProvince = cities.filter(city =>
    !provinceId ||
    city.province_id === provinceId ||
    (selectedProvince && city.province === selectedProvince.name)
  );
  const selectedCommune = communes.find(commune => commune.id === communeId);
  const quartierOptions = neighborhoods.filter(neighborhood =>
    !communeId ||
    neighborhood.commune_id === communeId ||
    (selectedCommune &&
      neighborhood.commune.toLowerCase() === selectedCommune.name.toLowerCase())
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remainingSlots = Math.max(0, 20 - images.length);
    const selected = Array.from(files).slice(0, remainingSlots);
    if (selected.length === 0) {
      setError(tr('Limite maximale de 20 photos atteinte.', 'Maximum limit of 20 photos reached.', 'Kikomo cha picha 20 kimefikiwa.'));
      e.target.value = '';
      return;
    }

    const previewUrls = selected.map(file => URL.createObjectURL(file));
    setPendingPreviews(previewUrls);
    setUploadingImages(true);
    setError(null);
    setUploadProgress({ current: 1, total: selected.length, percent: 0 });

    try {
      const res = await api.uploadImages(selected, percent => {
        setUploadProgress({
          current: Math.max(1, Math.ceil((percent / 100) * selected.length)),
          total: selected.length,
          percent
        });
      });
      if (res.success && Array.isArray(res.urls) && res.urls.length > 0) {
        setImages(prev => [...prev, ...res.urls].slice(0, 20));
        setUploadProgress({ current: selected.length, total: selected.length, percent: 100 });
      } else {
        setError(res.error || tr('Échec du téléversement des images.', 'Image upload failed.', 'Imeshindwa kupakia picha.'));
      }
    } catch {
      setError(tr('Erreur réseau lors du téléversement.', 'Network error during upload.', 'Hitilafu ya mtandao wakati wa kupakia.'));
    } finally {
      setPendingPreviews([]);
      previewUrls.forEach(url => URL.revokeObjectURL(url));
      setUploadingImages(false);
      setTimeout(() => setUploadProgress(null), 700);
      e.target.value = '';
    }
  };

  const handleAddImage = () => {
    if (newImageUrl.trim()) {
      setImages([...images, newImageUrl.trim()]);
      setNewImageUrl('');
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setError(tr('La géolocalisation n’est pas supportée par votre navigateur.', 'Geolocation is not supported by your browser.', 'Kivinjari chako hakitumii GPS.'));
      return;
    }
    setDetectingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setExactGpsLat(pos.coords.latitude.toFixed(6));
        setExactGpsLng(pos.coords.longitude.toFixed(6));
        setDetectingGps(false);
      },
      () => {
        setError(tr('Impossible de récupérer la position GPS. Saisissez-la manuellement.', 'Unable to retrieve GPS position. Please enter it manually.', 'Imeshindwa kupata GPS. Tafadhali weka kwa mkono.'));
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sector === 'property' && images.length < 3) {
      setError(tr('Veuillez téléverser au moins 3 photos réelles de la propriété (jusqu’à 20 photos possibles).', 'Please upload at least 3 real photos of the property (up to 20 photos supported).', 'Tafadhali pakia angalau picha 3 halisi za nyumba (hadi picha 20).'));
      return;
    }
    if (images.length === 0) {
      setError(tr('Veuillez téléverser au moins une photo réelle du véhicule.', 'Please upload at least one real photo of the vehicle.', 'Tafadhali pakia angalau picha moja halisi ya gari.'));
      return;
    }
    if (!provinceId || !cityId || !communeId || !neighborhoodId) {
      setError(tr(
        'Veuillez sélectionner la province, la ville/territoire, la commune et le quartier pour une localisation précise de l’annonce.',
        'Please select the province, city/territory, commune and quartier to accurately locate your listing.',
        'Tafadhali chagua mkoa, mji/wilaya, kata na mtaa ili tangazo lako lielezwe vizuri.'
      ));
      return;
    }
    setLoading(true);
    setError(null);

    const selectedCity = cities.find(c => c.id === cityId);
    const selectedCommune = communes.find(c => c.id === communeId);
    const selectedQuartier = neighborhoods.find(n => n.id === neighborhoodId);
    const locationPayload = {
      neighborhood_id: neighborhoodId || undefined,
      province: selectedCity?.province,
      commune: selectedCommune?.name,
      quartier: selectedQuartier?.name,
      avenue: avenue.trim() || undefined
    };

    try {
      if (sector === 'property') {
        const res = await api.properties.create({
          title,
          description,
          category: propCategory,
          transaction_type: propTransaction,
          price,
          currency,
          city_id: cityId,
          approximate_address: approxAddress,
          exact_address_details: exactAddress,
          exact_gps_lat: exactGpsLat || undefined,
          exact_gps_lng: exactGpsLng || undefined,
          bedrooms,
          bathrooms,
          property_surface_m2: surfaceM2,
          is_furnished: isFurnished,
          has_water: hasWater,
          has_electricity: hasElectricity,
          cash_power_type: cashPowerType,
          cash_power_shared_count: cashPowerType === 'shared' ? cashPowerSharedCount : undefined,
          has_parking: hasParking,
          visit_fee: visitFee,
          ...locationPayload,
          images
        });

        if (res.success) {
          setPublishedItem({ type: 'property', data: res.property });
        } else {
          setError(res.error || 'Erreur lors de la publication immobilière');
        }
      } else {
        const res = await api.vehicles.create({
          title: title || `${brand} ${model} ${year}`,
          description,
          brand,
          model,
          year,
          price,
          currency,
          category: vehCategory,
          transaction_type: vehTransaction,
          condition,
          mileage_km: mileageKm,
          transmission,
          fuel_type: fuelType,
          color,
          city_id: cityId,
          inspection_fee: inspectionFee,
          documents_available: vehDocuments,
          images,
          ...locationPayload
        });

        if (res.success) {
          setPublishedItem({ type: 'vehicle', data: res.vehicle });
        } else {
          setError(res.error || 'Erreur lors de la publication automobile');
        }
      }
    } catch {
      setError('Erreur réseau lors de la communication avec le serveur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="border-b border-slate-200 pb-5">
        <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block mb-1">
          Espace Vendeurs & Propriétaires
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
          Publier une Nouvelle Annonce
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Votre bien sera assigné à un commissionnaire agréé Cross Pixel pour le suivi commercial et l'accompagnement des visites.
        </p>
      </div>

      {publishedItem ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 shadow-md space-y-4">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-slate-900">
            Annonce Publiée avec Succès !
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Votre annonce « <strong>{publishedItem.data?.title}</strong> » est maintenant en ligne et consultable sur la place de marché.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={() => onNavigate(publishedItem.type === 'property' ? 'property_detail' : 'vehicle_detail', publishedItem.data?.id)}
              className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-xs shadow-md hover:bg-emerald-500"
            >
              Voir mon annonce
            </button>
            <button
              onClick={() => setPublishedItem(null)}
              className="px-5 py-2.5 bg-slate-100 text-slate-800 rounded-xl font-bold text-xs hover:bg-slate-200"
            >
              Publier une autre annonce
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 text-xs sm:text-sm">
          
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Sector selection tab */}
          <div>
            <label className="font-bold text-slate-900 block mb-2">
              1. Choisissez le secteur exclusif
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSector('property')}
                className={`p-4 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-1.5 ${
                  sector === 'property'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Building2 className="w-6 h-6 text-emerald-600" />
                <span className="text-sm">IMMOBILIER</span>
                <span className="text-[10px] text-slate-500 font-normal">Maison, villa, appartement, terrain</span>
              </button>

              <button
                type="button"
                onClick={() => setSector('vehicle')}
                className={`p-4 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-1.5 ${
                  sector === 'vehicle'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Car className="w-6 h-6 text-emerald-600" />
                <span className="text-sm">AUTOMOBILE</span>
                <span className="text-[10px] text-slate-500 font-normal">4x4, SUV, pick-up, berline</span>
              </button>
            </div>
          </div>

          {/* Section: General info */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h3 className="font-bold text-slate-900 text-base">
              2. Informations Générales & Prix
            </h3>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Titre de l'annonce *
              </label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={
                  sector === 'property'
                    ? 'Ex: Superbe Villa 4 Chambres Meublée à Himbi avec Vue Lac'
                    : 'Ex: Toyota Hilux Revo 4x4 D-4D 2022'
                }
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Prix demandé *</label>
                <input
                  type="number"
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="Ex: 1500"
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-bold"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Devise</label>
                <select
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                >
                  <option value="USD">USD ($)</option>
                  <option value="CDF">CDF (Franc Congolais)</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Province *</label>
                <select
                  value={provinceId}
                  onChange={e => {
                    const nextProvinceId = e.target.value;
                    setProvinceId(nextProvinceId);
                    const nextProvince = provinces.find(p => p.id === nextProvinceId);
                    const nextCity = cities.find(c =>
                      c.province_id === nextProvinceId ||
                      (nextProvince && c.province === nextProvince.name)
                    );
                    setCityId(nextCity?.id || '');
                    setCommuneId('');
                    setNeighborhoodId('');
                  }}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
                >
                  <option value="">Sélectionner une province…</option>
                  {provinces.map(province => (
                    <option key={province.id} value={province.id}>{province.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Ville / Territoire *</label>
                <select
                  value={cityId}
                  onChange={e => {
                    const nextCityId = e.target.value;
                    setCityId(nextCityId);
                    const nextCity = cities.find(c => c.id === nextCityId);
                    if (nextCity?.province_id) setProvinceId(nextCity.province_id);
                    setCommuneId('');
                    setNeighborhoodId('');
                  }}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
                >
                  <option value="">Sélectionner une ville…</option>
                  {citiesForProvince.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}{c.type === 'territoire' ? ' (Territoire)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Commune / Secteur / Chefferie</label>
                <select
                  value={communeId}
                  onChange={e => {
                    setCommuneId(e.target.value);
                    setNeighborhoodId('');
                  }}
                  disabled={communes.length === 0}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
                >
                  <option value="">{communes.length ? 'Sélectionner…' : 'Aucune commune'}</option>
                  {communes.map(commune => (
                    <option key={commune.id} value={commune.id}>
                      {commune.name} ({commune.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Quartier / Groupement</label>
                <select
                  value={neighborhoodId}
                  onChange={e => setNeighborhoodId(e.target.value)}
                  disabled={quartierOptions.length === 0}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-medium"
                >
                  <option value="">{quartierOptions.length ? 'Sélectionner…' : 'Aucun quartier'}</option>
                  {quartierOptions.map(neighborhood => (
                    <option key={neighborhood.id} value={neighborhood.id}>
                      {neighborhood.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Avenue / Rue / Parcelle</label>
                <input
                  type="text"
                  value={avenue}
                  onChange={e => setAvenue(e.target.value)}
                  placeholder="Ex: Avenue du Lac, Parcelle 12"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Description détaillée *</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Décrivez l'état général, les finitions, l'historique et les points forts..."
                rows={3}
                required
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Section: Sector specific specs */}
          {sector === 'property' ? (
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="font-bold text-slate-900 text-base">3. Spécifications Immobilières</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Opération</label>
                  <select
                    value={propTransaction}
                    onChange={e => setPropTransaction(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="long_term_rental">Location</option>
                    <option value="sale">Vente</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Catégorie</label>
                  <select
                    value={propCategory}
                    onChange={e => setPropCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="villa">Villa</option>
                    <option value="house">Maison</option>
                    <option value="apartment">Appartement</option>
                    <option value="furnished_apartment">Appartement meublé</option>
                    <option value="office">Bureau</option>
                    <option value="warehouse">Entrepôt</option>
                    <option value="land_residential">Terrain / Concession</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Superficie (m²)</label>
                  <input
                    type="number"
                    value={surfaceM2}
                    onChange={e => setSurfaceM2(e.target.value)}
                    placeholder="150"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Chambres</label>
                  <input
                    type="number"
                    value={bedrooms}
                    onChange={e => setBedrooms(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Salles de bain</label>
                  <input
                    type="number"
                    value={bathrooms}
                    onChange={e => setBathrooms(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Frais de visite ($)</label>
                  <input
                    type="number"
                    value={visitFee}
                    onChange={e => setVisitFee(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Amenities */}
              <div className="flex flex-wrap gap-4 pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isFurnished}
                    onChange={e => setIsFurnished(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Meublé</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasWater}
                    onChange={e => setHasWater(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Eau permanente</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasElectricity}
                    onChange={e => setHasElectricity(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Électricité active</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasParking}
                    onChange={e => setHasParking(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Parking privé</span>
                </label>
              </div>

              {/* Cash Power (Prepaid Electricity Meter) */}
              <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-xs sm:text-sm">
                  <Zap className="w-4 h-4 text-amber-600" />
                  <span>{tr('Compteur Cash Power (Électricité prépayée)', 'Cash Power Meter (Prepaid Electricity)', 'Mita ya Umeme (Cash Power)')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1 text-xs">
                      {tr('Type de compteur', 'Meter Type', 'Aina ya Mita')}
                    </label>
                    <select
                      value={cashPowerType}
                      onChange={e => setCashPowerType(e.target.value as any)}
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                    >
                      <option value="individual">{tr('Compteur individuel (Personnel)', 'Individual Meter (Private)', 'Mita ya Pekee (Binafsi)')}</option>
                      <option value="shared">{tr('Compteur partagé entre plusieurs personnes', 'Shared Meter', 'Mita ya Pamoja (Inashirikiwa)')}</option>
                      <option value="none">{tr('Aucun compteur / Autre source', 'No meter / Other', 'Hakuna mita')}</option>
                    </select>
                  </div>

                  {cashPowerType === 'shared' && (
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1 text-xs">
                        {tr('Partagé par combien de personnes / ménages ?', 'Shared by how many persons / households?', 'Inashirikiwa na watu wangapi?')}
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={50}
                        value={cashPowerSharedCount}
                        onChange={e => setCashPowerSharedCount(e.target.value)}
                        placeholder="Ex: 3"
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Protected Address & GPS Coordinates */}
              <div className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      {tr('Adresse publique approximative (Quartier)', 'Approximate public address (Area)', 'Anwani ya karibu (Mtaa)')}
                    </label>
                    <input
                      type="text"
                      value={approxAddress}
                      onChange={e => setApproxAddress(e.target.value)}
                      placeholder="Ex: Quartier Himbi, vers le Lac"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      {tr('Adresse exacte protégée (Visites confirmées)', 'Protected exact address (Confirmed visits)', 'Anwani kamili iliyolindwa')}
                    </label>
                    <input
                      type="text"
                      value={exactAddress}
                      onChange={e => setExactAddress(e.target.value)}
                      placeholder="Ex: Parcelle 42, Av. des Orchidées"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                {/* GPS Coordinates Input + Auto-detect */}
                <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-emerald-600" />
                      {tr('Adresse GPS exacte (Latitude & Longitude)', 'Exact GPS Address (Latitude & Longitude)', 'Anwani ya GPS (Latitudo & Longitudo)')}
                    </span>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={detectingGps}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1.5 transition"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{detectingGps ? tr('Détection...', 'Detecting...', 'Inatafuta...') : tr('Utiliser ma position GPS', 'Use my current GPS', 'Tumia GPS yangu')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      step="any"
                      value={exactGpsLat}
                      onChange={e => setExactGpsLat(e.target.value)}
                      placeholder="Latitude (ex: -1.685412)"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs"
                    />
                    <input
                      type="number"
                      step="any"
                      value={exactGpsLng}
                      onChange={e => setExactGpsLng(e.target.value)}
                      placeholder="Longitude (ex: 29.215430)"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="font-bold text-slate-900 text-base">3. Spécifications Automobile</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Marque *</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={e => setBrand(e.target.value)}
                    placeholder="Toyota, Mercedes..."
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Modèle *</label>
                  <input
                    type="text"
                    value={model}
                    onChange={e => setModel(e.target.value)}
                    placeholder="Prado, Hilux, RAV4..."
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Année *</label>
                  <input
                    type="number"
                    value={year}
                    onChange={e => setYear(e.target.value)}
                    placeholder="2021"
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Catégorie</label>
                  <select
                    value={vehCategory}
                    onChange={e => setVehCategory(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="4x4">4x4</option>
                    <option value="suv">SUV</option>
                    <option value="pickup">Pick-up</option>
                    <option value="sedan">Berline</option>
                    <option value="truck">Camion</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Transmission</label>
                  <select
                    value={transmission}
                    onChange={e => setTransmission(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="automatic">Automatique</option>
                    <option value="manual">Manuelle</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Carburant</label>
                  <select
                    value={fuelType}
                    onChange={e => setFuelType(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="diesel">Diesel</option>
                    <option value="petrol">Essence</option>
                    <option value="hybrid">Hybride</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Kilométrage (km)</label>
                  <input
                    type="number"
                    value={mileageKm}
                    onChange={e => setMileageKm(e.target.value)}
                    placeholder="45000"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <label className="font-semibold text-slate-700 block">
                  {tr('Documents disponibles (Carte Rose, Déclaration, Plaque)', 'Documents Available (Carte Rose, Declaration, Plate)', 'Nyaraka zilizopo')}
                </label>
                <div className="flex flex-wrap gap-3">
                  {[
                    { id: 'carte_rose', label: 'Carte Rose' },
                    { id: 'declaration', label: tr('Déclaration en douane', 'Declaration', 'Déclaration') },
                    { id: 'plaque', label: tr("Plaque d'immatriculation", 'License Plate', 'Plaque') }
                  ].map(doc => (
                    <label key={doc.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={vehDocuments.includes(doc.id)}
                        onChange={e => {
                          if (e.target.checked) {
                            setVehDocuments(prev => [...prev, doc.id]);
                          } else {
                            setVehDocuments(prev => prev.filter(item => item !== doc.id));
                          }
                        }}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>{doc.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Section: Photos (Real File Upload — 6+ photos supported) */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-bold text-slate-900 text-base">
                4. {tr("Photos réelles de l'annonce *", 'Real Listing Photos *', 'Picha Halisi za Tangazo *')}
              </h3>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                images.length >= 6 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
              }`}>
                {images.length} / 20 {tr('photos', 'photos', 'picha')} {images.length >= 6 ? '✓' : tr('(6+ recommandées)', '(6+ recommended)', '(6+ zinapendekezwa)')}
              </span>
            </div>

            <div
              onClick={() => !uploadingImages && setUploadPromptOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (!uploadingImages) setUploadPromptOpen(true);
                }
              }}
              className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 cursor-pointer transition text-center"
            >
              <Upload className="w-7 h-7 text-emerald-600" />
              <span className="font-bold text-slate-800 text-xs sm:text-sm">
                {uploadingImages
                  ? tr('Téléversement des photos en cours...', 'Uploading photos...', 'Inapakia picha...')
                  : tr('Ajouter des photos (Caméra ou Téléphone / Galerie)', 'Add photos (Camera or Phone / Gallery)', 'Ongeza picha (Kamera au Simu)')}
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={uploadingImages}
                  onClick={e => {
                    e.stopPropagation();
                    cameraInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                  <span>{tr('Utiliser la Caméra', 'Use Camera', 'Tumia Kamera')}</span>
                </button>
                <button
                  type="button"
                  disabled={uploadingImages}
                  onClick={e => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{tr('Choisir depuis le Téléphone', 'Upload from Phone', 'Chagua kutoka Simu')}</span>
                </button>
              </div>
              <span className="text-[11px] text-slate-500">
                {tr('JPG, PNG, WEBP — jusqu’à 20 photos (max 10 Mo chacune)', 'JPG, PNG, WEBP — up to 20 photos (max 10 MB each)', 'JPG, PNG, WEBP — hadi picha 20 (ukubwa usiozidi 10 MB)')}
              </span>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                disabled={uploadingImages}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                disabled={uploadingImages}
                className="hidden"
              />
            </div>

            {uploadPromptOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
                <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-center">
                  <h4 className="font-bold text-slate-900 text-base">
                    {tr('Comment ajouter vos photos ?', 'How would you like to add photos?', 'Ungependa kuongezaje picha?')}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {tr('Prenez une photo directement avec la caméra ou sélectionnez des images depuis votre téléphone.', 'Take a photo directly with your camera or select images from your phone.', 'Piga picha moja kwa moja na kamera au chagua picha kutoka simu yako.')}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setUploadPromptOpen(false);
                        cameraInputRef.current?.click();
                      }}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{tr('Prendre une photo (Caméra)', 'Take Photo (Camera)', 'Piga Picha (Kamera)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadPromptOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>{tr('Télécharger depuis le téléphone / Galerie', 'Upload from Phone / Gallery', 'Pakia kutoka Simu / Galari')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUploadPromptOpen(false)}
                      className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs"
                    >
                      {tr('Annuler', 'Cancel', 'Ghairi')}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Optional external URL */}
            <div className="flex gap-2">
              <input
                type="url"
                value={newImageUrl}
                onChange={e => setNewImageUrl(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddImage();
                  }
                }}
                placeholder={tr("Ou coller l'URL d'une image (optionnel)...", 'Or paste an image URL (optional)...', 'Au weka kiungo cha picha (hiari)...')}
                className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <button
                type="button"
                onClick={handleAddImage}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
              >
                {tr('Ajouter URL', 'Add URL', 'Ongeza URL')}
              </button>
            </div>

            {/* Upload Progress Bar */}
            {uploadProgress && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                  <span>
                    {tr(
                      `Téléversement en cours : photo ${uploadProgress.current} sur ${uploadProgress.total}...`,
                      `Uploading photo ${uploadProgress.current} of ${uploadProgress.total}...`,
                      `Inapakia picha ${uploadProgress.current} kati ya ${uploadProgress.total}...`
                    )}
                  </span>
                  <span className="font-mono">{uploadProgress.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-emerald-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${uploadProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Photos preview strip + step-by-step minimum 3 / 6+ prompt */}
            {(images.length > 0 || pendingPreviews.length > 0) && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap gap-3">
                  {images.map((img, i) => (
                    <div key={i} className="relative w-24 h-20 rounded-xl overflow-hidden border border-slate-200 shadow-xs">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      {i === 0 && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[9px] font-bold">
                          {tr('Principale', 'Main', 'Kuu')}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(i)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white shadow-sm hover:bg-red-700"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {pendingPreviews.map((img, i) => (
                    <div key={`pending-${i}`} className="relative w-24 h-20 rounded-xl overflow-hidden border border-emerald-200 shadow-xs">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <span className="absolute inset-0 bg-slate-900/55 text-white text-[9px] font-bold flex items-center justify-center text-center px-1">
                        {tr('Envoi...', 'Uploading...', 'Inatuma...')}
                      </span>
                    </div>
                  ))}
                </div>

                {sector === 'property' && images.length < 3 ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-amber-900">
                      {tr(
                        `Photo ajoutée (${images.length}/3 minimum). Veuillez ajouter encore ${3 - images.length} photo(s) — vous pouvez en ajouter jusqu'à 20 !`,
                        `Photo uploaded (${images.length}/3 minimum). Please upload ${3 - images.length} more photo(s) — up to 20 supported!`,
                        `Picha imepakiwa (${images.length}/3 chini kabisa). Tafadhali ongeza picha ${3 - images.length} zaidi!`
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setUploadPromptOpen(true)}
                      className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                    >
                      {tr('+ Ajouter une autre photo', '+ Upload Another Photo', '+ Ongeza Picha Nyingine')}
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-900">
                      {images.length >= 6
                        ? tr(`Excellent ! ${images.length} / 20 photos ajoutées ✓`, `Great! ${images.length} / 20 photos uploaded ✓`, `Vizuri sana! Picha ${images.length} / 20 ✓`)
                        : tr(`${images.length} / 20 photos ajoutées ✓ (Vous pouvez encore en ajouter 6+ pour montrer chaque pièce)`, `${images.length} / 20 photos uploaded ✓ (Add 6+ to showcase every angle)`, `Picha ${images.length} / 20 zimepakiwa ✓`)}
                    </span>
                    {images.length < 20 && (
                      <button
                        type="button"
                        onClick={() => setUploadPromptOpen(true)}
                        className="shrink-0 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold text-xs"
                      >
                        {tr('+ Ajouter plus de photos', '+ Add More Photos', '+ Ongeza Picha Zaidi')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="pt-4 border-t border-slate-100">
            <button
              type="submit"
              disabled={loading || uploadingImages}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl text-sm transition shadow-lg disabled:opacity-50"
            >
              {loading
                ? 'Publication en cours...'
                : uploadingImages
                  ? 'Téléversement des photos en cours...'
                  : 'Mettre en Ligne mon Annonce'}
            </button>
          </div>

        </form>
      )}

    </div>
  );
};
