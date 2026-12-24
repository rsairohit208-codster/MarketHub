# MarketHub Security Specification

## 1. Data Invariants
1. A seller registration always begins in `status: "pending"` with `gstVerified: false` and `ownerId == request.auth.uid`; only an Admin can approve, reject, suspend, or edit `commissionRate`.
2. Private PII (customer email/phone/addresses, seller GSTIN/PAN/UPI/bank details, order full street address) is strictly isolated inside owner/admin-only documents (`/users/{uid}`, `/users/{uid}/addresses/*`, `/sellers/{sellerId}/private/compliance`, `/orders/{orderId}/private/shipping`).
3. A non-admin seller can only publish products linked to an existing `approved` seller document they own (`ownerId == request.auth.uid`).
4. Orders and order line items cannot be forged for another `buyerId`; sellers can only read/update their own `orderItems` (`sellerOwnerId == request.auth.uid`) and can only modify fulfillment/tracking/refund status fields (never pricing, GST, or commission amounts).
5. Payout requests must start in `status: "requested"` for the authenticated seller's own business; only Admins can approve, reject, or mark payouts as `"paid"`.
6. Every write requires `request.auth.token.email_verified == true` and strict server timestamps (`request.time`) for `createdAt`/`updatedAt`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Admin Escalation on User Profile**: `{ "uid": "u1", "role": "admin", "email": "x@y.com" }` -> DENIED (role enum restricted to `"customer"`).
2. **Self-Approve Seller**: `{ "status": "approved", "gstVerified": true }` created by normal user -> DENIED.
3. **Commission Tampering**: Seller updates own seller doc `{ "commissionRate": 0 }` -> DENIED (`affectedKeys` excludes `commissionRate`).
4. **Cross-Seller PII Read**: Seller B reads `/sellers/sellerA/private/compliance` -> DENIED.
5. **Unverified Admin Email Spoof**: Request with `email: "rsairohit2008@gmail.com"`, `email_verified: false` -> DENIED.
6. **Shadow Field Injection**: Product create includes ghost key `"isFeaturedHack": true` -> DENIED (`hasOnly` check).
7. **ID Poisoning**: Creating `/products/` with 300-char ID or invalid symbols `../bad` -> DENIED (`isValidId`).
8. **Order Spoofing**: Customer A creates `/orders/o1` with `buyerId: "customerB"` -> DENIED.
9. **Seller Price Tampering**: Seller updates `/orderItems/oi1` with `{ "commissionInr": 0, "sellerNetInr": 99999 }` -> DENIED (`affectedKeys` restricts seller update).
10. **Payout Self-Settlement**: Seller updates `/payouts/p1` with `{ "status": "paid" }` -> DENIED.
11. **Terminal Order Reopen**: Non-admin updates `/orderItems/oi1` from `fulfillmentStatus: "refunded"` back to `"placed"` -> DENIED.
12. **Blanket Order List Scraping**: Customer A queries `/orderItems` without `where('buyerId', '==', 'customerA')` -> DENIED (`resource.data.buyerId == request.auth.uid`).

## 3. Rules Verification Plan
All 12 adversarial payloads are enforced in `DRAFT_firestore.rules` -> ESLint audit -> finalized `firestore.rules` -> deployed via `DeployRules` RPC.
