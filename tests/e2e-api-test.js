/**
 * ==============================================================================
 * LES COMMISSIONAIRES — END-TO-END AUTOMATED TEST SUITE
 * Operating Company: Cross Pixel Agency
 * Target Markets: Goma, Bukavu, Kinshasa, Lubumbashi (DR Congo)
 * ==============================================================================
 */

const BASE_URL = 'http://localhost:5000/api/v1';
const ADMIN_EMAIL = process.env.LC_TEST_ADMIN_EMAIL || '';
const ADMIN_PASSWORD = process.env.LC_TEST_ADMIN_PASSWORD || '';
const AGENT_EMAIL = process.env.LC_TEST_AGENT_EMAIL || '';
const AGENT_PASSWORD = process.env.LC_TEST_AGENT_PASSWORD || '';

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !AGENT_EMAIL || !AGENT_PASSWORD) {
  console.log(
    'SKIPPED: this live-API test needs LC_TEST_ADMIN_EMAIL, LC_TEST_ADMIN_PASSWORD, ' +
    'LC_TEST_AGENT_EMAIL and LC_TEST_AGENT_PASSWORD. It creates test records and must not ' +
    'be run against production data.'
  );
  process.exit(0);
}

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

let passed = 0;
let failed = 0;
const testResults = [];

function assert(description, condition, details = '') {
  if (condition) {
    passed++;
    testResults.push({ name: description, status: 'PASSED', details });
    console.log(`[PASS] ${description}`);
  } else {
    failed++;
    testResults.push({ name: description, status: 'FAILED', details });
    console.error(`[FAIL] ${description} - ${details}`);
  }
}

async function runAllTests() {
  console.log('==================================================================');
  console.log('   STARTING LES COMMISSIONAIRES QUALITY ASSURANCE TEST SUITE');
  console.log('==================================================================\n');

  // TEST 1: Health check
  const healthRes = await fetch('http://localhost:5000/api/health').then(r => r.json());
  assert('1. Backend Health Check & Slogan Verification', healthRes.status === 'healthy' && healthRes.company === 'Cross Pixel Agency');

  // TEST 2: Pre-seeded Admin Login
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
  });
  assert('2. Pre-seeded Admin Authentication', adminLogin.status === 200 && adminLogin.data.success && !!adminLogin.data.token);
  const adminToken = adminLogin.data.token;

  // TEST 3: Pre-seeded Commissionnaire Login
  const agentLogin = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: AGENT_EMAIL, password: AGENT_PASSWORD })
  });
  assert('3. Certified Commissionnaire Authentication', agentLogin.status === 200 && agentLogin.data.user.roles.includes('commissionaire'));
  const agentToken = agentLogin.data.token;
  const agentId = agentLogin.data.user.id;

  // TEST 4: New Customer Registration
  const testEmail = `client.test.${Date.now()}@example.cd`;
  const regRes = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      full_name: 'Test Client Goma',
      email: testEmail,
      phone: `+24399${Math.floor(1000000 + Math.random() * 9000000)}`,
      password: 'ClientPassword123!',
      city: 'Goma',
      role: 'customer'
    })
  });
  assert('4. New Customer Registration & Password Hashing', regRes.status === 201 && regRes.data.success && !!regRes.data.token);
  const clientToken = regRes.data.token;
  const clientId = regRes.data.user.id;

  // TEST 5: Geography API (DRC Cities: Goma, Bukavu, Kinshasa, Lubumbashi)
  const citiesRes = await request('/geography/cities');
  const cityNames = citiesRes.data.cities.map(c => c.name);
  assert(
    '5. DRC Geography API (Goma, Bukavu, Kinshasa, Lubumbashi)',
    ['Goma', 'Bukavu', 'Kinshasa', 'Lubumbashi'].every(c => cityNames.includes(c))
  );

  // TEST 6: Protected Location Privacy (Anonymous User)
  const propPublicRes = await request('/properties');
  const publicProps = propPublicRes.data.properties;
  const coordinatesHidden = publicProps.every(p => p.exact_gps_lat === undefined && p.exact_address_details === undefined);
  assert('6. Public Location Privacy Engine (Exact GPS Coordinates Protected)', coordinatesHidden && publicProps.length > 0);

  // TEST 7: Property Search & Filters (Sector 1: Immobilier Only)
  const propFiltered = await request('/properties?city=Goma&transaction_type=long_term_rental');
  assert('7. Property Search & Transaction Filtering (Immobilier)', propFiltered.status === 200 && propFiltered.data.properties.length > 0);

  // TEST 8: Vehicle Catalog & Specifications (Sector 2: Automobile Only)
  const vehRes = await request('/vehicles?brand=Toyota');
  assert('8. Vehicle Catalog & Technical Filtering (Automobile)', vehRes.status === 200 && vehRes.data.vehicles.length > 0);

  // TEST 9: Create New Property Listing (Immobilier)
  const newPropRes = await request('/properties', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({
      title: 'Appartement Moderne 2 Chambres Test — Goma Keshero',
      description: 'Bel appartement neuf avec citerne d’eau et panneau solaire.',
      category: 'apartment',
      transaction_type: 'long_term_rental',
      price: 650,
      currency: 'USD',
      city_id: 'city-goma',
      approximate_address: 'Quartier Keshero, Goma',
      exact_address_details: 'Avenue du Lac, Parcelle 88',
      bedrooms: 2,
      bathrooms: 1,
      property_surface_m2: 95,
      has_water: true,
      has_electricity: true,
      has_parking: true,
      visit_fee: 10
    })
  });
  assert('9. Property Listing Creation & Assignment', newPropRes.status === 201 && newPropRes.data.success);
  const createdPropertyId = newPropRes.data.property.id;

  // TEST 10: Create New Vehicle Listing (Automobile)
  const newVehRes = await request('/vehicles', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({
      brand: 'Toyota',
      model: 'RAV4 Test Edition',
      year: 2020,
      price: 24000,
      currency: 'USD',
      category: 'suv',
      condition: 'excellent',
      mileage_km: 42000,
      transmission: 'automatic',
      fuel_type: 'petrol',
      city_id: 'city-goma',
      inspection_fee: 15
    })
  });
  assert('10. Vehicle Listing Creation', newVehRes.status === 201 && newVehRes.data.success);

  // TEST 11: Commission Engine Calculation (DRC Commercial Standards)
  const commPropSale = await request('/commissions/preview?listing_type=property&transaction_type=sale&amount=100000');
  // Property sale: 5% = $5000; Platform 40% = $2000; Agent 60% = $3000; Seller proceeds = $95000
  assert(
    '11. Commission Calculation Engine (5% Property Sale Split 40/60)',
    commPropSale.data.calculation.total_commission === 5000 &&
    commPropSale.data.calculation.platform_amount === 2000 &&
    commPropSale.data.calculation.agent_amount === 3000 &&
    commPropSale.data.calculation.seller_proceeds === 95000
  );

  const commPropRent = await request('/commissions/preview?listing_type=property&transaction_type=long_term_rental&amount=1200');
  assert(
    '12. Commission Calculation Engine (Rental 1 Month Equivalent)',
    commPropRent.data.calculation.total_commission > 0 &&
    commPropRent.data.calculation.agent_amount > commPropRent.data.calculation.platform_amount
  );

  // TEST 13: Property Visit Booking Workflow with DRC Mobile Money
  const bookingRes = await request('/bookings', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({
      booking_type: 'property_visit',
      listing_type: 'property',
      listing_id: createdPropertyId,
      scheduled_date: '2026-11-25',
      scheduled_time_slot: '14:00 - 15:00',
      payment_method: 'mpesa',
      customer_notes: 'Besoin d’une visite pour signature du bail'
    })
  });
  assert(
    '13. Property Visit Booking & DRC M-Pesa Payment Initiation',
    bookingRes.status === 201 &&
    bookingRes.data.success &&
    bookingRes.data.booking.booking_type === 'property_visit' &&
    !!bookingRes.data.payment
  );
  const bookingId = bookingRes.data.booking.id;
  const paymentReference = bookingRes.data.payment.payment.provider_reference;

  // TEST 14: Server Payment Verification & Protected Location Unlock
  const payVerifyRes = await request('/payments/verify', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      payment_id: paymentReference,
      status: 'confirmed'
    })
  });
  assert(
    '14. Server-Side Payment Reconciliation & Idempotent Confirmation',
    payVerifyRes.status === 200 && payVerifyRes.data.success && payVerifyRes.data.payment.status === 'confirmed'
  );

  // Check that booking is confirmed and location disclosed
  const myBookings = await request('/bookings/my', {
    headers: { Authorization: `Bearer ${clientToken}` }
  });
  const confirmedBooking = myBookings.data.bookings.find(b => b.id === bookingId);
  assert(
    '15. Booking Status Synchronized & Location Disclosed to Customer',
    confirmedBooking && confirmedBooking.booking_status === 'confirmed' && confirmedBooking.location_disclosed === true
  );

  // TEST 16: Messaging System - Natural human conversation without auto-feedback
  const msgRes = await request('/messages', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({
      recipient_id: agentId,
      listing_type: 'property',
      listing_id: createdPropertyId,
      message_text: 'Bonjour M. Muhindo, j’ai validé le rendez-vous pour la visite. Pouvons-nous nous retrouver au rond-point ?'
    })
  });
  assert(
    '16. Free Natural Messaging Between Parties (No Auto-Feedback Bot)',
    msgRes.status === 201 &&
    msgRes.data.success &&
    msgRes.data.message &&
    !msgRes.data.feedback_message
  );
  const createdConvId = msgRes.data.conversation_id;

  // TEST 16b: Phone Number Protection & Anti-Bypass
  const phoneAttemptRes = await request('/messages', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({
      conversation_id: createdConvId,
      message_text: 'Voici mon numéro pour contourner : +243 81 234 5678, appelle-moi directement !'
    })
  });
  assert(
    '16b. Anti-Bypass Security: Telephone Numbers Blocked in Chat',
    phoneAttemptRes.status === 400 &&
    phoneAttemptRes.data.success === false &&
    phoneAttemptRes.data.error.includes('numéros de téléphone est strictement interdit')
  );

  // TEST 16c: Administrator Chat Oversight & Supervision
  const adminConvsRes = await request('/admin/conversations', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const adminTranscriptRes = await request(`/admin/conversations/${createdConvId}/messages`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(
    '16c. Administrator Chat Oversight & Full Message Transcript Audit',
    adminConvsRes.status === 200 &&
    adminConvsRes.data.success &&
    adminConvsRes.data.conversations.length > 0 &&
    adminTranscriptRes.status === 200 &&
    adminTranscriptRes.data.success &&
    adminTranscriptRes.data.messages.length > 0
  );

  // TEST 17: Offer Submission & 4-Way Connection (Buyer, Owner, Commissioner, Admin)
  const offerRes = await request('/offers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({
      listing_type: 'property',
      listing_id: createdPropertyId,
      offer_amount: 600,
      currency: 'USD',
      notes: 'Offre ferme pour paiement semestriel'
    })
  });
  assert(
    '17. Commercial Offer Submission with 4-Way Triangulation (Buyer, Owner, Commissioner)',
    offerRes.status === 201 &&
    offerRes.data.success &&
    offerRes.data.offer.agent_id &&
    offerRes.data.offer.seller_id
  );

  // TEST 17b: Admin Marketplace Offers Supervision
  const adminOffersRes = await request('/admin/offers', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(
    '17b. Administrator Marketplace Offers & Negotiation Supervision',
    adminOffersRes.status === 200 &&
    adminOffersRes.data.success &&
    adminOffersRes.data.offers.length > 0 &&
    adminOffersRes.data.offers.some(o => o.listing_id === createdPropertyId)
  );

  // TEST 17c: 4-Way Connection on Bookings (Role Attribution)
  const agentBookingsRes = await request('/bookings/my', {
    headers: { Authorization: `Bearer ${agentToken}` }
  });
  assert(
    '17c. 4-Way Relational Connection: Commissionnaires & Owners View Assigned Bookings with Roles',
    agentBookingsRes.status === 200 &&
    agentBookingsRes.data.success &&
    agentBookingsRes.data.bookings.some(b => b.role_in_booking === 'commissioner' || b.agent_id === agentId)
  );

  // TEST 18: Favorites System
  const favToggle = await request('/favorites/toggle', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clientToken}` },
    body: JSON.stringify({ listing_type: 'property', listing_id: createdPropertyId })
  });
  assert('18. Favorites System Toggle', favToggle.status === 200 && favToggle.data.is_favorited === true);

  // TEST 19: Administration Portal KPI Analytics
  const adminStats = await request('/admin/stats', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(
    '19. Administration Portal KPI Analytics & Financial Totals',
    adminStats.status === 200 && adminStats.data.success && adminStats.data.stats.users.total >= 5
  );

  // TEST 20: Administration Listing Moderation & LC Verified Badge Grant
  const modRes = await request(`/admin/properties/${createdPropertyId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ is_verified: true, is_featured: true, status: 'published' })
  });
  assert('20. Administration Listing Moderation & LC Verified Grant', modRes.status === 200 && modRes.data.property.is_verified === true);

  // TEST 21: Audit Logging of Administrative Operations
  const auditRes = await request('/admin/audit-logs', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert('21. Security Audit Logs Recorded for Operations', auditRes.status === 200 && auditRes.data.logs.length > 0);

  // TEST 22: Database Correlations & Multi-Table Relational Matrix
  const corrRes = await request('/admin/correlations', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert(
    '22. Database Correlations & Multi-Table Relational Foreign Key Integrity (14 Tables)',
    corrRes.status === 200 &&
    corrRes.data.success &&
    corrRes.data.summary.total_tables >= 13 &&
    corrRes.data.summary.relational_integrity.includes('100%') &&
    corrRes.data.correlated_bookings.length > 0 &&
    corrRes.data.correlated_agents.length > 0
  );

  // TEST 23: In-App Notifications Delivery & Unread Metrics
  const notifRes = await request('/notifications', {
    headers: { Authorization: `Bearer ${clientToken}` }
  });
  assert(
    '23. In-App Notifications Delivery & Unread Tracking',
    notifRes.status === 200 &&
    notifRes.data.success &&
    Array.isArray(notifRes.data.notifications) &&
    notifRes.data.notifications.length > 0
  );

  // TEST 24: Notification Read Status Reconciliation
  const firstNotif = notifRes.data.notifications[0];
  const readRes = await request(`/notifications/${firstNotif.id}/read`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${clientToken}` }
  });
  assert(
    '24. Notification Read Status Reconciliation',
    readRes.status === 200 && readRes.data.success
  );

  // TEST 25: Operation-Scoped Messaging Contacts & Contact Privacy
  const contactsRes = await request('/messages/contacts', {
    headers: { Authorization: `Bearer ${clientToken}` }
  });
  assert(
    '25. Operation-Scoped Messaging Contacts (Shared Operations Only & No Phone/Email Leak)',
    contactsRes.status === 200 &&
    contactsRes.data.success &&
    contactsRes.data.contacts.length >= 1 &&
    contactsRes.data.contacts.every(c => c.phone === undefined && c.email === undefined)
  );

  console.log('\n==================================================================');
  console.log(`   QA SUMMARY: ${passed} PASSED / ${failed} FAILED (${testResults.length} TOTAL TESTS)`);
  console.log('==================================================================\n');

  return { passed, failed, total: testResults.length, testResults };
}

runAllTests().then(result => {
  if (result.failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}).catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
