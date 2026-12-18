-- ==============================================================================
-- LES COMMISSIONAIRES — REAL PRODUCTION GEOGRAPHY SEED DATA (DRC)
-- LEGACY DEMO SEED — Goma, Bukavu, Kinshasa, Lubumbashi only.
-- Runtime geography is no longer read from these SQL tables. The complete
-- DRC hierarchy is shipped in backend/data/drc-geography.json and merged into
-- the application state by backend/src/utils/geographyProvisioning.ts.
-- ==============================================================================

-- 1. Insert Target Cities
INSERT INTO cities (id, name, province, country, latitude, longitude, is_active)
VALUES
    ('c0000001-0000-0000-0000-000000000001', 'Goma', 'Nord-Kivu', 'DR Congo', -1.6792, 29.2228, TRUE),
    ('c0000001-0000-0000-0000-000000000002', 'Bukavu', 'Sud-Kivu', 'DR Congo', -2.5083, 28.8608, TRUE),
    ('c0000001-0000-0000-0000-000000000003', 'Kinshasa', 'Kinshasa', 'DR Congo', -4.4419, 15.2663, TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Lubumbashi', 'Haut-Katanga', 'DR Congo', -11.6876, 27.5026, TRUE)
ON CONFLICT (name) DO NOTHING;

-- 2. Insert Communes & Neighborhoods for Goma
INSERT INTO neighborhoods (city_id, name, commune, is_popular) VALUES
    ('c0000001-0000-0000-0000-000000000001', 'Les Volcans', 'Goma', TRUE),
    ('c0000001-0000-0000-0000-000000000001', 'Himbi', 'Goma', TRUE),
    ('c0000001-0000-0000-0000-000000000001', 'Katindo', 'Goma', TRUE),
    ('c0000001-0000-0000-0000-000000000001', 'Keshero', 'Goma', TRUE),
    ('c0000001-0000-0000-0000-000000000001', 'Mikeno', 'Goma', FALSE),
    ('c0000001-0000-0000-0000-000000000001', 'Lac Vert', 'Goma', FALSE),
    ('c0000001-0000-0000-0000-000000000001', 'Murara', 'Karisimbi', TRUE),
    ('c0000001-0000-0000-0000-000000000001', 'Mabanga Nord', 'Karisimbi', FALSE),
    ('c0000001-0000-0000-0000-000000000001', 'Mabanga Sud', 'Karisimbi', FALSE),
    ('c0000001-0000-0000-0000-000000000001', 'Ndosho', 'Karisimbi', TRUE),
    ('c0000001-0000-0000-0000-000000000001', 'Majengo', 'Karisimbi', FALSE)
ON CONFLICT DO NOTHING;

-- 3. Insert Communes & Neighborhoods for Bukavu
INSERT INTO neighborhoods (city_id, name, commune, is_popular) VALUES
    ('c0000001-0000-0000-0000-000000000002', 'Ndendere', 'Ibanda', TRUE),
    ('c0000001-0000-0000-0000-000000000002', 'Nyalukemba', 'Ibanda', TRUE),
    ('c0000001-0000-0000-0000-000000000002', 'Panzi', 'Ibanda', TRUE),
    ('c0000001-0000-0000-0000-000000000002', 'Nkafu', 'Kadutu', FALSE),
    ('c0000001-0000-0000-0000-000000000002', 'Kasali', 'Kadutu', FALSE),
    ('c0000001-0000-0000-0000-000000000002', 'Lumumba', 'Bagira', FALSE),
    ('c0000001-0000-0000-0000-000000000002', 'Kasha', 'Bagira', FALSE)
ON CONFLICT DO NOTHING;

-- 4. Insert Communes & Neighborhoods for Kinshasa
INSERT INTO neighborhoods (city_id, name, commune, is_popular) VALUES
    ('c0000001-0000-0000-0000-000000000003', 'Centre-ville / Socimat', 'Gombe', TRUE),
    ('c0000001-0000-0000-0000-000000000003', 'Haut-Commandement', 'Gombe', TRUE),
    ('c0000001-0000-0000-0000-000000000003', 'Macampagne', 'Ngaliema', TRUE),
    ('c0000001-0000-0000-0000-000000000003', 'Binza Pigeon', 'Ngaliema', TRUE),
    ('c0000001-0000-0000-0000-000000000003', 'Binza Ozone', 'Ngaliema', FALSE),
    ('c0000001-0000-0000-0000-000000000003', 'Résidentiel', 'Limete', TRUE),
    ('c0000001-0000-0000-0000-000000000003', 'Industriel', 'Limete', FALSE),
    ('c0000001-0000-0000-0000-000000000003', 'Makelele', 'Bandalungwa', FALSE),
    ('c0000001-0000-0000-0000-000000000003', 'Salongo', 'Lemba', FALSE),
    ('c0000001-0000-0000-0000-000000000003', 'Righini', 'Mont-Ngafula', TRUE)
ON CONFLICT DO NOTHING;

-- 5. Insert Communes & Neighborhoods for Lubumbashi
INSERT INTO neighborhoods (city_id, name, commune, is_popular) VALUES
    ('c0000001-0000-0000-0000-000000000004', 'Golf Météo / Golf Plateau', 'Lubumbashi', TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Lido Golf', 'Lubumbashi', TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Makomeno', 'Lubumbashi', TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Bel-Air', 'Kampemba', TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Kabulameshi', 'Annexe', TRUE),
    ('c0000001-0000-0000-0000-000000000004', 'Gambela', 'Lubumbashi', FALSE)
ON CONFLICT DO NOTHING;
