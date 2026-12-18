import { PropertyListing, UserProfile } from '../types';
import { db } from '../db';

export class LocationPrivacyService {
  /**
   * Sanitizes property listing location details based on user authorization
   */
  public static sanitizeProperty(
    property: PropertyListing,
    user?: UserProfile
  ): PropertyListing {
    const data = db.getData();

    // Check if user has permission
    let hasAccess = false;

    if (user) {
      if (
        user.roles.includes('admin') ||
        user.roles.includes('super_admin') ||
        user.id === property.owner_id ||
        user.id === property.assigned_agent_id
      ) {
        hasAccess = true;
      } else {
        // Check if user has a confirmed & paid booking for this property
        const activeBooking = data.bookings.find(
          b =>
            b.customer_id === user.id &&
            b.listing_type === 'property' &&
            b.listing_id === property.id &&
            b.booking_status === 'confirmed' &&
            b.payment_status === 'confirmed'
        );
        if (activeBooking && activeBooking.location_disclosed) {
          hasAccess = true;
        }
      }
    }

    // Attach city and neighborhood names
    const city = data.cities.find(c => c.id === property.city_id);
    const neighborhood = data.neighborhoods.find(n => n.id === property.neighborhood_id);
    const owner = data.users.find(u => u.id === property.owner_id);
    const agent = property.assigned_agent_id ? data.users.find(u => u.id === property.assigned_agent_id) : undefined;

    const sanitized: PropertyListing = {
      ...property,
      city_name: city?.name || 'Goma',
      neighborhood_name: neighborhood?.name || '',
      province: property.province || city?.province,
      commune: property.commune || neighborhood?.commune,
      quartier: property.quartier || neighborhood?.name,
      owner: owner ? { id: owner.id, full_name: owner.full_name, phone: owner.phone, avatar_url: owner.avatar_url, kyc_status: owner.kyc_status } : undefined,
      agent: agent ? { id: agent.id, full_name: agent.full_name, phone: agent.phone, avatar_url: agent.avatar_url, bio: agent.bio, kyc_status: agent.kyc_status } : undefined
    };

    if (!hasAccess) {
      delete sanitized.exact_gps_lat;
      delete sanitized.exact_gps_lng;
      delete sanitized.exact_address_details;
    }

    return sanitized;
  }

  public static sanitizeProperties(
    properties: PropertyListing[],
    user?: UserProfile
  ): PropertyListing[] {
    return properties.map(p => this.sanitizeProperty(p, user));
  }
}
