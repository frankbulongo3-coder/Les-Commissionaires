# GUIDE DE DÉPLOIEMENT EN PRODUCTION

---

## 1. Déploiement Local / Windows / XAMPP

L'application est prête à tourner immédiatement sans dépendance externe complexe :

```bash
# 1. Aller dans le dossier du projet
cd "c:\xampp\htdocs\Les Commissionaires"

# 2. Démarrer le serveur unifié (Frontend + Backend API)
.\scripts\start-server.bat

# L'application est disponible sur :
# Interface Web : http://localhost:5000
# API REST      : http://localhost:5000/api/v1
# Santé serveur : http://localhost:5000/api/health
```

---

## 2. Déploiement Cloud (Supabase + Vercel / Render / VPS)

### Étape 1 : Exécution des Migrations SQL sur Supabase
Connectez-vous à la console Supabase de votre projet et exécutez dans l'ordre chronologique les scripts du dossier `database/` :
1. `01_schema.sql` (Tables, Enums, Index, Clés étrangères)
2. `02_rls_policies.sql` (Politiques Row Level Security)
3. `03_triggers_and_functions.sql` (Calcul automatique des commissions, déverrouillage GPS, logs d'audit)
4. `04_seed_production_geography.sql` (ancien jeu de démonstration limité à Goma, Bukavu, Kinshasa, Lubumbashi ; la géographie complète est désormais fournie par `backend/data/drc-geography.json` et la migration automatique décrite à la section 3)
5. `05_seed_initial_data.sql` (Paramètres plateforme et barèmes de commissions)

### Étape 2 : Variables d'Environnement (.env)

Dans `backend/.env` :
```env
PORT=5000
NODE_ENV=production
CORS_ORIGIN=https://votre-domaine-frontend.example
# Generate a unique random value of at least 32 characters; never deploy this placeholder.
JWT_SECRET=GENERATE_AND_SET_A_UNIQUE_RANDOM_SECRET_OF_32_CHARACTERS_OR_MORE
JWT_EXPIRES_IN=7d
# Required only to use the one-time production admin setup page; use a separate random secret.
ADMIN_SETUP_SECRET=GENERATE_A_SEPARATE_RANDOM_ADMIN_SETUP_SECRET
# Shared callback credential sent in the X-Webhook-Secret header.
PAYMENT_WEBHOOK_SECRET=GENERATE_A_SEPARATE_RANDOM_WEBHOOK_SECRET

# Base de données PostgreSQL / Supabase
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
SUPABASE_URL=https://[PROJECT-REF].supabase.co
SUPABASE_ANON_KEY=eyJhbGciOi...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...

# Taux de change officiel RDC
EXCHANGE_RATE_USD_TO_CDF=2850.00

# Identifiants Marchands Paiement RDC (Activer dès réception des agréments)
MPESA_ENABLED=true
MPESA_SHORTCODE=VODACOM_DRC_COMMISSIONAIRES
MPESA_API_KEY=votre_cle_api_mpesa
MPESA_PUBLIC_KEY=votre_cle_publique_mpesa

AIRTEL_ENABLED=true
AIRTEL_CLIENT_ID=votre_client_id_airtel
AIRTEL_CLIENT_SECRET=votre_secret_airtel

ORANGE_ENABLED=true
ORANGE_MERCHANT_KEY=votre_cle_orange
```

---

## 3. Comptes d'exploitation

Les comptes de démonstration publics ont été supprimés du code d'amorçage, de l'interface et des données livrées. Au premier démarrage de l'application, un provisionnement à usage unique retire les cinq anciens comptes de démonstration ainsi que les comptes créés par les tests automatisés, crée quatre comptes d'exploitation (administrateur, commissionnaire, propriétaire et client), puis réaffecte les annonces, réservations, messages et autres références existantes à ces comptes au lieu de supprimer les données.

L'opération est tracée dans les journaux d'audit et ne s'exécute qu'une fois par état de base de données. Les mots de passe de ces comptes sont remis séparément à l'exploitant et ne figurent pas dans le dépôt. L'accès administrateur peut ensuite être rétabli avec le lien spécial décrit plus bas.

### Configuration de sécurité et base de données

- En production, `JWT_SECRET` est obligatoire et doit contenir au moins 32 caractères. Aucun secret codé en dur n'est utilisé; sans secret valide, le serveur ne démarre pas.
- En production, la création initiale de l'administrateur est désactivée sans `ADMIN_SETUP_SECRET`. Configurez un secret unique d'au moins 32 caractères et fournissez-le dans le champ dédié de la page d'initialisation; le lien se verrouille après la première création. Sans ce secret, créez l'administrateur par votre processus de provisionnement privé.
- Configurez `CORS_ORIGIN` avec une liste séparée par des virgules contenant uniquement les origines de confiance. Les requêtes sans en-tête `Origin` et les requêtes de même origine sont permises; `*` désactive volontairement la restriction et ne doit pas être utilisé en production.
- Configurez `PAYMENT_WEBHOOK_SECRET` avec un secret aléatoire distinct. Le callback `POST /api/v1/payments/webhook` doit transmettre ce secret dans `X-Webhook-Secret`. L'intégration actuelle n'implémente pas de signature propre à PawaPay/Airtel; les callbacks de fournisseurs qui ne peuvent pas transmettre cet en-tête doivent rester désactivés et les paiements doivent être rapprochés par l'API du fournisseur ou un administrateur.
- Une base MySQL ou PostgreSQL configurée qui échoue à l'initialisation ne bascule plus sur le fichier JSON. `/api/health` répond alors avec HTTP 503 et un état de base de données non connecté. En production, une base distante est obligatoire; le mode de persistance JSON local est réservé au développement (le fichier JSON reste également un cache local lorsque la base distante est active).
- Limitation connue : l'adaptateur actuel conserve l'état applicatif complet dans une seule colonne JSON (`lc_app_state`) et persiste l'état distant de façon asynchrone. Les migrations SQL relationnelles du dossier `database/` ne constituent pas une intégration de cet adaptateur; une migration vers des tables relationnelles reste hors de ce durcissement.

### Connexion et création de compte avec Google / Gmail

- L'application propose **Continuer avec Google** sur la page de connexion et **Créer mon compte avec Google** sur la page d'inscription. La création avec Google utilise le rôle et la ville sélectionnés dans le formulaire, sans stocker de mot de passe. Un compte existant est rapproché par son adresse e-mail Google vérifiée.
- Le flux OAuth 2.0 est entièrement côté serveur : l'état est signé et lié à un cookie HttpOnly, le code d'échange est à usage unique et de courte durée, et l'adresse Google doit être vérifiée.
- Pour l'activer, renseignez dans l'environnement du serveur :
  `APP_URL=https://commissionaires243.store`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et, si nécessaire, `GOOGLE_REDIRECT_URI=https://commissionaires243.store/api/v1/auth/google/callback`.
- Dans Google Cloud Console, l'URI de redirection autorisée doit correspondre exactement à l'URL configurée. L'option reste désactivée tant que les identifiants Google ne sont pas configurés.
- Vérifiez l'état avec `GET /api/v1/auth/google/status`, puis testez la création et la connexion sur les pages Login/Register. La procédure complète, y compris la configuration Google Cloud et les erreurs courantes, est dans `docs/GOOGLE_AUTH_GUIDE.md`.

### Géographie complète de la RDC (provinces, villes, communes, quartiers)

- Le fichier `backend/data/drc-geography.json` contient les 26 provinces, les 179 villes et territoires, les 1 044 communes/secteurs/chefferies et les 8 717 quartiers/groupements issus de **RDC Localités (243Comunity)**, données sous licence CC BY 4.0.
- Au premier démarrage après déploiement, le backend fusionne automatiquement cette hiérarchie dans l'état applicatif (fichier JSON ou base distante), réaffecte les anciens quartiers référencés par les annonces vers les quartiers officiels et remplit `province`, `commune` et `quartier` sur les annonces existantes. L'opération est repérée par `settings.geography_drc_v1_applied` et ne s'exécute qu'une fois.
- **Important :** déployez `backend/data/drc-geography.json` avec l'application. Sans ce fichier, la migration de géographie est ignorée et les listes restent limitées aux anciennes données.
- L'état applicatif augmente d'environ 1,8 Mo. Sauvegardez la base d'état avant le redémarrage de production.
- Les avenues, rues et parcelles ne sont pas fournies par cette source administrative : elles sont saisies librement dans le champ Avenue/Rue/Parcelle. Voir `docs/DRC_GEOGRAPHY.md` pour le détail et l'attribution.

### Images et téléversement

- Le serveur vérifie les octets réels des fichiers (JPG, PNG, WEBP, GIF, BMP, HEIC/HEIF) et refuse désormais les fichiers SVG/HTML même lorsqu'ils arrivent avec un en-tête `image/*` falsifié. Les fichiers servis sous `/uploads` reçoivent `X-Content-Type-Options: nosniff`.
- Le formulaire de publication affiche immédiatement un aperçu local dès la sélection des photos, téléverse le lot en une requête avec progression réelle et remplace ensuite les aperçus par les URL serveur. L'annonce publiée est actualisée avec ces URL sans rechargement manuel.

### Photos de profil

- Chaque utilisateur peut ajouter ou changer sa photo de profil depuis la bannière de son compte dans **Mon espace** (caméra sur la photo, bouton **Ajouter une photo de profil** ou **Changer la photo**). La photo passe par l'endpoint d'upload sécurisé qui vérifie les octets réels, puis l'URL est enregistrée via `PUT /api/v1/auth/profile` (`avatar_url`).
- Les seules sources acceptées sont les images téléversées par la plateforme (`/uploads/...`) et les images encodées en `data:image/...;base64,...`; les URL externes et les schémas dangereux sont refusés.
- La photo est affichée dans la barre de navigation, la bannière de profil, les conversations (liste et en-tête), les fiches de commissionnaire et la liste des utilisateurs de l'administration. L'utilisateur peut aussi retirer sa photo pour revenir à l'initiale de son nom.

### Messagerie : proposition de prix et protection anti-bypass

- Les messages texte ordinaires restent bloqués dès qu'ils contiennent des chiffres, afin d'empêcher le partage de numéros de téléphone.
- Dans toute conversation entre l'acheteur et le propriétaire ou le commissionnaire, un bouton **Proposer un prix** apparaît en bas de la conversation. Le montant est saisi dans un formulaire dédié et passe par l'API officielle des offres.
- Si la conversation n'est pas encore liée à une annonce, le formulaire affiche la liste des annonces concernées; après la première proposition, la conversation est rattachée à l'annonce choisie.
- L'acheteur, le propriétaire et le commissionnaire peuvent proposer un prix. La proposition crée une offre officielle, ajoute un événement **Offre officielle** dans la conversation et notifie les parties.
- L'acheteur accepte ou décline les propositions du propriétaire/commissionnaire; le propriétaire ou le commissionnaire répond aux offres d'achat depuis la conversation ou l'onglet **Offres** (accepter, contre-proposer ou décliner).

### Paiements en ligne et preuves par capture d'écran

- Un espace **Mon espace → Paiements** liste les rendez-vous à régler, les paiements en attente et l'historique. Chaque rendez-vous non payé propose **Payer maintenant** (ou **Continuer le paiement** si une transaction est déjà en attente).
- Le paiement en ligne utilise les passerelles configurées (UniPayCongo pour Airtel/Orange, PawaPay lorsqu'il est activé) avec suivi automatique du statut. Pour les paiements manuels, les instructions et la référence sont affichées.
- Le client peut envoyer l'ID de transaction et/ou jusqu'à 3 captures d'écran via `POST /api/v1/payments/submit-proof` (`proof_image_urls`). Les captures passent par l'endpoint d'upload sécurisé, qui vérifie les octets réels des images.
- L'administration dispose de l'onglet **Admin → Paiements & Preuves** pour consulter les captures et **Confirmer** ou **Rejeter** un paiement.
- Une fois le paiement confirmé, la demande de visite reste en attente : l'**administrateur** ou le **commissionnaire/broker assigné** doit la valider depuis l'onglet **Rendez-vous** (ou depuis **Mon espace → Mes Rendez-vous** pour le commissionnaire). Seule cette validation débloque les coordonnées protégées et génère la commission de l'agent.
- Les indicateurs financiers (admin et portefeuille utilisateur) ne comptent que les **dossiers finalisés** : paiement confirmé et visite validée ou terminée. Les paiements en attente, visites non validées, offres en cours et réservations annulées sont exclus. Voir le guide complet : `docs/PAYMENT_GUIDE.md`.

### Récupération de l'accès administrateur (lien spécial)

En cas de perte du mot de passe administrateur, un lien à usage unique peut être généré directement sur le serveur (Terminal cPanel / SSH), même après que le lien d'initialisation normal a déjà été utilisé :

```bash
# Depuis la racine de l'application, l'adresse e-mail est optionnelle
node scripts/create-admin-recovery-link.js --email admin@exemple.cd \
  --base-url https://commissionaires243.store --minutes 30
```

- Le script imprime une URL `https://votre-domaine/#/admin-setup?recovery=...` et n'écrit que l'empreinte SHA-256 du jeton dans `backend/data/admin-recovery-token.json`.
- Ouvrir le lien dans un navigateur. Le formulaire crée un nouvel administrateur ou réinitialise le mot de passe de l'administrateur existant correspondant à l'adresse liée, puis affiche un mot de passe temporaire une seule fois.
- Le lien expire après `--minutes` (30 minutes par défaut, maximum 1440), est refusé si la base n'est pas connectée et est supprimé après la première récupération réussie.
- Lorsque `--email` est fourni, l'adresse est verrouillée dans le formulaire ; sans cette option, l'adresse peut être choisie sur la page.
- Pour invalider un lien actif sans l'utiliser : `node scripts/create-admin-recovery-link.js --revoke`.
- Ne transmettez le lien que par un canal sûr. Le jeton n'est pas inclus dans les journaux du serveur car il reste dans le fragment de l'URL.

Les cinq anciens comptes de démonstration et les comptes générés par les tests sont supprimés au premier démarrage par le provisionnement décrit à la section 3. Le compte créé par le lien de récupération reste actif.

## 4. Paiement Mobile Money en ligne avec UniPayCongo

L'application utilise l'API REST officielle UniPayCongo (`https://api.unipaycongo.com`) pour les paiements **Airtel Money** et **Orange Money**. Les paiements Vodacom M-Pesa et les autres méthodes existantes conservent leurs flux actuels.

### Configuration

Dans les variables privées de production (cPanel ou `.env` non publié) :

```env
UNIPAY_ENABLED=true
UNIPAY_API_KEY=upk_live_...
UNIPAY_BASE_URL=https://api.unipaycongo.com
UNIPAY_WEBHOOK_SECRET=whsec_...
```

- `UNIPAY_API_KEY` est envoyée dans l'en-tête `X-API-Key` vers `/v1/payment/initiate` et `/v1/payment/:id/status`.
- Pour un paiement `airtel_money`, l'application envoie `operator: "airtel"`, `direction: "collect"`, le montant, la devise et le **numéro du payeur** au format `+243XXXXXXXXX`. La collecte est créditée sur le compte marchand UniPayCongo puis réglée sur le numéro Mobile Money configuré dans le tableau de bord UniPayCongo (à définir sur le numéro Airtel Money de l'exploitant, par exemple `+243999228985`).
- Le numéro `AIRTEL_MERCHANT` / `airtel_money_number` existant reste utilisé pour le mode manuel de secours et l'affichage. Il ne remplace pas le numéro de règlement configuré chez UniPayCongo.

### Webhook et confirmation

- URL à enregistrer dans UniPayCongo (configuration du webhook marchand, avec un jeton JWT du tableau de bord) :
  `https://commissionaires243.store/api/v1/payments/unipay/webhook`
- UniPayCongo renvoie un secret `whsec_...` affiché une seule fois : copiez-le dans `UNIPAY_WEBHOOK_SECRET` puis redémarrez l'application.
- L'application vérifie la signature `X-UniPay-Signature` (HMAC-SHA256 du corps brut) avant de confirmer le paiement.
- Sans webhook configuré, le paiement reste fonctionnel par interrogation de statut : l'interface appelle `/api/v1/payments/sync/:id`, qui interroge `GET /v1/payment/:id/status`.

### Mode sandbox et securite

- Si le compte UniPayCongo est en mode sandbox, l'application ne confirme jamais automatiquement le paiement et ne débloque pas les coordonnées GPS : un paiement simulé ne doit pas passer pour un paiement réel.
- La clé API est un secret de production. Ne la mettez jamais dans le code source, dans un dépôt public ou dans un message partagé. En cas de fuite, générez une nouvelle clé depuis le tableau de bord marchand et mettez `UNIPAY_API_KEY` à jour.
