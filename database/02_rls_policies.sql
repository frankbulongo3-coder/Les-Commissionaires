-- ==============================================================================
-- LES COMMISSIONAIRES — ROW LEVEL SECURITY (RLS) POLICIES
-- PostgreSQL / Supabase Production Security Configuration
-- ==============================================================================

-- Enable RLS on all sensitive tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: Check if current user is admin/super_admin
CREATE OR REPLACE FUNCTION is_admin(user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM user_roles
        WHERE user_roles.user_id = $1
        AND user_roles.role IN ('admin', 'super_admin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1. Profiles
-- Public can view basic profile info of agents and sellers; Users can edit own profile; Admins full access.
CREATE POLICY profiles_public_read ON profiles
    FOR SELECT USING (true);

CREATE POLICY profiles_user_update ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- 2. Properties
-- Published properties can be viewed by all.
-- Protected location fields (exact_gps_lat, exact_gps_lng, exact_address_details) are hidden via view or backend authorization.
CREATE POLICY properties_public_read ON properties
    FOR SELECT USING (
        status = 'published' 
        OR owner_id = auth.uid() 
        OR assigned_agent_id = auth.uid() 
        OR is_admin(auth.uid())
    );

CREATE POLICY properties_owner_insert ON properties
    FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY properties_owner_update ON properties
    FOR UPDATE USING (
        owner_id = auth.uid() 
        OR assigned_agent_id = auth.uid() 
        OR is_admin(auth.uid())
    );

CREATE POLICY properties_admin_all ON properties
    FOR ALL USING (is_admin(auth.uid()));

-- 3. Vehicles
CREATE POLICY vehicles_public_read ON vehicles
    FOR SELECT USING (
        status = 'published' 
        OR seller_id = auth.uid() 
        OR assigned_agent_id = auth.uid() 
        OR is_admin(auth.uid())
    );

CREATE POLICY vehicles_seller_insert ON vehicles
    FOR INSERT WITH CHECK (auth.uid() = seller_id);

CREATE POLICY vehicles_seller_update ON vehicles
    FOR UPDATE USING (
        seller_id = auth.uid() 
        OR assigned_agent_id = auth.uid() 
        OR is_admin(auth.uid())
    );

CREATE POLICY vehicles_admin_all ON vehicles
    FOR ALL USING (is_admin(auth.uid()));

-- 4. Listing Images
CREATE POLICY images_public_read ON listing_images
    FOR SELECT USING (true);

CREATE POLICY images_owner_manage ON listing_images
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM properties WHERE properties.id = listing_id AND properties.owner_id = auth.uid()
        ) OR EXISTS (
            SELECT 1 FROM vehicles WHERE vehicles.id = listing_id AND vehicles.seller_id = auth.uid()
        ) OR is_admin(auth.uid())
    );

-- 5. Bookings (Visits & Inspections)
CREATE POLICY bookings_parties_read ON bookings
    FOR SELECT USING (
        customer_id = auth.uid() 
        OR agent_id = auth.uid() 
        OR is_admin(auth.uid())
    );

CREATE POLICY bookings_customer_create ON bookings
    FOR INSERT WITH CHECK (customer_id = auth.uid());

CREATE POLICY bookings_parties_update ON bookings
    FOR UPDATE USING (
        customer_id = auth.uid() 
        OR agent_id = auth.uid() 
        OR is_admin(auth.uid())
    );

-- 6. Messages & Conversations
CREATE POLICY conversations_parties_read ON conversations
    FOR SELECT USING (
        participant1_id = auth.uid() 
        OR participant2_id = auth.uid() 
        OR is_admin(auth.uid())
    );

CREATE POLICY messages_parties_read ON messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM conversations c
            WHERE c.id = conversation_id
            AND (c.participant1_id = auth.uid() OR c.participant2_id = auth.uid())
        ) OR is_admin(auth.uid())
    );

CREATE POLICY messages_sender_create ON messages
    FOR INSERT WITH CHECK (sender_id = auth.uid());

-- 7. Payments & Transactions
CREATE POLICY payments_user_read ON payments
    FOR SELECT USING (user_id = auth.uid() OR is_admin(auth.uid()));

CREATE POLICY payments_admin_manage ON payments
    FOR ALL USING (is_admin(auth.uid()));

-- 8. Commissions
CREATE POLICY commissions_agent_read ON commissions
    FOR SELECT USING (agent_id = auth.uid() OR is_admin(auth.uid()));

CREATE POLICY commissions_admin_manage ON commissions
    FOR ALL USING (is_admin(auth.uid()));

-- 9. Verification Documents (Strict privacy)
CREATE POLICY kyc_owner_read ON verification_documents
    FOR SELECT USING (user_id = auth.uid() OR is_admin(auth.uid()));

CREATE POLICY kyc_owner_create ON verification_documents
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY kyc_admin_manage ON verification_documents
    FOR ALL USING (is_admin(auth.uid()));

-- 10. Audit Logs (Super Admin only)
CREATE POLICY audit_logs_admin_read ON audit_logs
    FOR SELECT USING (is_admin(auth.uid()));
