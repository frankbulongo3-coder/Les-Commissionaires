import React from 'react';
import { PropertyListing } from '../types';
import { useApp } from '../context/AppContext';
import { MapPin, Bed, Bath, Maximize2, ShieldCheck, Heart, Droplets, Zap } from 'lucide-react';

interface PropertyCardProps {
  property: PropertyListing;
  onClick: () => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({ property, onClick }) => {
  const { formatPrice, isFavorite, toggleFavorite, t, tr } = useApp();
  const favorited = isFavorite(property.id);

  const mainImage = property.images && property.images.length > 0
    ? property.images[0]
    : 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80';

  const isRental = property.transaction_type.includes('rental');

  return (
    <div
      onClick={onClick}
      className="group bg-white rounded-2xl overflow-hidden border border-slate-200/80 hover:border-emerald-500/50 shadow-sm hover:shadow-md transition duration-200 flex flex-col cursor-pointer"
    >
      {/* Image container */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={mainImage}
          alt={property.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className={`px-2.5 py-1 rounded-md text-xs font-bold tracking-wide uppercase shadow-sm ${
            isRental ? 'bg-blue-600 text-white' : 'bg-emerald-600 text-white'
          }`}>
            {isRental ? t('common.rent') : t('common.sale')}
          </span>

          {property.is_verified && (
            <span className="px-2 py-1 rounded-md text-xs font-semibold bg-emerald-500/90 text-white backdrop-blur-sm flex items-center gap-1 shadow-sm">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t('common.verified')}</span>
            </span>
          )}
        </div>

        {/* Favorite button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite('property', property.id);
          }}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/90 hover:bg-white text-slate-700 hover:text-red-500 transition shadow-sm backdrop-blur-xs"
        >
          <Heart className={`w-4 h-4 ${favorited ? 'fill-red-500 text-red-500' : ''}`} />
        </button>

        {/* Price tag pill */}
        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white px-3 py-1 rounded-lg backdrop-blur-xs shadow-md">
          <span className="font-bold text-base sm:text-lg tracking-tight">
            {formatPrice(property.price, property.currency)}
          </span>
          {isRental && <span className="text-xs text-slate-300 font-normal"> {t('common.per_month')}</span>}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          {/* Location */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5 font-medium">
            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate" title={[property.province, property.city_name, property.commune, property.quartier || property.neighborhood_name].filter(Boolean).join(', ')}>
              {[property.quartier || property.neighborhood_name, property.commune, property.city_name || 'Goma'].filter(Boolean).join(', ')}
            </span>
          </div>

          {/* Title */}
          <h3 className="font-bold text-slate-900 text-sm sm:text-base line-clamp-2 leading-snug group-hover:text-emerald-700 transition mb-3">
            {property.title}
          </h3>
        </div>

        {/* Specifications row */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-3">
            {property.bedrooms > 0 && (
              <span className="flex items-center gap-1" title="Chambres">
                <Bed className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold">{property.bedrooms}</span>
              </span>
            )}
            {property.bathrooms > 0 && (
              <span className="flex items-center gap-1" title="Salles de bain">
                <Bath className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold">{property.bathrooms}</span>
              </span>
            )}
            {property.property_surface_m2 > 0 && (
              <span className="flex items-center gap-1" title="Superficie">
                <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold">{property.property_surface_m2} m²</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-slate-400">
            {property.has_water && (
              <span title="Eau courante"><Droplets className="w-3.5 h-3.5 text-blue-500" /></span>
            )}
            {property.has_electricity && (
              <span title="Électricité"><Zap className="w-3.5 h-3.5 text-amber-500" /></span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
