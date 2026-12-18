-- ==============================================================================
-- LES COMMISSIONAIRES — INITIAL SETTINGS, COMMISSION RULES & VERIFIED USERS
-- ==============================================================================

-- 1. Platform Settings
INSERT INTO platform_settings (setting_key, setting_value, description)
VALUES
    ('company_info', '{
        "name": "Cross Pixel Agency",
        "brand": "Les Commissionaires",
        "slogan": "Votre confiance, notre commission.",
        "headquarters": "Goma, Nord-Kivu, RD Congo",
        "contact_email": "contact@lescommissionaires.cd",
        "contact_phone": "+243990000001",
        "whatsapp": "+243810000001",
        "support_hours": "08:00 - 18:00 (GMT+2)"
    }', 'Official agency and corporate metadata'),
    ('currencies', '{
        "base_currency": "USD",
        "supported": ["USD", "CDF"],
        "exchange_rate_usd_to_cdf": 2850.00,
        "last_updated": "2026-11-18"
    }', 'Supported currencies and exchange rate'),
    ('default_fees', '{
        "property_visit_fee_usd": 10.00,
        "vehicle_inspection_fee_usd": 15.00,
        "test_drive_fee_usd": 10.00,
        "cancellation_grace_period_hours": 4
    }', 'Platform default booking and visit fees'),
    ('payment_gateways', '{
        "mpesa_enabled": true,
        "airtel_money_enabled": true,
        "orange_money_enabled": true,
        "bank_transfer_enabled": true,
        "merchant_status": "sandbox_ready"
    }', 'DRC mobile money and bank status')
ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value;

-- 2. Commission Rules (Real DRC Customary & Commercial Rates)
INSERT INTO commission_rules (rule_name, listing_type, transaction_type, calculation_type, rate_or_amount, platform_share_percentage, agent_share_percentage, is_active)
VALUES
    ('Commission Vente Immobilière Standard', 'property', 'sale', 'percentage', 5.00, 40.00, 60.00, TRUE),
    ('Commission Location Immobilière (1 Mois)', 'property', 'long_term_rental', 'percentage', 8.33, 40.00, 60.00, TRUE),
    ('Commission Vente Véhicule', 'vehicle', 'sale', 'percentage', 3.50, 40.00, 60.00, TRUE),
    ('Commission Location Véhicule', 'vehicle', 'rental', 'percentage', 10.00, 40.00, 60.00, TRUE),
    ('Frais de Visite Immobilière', 'booking', 'property_visit', 'fixed', 10.00, 30.00, 70.00, TRUE),
    ('Frais d Inspection Véhicule', 'booking', 'vehicle_inspection', 'fixed', 15.00, 30.00, 70.00, TRUE),
    ('Frais Test Drive Véhicule', 'booking', 'test_drive', 'fixed', 10.00, 30.00, 70.00, TRUE)
ON CONFLICT DO NOTHING;
