-- ==============================================================================
-- LES COMMISSIONAIRES — DATABASE FUNCTIONS AND TRIGGERS
-- Automatic Commission Calculation, Location Unlock, and Audit Log
-- ==============================================================================

-- 1. Automatic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_timestamp_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_properties_updated_at
BEFORE UPDATE ON properties
FOR EACH ROW EXECUTE FUNCTION update_timestamp_column();

CREATE OR REPLACE TRIGGER trg_vehicles_updated_at
BEFORE UPDATE ON vehicles
FOR EACH ROW EXECUTE FUNCTION update_timestamp_column();

CREATE OR REPLACE TRIGGER trg_bookings_updated_at
BEFORE UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION update_timestamp_column();

CREATE OR REPLACE TRIGGER trg_offers_updated_at
BEFORE UPDATE ON offers
FOR EACH ROW EXECUTE FUNCTION update_timestamp_column();

-- 2. Unlock Protected Location when Booking is Confirmed and Paid
CREATE OR REPLACE FUNCTION handle_booking_payment_confirmation()
RETURNS TRIGGER AS $$
BEGIN
    -- When booking is confirmed and payment is confirmed, mark location as disclosed
    IF NEW.payment_status = 'confirmed' AND NEW.booking_status = 'confirmed' THEN
        NEW.location_disclosed = TRUE;

        -- Create notification for customer
        INSERT INTO notifications (user_id, title, message, link, type)
        VALUES (
            NEW.customer_id,
            'Réservation confirmée et localisation déverrouillée',
            'Votre rendez-vous a été confirmé. Les coordonnées précises et le contact du commissionnaire vous sont désormais accessibles.',
            '/dashboard?tab=bookings',
            'success'
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_booking_location_unlock
BEFORE UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION handle_booking_payment_confirmation();

-- 3. Automatic Commission Calculator Function
-- Calculates total commission, agent share, platform share, and seller proceeds
CREATE OR REPLACE FUNCTION calculate_commission(
    p_listing_type VARCHAR,
    p_transaction_type VARCHAR,
    p_amount DECIMAL,
    OUT v_total_commission DECIMAL,
    OUT v_platform_share DECIMAL,
    OUT v_agent_share DECIMAL,
    OUT v_seller_proceeds DECIMAL
) AS $$
DECLARE
    r_rule RECORD;
BEGIN
    -- Look up active rule
    SELECT * INTO r_rule FROM commission_rules
    WHERE listing_type = p_listing_type
      AND transaction_type = p_transaction_type
      AND is_active = TRUE
    LIMIT 1;

    IF FOUND THEN
        IF r_rule.calculation_type = 'percentage' THEN
            v_total_commission := ROUND(p_amount * (r_rule.rate_or_amount / 100.0), 2);
        ELSE
            v_total_commission := r_rule.rate_or_amount;
        END IF;

        v_platform_share := ROUND(v_total_commission * (r_rule.platform_share_percentage / 100.0), 2);
        v_agent_share := v_total_commission - v_platform_share;
        v_seller_proceeds := p_amount - v_total_commission;
    ELSE
        -- Default fallback (DRC customary standard):
        -- For rentals: 10% or 1 month; for sales: 5%
        IF p_transaction_type LIKE '%rental%' THEN
            v_total_commission := ROUND(p_amount * 0.10, 2);
        ELSE
            v_total_commission := ROUND(p_amount * 0.05, 2);
        END IF;
        v_platform_share := ROUND(v_total_commission * 0.40, 2); -- 40% platform
        v_agent_share := v_total_commission - v_platform_share;   -- 60% agent
        v_seller_proceeds := p_amount - v_total_commission;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 4. Audit Log Helper
CREATE OR REPLACE FUNCTION log_admin_action(
    p_user_id UUID,
    p_action VARCHAR,
    p_target_entity VARCHAR,
    p_target_id UUID,
    p_details JSONB,
    p_ip VARCHAR
) RETURNS VOID AS $$
BEGIN
    INSERT INTO audit_logs (user_id, action, target_entity, target_id, details, ip_address)
    VALUES (p_user_id, p_action, p_target_entity, p_target_id, p_details, p_ip);
END;
$$ LANGUAGE plpgsql;
