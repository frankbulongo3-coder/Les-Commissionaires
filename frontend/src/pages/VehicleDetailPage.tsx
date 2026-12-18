import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { VehicleListing } from '../types';
import { BookingModal } from '../components/BookingModal';
import { CommissionCalculatorModal } from '../components/CommissionCalculatorModal';
import { UserAvatar } from '../components/UserAvatar';
import {
  MapPin,
  Gauge,
  Fuel,
  Cog,
  Calendar,
  ShieldCheck,
  Heart,
  MessageSquare,
  Calculator,
  ArrowLeft,
  Share2,
  FileCheck,
  CheckCircle2,
  UserCheck
} from 'lucide-react';
import { LocationMap, getCityCoords } from '../components/LocationMap';

interface VehicleDetailPageProps {
  vehicleId: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const VehicleDetailPage: React.FC<VehicleDetailPageProps> = ({ vehicleId, onNavigate }) => {
  const { user } = useAuth();
  const { formatPrice, isFavorite, toggleFavorite, t, tr } = useApp();

  const [vehicle, setVehicle] = useState<VehicleListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Modals state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingType, setBookingType] = useState<'vehicle_inspection' | 'test_drive'>('vehicle_inspection');
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerNotes, setOfferNotes] = useState('');
  const [offerSuccess, setOfferSuccess] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.vehicles.getById(vehicleId)
      .then(res => {
        if (res.success && res.vehicle) {
          setVehicle(res.vehicle);
        }
      })
      .finally(() => setLoading(false));
  }, [vehicleId]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="animate-pulse space-y-6">
          <div className="h-96 bg-slate-200 rounded-3xl" />
          <div className="h-8 bg-slate-200 rounded w-2/3" />
        </div>
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">{tr('Véhicule introuvable', 'Vehicle not found', 'Gari halikupatikana')}</h2>
        <button
          onClick={() => onNavigate('automobile')}
          className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold"
        >
          {tr('Retourner au catalogue automobile', 'Back to vehicle catalog', 'Rudi kwenye orodha ya magari')}
        </button>
      </div>
    );
  }

  const images = vehicle.images && vehicle.images.length > 0
    ? vehicle.images
    : ['https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=80'];

  const favorited = isFavorite(vehicle.id);
  const isRental = vehicle.transaction_type === 'rental';

  const conditionLabels: Record<string, string> = {
    new: 'Neuf d’origine',
    used: 'Occasion',
    excellent: 'Condition excellente (contrôlé)',
    good: 'Bon état général',
    needs_repair: 'Réparations à prévoir'
  };

  const handleSendMessage = () => {
    if (!user) {
      onNavigate('login');
      return;
    }
    const targetUserId = vehicle.assigned_agent_id || vehicle.seller_id;
    api.messaging.sendMessage({
      recipient_id: targetUserId,
      listing_type: 'vehicle',
      listing_id: vehicle.id,
      message_text: `Bonjour, je souhaite des informations sur le véhicule : "${vehicle.title}". Est-il disponible pour inspection ?`
    }).then(() => {
      onNavigate('dashboard', 'messages');
    });
  };

  const handleMakeOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      const res = await api.offers.create({
        listing_type: 'vehicle',
        listing_id: vehicle.id,
        offer_amount: offerAmount,
        currency: vehicle.currency,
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => onNavigate('automobile')}
          className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à l'Automobile</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleFavorite('vehicle', vehicle.id)}
            className={`p-2 rounded-xl border border-slate-200 transition ${
              favorited ? 'bg-red-50 text-red-500 border-red-200' : 'bg-white text-slate-600 hover:text-red-500'
            }`}
          >
            <Heart className={`w-4 h-4 ${favorited ? 'fill-red-500' : ''}`} />
          </button>
          <button
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title: vehicle.title, url: window.location.href });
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
            alt={vehicle.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-4 left-4 flex gap-2">
            <span className="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-slate-950/80 text-white shadow-md">
              {vehicle.year}
            </span>
            {vehicle.is_verified && (
              <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-white flex items-center gap-1 shadow-md">
                <ShieldCheck className="w-4 h-4" />
                <span>Véhicule Contrôlé LC</span>
              </span>
            )}
          </div>
        </div>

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
        
        {/* Left Column (2 Cols) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Header Title & Price */}
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 uppercase tracking-wider mb-2">
              <span>{vehicle.brand}</span>
              <span>•</span>
              <span className="text-slate-500 flex items-center gap-1 font-normal">
                <MapPin className="w-3.5 h-3.5" />
                {[vehicle.quartier || vehicle.neighborhood_name, vehicle.commune, vehicle.city_name || 'Goma'].filter(Boolean).join(', ')}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight mb-4">
              {vehicle.title}
            </h1>
            <div className="inline-block bg-slate-900 text-white px-4 py-2 rounded-2xl">
              <span className="text-2xl font-black">
                {formatPrice(vehicle.price, vehicle.currency)}
              </span>
              {isRental && <span className="text-xs text-slate-300 font-normal"> /jour</span>}
            </div>
          </div>

          {/* Technical Specs Grid */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Fiche Technique</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Gauge className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Kilométrage</span>
                  <span className="font-bold text-slate-900">{vehicle.mileage_km.toLocaleString()} km</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Cog className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Transmission</span>
                  <span className="font-bold text-slate-900">{vehicle.transmission === 'automatic' ? 'Automatique' : 'Manuelle'}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Fuel className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Carburant</span>
                  <span className="font-bold text-slate-900 capitalize">{vehicle.fuel_type}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Année</span>
                  <span className="font-bold text-slate-900">{vehicle.year}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-700">
              <div className="p-2.5 rounded-xl bg-slate-50">
                <span className="text-slate-400 block text-[10px]">État mécanique</span>
                <span className="font-bold">{conditionLabels[vehicle.condition] || vehicle.condition}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50">
                <span className="text-slate-400 block text-[10px]">Couleur extérieure</span>
                <span className="font-bold">{vehicle.color || 'Non spécifié'}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50">
                <span className="text-slate-400 block text-[10px]">Plaque / Enregistrement</span>
                <span className="font-bold font-mono">{vehicle.registration_number || 'En règle RDC'}</span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-base">Description & Remarques</h3>
            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
              {vehicle.description}
            </p>
          </div>

          {/* Mechanical verification certification badge box */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-emerald-600" />
              <span>Inspection Technique par le Commissionnaire</span>
            </h3>
            <p className="text-xs text-slate-600">
              Tous les véhicules portant le badge LC font l'objet d'un contrôle visuel et documentaire approfondi :
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 pt-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Vérification de la carte rose / volet jaune RDC</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Contrôle numéro de châssis (VIN)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Test compression & état moteur</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Essai de boîte de vitesses & suspensions</span>
              </div>
            </div>
          </div>

          {/* Vehicle City GPS Map */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <MapPin className="w-5 h-5 text-emerald-600" />
                <span>Localisation du Véhicule</span>
              </h3>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                {[vehicle.quartier || vehicle.neighborhood_name, vehicle.commune, vehicle.city_name || 'Goma'].filter(Boolean).join(', ')}
              </span>
            </div>
            {(() => {
              const cityCoords = getCityCoords(vehicle.city_name || 'Goma');
              if (!cityCoords) return null;
              return (
                <LocationMap
                  markers={[{
                    lat: cityCoords.lat,
                    lng: cityCoords.lng,
                    title: vehicle.title,
                    type: 'approximate',
                    popup: `Zone de disponibilité — ${vehicle.neighborhood_name ? vehicle.neighborhood_name + ', ' : ''}${vehicle.city_name || 'Goma'}`
                  }]}
                  zoom={13}
                  height="250px"
                  showDirectionsButton={true}
                  exactLocation={false}
                />
              );
            })()}
          </div>

        </div>

        {/* Right Column: Actions */}
        <div className="space-y-6">
          
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md space-y-4">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider block">
              Inspection & Essai Routier
            </span>

            <button
              onClick={() => {
                if (!user) {
                  onNavigate('login');
                  return;
                }
                setBookingType('vehicle_inspection');
                setBookingModalOpen(true);
              }}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl text-sm transition shadow-md flex items-center justify-center gap-2"
            >
              <FileCheck className="w-4 h-4" />
              <span>Demander une Inspection ({formatPrice(vehicle.inspection_fee || 15, 'USD')})</span>
            </button>

            <button
              onClick={() => {
                if (!user) {
                  onNavigate('login');
                  return;
                }
                setBookingType('test_drive');
                setBookingModalOpen(true);
              }}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl text-xs sm:text-sm transition flex items-center justify-center gap-2"
            >
              <Gauge className="w-4 h-4 text-emerald-400" />
              <span>Réserver un Essai Routier ({formatPrice(vehicle.test_drive_fee || 10, 'USD')})</span>
            </button>

            <button
              onClick={() => {
                if (!user) {
                  onNavigate('login');
                  return;
                }
                setOfferModalOpen(true);
              }}
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-2xl text-xs transition"
            >
              Faire une Offre au Vendeur
            </button>

            <button
              onClick={handleSendMessage}
              className="w-full py-2.5 text-xs text-slate-600 hover:text-slate-900 font-semibold flex items-center justify-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discuter avec le commissionnaire</span>
            </button>

            <button
              onClick={() => setCalculatorOpen(true)}
              className="w-full py-2 text-xs text-emerald-700 hover:text-emerald-800 font-semibold flex items-center justify-center gap-1.5"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Simuler la commission de vente (3.5%)</span>
            </button>
          </div>

          {/* Assigned Agent Profile */}
          {vehicle.agent && (
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={vehicle.agent.full_name}
                  avatarUrl={vehicle.agent.avatar_url}
                  className="w-12 h-12 rounded-2xl shadow-xs"
                  textClassName="text-base"
                />
                <div>
                  <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider block">
                    Commissionnaire Automobile
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {vehicle.agent.full_name}
                  </h4>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Agrément Cross Pixel RDC</span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>

      {/* Booking Modal */}
      <BookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        bookingType={bookingType}
        listingType="vehicle"
        listingId={vehicle.id}
        listingTitle={vehicle.title}
        feeAmount={bookingType === 'vehicle_inspection' ? (vehicle.inspection_fee || 15) : (vehicle.test_drive_fee || 10)}
      />

      {/* Calculator Modal */}
      <CommissionCalculatorModal
        isOpen={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
        initialType="vehicle"
        initialAmount={vehicle.price}
      />

      {/* Make Offer Modal */}
      {offerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-slate-900 text-base">Faire une offre d'achat</h3>
            <p className="text-xs text-slate-500">Prix affiché : {formatPrice(vehicle.price, vehicle.currency)}</p>

            {offerSuccess ? (
              <div className="p-4 bg-emerald-50 text-emerald-800 rounded-2xl text-center text-xs font-bold">
                Offre transmise au vendeur avec succès !
              </div>
            ) : (
              <form onSubmit={handleMakeOffer} className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Votre offre ($)</label>
                  <input
                    type="number"
                    value={offerAmount}
                    onChange={e => setOfferAmount(e.target.value)}
                    required
                    placeholder="Ex: 48000"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Message au vendeur</label>
                  <textarea
                    value={offerNotes}
                    onChange={e => setOfferNotes(e.target.value)}
                    placeholder="Paiement comptant, disponibilité pour essai..."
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
                    Transmettre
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
