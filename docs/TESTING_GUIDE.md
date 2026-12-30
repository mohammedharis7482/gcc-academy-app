# GCC Football Academy — Phone Testing Guide

For testing the Android test build (APK). About 30 minutes for one full pass.

This build runs in **demo mode**: the academy data is built into the app and saved on the phone.
It needs no internet and no real accounts. Everything you change stays on that phone.

---

## 1. Install

1. Open the download link on the Android phone and download the `.apk` file.
2. Tap the file. If Android asks, allow **Install unknown apps** for your browser or Files app.
3. Open **GCC Football Academy**.

If an older version is installed, uninstall it first.

## 2. Accounts

| Role | Account ID | Password |
| --- | --- | --- |
| Parent (player Ayaan, U13) | `GCC-U13-024` | `demo123` |
| Coach (Sandeep, U13) | `GCC-COACH-001` | `coach123` |
| Admin (academy owner) | `GCC-ADMIN-001` | `admin123` |

To switch role: **Profile / Settings → Logout**, then sign in with another account.

## 3. Good to know

- The app's date is fixed at **Saturday, 11 July 2026**, so every record fits the July story.
- Changes made as one role show up for the other roles **on the same phone** (sign out, sign in
  as the other role). Two phones do not share data in this build.
- To start again from the beginning: **Android Settings → Apps → GCC Football Academy →
  Storage → Clear data**.

---

## 4. Test scripts

Tick each step. If something looks wrong, note it (section 6) and carry on.

### A. Parent (sign in as `GCC-U13-024`)

- [ ] Home shows Ayaan, the next training session, attendance, latest coach feedback and the July payment card
- [ ] Tap the next training card → Training Schedule opens → Back returns to Home
- [ ] **Progress**: Attendance and Performance views both load; tap a skill or feedback to open its detail
- [ ] **Sessions**: tap a Session → it opens → **Mark Completed** → it moves to the Completed filter
- [ ] **Updates**: open an update → it is no longer marked NEW; **Mark all read** clears the badge on the tab
- [ ] **Profile → Payments**: July 2026 shows ₹1,200 pending
- [ ] **Profile → Notification Settings**: switches turn on and off
- [ ] **Logout** → confirm → you are back at Sign In; Android Back does not reopen the account

### B. Coach (sign in as `GCC-COACH-001`)

- [ ] Dashboard shows Coach Sandeep, U13 Development Squad and today's session
- [ ] **Players**: search "Farhan" → open him → his details load
- [ ] **Attendance**: mark a few players Present / Absent / Late → **Save Attendance** → it shows Submitted
- [ ] Dashboard → **Add feedback for…** → pick a player → choose a strength and improvement → write a comment → save
- [ ] **Schedule → Add schedule → Publish Schedule** → the new session appears; **Open session plan** works
- [ ] Dashboard → **Post Update** → title and message → **Publish Update**
- [ ] Dashboard → **Assign Session** → **Assign Session**

### C. Admin (sign in as `GCC-ADMIN-001`)

- [ ] Overview shows 58 members, 6 coaches, 3 squads and the fee collection figures
- [ ] **Enrol Member**: pick U13, enter a name, date of birth as **DD/MM/YYYY** (e.g. 04/02/2014), guardian name and phone → **Enrol Member**
- [ ] **Finance** → search "Ayaan" → open his July fee → **Collect ₹1,200** → it shows Paid
- [ ] Overview → approval queue → **Approve** the Sibling fee concession → Mazin's July fee drops to ₹960
- [ ] **Post Announcement** → audience **Coaches Only** → publish
- [ ] **Finance → Add Expense** and **Add Income** → both appear in Money Out / Money In
- [ ] **Finance → Coach Salaries** → pay one coach → it shows Paid
- [ ] **Settings → Academy Session library** lists the videos; **Reports** loads

### D. Connected flows (one phone)

Do these after C, signing in as the role shown.

- [ ] **Parent**: Home no longer shows a payment pending; **Profile** says *Payments up to date*; Updates shows *July Payment Recorded*
- [ ] **Coach**: **Players** lists the member you enrolled; the Attendance sheet includes them
- [ ] **Coach**: Dashboard → Recent Activity shows the *Coaches Only* announcement
- [ ] **Parent**: Updates shows the coach's update and the assigned Session; Progress shows your feedback if you wrote it for Ayaan

---

## 5. Also check

- [ ] Nothing is cut off or overlapping on your screen size
- [ ] Larger text: **Android Settings → Display → Font size** (largest), then reopen the app
- [ ] Airplane mode: the offline banner appears and screens you already opened still show
- [ ] Android Back works on every screen and never shows a blank page
- [ ] Buttons respond once per tap (no double screens)

## 6. Report a problem

Send one message per problem:

```
Phone: (model) · Android version: (e.g. 14)
Role: Parent / Coach / Admin
Screen: (e.g. Coach → Attendance)
Steps: 1) … 2) … 3) …
Expected: …
What happened: …
Screenshot or screen recording: (attach)
```

## 7. Not in this test build

These are built and tested separately, and arrive in the connected (live) build:

- Real accounts (parents sign in with a phone code; staff with email) and shared data across phones
- Push notifications
- Video playback (this build shows a preview image for Sessions)
- Online fee payment and Malayalam (waiting for academy decisions)
