# Phase 1 Decisions

Phase 1 deliverables 1.4–1.9. These are the academy's decisions to make before the backend is
built (Phase 2). Each has a recommendation; the academy can accept it or choose otherwise.
Status: **awaiting client answers**.

Related: `docs/DATA_MODEL.md`, `docs/PERMISSIONS.md`, `docs/API_CONTRACT.md`.

---

## Decisions

| # | Question | Recommendation | Why |
| --- | --- | --- | --- |
| D1 | How do parents sign in? | **Phone number + one-time SMS code** | Nothing to remember or reset; parents already give the academy their phone number |
| D2 | How do coaches and office staff sign in? | **Email + password**, created by the Admin | Staff accounts are few and controlled by the office |
| D3 | Can one parent account see several children? | **Yes**, with a child switcher | Siblings exist (Mazin's sibling concession); one login per family |
| D4 | When is a monthly fee due, and when is it overdue? | **Billed on the 1st, due on the 15th, overdue from the 16th.** A member who joins after the 15th gets 7 days for their first fee | Matches today's demo (due 15 July); a new member is never overdue on the day they join |
| D5 | Do quarterly and annual plans bill differently? | **Bill monthly for everyone in v1**; plan name is a label | Keeps finance simple; prepaid plans can come later |
| D6 | Are part payments allowed? | **No in v1**: a fee is paid in full | Matches today's Record Payment flow |
| D7 | Can coaches see a player's guardian phone? | **Emergency phone only, during their own squad's sessions** | Safety at training without exposing family data |
| D8 | Can parents see every skill rating? | **Yes, published ratings and comments**, as the app shows today | Transparency is part of the product |
| D9 | Who can upload Academy Session videos? | **Admin only**; coaches assign them | One place controls what parents see |
| D10 | Video size and hosting | **Up to 10 minutes / 200 MB each on Supabase Storage**; move to a streaming service past ~50 videos | Lowest cost to start |
| D11 | Which events send a push notification? | New schedule or cancellation, fee due (3 days before) and overdue, new feedback, new assigned video, academy announcement | Matches the five existing notification settings |
| D12 | Is Malayalam needed at launch? | **After launch (v2.1)**; English first | Avoids delaying the release; screens are ready for translation |
| D13 | Online fee payment at launch? | **Not at launch**; record cash / UPI / bank transfer as today, add Razorpay later | Removes KYC and gateway setup from the critical path |
| D14 | How long is data kept after a player leaves? | **3 years for fees and payments, 1 year for training data; then deleted** | Keeps financial history while limiting children's data |
| D15 | Player photos | **Only with written photo consent**; otherwise initials | Child safeguarding |

---

## Privacy and safeguarding (1.8)

The academy needs to supply or approve:

| Item | Status |
| --- | --- |
| Privacy policy text | Needed. The app has a placeholder only |
| Terms and conditions text | Needed. Placeholder only |
| Parent consent wording at first sign-in (data use, photos) | Needed |
| Named person responsible for children's data | Needed |
| Data deletion request process (both app stores require in-app deletion) | Recommended: a "Request account deletion" button that emails the office; the office deletes within 30 days |
| Who in the office can see guardian contacts and fees | Owner and admin roles only (see `PERMISSIONS.md`) |

---

## Accounts the academy must open (1.9)

| Account | Cost | Needed by | Note |
| --- | --- | --- | --- |
| Supabase organisation | Free to build, about $25/month in production | Phase 2 | Owned by the academy, developer invited |
| Google Play Console | $25 once | Phase 5 (push setup), Phase 8 (release) | Academy as the developer of record |
| Apple Developer Program | $99/year | Phase 5, Phase 8 | Organisation enrolment needs a D-U-N-S number; start early |
| SMS provider with India DLT registration | Per-SMS; DLT takes 1–3 weeks | Phase 3 (if D1 = phone codes) | Sender ID and message template must be registered |
| Expo account (EAS) | Free tier is enough | Now | Already linked to the project |
| Razorpay | 2% per transaction | Phase 6 (if D13 changes) | Business KYC |

---

## Sign-off

| Item | Approved by | Date |
| --- | --- | --- |
| Data model (`DATA_MODEL.md`) | | |
| Permissions (`PERMISSIONS.md`) | | |
| API contract (`API_CONTRACT.md`) | | |
| Decisions D1–D15 | | |
| Privacy and safeguarding owners | | |
| Accounts opened | | |

Phase 2 (backend foundation) starts when this table is complete.
