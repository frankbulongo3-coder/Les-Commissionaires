# LES COMMISSIONAIRES

> **« Votre confiance, notre commission. »**  
> Plateforme commerciale officielle exploitée par **Cross Pixel Agency** (Goma, Nord-Kivu, RD Congo)  
> Marchés de lancement : **Goma, Bukavu, Kinshasa, Lubumbashi**  
> Secteurs d'activité exclusifs : **IMMOBILIER** & **AUTOMOBILE**

---

## 🌟 Présentation

**Les Commissionaires** est une application web unifiée, ultra-légère, responsive et de qualité commerciale, conçue spécifiquement pour le contexte de la République Démocratique du Congo :
- **Taille de transfert initiale compressée :** **~113 kB** (largement sous le seuil maximal de 2 MB).
- **Temps de démarrage :** Immédiat (< 1 seconde).
- **Responsive sur tous les supports :** Smartphones Android, iPhones, Tablettes, PC portables et Ordinateurs de bureau.
- **Deux secteurs d'activité exclusifs :**
  1. **IMMOBILIER :** Vente, location résidentielle & commerciale, terrains titrés.
  2. **AUTOMOBILE :** Vente et location de 4x4, SUV, pick-ups, berlines et engins.
- **Règles commerciales RDC intégrées :**
  - Moteur de calcul de commission (5% vente, 1 mois location, 3.5% auto, visites $10, inspections $15).
  - Répartition officielle : 60% pour le commissionnaire de terrain, 40% pour l'agence garante Cross Pixel.
  - Protection absolue des coordonnées GPS réelles jusqu'à confirmation financière de la visite.
  - Paiements Mobile Money RDC : Airtel Money et Orange Money en ligne via UniPayCongo, Vodacom M-Pesa et Virement Bancaire (Rawbank, Equity BCDC, TMB).

---

## 🚀 Démarrage Rapide

### 1. Démarrer l'Application Unifiée (Web + API)
Double-cliquez sur `scripts\start-server.bat` ou exécutez :

```powershell
node backend/dist/server.js
```

Accédez à :
- **Interface Web Complète :** [http://localhost:5000](http://localhost:5000)
- **Administration (/admin) :** [http://localhost:5000/#/admin](http://localhost:5000/#/admin)
- **API REST :** [http://localhost:5000/api/v1](http://localhost:5000/api/v1)
- **Contrôle de santé :** [http://localhost:5000/api/health](http://localhost:5000/api/health)

### 2. Exécuter la Suite de Tests Automatisés QA
Double-cliquez sur `scripts\run-tests.bat` ou exécutez :

```powershell
node tests/e2e-api-test.js
```

Résultat : **21/21 Tests Réussis (100%)**

---

## 🔐 Comptes d'exploitation

Les comptes de démonstration publics ont été supprimés. Quatre comptes d'exploitation (administrateur, commissionnaire, propriétaire et client) sont provisionnés automatiquement ; leurs identifiants sont remis séparément à l'exploitant et aucun mot de passe n'est publié dans ce dépôt.

En cas de perte de l'accès administrateur, utilisez le lien de récupération à usage unique décrit dans le guide de déploiement (`docs/DEPLOYMENT_GUIDE.md`).

---

## 📁 Structure du Projet

```
c:\xampp\htdocs\Les Commissionaires\
├── backend/                  # Serveur API REST (Node.js + Express 5 + TypeScript)
│   ├── src/
│   │   ├── config/           # Configuration, devises, passerelles RDC
│   │   ├── controllers/      # Auth, Immobilier, Automobile, Bookings, Paiements, Commissions, Admin
│   │   ├── db/               # Couche de persistance et semences initiales
│   │   ├── middleware/       # JWT Auth & Contrôle d'accès par rôle (RBAC)
│   │   ├── services/         # Moteur de commission, Passerelles Mobile Money, Confidentialité GPS
│   │   └── server.ts         # Serveur Express et distribution du frontend
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                 # Application Web Responsive (React 19 + Vite 8 + Tailwind CSS v4 + TypeScript)
│   ├── src/
│   │   ├── components/       # Cartes légères, Modales de réservation & paiement, Calculateur
│   │   ├── context/          # AuthContext, AppContext (FR, EN, SW & USD, CDF)
│   │   ├── pages/            # Accueil, Immobilier, Automobile, Détails, Publication, Dashboard, Admin
│   │   └── App.tsx           # Routage et navigation responsive
│   ├── index.html            # PWA & SEO optimisé
│   └── vite.config.ts
│
├── database/                 # Migrations SQL de production pour PostgreSQL / Supabase
│   ├── 01_schema.sql         # Tables, index, types enum, contraintes
│   ├── 02_rls_policies.sql   # Politiques de sécurité au niveau des lignes (RLS)
│   ├── 03_triggers_and_functions.sql # Procédures stockées et déverrouillage GPS
│   ├── 04_seed_production_geography.sql # Villes et communes de RDC
│   └── 05_seed_initial_data.sql # Barèmes de commissions et paramètres
│
├── tests/
│   └── e2e-api-test.js       # Suite de 21 tests d'intégration automatisés
│
├── scripts/                  # Scripts de démarrage et d'automatisation Windows
│   ├── start-server.bat
│   ├── run-tests.bat
│   ├── dev-frontend.bat
│   └── create-admin-recovery-link.js
│
└── docs/                     # Documentation d'architecture et rapports
    ├── ARCHITECTURE.md
    ├── COMMISSION_AND_PAYMENTS.md
    ├── DEPLOYMENT_GUIDE.md
    └── QA_TEST_REPORT.md
```

---

## 🛡️ Engagements de Qualité

1. **Aucune donnée fictive simulant des transactions :** La persistance réelle en base de données gère les utilisateurs, annonces, visites, offres, messages et paiements.
2. **Protection de la localisation :** L'adresse précise n'est jamais exposée aux visiteurs publics pour préserver la sécurité des propriétaires.
3. **Paiements transparents :** Les comptes UniPayCongo en mode sandbox ne sont jamais présentés comme des paiements réels; les paiements Airtel Money/Orange Money en mode live sont confirmés par l'API et le webhook signé, avec repli manuel si la passerelle est indisponible.
