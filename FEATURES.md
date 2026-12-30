# Feature Inventory

This document describes the GCC Football Academy frontend MVP prepared for client review.

## Shared application foundation

- Push notifications in connected builds: training changes, coach feedback, assigned Sessions, announcements and fee reminders, each switchable in Notification Settings
- Uploaded Academy Sessions play in the app; others show a preview

- One sign-in for Player/Parent, Coach, and Admin; every screen follows the signed-in account
- Protected Expo Router route groups
- Persistent mock session restoration and logout
- Adaptive five-item bottom navigation for each role
- Shared GCC colors, typography, cards, spacing, icons, and motion
- Reusable loading, empty, error, information, and success states
- Offline awareness while retaining locally stored content
- One shared set of academy records: an Admin change reaches the Coach and Player screens it affects
- Persistent Sessions progress, Updates read state, notification settings, attendance, assessments, training plans, and Admin records
- Safe dynamic-route not-found states

## Player/Parent

### Home

- Player identity and notification access
- Next training summary and schedule link
- Progress, attendance, and coach feedback snapshots
- Assigned Session state linked to Session progress
- Fee reminder and latest academy update

### Progress

- Overall development and attendance summaries
- Coach skill ratings, radar view, and monthly trend
- Feedback timeline, achievements, and current goal
- Attendance, assessment, and feedback detail pages
- Goal-to-Sessions connection

### Sessions

- Continue Watching and goal-based academy recommendations
- Category filtering and local Session search
- Session detail with objectives, practice points, coach note, and related Sessions
- Simulated media progress and persistent completion state

### Updates

- Important-update summary, filtering, and read/unread state
- Persistent unread badge and Mark All Read
- Contextual links to training, progress, Sessions, and fees

### Profile

- Digital player identity, academy assignment, membership, and guardian summary
- Fee status and payment history from the academy's records, updated when the academy records a payment
- Notification settings and language status
- Support, academy information, privacy, and terms pages
- Protected logout flow

## Coach

### Dashboard

- Today’s operational summary, pending tasks, recent activity, and quick actions
- Shared status updates from attendance, feedback, assessments, and training plans

### Players

- Typed U10, U13, and U15 rosters with 20 players per squad
- Search, category/status filters, and sorting
- Player detail with attendance, skills, assessment, goal, feedback, and assigned Sessions

### Attendance

- Session selection and 20-player roster workflow
- Present, absent, late, and not-marked states
- Mark All Present, notes, filtering, summaries, save confirmation, and history
- Persistent submitted records connected to Player attendance views

### Assessment and feedback

- Quick Feedback and Full Assessment modes
- Player selection, skill ratings, strengths, improvement areas, comments, goals, and Session recommendations
- Persistent publishing and feedback history
- Connected Player Home, Progress, Sessions, and Updates results

### Schedule and training

- Publish, edit, cancel, and notify squad training sessions; players see them in their schedule and Updates
- Every scheduled session can take attendance and has a session plan: drills, focus areas, objectives, Academy Sessions, and notes
- Persistent completion state linked to the Coach dashboard and Player experience

### Communication

- Post updates to the coach's own squad, all their squads, or all players
- Assign Academy Sessions to one player, several players, or the squad
- Academy notices addressed to coaching staff appear in Recent Activity

## Admin

- Overview of members, coaches, squads, attendance, approvals, fee collection, and recent activity
- Members: enrol, search, filter, view, and edit member and guardian details; enrolled members join the Coach roster
- Coaches: add coaching staff, view workload and assignments
- Squads: head coach, batch, ground, fee, and status; live rosters
- Finance: fee collection by period, record payments, Money In, Money Out, other income, expenses, and coach salaries
- Approvals: enrolments, squad transfers, fee concessions, and coach leave
- Reports: money summary, spending by category, collection, capacity, and squad performance
- Announcements to all players, selected squads, or coaching staff
- Academy Session library: upload videos for coaches to assign (connected builds)

## Deliberately excluded from this frontend MVP

- Backend APIs and multi-device synchronization
- Real payment processing
- Coach–parent chat
- Report exports
- QR, GPS, or biometric attendance
- Full Malayalam localization

