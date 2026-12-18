export type UserRole =
  | 'guest'
  | 'customer'
  | 'property_buyer'
  | 'tenant'
  | 'property_owner'
  | 'vehicle_buyer'
  | 'vehicle_seller'
  | 'real_estate_agent'
  | 'automotive_agent'
  | 'commissionaire'
  | 'admin'
  | 'super_admin';

export type PropertyCategory =
  | 'house'
  | 'villa'
  | 'apartment'
  | 'studio'
  | 'furnished_apartment'
  | 'student_housing'
  | 'office'
  | 'shop'
  | 'commercial_building'
  | 'warehouse'
  | 'business_premises'
  | 'land_residential'
  | 'land_commercial'
  | 'land_agricultural';

export type PropertyTransactionType = 'sale' | 'long_term_rental' | 'short_term_rental';

export type VehicleCategory =
  | 'sedan'
  | 'suv'
  | '4x4'
  | 'pickup'
  | 'truck'
  | 'bus'
  | 'van'
  | 'minibus'
  | 'motorcycle'
  | 'commercial';

export type VehicleTransactionType = 'sale' | 'rental' | 'brokerage' | 'sourcing';
export type VehicleCondition = 'new' | 'used' | 'excellent' | 'good' | 'needs_repair';
export type TransmissionType = 'manual' | 'automatic';
export type FuelType = 'petrol' | 'diesel' | 'hybrid' | 'electric';
export type Currency = 'USD' | 'CDF';

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'reserved'
  | 'sold'
  | 'rented'
  | 'rejected'
  | 'expired'
  | 'suspended';

export type BookingType = 'property_visit' | 'vehicle_inspection' | 'test_drive';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rescheduled';
export type PaymentStatus = 'pending' | 'processing' | 'confirmed' | 'failed' | 'cancelled' | 'refunded';
export type PaymentMethod = 'mpesa' | 'airtel_money' | 'orange_money' | 'bank_transfer' | 'cash_agency';
export type VerificationStatus = 'not_submitted' | 'pending' | 'under_review' | 'verified' | 'rejected' | 'expired';
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'countered' | 'withdrawn';

export interface UserProfile {
  id: string;
  email: string;
  phone?: string;
  full_name: string;
  avatar_url?: string;
  google_id?: string;
  bio?: string;
  city: string;
  address?: string;
  preferred_language: 'fr' | 'en' | 'sw';
  preferred_currency: Currency;
  kyc_status: VerificationStatus;
  is_active: boolean;
  roles: UserRole[];
  last_seen_at?: string;
  is_online?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Province {
  id: string;
  official_id?: number;
  name: string;
  capital?: string;
  country?: string;
}

export interface Commune {
  id: string;
  official_id?: number;
  city_id: string;
  name: string;
  type: 'commune' | 'secteur' | 'chefferie' | string;
}

export interface City {
  id: string;
  name: string;
  province: string;
  province_id?: string;
  country: string;
  latitude: number;
  longitude: number;
  is_active: boolean;
  type?: 'ville' | 'territoire';
  official_id?: number;
}

export interface Neighborhood {
  id: string;
  city_id: string;
  name: string;
  commune: string;
  commune_id?: string;
  is_popular: boolean;
  type?: 'quartier' | 'groupement' | 'secteur' | 'chefferie' | string;
  official_id?: number | string;
  legacy?: boolean;
}

export interface PropertyListing {
  id: string;
  owner_id: string;
  assigned_agent_id?: string;
  title: string;
  slug: string;
  description: string;
  category: PropertyCategory;
  transaction_type: PropertyTransactionType;
  price: number;
  currency: Currency;
  city_id: string;
  neighborhood_id: string;
  approximate_address: string;
  exact_gps_lat?: number;
  exact_gps_lng?: number;
  exact_address_details?: string;
  bedrooms: number;
  bathrooms: number;
  living_rooms: number;
  kitchens: number;
  property_surface_m2: number;
  land_surface_m2?: number;
  is_furnished: boolean;
  has_water: boolean;
  has_electricity: boolean;
  cash_power_type?: 'individual' | 'shared' | 'none';
  cash_power_shared_count?: number;
  has_parking: boolean;
  road_accessibility: string;
  security_details?: string;
  status: ListingStatus;
  is_featured: boolean;
  is_verified: boolean;
  visit_fee: number;
  views_count: number;
  images: string[];
  owner?: Partial<UserProfile>;
  agent?: Partial<UserProfile>;
  city_name?: string;
  neighborhood_name?: string;
  province?: string;
  commune?: string;
  quartier?: string;
  avenue?: string;
  created_at: string;
  updated_at: string;
}

export interface VehicleListing {
  id: string;
  seller_id: string;
  assigned_agent_id?: string;
  brand: string;
  model: string;
  year: number;
  title: string;
  slug: string;
  description: string;
  price: number;
  currency: Currency;
  category: VehicleCategory;
  transaction_type: VehicleTransactionType;
  condition: VehicleCondition;
  mileage_km: number;
  transmission: TransmissionType;
  fuel_type: FuelType;
  engine_capacity_cc?: number;
  color?: string;
  seating_capacity: number;
  registration_number?: string;
  documents_available?: string[];
  city_id: string;
  neighborhood_id: string;
  status: ListingStatus;
  is_featured: boolean;
  is_verified: boolean;
  inspection_fee: number;
  test_drive_fee: number;
  views_count: number;
  images: string[];
  seller?: Partial<UserProfile>;
  agent?: Partial<UserProfile>;
  city_name?: string;
  neighborhood_name?: string;
  province?: string;
  commune?: string;
  quartier?: string;
  avenue?: string;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  booking_type: BookingType;
  listing_type: 'property' | 'vehicle';
  listing_id: string;
  customer_id: string;
  agent_id?: string;
  owner_id?: string;
  scheduled_date: string;
  scheduled_time_slot: string;
  fee_amount: number;
  currency: Currency;
  payment_status: PaymentStatus;
  booking_status: BookingStatus;
  customer_notes?: string;
  agent_notes?: string;
  location_disclosed: boolean;
  listing_title?: string;
  customer_name?: string;
  customer_phone?: string;
  agent_name?: string;
  agent_phone?: string;
  owner_name?: string;
  owner_phone?: string;
  city_name?: string;
  neighborhood_name?: string;
  approximate_address?: string;
  exact_gps_lat?: number;
  exact_gps_lng?: number;
  exact_address_details?: string;
  role_in_booking?: 'client' | 'commissioner' | 'owner';
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  id: string;
  transaction_id?: string;
  booking_id?: string;
  user_id: string;
  amount: number;
  currency: Currency;
  payment_method: PaymentMethod;
  provider_reference?: string;
  external_tx_id?: string;
  customer_phone?: string;
  status: PaymentStatus;
  metadata?: Record<string, any>;
  proof_urls?: string[];
  proof_tx_reference?: string;
  proof_submitted_at?: string;
  created_at: string;
  confirmed_at?: string;
}

export interface CommissionRecord {
  id: string;
  transaction_id?: string;
  booking_id?: string;
  agent_id?: string;
  total_commission_amount: number;
  platform_amount: number;
  agent_amount: number;
  seller_proceeds: number;
  currency: Currency;
  status: 'pending' | 'approved' | 'paid';
  paid_at?: string;
  notes?: string;
  created_at: string;
  agent_name?: string;
}

export interface ConversationParticipantDetails {
  id: string;
  full_name: string;
  avatar_url?: string;
  email?: string;
  phone?: string;
  city?: string;
  roles?: string[];
  kyc_status?: string;
  last_seen_at?: string;
  is_online?: boolean;
}

export interface ProposalListing {
  listing_type: 'property' | 'vehicle';
  listing_id: string;
  title: string;
  price: number;
  currency: Currency;
  image?: string;
  city?: string;
  owner_id?: string;
  agent_id?: string;
}

export interface Conversation {
  id: string;
  listing_type?: 'property' | 'vehicle';
  listing_id?: string;
  participant1_id: string;
  participant2_id: string;
  participant1_name?: string;
  participant2_name?: string;
  participant1_avatar_url?: string;
  participant2_avatar_url?: string;
  other_party_avatar_url?: string;
  participant1_details?: ConversationParticipantDetails;
  participant2_details?: ConversationParticipantDetails;
  other_party_role?: string;
  other_party_last_seen?: string;
  other_party_is_online?: boolean;
  listing_title?: string;
  listing_image?: string;
  listing_price?: number;
  listing_city?: string;
  listing_currency?: Currency;
  can_propose_price?: boolean;
  proposal_listings?: ProposalListing[];
  unread_count?: number;
  total_messages?: number;
  last_message?: string;
  last_message_at: string;
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name?: string;
  message_text: string;
  message_type?: 'text' | 'offer' | string;
  attachment_url?: string;
  is_read: boolean;
  created_at: string;
}

export interface Offer {
  id: string;
  listing_type: 'property' | 'vehicle';
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  agent_id?: string;
  offer_amount: number;
  currency: Currency;
  notes?: string;
  status: OfferStatus;
  counter_amount?: number;
  listing_title?: string;
  buyer_name?: string;
  seller_name?: string;
  agent_name?: string;
  role_in_offer?: 'buyer' | 'seller' | 'commissioner';
  initiated_by?: 'buyer' | 'seller' | 'agent';
  created_at: string;
  updated_at: string;
}

export interface VerificationDocument {
  id: string;
  user_id: string;
  user_name?: string;
  target_type: string;
  target_id?: string;
  document_type: string;
  document_url: string;
  status: VerificationStatus;
  admin_notes?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  user_name?: string;
  action: string;
  target_entity: string;
  target_id?: string;
  details?: Record<string, any>;
  ip_address?: string;
  created_at: string;
}

export type NotificationType = 'info' | 'chat' | 'booking' | 'payment' | 'commission' | 'offer' | 'kyc';

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  link?: string;
  type: NotificationType;
  is_read: boolean;
  created_at: string;
}
