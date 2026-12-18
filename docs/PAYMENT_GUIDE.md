# Les Commissionnaires — DRC Payment Guide

This guide covers payments for visits, vehicle inspections and test drives. The
payment flow has two separate steps:

1. **Payment confirmation** — the client pays, and the payment is confirmed by
   the payment gateway or by an administrator after reviewing proof.
2. **Visit validation** — the assigned commissionnaire/broker or an
   administrator validates the visit. This unlocks the protected coordinates
   and records the agent commission.

A visit is **not finalized** until both steps are complete.

---

## 1. Payment methods adapted to DRC

| Method | How it works |
|---|---|
| **Airtel Money** | Online prompt through UniPayCongo when configured, or manual transfer with reference + proof. |
| **Orange Money** | Online prompt through UniPayCongo when configured, or manual transfer with reference + proof. |
| **Vodacom M-Pesa** | Automatic prompt through PawaPay when configured, or manual transfer with reference + proof. |
| **Bank transfer** | Client receives bank details and a mandatory payment reference, then sends proof. |
| **Agency payment** | Client pays at the Cross Pixel agency with the generated reference, then sends proof. |

Each payment gets a unique reference such as `MPESA-CD-12345678` or
`AIRTEL-CD-12345678`. A **Copier** button is available on payment screens,
booking cards, payment history and admin payment rows.

All amounts are recorded in USD. The CDF equivalent is displayed using the
exchange rate configured in **Admin → Paramètres**.

---

## 2. Client guide

### Start a payment
1. Sign in and open **Mon espace → Paiements**.
2. Find the booking under **Rendez-vous à régler**.
3. Click **Payer maintenant** (or **Continuer le paiement** if a payment
   already exists).
4. Choose the payment method.
5. For Airtel/Orange/M-Pesa, enter the payer phone number. For bank or agency
   payment, use the displayed instructions.
6. Click **Continuer vers le paiement**.

### Online Mobile Money payment
- Follow the prompt on the phone and confirm with the Mobile Money PIN.
- The payment window checks the gateway status automatically.
- When confirmed, the payment is marked **confirmed** and the visit appears as
  **Paiement confirmé — en attente de validation** until a commissionnaire or
  administrator validates it.

### Manual payment + proof
1. Use the displayed receiving number, reference and USSD code if needed.
2. On the payment window, enter the transaction ID from the SMS.
3. Attach one to three screenshots of the payment confirmation.
4. Click **Envoyer ma preuve de paiement**.
5. The payment moves to **processing**. Admin verifies the proof and confirms
   or rejects it.

### Confirmation and validation
- When the payment is confirmed, the visit is still waiting for validation by
  the assigned broker or administration.
- The **Guide de paiement** button in **Mon espace → Paiements** contains the
  same instructions in French and English.
- Never share a Mobile Money PIN with anyone.

---

## 3. Commissionnaire / broker guide

1. You receive a notification when a client's payment is confirmed.
2. Open **Mon espace → Mes Rendez-vous**.
3. A paid visit awaiting validation shows the label
   **Paiement confirmé — en attente de validation**.
4. Click **Valider la visite**.
5. The visit becomes confirmed, protected coordinates are unlocked, and the
   commission record is created.

Only the assigned commissionnaire/broker or an administrator can validate the
visit. A booking without a confirmed payment cannot be validated.

---

## 4. Administrator guide

### Confirm payments
1. Open **Admin → Paiements & Preuves**.
2. Review the reference, transaction ID, amount and screenshots.
3. Click **Confirmer le paiement** when the proof is valid, or **Rejeter** when
   it is not.

### Validate visits
1. Open **Admin → Rendez-vous**.
2. A paid visit awaiting validation shows **Valider la visite**.
3. Click it to confirm the visit, unlock protected coordinates and record the
   agent commission.

### Finance rule
Finance counts **only finalized deals**:

- payment status is **confirmed**;
- visit status is **confirmed** or **completed**;
- the booking is linked to the confirmed payment.

Excluded from financial totals:

- pending, processing, failed or cancelled payments;
- paid but not yet validated visits;
- pending offers and ongoing negotiations;
- cancelled bookings;
- commissions belonging to visits that are not finalized.

The admin finance KPIs therefore show:

- **Revenus Plateforme** — platform share of commissions on finalized deals;
- **Versé aux Agents** — agent share of commissions actually marked as paid.

The client/agent wallet in **Mon espace** follows the same rule and counts only
confirmed payments and finalized-deal commissions.

---

## 5. Technical configuration

Secrets belong in `.env` / cPanel environment variables and must never be
committed or shared.

### UniPayCongo (Airtel Money / Orange Money)
```env
UNIPAY_ENABLED=true
UNIPAY_API_KEY=upk_live_...
UNIPAY_BASE_URL=https://api.unipaycongo.com
UNIPAY_WEBHOOK_SECRET=whsec_...
```

Register the webhook URL:

`https://commissionaires243.store/api/v1/payments/unipay/webhook`

### PawaPay (Airtel / M-Pesa / Orange where available)
```env
PAWAPAY_API_TOKEN=...
PAWAPAY_BASE_URL=https://api.pawapay.io
PAYMENT_WEBHOOK_SECRET=...
```

Generic webhook URL (requires the `X-Webhook-Secret` header):

`https://commissionaires243.store/api/v1/payments/webhook`

### Manual fallback
Configure the receiving numbers in **Admin → Paramètres**:
- `airtel_money_number`
- `mpesa_number`
- `orange_money_number`
- `exchange_rate_usd_to_cdf`

### Launch checklist
- Configure at least one online provider if automatic Mobile Money
  confirmation is desired.
- Test one real/sandbox payment for each enabled method.
- Test the webhook and the polling (`sync`) path.
- Verify the proof screenshot upload in Admin → Paiements & Preuves.
- Confirm that finance totals exclude pending payments and pending offers.
- Keep `.env` private and rotate any exposed API key immediately.

---

## 6. Security and troubleshooting

- **A payment is not confirmation of a visit.** Both payment confirmation and
  visit validation are required.
- If an online payment stays pending, use **Vérifier le statut**; if the
  provider is unavailable, send the transaction ID/screenshot as proof.
- Proof screenshots are uploaded through the secure upload endpoint and
  restricted to raster image formats.
- If coordinates remain hidden, check that the payment is confirmed and the
  visit has been validated.
- For finance differences, remember that pending payments and accepted/pending
  offers are intentionally excluded.
- If you see an error page or blank screen, reload the service and report the
  exact action (client, broker or admin) to the technical administrator.
