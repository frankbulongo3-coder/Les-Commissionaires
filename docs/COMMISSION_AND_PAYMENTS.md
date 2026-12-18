# MODÈLE DE COMMISSION ET INTÉGRATION DES PAIEMENTS RDC

---

## 1. Modèle Commercial des Commissions

La plateforme « Les Commissionaires » applique les barèmes d'usage commercial et légal en République Démocratique du Congo :

| Type d'Opération | Secteur | Taux / Montant | Répartition Commissionnaire (Terrain) | Répartition Plateforme (Cross Pixel) |
|---|---|---|---|---|
| **Vente Immobilière** | Immobilier | **5.00 %** de la valeur | 60 % (3.00 %) | 40 % (2.00 %) |
| **Location Immobilière** | Immobilier | **8.33 %** (~1 mois de loyer annuel) | 60 % (5.00 %) | 40 % (3.33 %) |
| **Vente Véhicule** | Automobile | **3.50 %** du prix de vente | 60 % (2.10 %) | 40 % (1.40 %) |
| **Location Véhicule** | Automobile | **10.00 %** du montant journalier | 60 % (6.00 %) | 40 % (4.00 %) |
| **Frais de Visite Immobilière** | Réservation | **10.00 USD** (forfait) | 70 % (7.00 USD) | 30 % (3.00 USD) |
| **Inspection Véhicule** | Réservation | **15.00 USD** (forfait) | 70 % (10.50 USD) | 30 % (4.50 USD) |
| **Essai Routier (Test Drive)** | Réservation | **10.00 USD** (forfait) | 70 % (7.00 USD) | 30 % (3.00 USD) |

---

## 2. Intégrations des Passerelles de Paiement RDC

La plateforme prend en charge les moyens de paiement majeurs en RDC :

### 1. Vodacom M-Pesa RDC
- **Préfixe de référence :** `MPESA-CD-XXXXXXXX`
- **Flux :** USSD Push vers le numéro du client ou instruction manuelle via `*1222#`.
- **Statut :** Prêt en environnement Sandbox / Activation Marchand sur fourniture de la clé API marchande Vodacom DRC.

### 2. Airtel Money RDC
- **Préfixe de référence :** `AIRTEL-CD-XXXXXXXX`
- **Flux :** Demande de prélèvement USSD Push ou code marchand.
- **Statut :** Prêt Sandbox / Production sur identifiants Airtel Developer RDC.

### 3. Orange Money RDC
- **Préfixe de référence :** `ORANGE-CD-XXXXXXXX`
- **Flux :** USSD prompt `*144#` vers le compte marchand Les Commissionaires.
- **Statut :** Prêt Sandbox / Webhook callback configuré.

### 4. Virement Bancaire & Dépôt Agence
- **Comptes partenaires configurés :**
  - **Rawbank RDC :** `01000-24300-889911-USD` (SWIFT : `RAWBCDKI`)
  - **Equity BCDC :** `44500-11200-998822-USD` (SWIFT : `BCDICDKI`)
  - **Trust Merchant Bank (TMB) :** `12100-33400-556677-USD` (SWIFT : `TMBCCDKI`)
- **Rapprochement :** Le client indique la référence unique du système (`BANK-CD-XXXXXXXX`). Les comptables de Cross Pixel réconcilient le montant d'un clic dans le dashboard admin.

---

## 3. Traitement Sécurisé des Webhooks et Idempotence

- **Endpoint :** `POST /api/v1/payments/webhook`
- **Validation :** Chaque notification doit transmettre le secret configuré dans `PAYMENT_WEBHOOK_SECRET` via `X-Webhook-Secret`. La comparaison est à temps constant et le callback échoue fermé si le secret n'est pas configuré ou ne correspond pas. Ne journalisez ni ne retournez ce secret.
- **Limite fournisseur :** Le callback générique n'implémente pas une signature spécifique à PawaPay, Airtel ou un autre opérateur. N'activez pas de callback fournisseur qui ne peut pas transmettre cet en-tête; utilisez la vérification API du fournisseur lorsqu'elle est disponible ou la réconciliation administrateur.
- **Callbacks PawaPay :** `POST /api/v1/payments/pawapay/callback` ne confirme jamais un paiement à partir du statut transmis dans le callback. Un jeton API PawaPay doit être configuré; le statut, le montant et la devise sont vérifiés auprès de l'API avant toute mise à jour. Sans jeton ou si la vérification échoue, le callback n'est pas traité comme un paiement confirmé.
- **Validation UniPayCongo :** Les webhooks signés et les vérifications de statut contrôlent, lorsque ces champs sont fournis, le sens entrant, la référence, le montant, la devise et l'identifiant de transaction avant de confirmer le paiement.
- **Checkout :** Une session PawaPay Checkout ne peut être créée que pour le propriétaire du paiement (ou un administrateur) et pour un paiement encore en attente ou en traitement.
- **Action automatique :** Dès confirmation du paiement :
  1. Le statut passe à `confirmed`.
  2. Le rendez-vous associé est marqué `confirmed`.
  3. Le champ `location_disclosed` passe à `true` (coordonnées GPS débloquées pour le client).
  4. La ligne de commission correspondante est générée pour l'agent.
