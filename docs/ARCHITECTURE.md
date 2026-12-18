# ARCHITECTURE TECHNIQUE — LES COMMISSIONAIRES

**Exploitant officiel :** Cross Pixel Agency  
**Marchés cibles :** Goma, Bukavu, Kinshasa, Lubumbashi (République Démocratique du Congo)  
**Slogan :** « Votre confiance, notre commission. »  
**Secteurs exclusifs :** IMMOBILIER & AUTOMOBILE  

---

## 1. Vue d'Ensemble du Système

Les Commissionaires est une plateforme commerciale unifiée, responsive et haute performance, conçue pour opérer de manière fiable sur les réseaux mobiles 3G/4G et sur smartphones d'entrée de gamme en République Démocratique du Congo.

```
+-----------------------------------------------------------------------------------+
|               INTERFACE UTILISATEUR UNIFIÉE (React + Vite + TypeScript)           |
|  - Marché Immobilier & Automobile   - Réservation Visites / Essais                |
|  - Messagerie & Négociation         - Portails Clients / Propriétaires / Agents   |
|  - Calculateur de Commission        - Section Administration Responsive (/admin)  |
+-----------------------------------------------------------------------------------+
                                         │
                         REST API JSON (Port 5000 /api/v1)
                                         ▼
+-----------------------------------------------------------------------------------+
|               SERVEUR DE PRODUCTION (Node.js + Express + TypeScript)             |
|  - Authentification JWT & Rôles (RBAC) - Moteur de Commissions RDC (40/60)       |
|  - Moteur de Confidentialité GPS       - Passerelles DRC Mobile Money (M-Pesa)    |
|  - Modération & Approbations           - Journalisation de Sécurité (Audit Logs)  |
+-----------------------------------------------------------------------------------+
                                         │
                    PostgreSQL 15+ / Supabase RLS & Dual Storage
                                         ▼
+-----------------------------------------------------------------------------------+
|               BASE DE DONNÉES PERSISTANTE (PostgreSQL & Supabase)                 |
|  - 01_schema.sql (DDL, Tables, Clés)  - 02_rls_policies.sql (Row Level Security)  |
|  - 03_triggers_and_functions.sql      - 04_seed_geography.sql (Goma, Kinshasa...) |
|  - 05_seed_initial_data.sql           - Mode persistant local zéro friction       |
+-----------------------------------------------------------------------------------+
```

---

## 2. Principes Fondamentaux de Performance (Lightweight)

1. **Poids de transfert minimal :**
   - Taille JS + CSS compressé gzip : **~113 kB** (largement en dessous du seuil cible de 2 MB).
   - Démarrage instantané en moins d'une seconde.
2. **Chargement différé (Lazy Loading) :**
   - Toutes les photographies de biens et véhicules utilisent `loading="lazy"` avec formats compressés et tailles d'affichage adaptatives.
   - Les cartes et coordonnées GPS ne sont chargées que sur demande expresse.
3. **Deux secteurs d'activité exclusifs :**
   - **IMMOBILIER :** Maisons, villas, appartements, studios, bureaux, entrepôts, concessions et terrains titrés.
   - **AUTOMOBILE :** 4x4, SUV, pick-ups, berlines, camions et engins.
   - Aucun module d'e-commerce généraliste, gadgets ou électronique.

---

## 3. Moteur de Confidentialité des Coordonnées Géographiques (GPS Protection)

Pour protéger les propriétaires et les agents contre les contournements et les intrusions intempestives :
- **Requêtes publiques :** Le serveur filtre strictement les champs `exact_gps_lat`, `exact_gps_lng` et `exact_address_details`. Seule la localisation approximative (Ville et Quartier) est visible publiquement.
- **Déverrouillage conditionnel :** Les coordonnées exactes et le numéro de téléphone de contact ne sont révélés au client que lorsque la visite a été planifiée, confirmée par le commissionnaire et validée financièrement.

---

## 4. Multi-Langues & Multi-Devises

- **Langues :** Français (par défaut), Anglais, Swahili.
- **Devises :** 
  - USD ($) — Devise principale de référence commerciale en RDC.
  - CDF (Franc Congolais) — Calculé en temps réel selon le taux officiel configuré (défaut : 1 USD = 2850 CDF).
