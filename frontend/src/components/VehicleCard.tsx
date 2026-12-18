import React from 'react';
import { VehicleListing } from '../types';
import { useApp } from '../context/AppContext';
import { MapPin, Gauge, Fuel, Cog, ShieldCheck, Heart } from 'lucide-react';

interface VehicleCardProps {
  vehicle: VehicleListing;
  onClick: () => void;
}

export const VehicleCard: React.FC<VehicleCardProps> = ({ vehicle, onClick }) => {
  const { formatPrice, isFavorite, toggleFavorite, t, tr } = useApp();
  const favorited = isFavorite(vehicle.id);

  const mainImage = vehicle.images && vehicle.images.length > 0
    ? vehicle.images[0]
    : 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80';

  const conditionLabels: Record<string, string> = {
    new: 'Neuf',
    used: 'Occasion',
    excellent: 'Excellent état',
    good: 'Bon état',
    needs_repair: 'À réviser'
  };

  const fuelLabels: Record<string, string> = {
    petrol: tr('Essence', 'Petrol', 'Petroli'),
    diesel: tr('Diesel', 'Diesel', 'Dizeli'),
    hybrid: tr('Hybride', 'Hybrid', 'Mseto'),
    electric: tr('Électrique', 'Electric', 'Umeme')
  };

  const isRental = vehicle.transaction_type === 'rental';

  return (
    <div
      onClick={onClick}
      className="group bg-white rounded-2xl overflow-hidden border border-slate-200/80 hover:border-emerald-500/50 shadow-sm hover:shadow-md transition duration-200 flex flex-col cursor-pointer"
    >
      {/* Image container */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={mainImage}
          alt={vehicle.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 rounded-md text-xs font-bold tracking-wide uppercase bg-slate-900/90 text-white shadow-sm backdrop-blur-xs">
            {vehicle.year}
          </span>

          {vehicle.is_verified && (
            <span className="px-2 py-1 rounded-md text-xs font-semibold bg-emerald-500/90 text-white backdrop-blur-sm flex items-center gap-1 shadow-sm">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t('common.verified')}</span>
            </span>
          )}
        </div>

        {/* Favorite toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite('vehicle', vehicle.id);
          }}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white text-slate-700 hover:text-red-500 transition shadow-sm backdrop-blur-xs"
        >
          <Heart className={`w-4 h-4 ${favorited ? 'fill-red-500 text-red-500' : ''}`} />
        </button>

        {/* Price tag */}
        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white px-3 py-1 rounded-lg backdrop-blur-xs shadow-md">
          <span className="font-bold text-base sm:text-lg tracking-tight">
            {formatPrice(vehicle.price, vehicle.currency)}
          </span>
          {isRental && <span className="text-xs text-slate-300 font-normal"> {tr('/jour', '/day', '/siku')}</span>}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          {/* Brand & City */}
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5 font-medium">
            <span className="font-bold uppercase tracking-wider text-emerald-700">{vehicle.brand}</span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-slate-400" />
              {[vehicle.quartier || vehicle.neighborhood_name, vehicle.commune, vehicle.city_name || 'Goma'].filter(Boolean).join(', ')}
            </span>
          </div>

          {/* Title */}
          <h3 className="font-bold text-slate-900 text-sm sm:text-base line-clamp-2 leading-snug group-hover:text-emerald-700 transition mb-3">
            {vehicle.title}
          </h3>
        </div>

        {/* Technical specs row */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs text-slate-600 text-center">
          <div className="flex flex-col items-center p-1 rounded bg-slate-50">
            <Gauge className="w-3.5 h-3.5 text-slate-400 mb-0.5" />
            <span className="font-semibold text-slate-800 text-[11px] truncate max-w-full">
              {vehicle.mileage_km.toLocaleString()} km
            </span>
          </div>

          <div className="flex flex-col items-center p-1 rounded bg-slate-50">
            <Cog className="w-3.5 h-3.5 text-slate-400 mb-0.5" />
            <span className="font-semibold text-slate-800 text-[11px] truncate max-w-full">
              {vehicle.transmission === 'automatic' ? tr('Automatique', 'Automatic', 'Otomatiki') : tr('Manuelle', 'Manual', 'Gia')}
            </span>
          </div>

          <div className="flex flex-col items-center p-1 rounded bg-slate-50">
            <Fuel className="w-3.5 h-3.5 text-slate-400 mb-0.5" />
            <span className="font-semibold text-slate-800 text-[11px] truncate max-w-full">
              {fuelLabels[vehicle.fuel_type] || vehicle.fuel_type}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
