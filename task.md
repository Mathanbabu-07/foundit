# ROLE

Act as a Senior MERN Stack Architect, AI Engineer, Product Workflow Designer and Application Security Engineer.

You are modifying an existing production-oriented project called **FoundIt — AI-Powered Lost and Found Platform**.

Your task is to implement a major workflow improvement while preserving the current visual design and all existing working functionality.

# 1. IMPORTANT PROJECT CONTEXT

FoundIt already includes:

- React + Vite frontend.
- Node.js + Express backend.
- MongoDB Atlas and Mongoose.
- JWT authentication.
- User registration and login.
- Cloudinary image storage.
- Lost and Found item reporting.
- Separate Item and ItemSecret models.
- AES-256-GCM encryption for private identifying details.
- Gemini Vision image analysis.
- Gemini Embeddings.
- Cosine similarity matching.
- Match model and Potential Matches functionality.
- Claim creation and AI verification functionality, if implemented.
- Claim attempt limits and cooldown, if implemented.
- In-app pages for reports, matches and claims.

First inspect the actual repository and identify which features are implemented and working.

Do not assume all planned features are implemented.

Review:
- Existing database schemas.
- Authentication and authorization.
- User model.
- Item model.
- ItemSecret model.
- Match model.
- Claim model.
- Gemini Vision service.
- Gemini Embedding service.
- Matching service.
- Claim question and verification services.
- Notification functionality, if present.
- All existing frontend routes and components.
- All API endpoints.

Create a migration and compatibility plan before modifying existing database schemas.

# 2. MAIN PRODUCT WORKFLOW CHANGE

The current application should support two independent but connected workflows.

## WORKFLOW A — LOST ITEM REPORTING

A user who loses an item can submit a Lost report.

The report contains:
- Item name.
- Category.
- Description.
- Item photograph.
- Location where the item was lost.
- Date lost.
- Additional useful information.

The report is stored in MongoDB.

Gemini Vision analyzes the photograph.

Gemini Embeddings generate a semantic vector from the standardized description.

The matching engine checks existing OPEN Found reports.

If potential matches exist:
- Save matching records.
- Show recommendations to the user.
- Send in-app notifications.
- Display results in My Matches.

A user must be able to keep an existing Lost report active without repeatedly creating another report.

## WORKFLOW B — FOUND ITEM REPORTING

A user who finds an item can submit a Found report.

The report contains:
- Item name.
- Category.
- Description.
- Item photograph.
- Found location.
- Date found.
- Contact email.
- Contact phone number.
- Private identifying detail.

Contact email should be prefilled from the authenticated account where possible.

The user may update their contact information if necessary.

Requirements:
- Validate email and phone.
- Store contact details securely.
- Encrypt sensitive contact details at rest where practical.
- Keep contact details out of public item responses.
- Never display contact details in public item cards.
- Keep the private identifying detail in ItemSecret.
- Never include the private identifying detail in embeddings or public AI descriptions.

After saving:
- Upload photograph to Cloudinary.
- Analyze photograph using Gemini Vision.
- Generate embeddings.
- Find matching OPEN Lost reports.
- Create candidate matches.
- Notify the owners of matching Lost reports.

# 3. SEPARATE LOST AND FOUND BROWSING SECTIONS

Create or update two clearly separated pages.

Routes:
- `/lost-items`
- `/found-items`

Preserve the existing FoundIt design system, colours, typography, components and general visual style.

Do not perform another complete UI redesign.

## Lost Items page

Display Lost reports with:
- Photograph.
- Item name.
- Category.
- Description preview.
- Lost location.
- Date lost.
- Report status.

Include:
- Search by exact item name.
- Partial keyword search.
- Category filter.
- Location filter.
- Date range filter.
- Open/Returned status filter.
- Sorting.
- Pagination.

## Found Items page

Display Found reports with:
- Photograph.
- Item name.
- Category.
- Description preview.
- Found location.
- Date found.
- Found report status.
- Claim This Item action.

Include:
- Search by exact item name.
- Partial keyword search.
- Category filter.
- Location filter.
- Date range filter.
- Open/Returned status filter.
- Sorting.
- Pagination.

Use database-backed search rather than filtering only the currently loaded frontend records.

Support case-insensitive exact and partial item-name matching.

If practical, add MongoDB text indexes or a suitable search strategy.

## Personalized recommendations inside Found Items

For authenticated users, show a section such as:

"Recommended for your lost items"

This section should show Found reports matching the user's existing OPEN Lost reports.

Each recommendation should include:
- Found item image.
- Item name.
- Found location.
- Found date.
- Similarity score.
- Reason for recommendation.
- View Details.
- Claim This Item.

A user should also be able to browse all Found reports, even when no matching Lost report exists.

Do not require a Lost report before claiming a Found item.

# 4. NEW FOUND ITEM CONTACT INFORMATION

Update the Found Item submission form.

Additional fields:
- Contact email.
- Contact phone number.

Requirements:
- Prefill email from authenticated user profile.
- Allow the user to confirm or update it.
- Validate email and phone.
- Store contact information separately from public item fields.
- Keep contact information private.
- Do not return contact details through public GET item APIs.
- Do not expose contact details through search results or match cards.
- Release contact information only after the claim reaches the authorized final approval state.

The found item's location can remain visible as the general found location.

Do not expose an exact private handover address unless the finder explicitly chooses to share it after approval.

# 5. CLAIM WITHOUT A PREVIOUS LOST REPORT

This is a critical product requirement.

A user must be able to claim a Found item directly without creating a Lost report first.

Example:

Mathan reports a shoe as FOUND.

Harish opens Found Items, sees the shoe and selects "Claim This Item".

Harish should not be redirected to create a Lost report.

Instead, open a dedicated claim form.

## Claim form fields

Prefill from the authenticated profile:
- Claimant name.
- Registered email, where available.

Ask for:
- Item name.
- Item category.
- Short item description.
- Where the item was lost.
- Date lost.
- Additional identifying information.
- Claimant photograph of the item, if available.
- Phone number, optional but recommended for eventual handover.

Explain why each field is needed.

Include a privacy consent statement explaining that the submitted information and photograph will be shared with the finder for reviewing the claim.

Allow the claimant to submit even if they do not have an existing Lost report.

Validate inputs and photograph uploads.

Upload claim photographs to Cloudinary using a separate secure claim-upload workflow.

Do not replace or modify the original Found report.

# 6. CLAIM DATA MODEL AND BACKWARD COMPATIBILITY

Inspect the existing Claim model.

Modify it to support both:

A. Claims linked to existing Lost reports.

B. Direct claims without an existing Lost report.

Make `lostItemId` optional or nullable for direct claims.

Add appropriate fields:

- foundItemId.
- matchId, optional.
- claimantId.
- finderId.
- claimantNameSnapshot.
- claimantEmailSnapshot, protected appropriately.
- claimantPhoneSnapshot, protected appropriately.
- claimedItemName.
- claimedCategory.
- claimantDescription.
- lostLocation.
- lostDate.
- additionalIdentifyingInformation.
- claimantImageUrl.
- claimantCloudinaryPublicId.
- aiComparisonStatus.
- aiComparisonScore.
- aiComparisonSummary.
- claimStatus.
- finderReviewStatus.
- privateQuestion.
- answerSubmissionStatus.
- verificationStatus.
- attempts.
- createdAt.
- updatedAt.

Use a clear state machine and validate allowed transitions.

Do not break existing claims or old records.

Write a safe migration or compatibility layer for existing Claim records.

Avoid storing unnecessary sensitive information in plaintext.

Never store the original private identifying detail or expected answer in the Claim document.

# 7. AI CLAIM COMPARISON

Use existing Gemini Vision and Gemini Embeddings services.

When a claimant submits a direct claim:

1. Retrieve the selected Found report.
2. Retrieve its safe public description and AI attributes.
3. Retrieve the claimant's submitted information.
4. Analyze the claimant's uploaded photograph with Gemini Vision.
5. Generate a standardized description of the claimed item.
6. Generate an embedding using the existing Gemini Embedding model.
7. Compare the claim embedding with the Found report embedding.
8. Compare visual attributes using Gemini Vision where practical.
9. Consider category, item name, description, date and location as supplementary evidence.
10. Generate a structured comparison result.

Use the existing embedding model and dimensions.

Do not introduce an incompatible embedding model.

A structured comparison response may contain:

{
  "similarityScore": 0.82,
  "comparisonStatus": "REQUIRES_REVIEW",
  "matchedAttributes": [
    "Black colour",
    "Similar item type",
    "Similar visible design"
  ],
  "differences": [
    "One description mentions a different location"
  ],
  "summary": "The submitted details are consistent with the found item."
}

This is an illustrative schema.

Requirements:
- Validate all AI responses.
- Never treat the score as a probability.
- Never automatically approve ownership.
- Do not let a model-generated explanation reveal the finder's private identifying detail.
- Preserve submitted evidence.
- Handle AI failures gracefully.
- A failed AI call must not corrupt or delete a claim.
- Allow manual review if AI is unavailable or uncertain.

Use a configurable matching threshold.

Claims above the threshold can be highlighted for review.

Claims below the threshold should not automatically be approved. Allow a suitable manual review or user correction path rather than silently discarding genuine claims.

# 8. CLAIM REVIEW BY THE FINDER

After submission, create the claim with a status such as:

`UNDER_REVIEW`

The finder receives an in-app notification:

"Harish submitted a claim for your found shoe."

When the finder opens the notification, navigate to the relevant claim review page.

The finder can view:
- Claimant name.
- Claimant-submitted item name.
- Claimant description.
- Where the claimant lost it.
- Date lost.
- Claimant photograph.
- AI comparison summary.
- Similarity score.
- Matched attributes.
- Differences.

Do not show the private identifying detail.

Provide two clear actions:

1. Accept for further verification.
2. Reject claim.

Do not treat preliminary acceptance as final ownership verification.

If rejected:
- Require an optional rejection reason.
- Update the claim status.
- Notify the claimant.
- Keep contact details hidden.
- Do not automatically delete the original Found report.

If accepted:
- Set the claim to a preliminary accepted state.
- Notify the claimant.
- Start the private question verification stage.

# 9. PRIVATE QUESTION VERIFICATION

Preserve the existing AES-256-GCM encryption implementation.

The finder entered a private identifying detail when creating the Found report.

After preliminary claim acceptance:

1. Retrieve the encrypted private detail on the backend.
2. Decrypt it only in the backend.
3. Use the existing Gemini question-generation service.
4. Generate one specific question.
5. Display only the question to the claimant.
6. Never display the original private detail.

Example:

Private detail entered by finder:
"A small red ribbon is tied to the left handle."

Question shown to claimant:
"What distinctive item was attached to the left handle?"

The claimant submits an answer.

Store the answer securely only as needed for review.

Do not store the expected answer in plaintext.

The answer must be evaluated using the existing Gemini verification service.

The finder must also be able to review the submitted answer.

Important:
- AI verification is an additional screening mechanism.
- Do not treat AI confidence as proof of ownership.
- Do not automatically release contact details after model approval.
- The finder must retain final approval authority.

Preserve existing attempt limits and cooldown rules where applicable.

# 10. FINAL APPROVAL AND CONTACT RELEASE

After the claimant submits the answer:

- Notify the finder.
- Display the claimant's answer.
- Show the AI verification assessment as supporting information.
- Allow the finder to approve or reject the final claim.

Only after final finder approval:

- Notify the claimant.
- Allow authorized access to the finder's email and phone.
- Allow authorized access to the claimant's submitted contact details.
- Display clear handover instructions.

Contact access must be controlled by backend authorization.

Do not expose contact details through public item APIs.

Do not mark an item RETURNED automatically.

Both users should arrange the physical handover independently.

After the handover, the finder can select:

"Mark as Returned"

Then:
- Update the item status to RETURNED.
- Update the claim status to RETURNED.
- Notify the claimant.
- Notify other claimants that the item has been returned.
- Remove the item from active recommendations.
- Preserve historical records.

If multiple claims exist for one Found item, only one can reach final approval and return. Prevent race conditions and conflicting final approvals.

# 11. IMPROVED MATCHING AND RECOMMENDATION ENGINE

This is one of the most important improvements.

Preserve the existing Gemini Embedding and cosine similarity architecture.

The system must support continuous matching between new and existing reports.

## Scenario

Harish reports a lost charger one week ago.

Later:
- Mathan reports a found charger.
- Manoj reports another found charger.

Both Found reports must be compared against Harish's existing Lost report.

The matching engine must generate two potential matches when the evidence meets the configured criteria.

Harish should see both:
- In the Found Items personalized recommendation section.
- In My Matches.

He should receive appropriate notifications for new recommendations.

## Matching triggers

A. When a new LOST report is created:
- Generate embedding.
- Find eligible OPEN FOUND reports.
- Compare embeddings.
- Save qualifying candidate matches.
- Notify the Lost report owner.

B. When a new FOUND report is created:
- Generate embedding.
- Find eligible OPEN LOST reports across existing users.
- Compare embeddings.
- Save qualifying candidate matches.
- Notify the Lost report owners.

C. When a LOST or FOUND report is updated:
- Regenerate the embedding when relevant description, image or AI attributes change.
- Recalculate affected matches.

D. When an item becomes RETURNED:
- Close or deactivate its active recommendations.
- Do not recommend it as an active item.

Requirements:
- Match only opposite types.
- Exclude the same user.
- Exclude returned items.
- Avoid duplicate matches.
- Keep historical match records where appropriate.
- Support multiple possible matches for one Lost report.
- Support multiple Lost reports matching one Found report.
- Preserve model and embedding-dimension compatibility.
- Use database filtering before cosine calculations.
- Process large candidate sets in batches.
- Avoid unnecessary Gemini API calls.
- Respect API rate limits.

A user must be able to have multiple potential matches without creating duplicate Lost reports.

## Existing reports

Implement a safe backfill process for all existing eligible Lost and Found reports.

Generate embeddings for old reports that do not yet have compatible embeddings.

Do not require users to resubmit old reports.

Make backfill idempotent and batch-based.

# 12. IN-APP NOTIFICATION SYSTEM

Create or extend a persistent MongoDB Notification model.

Suggested fields:

- recipientId.
- senderId, optional.
- type.
- title.
- message.
- relatedItemId.
- relatedClaimId.
- relatedMatchId.
- isRead.
- createdAt.
- readAt.

Implement notification APIs:

GET `/api/notifications`

GET `/api/notifications/unread-count`

PATCH `/api/notifications/:id/read`

PATCH `/api/notifications/read-all`

DELETE `/api/notifications/:id` where authorized.

Build a notification bell in the existing application header.

Requirements:
- Unread count badge.
- Notification dropdown.
- Notification list page or panel.
- Mark as read.
- Mark all as read.
- Clicking a notification opens the relevant item, match or claim.
- Sort newest first.
- Pagination.
- No notification should be visible to another user's account.

## Notification events

Implement notifications for:

1. New potential match discovered.
2. New claim received by finder.
3. Claim accepted for verification.
4. Claim rejected.
5. Private question available.
6. Claim answer submitted.
7. Final claim approved.
8. Final claim rejected.
9. Contact information unlocked.
10. Item marked as returned.
11. Other claims closed because an item was returned.

Prevent duplicate notifications for the same event.

Use a reliable mechanism compatible with the existing application.

If no real-time system exists, use efficient polling with appropriate intervals and refresh when the application regains focus.

Do not add unnecessary WebSocket infrastructure unless there is a strong reason.

# 13. USER ACCOUNT MANAGEMENT AND PRIVACY

Maintain proper account ownership.

A user may:
- Create Lost reports.
- Create Found reports.
- Submit direct claims.
- Review claims on items they reported as found.
- View their own notifications.
- View their own matches.
- View their own reports and claims.

Authorization requirements:
- Users cannot modify other users' reports.
- Users cannot accept claims on items they do not own.
- Users cannot access unrelated claims.
- Users cannot view private finder details before final approval.
- Users cannot view another user's private notifications.
- Users cannot mark another user's item as returned.
- Users cannot claim their own found item.

Contact details:
- Never expose finder email or phone in public search results.
- Never expose finder email or phone in public item detail responses.
- Reveal only after final finder approval.
- Keep the private identifying detail encrypted and inaccessible to claimants.
- Keep claimant information available to the finder only for legitimate claim review.
- Apply privacy consent and data-minimization principles.

# 14. FRONTEND AND UI/UX

IMPORTANT: KEEP THE CURRENT UI/UX DESIGN AS IT IS.

Do not redesign the entire application.

Preserve:
- Existing colours.
- Typography.
- Component styling.
- Spacing.
- Buttons.
- Card design.
- Header and navigation style.
- Responsive behavior.

Only make the changes required by the new workflow.

Navigation should clearly support:
- Dashboard.
- Lost Items.
- Found Items.
- My Matches.
- My Reports.
- My Claims.
- Notifications.
- Profile.

Use clear labels and avoid overcrowding.

Create reusable forms, tabs, notification components and claim status components.

Show helpful user-facing messages rather than backend errors.

Do not display raw AI responses, MongoDB errors, server logs or internal model details.

## Dashboard

Show:
- My Lost reports.
- My Found reports.
- New potential matches.
- Pending claims.
- Unread notifications.
- Recent activity.

Provide quick actions:
- Report Lost Item.
- Report Found Item.
- Browse Found Items.

Use real database-backed statistics.

## Found Items

Display:
- Search and filters.
- All eligible Found reports.
- Personalized recommendations for existing Lost reports.
- Claim This Item action.

## Lost Items

Display:
- Search and filters.
- Existing Lost reports.
- Report details.
- Match recommendations.

## My Matches

Display:
- Matching Found item.
- Related Lost report.
- Similarity score.
- Match summary.
- New match indicator.
- Claim action.

## My Claims

Separate:
- Submitted claims.
- Claims awaiting finder review.
- Accepted for verification.
- Answer submitted.
- Final approved.
- Rejected.
- Returned.

Show a clear progress indicator for each claim.

## Notifications

Display actionable notifications with meaningful messages and navigation.

## Claim review page

The finder should be able to review all claimant evidence in one organized page and accept or reject the claim.

## Claimant page

The claimant should be able to track:
- Under review.
- Preliminary accepted.
- Verification question.
- Answer submitted.
- Final approval.
- Contact available.
- Returned.

# 15. ITEM AND CLAIM STATUS STATE MACHINES

Use consistent, validated state transitions.

Item states may include:
- OPEN.
- CLAIM_PENDING.
- RETURNED.

Claim states should distinguish:
- UNDER_REVIEW.
- PRELIMINARILY_ACCEPTED.
- QUESTION_PENDING.
- ANSWER_SUBMITTED.
- FINAL_APPROVED.
- REJECTED.
- MANUAL_REVIEW.
- RETURNED.
- CANCELLED.

Preserve compatibility with existing statuses and records.

Do not allow arbitrary client-provided status changes.

Validate every state transition in the backend.

Multiple claims may be reviewed concurrently, but final approval and item return must be atomic and mutually exclusive.

# 16. ERROR HANDLING AND RELIABILITY

- AI failures must not corrupt submitted claims.
- Failed notifications must not roll back successful claims.
- Failed image uploads must produce a friendly error.
- Duplicate claims must be prevented.
- Concurrent claim approvals must be handled safely.
- Contact access must always be checked on the backend.
- All APIs must validate input using existing validation practices.
- Avoid leaking internal stack traces or secrets.
- Log diagnostic details only on the backend.

Use transactions or conditional atomic updates where appropriate for final claim approval and item return.

# 17. TESTING

Test the complete following scenario:

### Test A — Direct claim

1. Mathan registers and reports a shoe as FOUND.
2. Mathan adds email, phone, location and private identifying detail.
3. Harish registers or logs in.
4. Harish opens Found Items.
5. Harish searches for the shoe.
6. Harish clicks Claim This Item.
7. Harish submits the claim form and photograph.
8. Gemini compares the submitted evidence with the found item.
9. Claim is saved as UNDER_REVIEW.
10. Mathan receives an in-app notification.
11. Mathan opens the claim.
12. Mathan reviews Harish's information and photograph.
13. Mathan accepts for verification.
14. Harish receives a notification.
15. Harish answers the private question.
16. Mathan reviews the answer.
17. Mathan gives final approval.
18. Authorized contact details become available.
19. Both coordinate handover.
20. Mathan marks the item RETURNED.
21. Harish receives a completion notification.

### Test B — Continuous matching

1. Harish reports a lost charger.
2. Mathan reports a found charger.
3. Manoj reports another found charger.
4. Both Found reports are matched against Harish's existing Lost report.
5. Both appear in Harish's Found Items recommendations.
6. Both appear in My Matches.
7. Harish receives appropriate notifications.
8. Harish can submit a direct claim for either item.

### Additional security tests

- Users cannot claim their own found items.
- Users cannot review other users' claims.
- Users cannot access unrelated notifications.
- Public item APIs never expose contact details.
- Private identifying details never reach claimants.
- Failed claims do not reveal contact information.
- Multiple claims cannot both receive final approval for the same item.
- Returned items disappear from active recommendations.
- Existing reports and historical claims remain accessible as appropriate.

# 18. IMPLEMENTATION STRATEGY

Implement incrementally.

Phase A:
Audit existing models, routes, APIs and frontend.

Phase B:
Implement separate Lost and Found browsing sections and search/filter functionality.

Phase C:
Update Found report contact fields and secure storage.

Phase D:
Implement direct claim submission without requiring a Lost report.

Phase E:
Integrate Gemini Vision and Embedding comparison for claim evidence.

Phase F:
Implement finder review, private question, final approval and contact release.

Phase G:
Improve continuous matching and backfill existing reports.

Phase H:
Implement persistent in-app notifications.

Phase I:
Update dashboard, My Matches, My Claims and navigation while preserving the existing UI design.

Phase J:
Run complete functional, privacy, security and regression tests.

Do not attempt to rewrite the entire project in one operation.

# 19. FINAL DELIVERABLE

After implementation, provide:

1. Audit of the previous workflow.
2. Updated Lost and Found user journeys.
3. New direct claim workflow.
4. Updated database models and migrations.
5. Updated API routes.
6. Gemini comparison implementation.
7. Matching engine improvements.
8. Notification system implementation.
9. Contact privacy and authorization changes.
10. Frontend pages and components modified.
11. Backward compatibility results.
12. Full test results for Test A and Test B.
13. Remaining limitations and known issues.

IMPORTANT FINAL RESTRICTIONS:

- Preserve the current UI/UX visual design.
- Do not remove any existing AI functionality.
- Do not require a Lost report before claiming a Found item.
- Do not automatically approve claims using AI.
- Do not reveal contact information before final finder approval.
- Do not expose private identifying details.
- Do not fabricate notifications or matches.
- Do not break existing users' reports or claims.
- Do not start Phase 7 deployment.
- Stop after this workflow upgrade and wait for my approval.

First inspect the complete repository, create a safe implementation plan and then implement the workflow carefully.