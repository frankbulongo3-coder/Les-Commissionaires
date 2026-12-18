import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { PropertyListing } from '../types';
import { BookingModal } from '../components/BookingModal';
import { CommissionCalculatorModal } from '../components/CommissionCalculatorModal';
import { UserAvatar } from '../components/UserAvatar';
import {
  MapPin,
  Bed,
  Bath,
  Maximize2,
  ShieldCheck,
  Heart,
  Droplets,
  Zap,
  Car,
  Calendar,
  MessageSquare,
  Lock,
  Unlock,
  Calculator,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Share2,
  Phone,
  UserCheck,
  Star
} from 'lucide-react';
import { LocationMap, getCityCoords } from '../components/LocationMap';

interface PropertyDetailPageProps {
  propertyId: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const PropertyDetailPage: React.FC<PropertyDetailPageProps> = ({ propertyId, onNavigate }) => {
  const { user } = useAuth();
  const { formatPrice, isFavorite, toggleFavorite, t, tr } = useApp();

  const [property, setProperty] = useState<PropertyListing | null>(null);
  const [similar, setSimilar] = useState<PropertyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Modals state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerNotes, setOfferNotes] = useState('');
  const [offerSuccess, setOfferSuccess] = useState(false);

  // Ratings state (Property & Broker)
  const [propRatingAvg, setPropRatingAvg] = useState<number>(0);
  const [propRatingCount, setPropRatingCount] = useState<number>(0);
  const [propRatingsList, setPropRatingsList] = useState<Array<{ id: string; rater_name: string; score: number; comment?: string; created_at: string }>>([]);
  const [brokerRatingAvg, setBrokerRatingAvg] = useState<number>(0);
  const [brokerRatingCount, setBrokerRatingCount] = useState<number>(0);
  const [ratingTargetType, setRatingTargetType] = useState<'property' | 'broker'>('property');
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [ratingFeedback, setRatingFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadRatings = (propId: string, agentId?: string | null) => {
    api.ratings.get('property', propId).then(r => {
      if (r.success) {
        setPropRatingAvg(r.average || 0);
        setPropRatingCount(r.count || 0);
        setPropRatingsList(r.ratings || []);
      }
    }).catch(() => {});
    if (agentId) {
      api.ratings.get('broker', agentId).then(r => {
        if (r.success) {
          setBrokerRatingAvg(r.average || 0);
          setBrokerRatingCount(r.count || 0);
        }
      }).catch(() => {});
    }
  };

  useEffect(() => {
    setLoading(true);
    api.properties.getById(propertyId)
      .then(res => {
        if (res.success && res.property) {
          setProperty(res.property);
          if (res.similar) setSimilar(res.similar);
          const agentId = res.property.assigned_agent_id || res.property.agent?.id;
          loadRatings(res.property.id, agentId);
        }
      })
      .finally(() => setLoading(false));
  }, [propertyId]);

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    const agentId = property.assigned_agent_id || property.agent?.id;
    const targetId = ratingTargetType === 'property' ? property.id : agentId;
    if (!targetId) {
      setRatingFeedback({ type: 'err', text: 'Aucun commissionnaire assigné à évaluer.' });
      return;
    }
    setRatingSubmitting(true);
    setRatingFeedback(null);
    try {
      const res = await api.ratings.submit({
        target_type: ratingTargetType,
        target_id: targetId,
        score: ratingScore,
        comment: ratingComment.trim() || undefined,
      });
      if (res.success) {
        setRatingComment('');
        setRatingFeedback({ type: 'ok', text: tr('Merci ! Votre note a été enregistrée.', 'Thank you! Your rating has been saved.', 'Asante! Ukadiriaji wako umehifadhiwa.') });
        loadRatings(property.id, agentId);
      } else {
        setRatingFeedback({ type: 'err', text: res.error || 'Erreur lors de l\'envoi.' });
      }
    } catch (err: any) {
      setRatingFeedback({ type: 'err', text: err?.message || 'Connexion requise pour noter.' });
    } finally {
      setRatingSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="animate-pulse space-y-6">
          <div className="h-96 bg-slate-200 rounded-3xl" />
          <div className="h-8 bg-slate-200 rounded w-2/3" />
          <div className="h-4 bg-slate-200 rounded w-1/3" />
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">{tr('Propriété introuvable', 'Property not found', 'Nyumba haikupatikana')}</h2>
        <button
          onClick={() => onNavigate('immobilier')}
          className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
        >
          {tr('Retourner au catalogue immobilier', 'Back to real estate catalog', 'Rudi kwenye orodha ya nyumba')}
        </button>
      </div>
    );
  }

  const images = property.images && property.images.length > 0
    ? property.images
    : ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80'];

  const isRental = property.transaction_type.includes('rental');
  const favorited = isFavorite(property.id);

  const handleMakeOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      const res = await api.offers.create({
        listing_type: 'property',
        listing_id: property.id,
        offer_amount: offerAmount,
        currency: property.currency,
        notes: offerNotes
      });
      if (res.success) {
        setOfferSuccess(true);
        setTimeout(() => {
          setOfferModalOpen(false);
          setOfferSuccess(false);
        }, 2000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendMessage = () => {
    if (!user) {
      onNavigate('login');
      return;
    }
    const targetUserId = property.assigned_agent_id || property.owner_id;
    api.messaging.sendMessage({
      recipient_id: targetUserId,
      listing_type: 'property',
      listing_id: property.id,
      message_text: `Bonjour, je suis intéressé(e) par votre annonce : "${property.title}". Est-elle toujours disponible ?`
    }).then(() => {
      onNavigate('dashboard', 'messages');
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      
      {/* Top Bar with back link & actions */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => onNavigate('immobilier')}
          className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{tr("Retour à l'Immobilier", 'Back to Real Estate', 'Rudi kwenye Nyumba')}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleFavorite('property', property.id)}
            className={`p-2 rounded-xl border border-slate-200 transition ${
              favorited ? 'bg-red-50 text-red-500 border-red-200' : 'bg-white text-slate-600 hover:text-red-500'
            }`}
          >
            <Heart className={`w-4 h-4 ${favorited ? 'fill-red-500' : ''}`} />
          </button>
          <button
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title: property.title, url: window.location.href });
              }
            }}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-slate-900 transition"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Photo Gallery Grid */}
      <div className="space-y-3">
        <div className="relative aspect-[16/9] sm:aspect-[21/9] rounded-3xl overflow-hidden bg-slate-900 shadow-lg">
          <img
            src={images[activeImageIndex]}
            alt={property.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-4 left-4 flex gap-2">
            <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider text-white shadow-md ${
              isRental ? 'bg-blue-600' : 'bg-emerald-600'
            }`}>
              {isRental ? tr('Location Immobilière', 'Property Rental', 'Kupangisha Nyumba') : tr('Vente Immobilière', 'Property Sale', 'Kuuza Nyumba')}
            </span>
            {property.is_verified && (
              <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-white flex items-center gap-1 shadow-md">
                <ShieldCheck className="w-4 h-4" />
                <span>{t('common.verified')}</span>
              </span>
            )}
          </div>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveImageIndex(prev => (prev - 1 + images.length) % images.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white backdrop-blur-xs transition"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveImageIndex(prev => (prev + 1) % images.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white backdrop-blur-xs transition"
                aria-label="Next photo"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-slate-900/80 text-white text-xs font-bold backdrop-blur-xs">
                {activeImageIndex + 1} / {images.length} {tr('photos', 'photos', 'picha')}
              </div>
            </>
          )}
        </div>

        {/* Thumbnails strip */}
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {images.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImageIndex(idx)}
                className={`relative w-20 sm:w-28 aspect-[16/10] rounded-xl overflow-hidden shrink-0 border-2 transition ${
                  activeImageIndex === idx ? 'border-emerald-600' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Details and Sidebar layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column (2 Cols): Details, Specifications, Location */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Header Title & Price */}
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold mb-2">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>
                {[property.quartier || property.neighborhood_name, property.commune, property.city_name || 'Goma', property.province].filter(Boolean).join(', ')}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight mb-4">
              {property.title}
            </h1>
            <div className="inline-block bg-slate-900 text-white px-4 py-2 rounded-2xl">
              <span className="text-2xl font-black">
                {formatPrice(property.price, property.currency)}
              </span>
              {isRental && <span className="text-xs text-slate-300 font-normal"> /mois</span>}
            </div>
          </div>

          {/* Key specs grid */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Caractéristiques Clés</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Bed className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Chambres</span>
                  <span className="font-bold text-slate-900">{property.bedrooms}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Bath className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Salles de bain</span>
                  <span className="font-bold text-slate-900">{property.bathrooms}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Maximize2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Superficie bâtie</span>
                  <span className="font-bold text-slate-900">{property.property_surface_m2} m²</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Car className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Parking</span>
                  <span className="font-bold text-slate-900">{property.has_parking ? 'Oui' : 'Non'}</span>
                </div>
              </div>
            </div>

            {/* Commodities Checklist */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-700">
              <span className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 ${
                property.has_water ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400'
              }`}>
                <Droplets className="w-4 h-4" />
                <span>Eau permanente : {property.has_water ? 'Disponible' : 'Non'}</span>
              </span>

              <span className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 ${
                property.has_electricity ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-400'
              }`}>
                <Zap className="w-4 h-4" />
                <span>Électricité : {property.has_electricity ? 'Raccordée' : 'Non'}</span>
              </span>

              {property.cash_power_type && property.cash_power_type !== 'none' && (
                <span className="px-3 py-1.5 rounded-xl font-semibold bg-yellow-50 text-yellow-800 border border-yellow-200 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-yellow-600" />
                  <span>
                    Cash Power :{' '}
                    {property.cash_power_type === 'individual'
                      ? 'Compteur individuel'
                      : `Partagé (${property.cash_power_shared_count || 2} personnes)`}
                  </span>
                </span>
              )}

              <span className="px-3 py-1.5 rounded-xl font-semibold bg-emerald-50 text-emerald-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Sécurité : {property.security_details || 'Clôturé avec gardiennage'}</span>
              </span>
            </div>
          </div>

          {/* Description */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-base">Description du Bien</h3>
            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
              {property.description}
            </p>
          </div>

          {/* Client Ratings for Property & Broker */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
                <span>{tr('Avis & Évaluations', 'Reviews & Ratings', 'Maoni & Ukadiriaji')}</span>
              </h3>
              <div className="flex items-center gap-3 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                  Bien : {propRatingCount > 0 ? `${propRatingAvg.toFixed(1)} ★ (${propRatingCount})` : 'Pas encore noté'}
                </span>
                {(property.assigned_agent_id || property.agent?.id) && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                    Commissionnaire : {brokerRatingCount > 0 ? `${brokerRatingAvg.toFixed(1)} ★ (${brokerRatingCount})` : 'Pas encore noté'}
                  </span>
                )}
              </div>
            </div>

            {user ? (
              <form onSubmit={handleSubmitRating} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRatingTargetType('property')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      ratingTargetType === 'property' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    Noter ce Bien
                  </button>
                  {(property.assigned_agent_id || property.agent?.id) && (
                    <button
                      type="button"
                      onClick={() => setRatingTargetType('broker')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        ratingTargetType === 'broker' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      Noter le Commissionnaire
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-700 mr-2">Note :</span>
                  {[1, 2, 3, 4, 5].map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setRatingScore(s)}
                      className="p-1 hover:scale-110 transition"
                      aria-label={`${s} étoiles`}
                    >
                      <Star className={`w-5 h-5 ${s <= ratingScore ? 'text-amber-500 fill-amber-400' : 'text-slate-300'}`} />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-700 ml-1">{ratingScore}/5</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={ratingComment}
                    onChange={e => setRatingComment(e.target.value)}
                    placeholder={tr('Votre commentaire (optionnel)...', 'Your comment (optional)...', 'Maoni yako (si lazima)...')}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={ratingSubmitting}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {ratingSubmitting ? '...' : tr('Publier la note', 'Submit Rating', 'Tuma Ukadiriaji')}
                  </button>
                </div>

                {ratingFeedback && (
                  <p className={`text-xs font-semibold ${ratingFeedback.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {ratingFeedback.text}
                  </p>
                )}
              </form>
            ) : (
              <p className="text-xs text-slate-500">
                Connectez-vous pour noter ce bien ou le commissionnaire.
              </p>
            )}

            {propRatingsList.length > 0 && (
              <div className="space-y-2 pt-2">
                {propRatingsList.slice(0, 5).map(r => (
                  <div key={r.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{r.rater_name}</span>
                      <span className="text-amber-600 font-bold">{'★'.repeat(r.score)}{'☆'.repeat(5 - r.score)}</span>
                    </div>
                    {r.comment && <p className="text-slate-600 mt-1">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Protected GPS Location disclosure box + Interactive Map */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                <span>Localisation du Bien</span>
              </h3>
              {property.exact_gps_lat ? (
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Coordonnées Déverrouillées</span>
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Localisation Protégée</span>
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600">
              <strong>Adresse indicative :</strong>{' '}
              {property.avenue ? `${property.avenue}, ` : ''}{property.approximate_address} ({property.city_name || 'Goma'})
            </p>

            {/* Interactive Map */}
            {property.exact_gps_lat && property.exact_gps_lng ? (
              <>
                <LocationMap
                  markers={[{
                    lat: property.exact_gps_lat,
                    lng: property.exact_gps_lng,
                    title: property.title,
                    type: 'exact',
                    popup: property.approximate_address + '<br/>' + (property.city_name || 'Goma')
                  }]}
                  zoom={16}
                  height="320px"
                  showDirectionsButton={true}
                  exactLocation={true}
                />
                <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200 text-xs space-y-1 text-emerald-950 font-mono">
                  <p><strong>Latitude :</strong> {property.exact_gps_lat}</p>
                  <p><strong>Longitude :</strong> {property.exact_gps_lng}</p>
                  <p><strong>Précision parcellaire :</strong> {property.exact_address_details || "Rendez-vous fixé sur place avec l'agent"}</p>
                </div>
              </>
            ) : (
              <>
                {/* Show approximate city-level map with fuzzy circle */}
                {(() => {
                  const cityCoords = getCityCoords(property.city_name || 'Goma');
                  if (!cityCoords) return null;
                  return (
                    <LocationMap
                      markers={[{
                        lat: cityCoords.lat,
                        lng: cityCoords.lng,
                        title: property.city_name || 'Goma',
                        type: 'approximate',
                        popup: 'Zone approximative — ' + property.approximate_address
                      }]}
                      zoom={13}
                      height="250px"
                      exactLocation={false}
                    />
                  );
                })()}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-2">
                  <p className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Conformément aux règles de sécurité et de discrétion des Commissionaires, le repérage GPS exact et le contact direct sont protégés. Réservez une visite pour être accompagné sur place et débloquer l'emplacement précis sur la carte.
                    </span>
                  </p>
                </div>
              </>
            )}
          </div>

        </div>

        {/* Right Column (1 Col): Agent Card & Actions */}
        <div className="space-y-6">
          
          {/* Booking Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md space-y-4">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block">
              {tr('Visite avec Commissionnaire', 'Visit with Commissionaire', 'Ziara na Komisioneri')}
            </span>
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
              <span className="text-slate-600 text-xs">{tr('Frais de déplacement accompagnateur :', 'Broker escort fee:', 'Ada ya usafiri wa komisioneri:')}</span>
              <span className="text-lg font-black text-slate-900">
                {formatPrice(property.visit_fee || 10, 'USD')}
              </span>
            </div>

            <button
              onClick={() => {
                if (!user) {
                  onNavigate('login');
                  return;
                }
                setBookingModalOpen(true);
              }}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl text-sm transition shadow-md flex items-center justify-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              <span>{t('common.book_visit')}</span>
            </button>

            <button
              onClick={() => {
                if (!user) {
                  onNavigate('login');
                  return;
                }
                setOfferModalOpen(true);
              }}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl text-xs sm:text-sm transition flex items-center justify-center gap-2"
            >
              <span>{t('common.make_offer')}</span>
            </button>

            <button
              onClick={handleSendMessage}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-2xl text-xs transition flex items-center justify-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-slate-500" />
              <span>{t('common.contact_agent')}</span>
            </button>

            <button
              onClick={() => setCalculatorOpen(true)}
              className="w-full py-2 text-xs text-emerald-700 hover:text-emerald-800 font-semibold flex items-center justify-center gap-1.5"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{tr('Simuler la commission légale', 'Simulate legal commission', 'Kokotoa kamisheni halali')}</span>
            </button>
          </div>

          {/* Assigned Agent Profile Card */}
          {property.agent && (
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={property.agent.full_name}
                  avatarUrl={property.agent.avatar_url}
                  className="w-12 h-12 rounded-2xl shadow-xs"
                  textClassName="text-base"
                />
                <div>
                  <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider block">
                    Commissionnaire Agréé
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {property.agent.full_name}
                  </h4>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Agrément Cross Pixel RDC</span>
                  </div>
                </div>
              </div>
              {property.agent.bio && (
                <p className="text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
                  {property.agent.bio}
                </p>
              )}
            </div>
          )}

          {/* Trust Guarantee card */}
          <div className="p-4 bg-emerald-50 rounded-3xl border border-emerald-200 text-emerald-950 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Sécurité des Transactions</span>
            </div>
            <p className="text-[11px] text-emerald-800 leading-relaxed">
              Ne versez aucun acompte avant d'avoir visité le bien en présence de l'agent certifié et d'avoir validé l'authenticité des titres auprès de nos juristes.
            </p>
          </div>

        </div>

      </div>

      {/* Booking Modal */}
      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        bookingType="property_visit"
        listingType="property"
        listingId={property.id}
        listingTitle={property.title}
        feeAmount={property.visit_fee || 10}
      />

      {/* Commission Calculator Modal */}
      <CommissionCalculatorModal
        isOpen={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
        initialType="property"
        initialAmount={property.price}
      />

      {/* Make Offer Modal */}
      {offerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-slate-900 text-base">Faire une offre d'achat / location</h3>
            <p className="text-xs text-slate-500">Prix demandé : {formatPrice(property.price, property.currency)}</p>

            {offerSuccess ? (
              <div className="p-4 bg-emerald-50 text-emerald-800 rounded-2xl text-center text-xs font-bold">
                Offre transmise au propriétaire avec succès !
              </div>
            ) : (
              <form onSubmit={handleMakeOffer} className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Votre proposition ($)</label>
                  <input
                    type="number"
                    value={offerAmount}
                    onChange={e => setOfferAmount(e.target.value)}
                    required
                    placeholder="Ex: 1600"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Commentaires (Optionnel)</label>
                  <textarea
                    value={offerNotes}
                    onChange={e => setOfferNotes(e.target.value)}
                    placeholder="Modalités de paiement souhaitées..."
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOfferModalOpen(false)}
                    className="flex-1 py-2 rounded-xl bg-slate-100 font-bold"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                  >
                    Envoyer
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
