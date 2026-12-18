import fs from 'fs';
import path from 'path';
import { Pool as PgPool } from 'pg';
import mysql from 'mysql2/promise';
import { config } from '../config';
import { uuidv4 } from '../utils/uuid';
import { MysqlConfig, resolveMysqlConfig } from '../utils/mysqlConfig';
import { isClaimedDemoAdmin, isDemoAccount } from '../utils/demoAccounts';
import { applyLiveAccountsProvisioning, getLiveAccountProfiles } from '../utils/accountProvisioning';
import { applyGeographyProvisioning } from '../utils/geographyProvisioning';
import {
  UserProfile,
  Province,
  Commune,
  City,
  Neighborhood,
  PropertyListing,
  VehicleListing,
  Booking,
  PaymentRecord,
  CommissionRecord,
  Conversation,
  Message,
  Offer,
  VerificationDocument,
  AuditLog,
  NotificationItem,
  RatingRecord
} from '../types';

interface DatabaseSchema {
  users: UserProfile[];
  provinces: Province[];
  communes: Commune[];
  cities: City[];
  neighborhoods: Neighborhood[];
  properties: PropertyListing[];
  vehicles: VehicleListing[];
  bookings: Booking[];
  payments: PaymentRecord[];
  commissions: CommissionRecord[];
  conversations: Conversation[];
  messages: Message[];
  offers: Offer[];
  favorites: { user_id: string; listing_type: 'property' | 'vehicle'; listing_id: string }[];
  verification_documents: VerificationDocument[];
  notifications: NotificationItem[];
  ratings?: RatingRecord[];
  audit_logs: AuditLog[];
  settings: Record<string, any>;
}

const dataDir = path.resolve(__dirname, '../../data');
const dbFile = path.resolve(dataDir, 'database.json');
const dbConfigFile = path.resolve(dataDir, 'db-config.json');

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initial Cities (All major DRC towns with GPS coordinates)
const initialCities: City[] = [
  { id: 'city-goma', name: 'Goma', province: 'Nord-Kivu', country: 'RD Congo', latitude: -1.6792, longitude: 29.2228, is_active: true },
  { id: 'city-bukavu', name: 'Bukavu', province: 'Sud-Kivu', country: 'RD Congo', latitude: -2.5083, longitude: 28.8608, is_active: true },
  { id: 'city-kinshasa', name: 'Kinshasa', province: 'Kinshasa', country: 'RD Congo', latitude: -4.4419, longitude: 15.2663, is_active: true },
  { id: 'city-lubumbashi', name: 'Lubumbashi', province: 'Haut-Katanga', country: 'RD Congo', latitude: -11.6876, longitude: 27.5026, is_active: true },
  { id: 'city-kisangani', name: 'Kisangani', province: 'Tshopo', country: 'RD Congo', latitude: 0.5153, longitude: 25.1950, is_active: true },
  { id: 'city-mbujimayi', name: 'Mbuji-Mayi', province: 'Kasaï-Oriental', country: 'RD Congo', latitude: -6.1360, longitude: 23.5897, is_active: true },
  { id: 'city-kananga', name: 'Kananga', province: 'Kasaï-Central', country: 'RD Congo', latitude: -5.8962, longitude: 22.4166, is_active: true },
  { id: 'city-kolwezi', name: 'Kolwezi', province: 'Lualaba', country: 'RD Congo', latitude: -10.7169, longitude: 25.4677, is_active: true },
  { id: 'city-likasi', name: 'Likasi', province: 'Haut-Katanga', country: 'RD Congo', latitude: -10.9811, longitude: 26.7332, is_active: true },
  { id: 'city-beni', name: 'Beni', province: 'Nord-Kivu', country: 'RD Congo', latitude: 0.4953, longitude: 29.4675, is_active: true },
  { id: 'city-butembo', name: 'Butembo', province: 'Nord-Kivu', country: 'RD Congo', latitude: 0.1372, longitude: 29.2928, is_active: true },
  { id: 'city-uvira', name: 'Uvira', province: 'Sud-Kivu', country: 'RD Congo', latitude: -3.3932, longitude: 29.1370, is_active: true },
  { id: 'city-matadi', name: 'Matadi', province: 'Kongo-Central', country: 'RD Congo', latitude: -5.8167, longitude: 13.4500, is_active: true },
  { id: 'city-bunia', name: 'Bunia', province: 'Ituri', country: 'RD Congo', latitude: 1.5667, longitude: 30.2500, is_active: true },
  { id: 'city-kikwit', name: 'Kikwit', province: 'Kwilu', country: 'RD Congo', latitude: -5.0410, longitude: 18.8180, is_active: true }
];

// Initial Neighborhoods (All major DRC towns)
const initialNeighborhoods: Neighborhood[] = [
  // Goma
  { id: 'neigh-volcans', city_id: 'city-goma', name: 'Les Volcans', commune: 'Goma', is_popular: true },
  { id: 'neigh-himbi', city_id: 'city-goma', name: 'Himbi', commune: 'Goma', is_popular: true },
  { id: 'neigh-katindo', city_id: 'city-goma', name: 'Katindo', commune: 'Goma', is_popular: true },
  { id: 'neigh-keshero', city_id: 'city-goma', name: 'Keshero', commune: 'Goma', is_popular: true },
  { id: 'neigh-mikeno', city_id: 'city-goma', name: 'Mikeno', commune: 'Goma', is_popular: false },
  { id: 'neigh-mapendo', city_id: 'city-goma', name: 'Mapendo', commune: 'Goma', is_popular: false },
  { id: 'neigh-kyeshero', city_id: 'city-goma', name: 'Kyeshero', commune: 'Goma', is_popular: true },
  { id: 'neigh-murara', city_id: 'city-goma', name: 'Murara', commune: 'Karisimbi', is_popular: true },
  { id: 'neigh-ndosho', city_id: 'city-goma', name: 'Ndosho', commune: 'Karisimbi', is_popular: false },
  { id: 'neigh-mabanga-nord', city_id: 'city-goma', name: 'Mabanga Nord', commune: 'Karisimbi', is_popular: false },
  { id: 'neigh-mabanga-sud', city_id: 'city-goma', name: 'Mabanga Sud', commune: 'Karisimbi', is_popular: false },
  { id: 'neigh-katoyi', city_id: 'city-goma', name: 'Katoyi', commune: 'Karisimbi', is_popular: false },
  { id: 'neigh-majengo', city_id: 'city-goma', name: 'Majengo', commune: 'Karisimbi', is_popular: false },
  { id: 'neigh-virunga', city_id: 'city-goma', name: 'Virunga', commune: 'Karisimbi', is_popular: false },
  { id: 'neigh-kahembe', city_id: 'city-goma', name: 'Kahembe', commune: 'Karisimbi', is_popular: false },
  // Bukavu
  { id: 'neigh-ndendere', city_id: 'city-bukavu', name: 'Ndendere', commune: 'Ibanda', is_popular: true },
  { id: 'neigh-nyalukemba', city_id: 'city-bukavu', name: 'Nyalukemba', commune: 'Ibanda', is_popular: true },
  { id: 'neigh-panzi', city_id: 'city-bukavu', name: 'Panzi', commune: 'Ibanda', is_popular: true },
  { id: 'neigh-muhumba', city_id: 'city-bukavu', name: 'Muhumba', commune: 'Ibanda', is_popular: true },
  { id: 'neigh-kadutu', city_id: 'city-bukavu', name: 'Kadutu Centre', commune: 'Kadutu', is_popular: false },
  { id: 'neigh-bagira', city_id: 'city-bukavu', name: 'Bagira', commune: 'Bagira', is_popular: false },
  { id: 'neigh-kasha', city_id: 'city-bukavu', name: 'Kasha', commune: 'Bagira', is_popular: false },
  // Kinshasa
  { id: 'neigh-gombe', city_id: 'city-kinshasa', name: 'Gombe (Centre / Socimat)', commune: 'Gombe', is_popular: true },
  { id: 'neigh-macampagne', city_id: 'city-kinshasa', name: 'Macampagne', commune: 'Ngaliema', is_popular: true },
  { id: 'neigh-binza-pigeon', city_id: 'city-kinshasa', name: 'Binza Pigeon', commune: 'Ngaliema', is_popular: true },
  { id: 'neigh-binza-ozone', city_id: 'city-kinshasa', name: 'Binza Ozone', commune: 'Ngaliema', is_popular: true },
  { id: 'neigh-joli-parc', city_id: 'city-kinshasa', name: 'Joli Parc', commune: 'Ngaliema', is_popular: true },
  { id: 'neigh-limete', city_id: 'city-kinshasa', name: 'Limete Résidentiel', commune: 'Limete', is_popular: true },
  { id: 'neigh-bandal', city_id: 'city-kinshasa', name: 'Bandalungwa', commune: 'Bandalungwa', is_popular: true },
  { id: 'neigh-kintambo', city_id: 'city-kinshasa', name: 'Kintambo Magasin', commune: 'Kintambo', is_popular: true },
  { id: 'neigh-lingwala', city_id: 'city-kinshasa', name: 'Lingwala', commune: 'Lingwala', is_popular: false },
  { id: 'neigh-kasa-vubu', city_id: 'city-kinshasa', name: 'Kasa-Vubu', commune: 'Kasa-Vubu', is_popular: false },
  { id: 'neigh-lemba', city_id: 'city-kinshasa', name: 'Lemba Super', commune: 'Lemba', is_popular: true },
  { id: 'neigh-mont-ngafula', city_id: 'city-kinshasa', name: 'Mont-Ngafula', commune: 'Mont-Ngafula', is_popular: false },
  { id: 'neigh-masina', city_id: 'city-kinshasa', name: 'Masina Petro-Congo', commune: 'Masina', is_popular: false },
  { id: 'neigh-nsele', city_id: 'city-kinshasa', name: 'Bibwa / Nsele', commune: 'Nsele', is_popular: false },
  // Lubumbashi
  { id: 'neigh-golf', city_id: 'city-lubumbashi', name: 'Golf Plateau', commune: 'Lubumbashi', is_popular: true },
  { id: 'neigh-lido', city_id: 'city-lubumbashi', name: 'Lido Golf', commune: 'Lubumbashi', is_popular: true },
  { id: 'neigh-belair', city_id: 'city-lubumbashi', name: 'Bel-Air', commune: 'Kampemba', is_popular: true },
  { id: 'neigh-kenya', city_id: 'city-lubumbashi', name: 'Kenya', commune: 'Kenya', is_popular: false },
  { id: 'neigh-ruashi', city_id: 'city-lubumbashi', name: 'Ruashi', commune: 'Ruashi', is_popular: false },
  { id: 'neigh-annexe', city_id: 'city-lubumbashi', name: 'Kafubu / Annexe', commune: 'Annexe', is_popular: false },
  // Kisangani
  { id: 'neigh-makiso', city_id: 'city-kisangani', name: 'Makiso Centre', commune: 'Makiso', is_popular: true },
  { id: 'neigh-tshopo', city_id: 'city-kisangani', name: 'Tshopo', commune: 'Tshopo', is_popular: true },
  { id: 'neigh-mangobo', city_id: 'city-kisangani', name: 'Mangobo', commune: 'Mangobo', is_popular: false },
  { id: 'neigh-kabondo', city_id: 'city-kisangani', name: 'Kabondo', commune: 'Kabondo', is_popular: false },
  // Mbuji-Mayi
  { id: 'neigh-diulu', city_id: 'city-mbujimayi', name: 'Diulu', commune: 'Diulu', is_popular: true },
  { id: 'neigh-kanshi', city_id: 'city-mbujimayi', name: 'Kanshi', commune: 'Kanshi', is_popular: true },
  { id: 'neigh-bipemba', city_id: 'city-mbujimayi', name: 'Bipemba', commune: 'Bipemba', is_popular: false },
  // Kananga
  { id: 'neigh-kananga-centre', city_id: 'city-kananga', name: 'Kananga Centre', commune: 'Kananga', is_popular: true },
  { id: 'neigh-katoka', city_id: 'city-kananga', name: 'Katoka', commune: 'Katoka', is_popular: false },
  { id: 'neigh-ndeshas', city_id: 'city-kananga', name: 'Ndesha', commune: 'Ndesha', is_popular: false },
  // Kolwezi
  { id: 'neigh-dilala', city_id: 'city-kolwezi', name: 'Dilala', commune: 'Dilala', is_popular: true },
  { id: 'neigh-manika', city_id: 'city-kolwezi', name: 'Manika', commune: 'Manika', is_popular: true },
  { id: 'neigh-joli-site', city_id: 'city-kolwezi', name: 'Joli Site', commune: 'Dilala', is_popular: true },
  // Likasi
  { id: 'neigh-likasi-centre', city_id: 'city-likasi', name: 'Likasi Centre', commune: 'Likasi', is_popular: true },
  { id: 'neigh-panda', city_id: 'city-likasi', name: 'Panda', commune: 'Panda', is_popular: false },
  { id: 'neigh-shituru', city_id: 'city-likasi', name: 'Shituru', commune: 'Shituru', is_popular: false },
  // Beni
  { id: 'neigh-beni-bungulu', city_id: 'city-beni', name: 'Bungulu', commune: 'Bungulu', is_popular: true },
  { id: 'neigh-beni-mulekera', city_id: 'city-beni', name: 'Mulekera', commune: 'Mulekera', is_popular: true },
  { id: 'neigh-beni-beu', city_id: 'city-beni', name: 'Beu / Boikene', commune: 'Beu', is_popular: false },
  // Butembo
  { id: 'neigh-kimemi', city_id: 'city-butembo', name: 'Kimemi Centre', commune: 'Kimemi', is_popular: true },
  { id: 'neigh-bulengera', city_id: 'city-butembo', name: 'Bulengera', commune: 'Bulengera', is_popular: true },
  { id: 'neigh-vulamba', city_id: 'city-butembo', name: 'Vulamba', commune: 'Vulamba', is_popular: false },
  // Uvira
  { id: 'neigh-mulongwe', city_id: 'city-uvira', name: 'Mulongwe', commune: 'Uvira', is_popular: true },
  { id: 'neigh-kavimvira', city_id: 'city-uvira', name: 'Kavimvira', commune: 'Uvira', is_popular: true },
  { id: 'neigh-kasenga', city_id: 'city-uvira', name: 'Kasenga', commune: 'Uvira', is_popular: false },
  // Matadi
  { id: 'neigh-nzanza', city_id: 'city-matadi', name: 'Nzanza', commune: 'Nzanza', is_popular: true },
  { id: 'neigh-mvuzi', city_id: 'city-matadi', name: 'Mvuzi', commune: 'Mvuzi', is_popular: true },
  { id: 'neigh-matadi-centre', city_id: 'city-matadi', name: 'Matadi Centre / Ville Haute', commune: 'Matadi', is_popular: true },
  // Bunia
  { id: 'neigh-shari', city_id: 'city-bunia', name: 'Shari', commune: 'Shari', is_popular: true },
  { id: 'neigh-nyakasanza', city_id: 'city-bunia', name: 'Nyakasanza', commune: 'Nyakasanza', is_popular: true },
  { id: 'neigh-mbunya', city_id: 'city-bunia', name: 'Mbunya', commune: 'Mbunya', is_popular: false },
  // Kikwit
  { id: 'neigh-lukolela', city_id: 'city-kikwit', name: 'Lukolela', commune: 'Lukolela', is_popular: true },
  { id: 'neigh-kazamba', city_id: 'city-kikwit', name: 'Kazamba', commune: 'Kazamba', is_popular: false }
];

// Initial accounts are the provisioned live accounts, never public demo accounts.
const initialUsers: UserProfile[] = getLiveAccountProfiles();

// Initial Verified Properties (Immobilier)
const initialProperties: PropertyListing[] = [
  {
    id: 'prop-001',
    owner_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    title: 'Superbe Villa Moderne avec Vue sur le Lac Kivu — Himbi',
    slug: 'superbe-villa-moderne-vue-lac-kivu-himbi',
    description: 'Magnifique villa contemporaine de standing située dans le quartier résidentiel paisible de Himbi à Goma. 4 grandes chambres avec salles de bains privatives, salon panoramique, cuisine américaine équipée, groupe électrogène automatique, réserve d’eau 5000L, clôture sécurisée avec portail électrique.',
    category: 'villa',
    transaction_type: 'long_term_rental',
    price: 1800,
    currency: 'USD',
    city_id: 'city-goma',
    neighborhood_id: 'neigh-himbi',
    approximate_address: 'Quartier Himbi, Proximité Hôpital Heal Africa, Goma',
    exact_gps_lat: -1.685412,
    exact_gps_lng: 29.215430,
    exact_address_details: 'Parcelle 42, Avenue des Orchidées, Himbi 2',
    bedrooms: 4,
    bathrooms: 4,
    living_rooms: 2,
    kitchens: 1,
    property_surface_m2: 320,
    land_surface_m2: 600,
    is_furnished: true,
    has_water: true,
    has_electricity: true,
    has_parking: true,
    road_accessibility: 'Route pavée et accessible toute saison',
    security_details: 'Clôture en briques de lave 3m, barbelés électriques, guérite de vigile',
    status: 'published',
    is_featured: true,
    is_verified: true,
    visit_fee: 10,
    views_count: 245,
    images: [
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'prop-002',
    owner_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    title: 'Appartement Haut Standing 3 Chambres Meublé — Les Volcans',
    slug: 'appartement-haut-standing-3-chambres-les-volcans',
    description: 'Appartement lumineux entièrement meublé dans un immeuble moderne avec ascenseur et gardiennage 24/7 au cœur du quartier Les Volcans. Idéal pour expatriés, diplomates et cadres d’ONG.',
    category: 'furnished_apartment',
    transaction_type: 'long_term_rental',
    price: 1200,
    currency: 'USD',
    city_id: 'city-goma',
    neighborhood_id: 'neigh-volcans',
    approximate_address: 'Quartier Les Volcans, Goma Centre',
    exact_gps_lat: -1.681120,
    exact_gps_lng: 29.229870,
    exact_address_details: 'Immeuble La Fontaine, 3ème étage, Av. du Rond-Point',
    bedrooms: 3,
    bathrooms: 2,
    living_rooms: 1,
    kitchens: 1,
    property_surface_m2: 155,
    land_surface_m2: 0,
    is_furnished: true,
    has_water: true,
    has_electricity: true,
    has_parking: true,
    road_accessibility: 'Asphaltée',
    security_details: 'Vidéosurveillance, gardiennage privé 24h/24',
    status: 'published',
    is_featured: true,
    is_verified: true,
    visit_fee: 10,
    views_count: 180,
    images: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'prop-003',
    owner_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    title: 'Résidence Exceptionnelle avec Piscine à Vendre — Gombe Kinshasa',
    slug: 'residence-exceptionnelle-piscine-gombe-kinshasa',
    description: 'Propriété de prestige sur une parcelle titrée de 1200 m² à Gombe. Comprenant 5 chambres spacieuses, double salon d’honneur, piscine avec pool house, dépendances pour le personnel, forage et système solaire autonome.',
    category: 'villa',
    transaction_type: 'sale',
    price: 850000,
    currency: 'USD',
    city_id: 'city-kinshasa',
    neighborhood_id: 'neigh-gombe',
    approximate_address: 'Quartier Résidentiel Gombe, Kinshasa',
    exact_gps_lat: -4.312340,
    exact_gps_lng: 15.289120,
    exact_address_details: 'Avenue de la Justice, Gombe',
    bedrooms: 5,
    bathrooms: 5,
    living_rooms: 2,
    kitchens: 2,
    property_surface_m2: 580,
    land_surface_m2: 1200,
    is_furnished: false,
    has_water: true,
    has_electricity: true,
    has_parking: true,
    road_accessibility: 'Boulevard goudronné',
    security_details: 'Mur d’enceinte de haute sécurité, guérite blindée',
    status: 'published',
    is_featured: true,
    is_verified: true,
    visit_fee: 25,
    views_count: 512,
    images: [
      'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1613977257592-4871e5fcd7c4?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'prop-004',
    owner_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    title: 'Concession Commerciale & Entrepôt 1500m² — Katindo Goma',
    slug: 'concession-commerciale-entrepot-1500m2-katindo-goma',
    description: 'Vaste espace commercial et de stockage sécurisé avec grand hangar et bureaux administratifs, accès aisé pour camions semi-remorques.',
    category: 'warehouse',
    transaction_type: 'long_term_rental',
    price: 3500,
    currency: 'USD',
    city_id: 'city-goma',
    neighborhood_id: 'neigh-katindo',
    approximate_address: 'Proche Route Principale Sake, Katindo',
    exact_gps_lat: -1.674500,
    exact_gps_lng: 29.213200,
    exact_address_details: 'Avenue Katindo Commercial, Parcelle 108',
    bedrooms: 0,
    bathrooms: 2,
    living_rooms: 0,
    kitchens: 0,
    property_surface_m2: 1500,
    land_surface_m2: 2000,
    is_furnished: false,
    has_water: true,
    has_electricity: true,
    has_parking: true,
    road_accessibility: 'Accès camions poids lourds',
    security_details: 'Clôture bétonnée 4m, éclairage nocturne projecteurs',
    status: 'published',
    is_featured: false,
    is_verified: true,
    visit_fee: 15,
    views_count: 98,
    images: [
      'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 10).toISOString(),
    updated_at: new Date().toISOString()
  }
];

// Initial Verified Vehicles (Automobile)
const initialVehicles: VehicleListing[] = [
  {
    id: 'veh-001',
    seller_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    brand: 'Toyota',
    model: 'Land Cruiser Prado TX-L',
    year: 2021,
    title: 'Toyota Land Cruiser Prado TX-L 2021 — État Neuf',
    slug: 'toyota-land-cruiser-prado-tx-l-2021-goma',
    description: 'Véhicule en condition impeccable, carnet d’entretien à jour, moteur 2.8L D-4D Turbo Diesel, boîte automatique 6 rapports, 7 places cuir, caméra 360°, toit ouvrant, climatisation multizone, immatriculation RDC valide.',
    price: 52000,
    currency: 'USD',
    category: '4x4',
    transaction_type: 'sale',
    condition: 'excellent',
    mileage_km: 38500,
    transmission: 'automatic',
    fuel_type: 'diesel',
    engine_capacity_cc: 2800,
    color: 'Blanc Nacré',
    seating_capacity: 7,
    registration_number: '1244AA/19',
    city_id: 'city-goma',
    neighborhood_id: 'neigh-volcans',
    status: 'published',
    is_featured: true,
    is_verified: true,
    inspection_fee: 15,
    test_drive_fee: 10,
    views_count: 420,
    images: [
      'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'veh-002',
    seller_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    brand: 'Toyota',
    model: 'Hilux Double Cabine 4x4',
    year: 2022,
    title: 'Toyota Hilux 4x4 Revo D-4D 2022 — Prêt pour Terrain',
    slug: 'toyota-hilux-4x4-revo-2022-goma',
    description: 'Pick-up robuste parfait pour déplacements en province et routes d’Afrique centrale. Pare-buffles homologué, treuil électrique, suspensions renforcées, arceau et bâche de benne.',
    price: 39500,
    currency: 'USD',
    category: 'pickup',
    transaction_type: 'sale',
    condition: 'excellent',
    mileage_km: 29000,
    transmission: 'manual',
    fuel_type: 'diesel',
    engine_capacity_cc: 2400,
    color: 'Gris Métallisé',
    seating_capacity: 5,
    registration_number: '8821AB/19',
    city_id: 'city-goma',
    neighborhood_id: 'neigh-katindo',
    status: 'published',
    is_featured: true,
    is_verified: true,
    inspection_fee: 15,
    test_drive_fee: 10,
    views_count: 310,
    images: [
      'https://images.unsplash.com/photo-1559416523-140ddc3d238c?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'veh-003',
    seller_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    brand: 'Mercedes-Benz',
    model: 'GLE 450 4MATIC',
    year: 2023,
    title: 'Mercedes-Benz GLE 450 AMG Line 2023 — Kinshasa',
    slug: 'mercedes-benz-gle-450-kinshasa-2023',
    description: 'SUV de grand luxe avec motorisation EQ Boost Hybride essence, pack AMG Line intérieur et extérieur, sonorisation Burmester, assistance à la conduite autonome de niveau 2, plaques minéralogiques en règle.',
    price: 88000,
    currency: 'USD',
    category: 'suv',
    transaction_type: 'sale',
    condition: 'excellent',
    mileage_km: 12400,
    transmission: 'automatic',
    fuel_type: 'hybrid',
    engine_capacity_cc: 3000,
    color: 'Noir Obsidienne',
    seating_capacity: 5,
    registration_number: '0943KN/01',
    city_id: 'city-kinshasa',
    neighborhood_id: 'neigh-gombe',
    status: 'published',
    is_featured: true,
    is_verified: true,
    inspection_fee: 20,
    test_drive_fee: 15,
    views_count: 580,
    images: [
      'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'veh-004',
    seller_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
    assigned_agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
    brand: 'Toyota',
    model: 'RAV4 4WD',
    year: 2019,
    title: 'Location Journalière Toyota RAV4 4WD avec ou sans Chauffeur',
    slug: 'location-toyota-rav4-goma-bukavu',
    description: 'Disponible pour missions professionnelles, ONG et séjours à Goma et Bukavu. Véhicule climatisé, entretenu et sécurisé.',
    price: 70,
    currency: 'USD',
    category: 'suv',
    transaction_type: 'rental',
    condition: 'good',
    mileage_km: 65000,
    transmission: 'automatic',
    fuel_type: 'petrol',
    engine_capacity_cc: 2000,
    color: 'Bleu Nuit',
    seating_capacity: 5,
    registration_number: '4431AA/19',
    city_id: 'city-goma',
    neighborhood_id: 'neigh-volcans',
    status: 'published',
    is_featured: false,
    is_verified: true,
    inspection_fee: 10,
    test_drive_fee: 5,
    views_count: 150,
    images: [
      'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1200&q=80'
    ],
    created_at: new Date(Date.now() - 86400000 * 8).toISOString(),
    updated_at: new Date().toISOString()
  }
];

class DatabaseStore {
  private data: DatabaseSchema;
  private pgPool: PgPool | null = null;
  private mysqlPool: mysql.Pool | null = null;
  private dbMode: 'mysql' | 'postgresql' | 'json' = 'json';
  private dbConnected = false;
  private dbDetail = 'Database initialization pending';

  constructor() {
    this.data = this.load();
  }

  public getStatus(): { mode: 'mysql' | 'postgresql' | 'json'; connected: boolean; detail: string; mysql?: { host: string; port: number; user: string; database: string } } {
    const cfg = this.getEffectiveMysqlConfig();
    return {
      mode: this.dbMode,
      connected: this.dbConnected,
      detail: this.dbDetail,
      mysql: { host: cfg.host, port: cfg.port, user: cfg.user, database: cfg.database }
    };
  }

  private getEffectiveMysqlConfig(): MysqlConfig {
    let savedConfig: MysqlConfig | null = null;
    if (fs.existsSync(dbConfigFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(dbConfigFile, 'utf-8'));
        if (parsed.host && parsed.user && parsed.database) {
          savedConfig = {
            host: String(parsed.host),
            port: parseInt(String(parsed.port || '3306'), 10),
            user: String(parsed.user),
            password: String(parsed.password || ''),
            database: String(parsed.database)
          };
        }
      } catch (error) {
        console.error('Unable to read saved MySQL configuration:', error);
      }
    }
    return resolveMysqlConfig(process.env, config.mysql, savedConfig);
  }

  public async connectMysql(
    params: { host: string; port?: number; user: string; password: string; database: string },
    persistConfig = true
  ): Promise<{ ok: boolean; error?: string }> {
    const clean = {
      host: params.host.trim() || 'localhost',
      port: Number(params.port) || 3306,
      user: params.user.trim(),
      password: params.password,
      database: params.database.trim()
    };

    let candidatePool: mysql.Pool | null = null;
    try {
      candidatePool = mysql.createPool({
        host: clean.host,
        port: clean.port,
        user: clean.user,
        password: clean.password,
        database: clean.database,
        waitForConnections: true,
        connectionLimit: 5
      });

      await candidatePool.query(`
        CREATE TABLE IF NOT EXISTS lc_app_state (
          id VARCHAR(64) PRIMARY KEY,
          state_json LONGTEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);

      const [rows]: any = await candidatePool.query(
        'SELECT state_json FROM lc_app_state WHERE id = ? LIMIT 1',
        ['main']
      );

      let candidateData = this.data;
      if (rows && rows.length > 0 && rows[0].state_json) {
        candidateData = this.normalizeLoaded(JSON.parse(rows[0].state_json));
      } else {
        await candidatePool.query(
          'INSERT INTO lc_app_state (id, state_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)',
          ['main', JSON.stringify(candidateData)]
        );
      }

      if (persistConfig) {
        fs.writeFileSync(dbConfigFile, JSON.stringify(clean, null, 2), 'utf-8');
      }

      this.data = candidateData;
      const previousPool = this.mysqlPool;
      this.mysqlPool = candidatePool;
      candidatePool = null;
      this.dbMode = 'mysql';
      this.dbConnected = true;
      this.dbDetail = 'MySQL connected';

      if (previousPool) await previousPool.end().catch(() => {});
      return { ok: true };
    } catch (err: any) {
      if (candidatePool) await candidatePool.end().catch(() => {});
      return { ok: false, error: err?.message || 'Connexion MySQL échouée' };
    }
  }

  public async init(): Promise<void> {
    // 1. Prefer Namecheap cPanel MySQL if configured (via db-config.json or .env)
    const mysqlCfg = this.getEffectiveMysqlConfig();
    if (mysqlCfg.host && mysqlCfg.user && mysqlCfg.database) {
      this.dbMode = 'mysql';
      this.dbConnected = false;
      this.dbDetail = 'MySQL connection pending';
      const res = await this.connectMysql(mysqlCfg, false);
      if (res.ok) {
        console.log(`✅ Connected to MySQL database: ${mysqlCfg.database}`);
        await this.provisionLiveAccounts();
        await this.provisionGeography();
        return;
      }
      // Auto-retry with cPanel prefix (e.g. pamojashop_commissionaires) if database has prefix_
      if (mysqlCfg.database.includes('_') && !mysqlCfg.user.includes('_')) {
        const prefix = mysqlCfg.database.split('_')[0];
        const prefixedUser = `${prefix}_${mysqlCfg.user}`;
        const retry = await this.connectMysql({ ...mysqlCfg, user: prefixedUser }, false);
        if (retry.ok) {
          console.log(`✅ Connected to MySQL database (${mysqlCfg.database}) with prefixed user ${prefixedUser}`);
          await this.provisionLiveAccounts();
          await this.provisionGeography();
          return;
        }
      }
      this.dbConnected = false;
      this.dbDetail = 'MySQL connection failed. Check the cPanel database name, user, password, and privileges.';
      console.error('MySQL database connection failed:', res.error || 'Unknown connection error');
      this.mysqlPool = null;
      throw new Error('Configured MySQL database connection failed');
    }

    // 2. PostgreSQL via DATABASE_URL
    if (config.databaseUrl) {
      this.dbMode = 'postgresql';
      this.dbConnected = false;
      this.dbDetail = 'PostgreSQL connection pending';
      try {
        this.pgPool = new PgPool({
          connectionString: config.databaseUrl,
          ssl: config.databaseUrl.includes('localhost') || config.databaseUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false }
        });

        await this.pgPool.query(`
          CREATE TABLE IF NOT EXISTS lc_app_state (
            id VARCHAR(64) PRIMARY KEY,
            state_json JSONB NOT NULL,
            updated_at TIMESTAMPTZ DEFAULT NOW()
          );
        `);

        const res = await this.pgPool.query(
          'SELECT state_json FROM lc_app_state WHERE id = $1 LIMIT 1',
          ['main']
        );

        if (res.rows.length > 0 && res.rows[0].state_json) {
          this.data = this.normalizeLoaded(res.rows[0].state_json);
        } else {
          await this.pgPool.query(
            'INSERT INTO lc_app_state (id, state_json) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW()',
            ['main', JSON.stringify(this.data)]
          );
        }

        this.dbMode = 'postgresql';
        this.dbConnected = true;
        this.dbDetail = 'PostgreSQL (DATABASE_URL)';
        console.log('✅ Connected to PostgreSQL database');
        await this.provisionLiveAccounts();
        await this.provisionGeography();
        return;
      } catch (err: any) {
        this.dbConnected = false;
        this.dbDetail = 'PostgreSQL connection failed';
        console.error('PostgreSQL database connection failed');
        this.pgPool = null;
        throw new Error('Configured PostgreSQL database connection failed');
      }
    }

    if (config.isProduction) {
      this.dbConnected = false;
      this.dbDetail = 'No production database configured. Add MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, and MYSQL_PASSWORD in cPanel, then restart the app.';
      throw new Error('A production database must be configured');
    }

    // Local JSON is a development-only store.
    this.dbMode = 'json';
    this.dbConnected = true;
    this.dbDetail = 'Local JSON (backend/data/database.json)';
    await this.provisionLiveAccounts();
    await this.provisionGeography();
  }

  private async provisionLiveAccounts(): Promise<void> {
    try {
      const result = applyLiveAccountsProvisioning(this.data);
      if (!result.applied) return;
      await this.saveAndWait(this.data);
      console.log(
        `Live accounts provisioned: ${result.accounts.length} accounts, ` +
        `${result.removedUsers} demo/test accounts removed, ` +
        `${result.reassignedReferences} references reassigned`
      );
    } catch (error) {
      console.error('Live account provisioning failed:', error);
    }
  }

  private async provisionGeography(): Promise<void> {
    try {
      const result = applyGeographyProvisioning(this.data);
      if (!result.applied) return;
      await this.saveAndWait(this.data);
      console.log(
        `DRC geography provisioned: ${result.provinces} provinces, ${result.cities} cities/territories, ` +
        `${result.communes} communes/secteurs/chefferies, ${result.quartiers} quartiers/groupements ` +
        `(${result.remappedListings} listing locations remapped)`
      );
    } catch (error) {
      console.error('DRC geography provisioning failed:', error);
    }
  }

  private normalizeLoaded(parsed: any): DatabaseSchema {
    if (!parsed.users) parsed.users = [];
    if (!Array.isArray(parsed.provinces)) parsed.provinces = [];
    if (!Array.isArray(parsed.communes)) parsed.communes = [];
    if (!parsed.notifications) parsed.notifications = [];
    if (!parsed.ratings) parsed.ratings = [];
    if (!parsed.cities) parsed.cities = [];
    for (const city of initialCities) {
      if (!parsed.cities.some((c: City) => c.id === city.id || c.name.toLowerCase() === city.name.toLowerCase())) {
        parsed.cities.push(city);
      }
    }
    if (!parsed.neighborhoods) parsed.neighborhoods = [];
    if (!parsed.settings?.geography_drc_v1_applied) {
      for (const neigh of initialNeighborhoods) {
        if (!parsed.neighborhoods.some((n: Neighborhood) => n.id === neigh.id)) {
          parsed.neighborhoods.push(neigh);
        }
      }
    }
    if (!parsed.settings) parsed.settings = {};
    if (!parsed.settings.airtel_money_number || parsed.settings.airtel_money_number === '+243990000001') parsed.settings.airtel_money_number = '+243999228985';
    if (!parsed.settings.mpesa_number) parsed.settings.mpesa_number = '+243810000001';
    if (!parsed.settings.orange_money_number) parsed.settings.orange_money_number = '+243890000001';
    if (!parsed.settings.admin_support_email) parsed.settings.admin_support_email = 'admin@commissionaires243.store';
    if (!parsed.settings.admin_support_phone) parsed.settings.admin_support_phone = '+243990000001';

    // Disable all known demo identities in production, including when they
    // arrive from an existing JSON seed or a remote database snapshot. An
    // administrator created through the one-time setup/recovery flow has a
    // new id and is explicitly exempt via isClaimedDemoAdmin.
    if (config.isProduction) {
      for (const user of parsed.users) {
        if (isDemoAccount(user) && !isClaimedDemoAdmin(user)) {
          user.is_active = false;
        }
      }
    }

    return parsed;
  }

  private load(): DatabaseSchema {
    if (fs.existsSync(dbFile)) {
      try {
        const raw = fs.readFileSync(dbFile, 'utf-8');
        const parsed = JSON.parse(raw);
        return this.normalizeLoaded(parsed);
      } catch (e) {
        console.error('Error loading db file, initializing defaults', e);
      }
    }

    const initial: DatabaseSchema = {
      users: initialUsers,
      provinces: [],
      communes: [],
      cities: initialCities,
      neighborhoods: initialNeighborhoods,
      properties: initialProperties,
      vehicles: initialVehicles,
      bookings: [
        {
          id: 'book-001',
          booking_type: 'property_visit',
          listing_type: 'property',
          listing_id: 'prop-001',
          customer_id: '20241dd9-292f-42a9-8522-a8cdc3898876',
          agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
          scheduled_date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
          scheduled_time_slot: '14:00 - 15:00',
          fee_amount: 10,
          currency: 'USD',
          payment_status: 'confirmed',
          booking_status: 'confirmed',
          customer_notes: 'Visite pour location annuelle de la villa',
          agent_notes: 'Rendez-vous confirmé avec le propriétaire',
          location_disclosed: true,
          listing_title: 'Superbe Villa Moderne avec Vue sur le Lac Kivu — Himbi',
          customer_name: 'Client Principal',
          customer_phone: '+243998877665',
          agent_name: 'Commissionnaire Principal',
          agent_phone: '+243991234567',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          updated_at: new Date().toISOString()
        }
      ],
      payments: [
        {
          id: 'pay-001',
          booking_id: 'book-001',
          user_id: '20241dd9-292f-42a9-8522-a8cdc3898876',
          amount: 10,
          currency: 'USD',
          payment_method: 'mpesa',
          provider_reference: 'MPESA-CD-89214710',
          external_tx_id: 'MP-VOD-202611-001',
          customer_phone: '+243998877665',
          status: 'confirmed',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          confirmed_at: new Date(Date.now() - 86400000 + 120000).toISOString()
        }
      ],
      commissions: [
        {
          id: 'comm-001',
          booking_id: 'book-001',
          agent_id: '40d642e3-7910-453c-9129-9828c655b6c3',
          total_commission_amount: 10,
          platform_amount: 3,
          agent_amount: 7,
          seller_proceeds: 0,
          currency: 'USD',
          status: 'approved',
          paid_at: undefined,
          notes: 'Frais de visite immobilière partagés (70% commissionnaire, 30% agence Cross Pixel)',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          agent_name: 'Commissionnaire Principal'
        }
      ],
      conversations: [
        {
          id: 'conv-001',
          listing_type: 'property',
          listing_id: 'prop-001',
          participant1_id: '20241dd9-292f-42a9-8522-a8cdc3898876',
          participant2_id: '40d642e3-7910-453c-9129-9828c655b6c3',
          participant1_name: 'Client Principal',
          participant2_name: 'Commissionnaire Principal',
          listing_title: 'Superbe Villa Moderne avec Vue sur le Lac Kivu — Himbi',
          last_message: 'Bonjour, le rendez-vous de visite est bien confirmé pour après-demain.',
          last_message_at: new Date().toISOString(),
          created_at: new Date(Date.now() - 86400000).toISOString()
        }
      ],
      messages: [
        {
          id: 'msg-001',
          conversation_id: 'conv-001',
          sender_id: '20241dd9-292f-42a9-8522-a8cdc3898876',
          sender_name: 'Client Principal',
          message_text: 'Bonjour M. Muhindo, j’ai réservé la visite pour la villa à Himbi. Pouvons-nous nous retrouver au rond-point BDGL ?',
          is_read: true,
          created_at: new Date(Date.now() - 86400000).toISOString()
        },
        {
          id: 'msg-002',
          conversation_id: 'conv-001',
          sender_id: '40d642e3-7910-453c-9129-9828c655b6c3',
          sender_name: 'Commissionnaire Principal',
          message_text: 'Bonjour, le rendez-vous de visite est bien confirmé pour après-demain. Je vous attendrai précisément à l’entrée de l’Avenue des Orchidées.',
          is_read: true,
          created_at: new Date().toISOString()
        }
      ],
      offers: [],
      favorites: [
        { user_id: '20241dd9-292f-42a9-8522-a8cdc3898876', listing_type: 'property', listing_id: 'prop-001' },
        { user_id: '20241dd9-292f-42a9-8522-a8cdc3898876', listing_type: 'vehicle', listing_id: 'veh-001' }
      ],
      verification_documents: [
        {
          id: 'doc-001',
          user_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
          user_name: 'Propriétaire Principal',
          target_type: 'user_identity',
          document_type: 'Passeport RDC',
          document_url: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80',
          status: 'verified',
          admin_notes: 'Document authentifié auprès du service d’état civil',
          reviewed_by: '741fb1d7-07af-4361-ad65-7a117754328c',
          reviewed_at: new Date().toISOString(),
          created_at: new Date(Date.now() - 86400000 * 15).toISOString()
        }
      ],
      notifications: [
        {
          id: 'notif-001',
          user_id: '20241dd9-292f-42a9-8522-a8cdc3898876',
          title: 'Bienvenue sur Les Commissionaires !',
          message: 'Votre compte est actif. Découvrez nos annonces immobilières et automobiles certifiées.',
          link: '/dashboard',
          type: 'info',
          is_read: false,
          created_at: new Date(Date.now() - 86400000).toISOString()
        },
        {
          id: 'notif-002',
          user_id: '20241dd9-292f-42a9-8522-a8cdc3898876',
          title: 'Visite confirmée — Villa Himbi',
          message: 'Votre visite a été confirmée par Commissionnaire Principal. Les coordonnées GPS sont débloquées.',
          link: '/dashboard?tab=bookings',
          type: 'booking',
          is_read: true,
          created_at: new Date(Date.now() - 3600000 * 5).toISOString()
        },
        {
          id: 'notif-003',
          user_id: '40d642e3-7910-453c-9129-9828c655b6c3',
          title: 'Nouvelle visite assignée',
          message: 'Une visite a été programmée pour la villa à Himbi (Client : Client Principal).',
          link: '/dashboard?tab=bookings',
          type: 'booking',
          is_read: false,
          created_at: new Date(Date.now() - 86400000).toISOString()
        }
      ],
      audit_logs: [
        {
          id: 'log-001',
          user_id: '741fb1d7-07af-4361-ad65-7a117754328c',
          user_name: 'Administrateur Principal',
          action: 'VERIFY_USER_KYC',
          target_entity: 'profiles',
          target_id: '6a929ad9-c1ba-45d9-b906-e4a534fd5908',
          details: { status: 'verified', badge: 'LC_VERIFIED' },
          ip_address: '102.164.120.45',
          created_at: new Date(Date.now() - 86400000 * 15).toISOString()
        }
      ],
      settings: {
        company_name: 'Cross Pixel Agency',
        platform_name: 'Les Commissionaires',
        slogan: '« Votre confiance, notre commission. »',
        exchange_rate_usd_to_cdf: 2850,
        visit_fee_usd: 10,
        inspection_fee_usd: 15,
        airtel_money_number: '+243999228985',
        mpesa_number: '+243810000001',
        orange_money_number: '+243890000001',
        admin_support_email: 'admin@commissionaires243.store',
        admin_support_phone: '+243990000001'
      }
    };

    const normalized = this.normalizeLoaded(initial);
    this.save(normalized);
    return normalized;
  }

  public save(data?: DatabaseSchema): void {
    if (data) this.data = data;
    const jsonPayload = JSON.stringify(this.data, null, 2);
    try {
      fs.writeFileSync(dbFile, jsonPayload, 'utf-8');
    } catch (err) {
      console.error('Error writing local database.json cache:', err);
      if (!this.mysqlPool && !this.pgPool) {
        this.dbConnected = false;
        this.dbDetail = 'Local JSON write failed';
      }
    }

    if (this.mysqlPool) {
      this.mysqlPool
        .query(
          'INSERT INTO lc_app_state (id, state_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)',
          ['main', JSON.stringify(this.data)]
        )
        .catch(() => {
          this.dbConnected = false;
          this.dbDetail = 'MySQL connection lost';
          console.error('MySQL database write failed');
        });
    } else if (this.pgPool) {
      this.pgPool
        .query(
          'INSERT INTO lc_app_state (id, state_json) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW()',
          ['main', JSON.stringify(this.data)]
        )
        .catch(() => {
          this.dbConnected = false;
          this.dbDetail = 'PostgreSQL connection lost';
          console.error('PostgreSQL database write failed');
        });
    }
  }

  public async saveAndWait(data: DatabaseSchema): Promise<void> {
    const jsonPayload = JSON.stringify(data);

    if (this.mysqlPool) {
        try {
          await this.mysqlPool.query(
            'INSERT INTO lc_app_state (id, state_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)',
            ['main', jsonPayload]
          );
        } catch (error: any) {
          this.dbConnected = false;
          this.dbDetail = 'MySQL connection lost';
          console.error('MySQL database write failed:', error?.code || 'database error');
          throw new Error('MySQL database write failed');
        }
    } else if (this.pgPool) {
        try {
          await this.pgPool.query(
            'INSERT INTO lc_app_state (id, state_json) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET state_json = EXCLUDED.state_json, updated_at = NOW()',
            ['main', jsonPayload]
          );
        } catch (error: any) {
          this.dbConnected = false;
          this.dbDetail = 'PostgreSQL connection lost';
          console.error('PostgreSQL database write failed:', error?.code || 'database error');
          throw new Error('PostgreSQL database write failed');
        }
    } else if (config.isProduction) {
        this.dbConnected = false;
        this.dbDetail = 'No production database connection';
        throw new Error('A production database connection is required');
    }

    this.data = data;
    const cachePayload = JSON.stringify(data, null, 2);
    try {
        fs.writeFileSync(dbFile, cachePayload, 'utf-8');
    } catch (error) {
        console.error('Error writing local database.json cache:', error);
    }
  }

  public getData(): DatabaseSchema {
    return this.data;
  }
}

export const db = new DatabaseStore();
