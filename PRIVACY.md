# FoundIt Privacy & Private Identifying Detail Handling

## How private found-item details are protected

When a finder reports a `FOUND` item, they provide one private identifying detail (for example, a sticker inside a bag or an attached keychain). FoundIt protects that detail through the following controls:

1. **Encrypted at rest:** Stored separately in MongoDB `itemsecrets` using **AES-256-GCM** with a unique random 12-byte IV per record and a server-side secret key (`PRIVATE_DATA_ENCRYPTION_KEY`). Plaintext details are never saved in `items` or `claims`.
2. **Never exposed publicly or to the frontend:** Public item APIs, match APIs, claim APIs, and UI views never return the decrypted private detail or expected verification answer.
3. **Never logged:** Server logs omit private details, claimant verification answers, and internal evaluation reasoning.
4. **AI processing disclosure:** During ownership claim verification, the encrypted detail is decrypted **solely inside backend memory** and the minimum required text is sent to **Google Gemini** to:
   - Generate one verification question that does not reveal the answer.
   - Semantically compare the claimant's submitted answer against the detail.
5. **Contact protection:** Reporter email addresses are never included in public item or match APIs. Minimum contact information (`name` and `email`) is unlocked via `GET /api/claims/:id/contact` **only** when a claim reaches `PASSED` status and the requester is an authorized participant on an `OPEN` found item.
6. **Manual handover required:** Passing automated verification is an additional screening signal, not definitive proof of ownership. Items are never automatically marked `RETURNED`.
