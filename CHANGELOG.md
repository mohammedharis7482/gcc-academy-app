# Changelog

All notable frontend changes are documented here.

## [Unreleased]

### Phase 0: foundation

- One shared set of academy records: Admin enrolments, edits, transfers, payments, and staff notices now reach the Coach and Player screens they affect.
- Every screen follows the signed-in player or coach; no fixed demo player, squad, or coach remains in a screen.
- Player profile, Payments, the Home payment card, and payment updates are built from the member's academy record.
- Published schedules are the training sessions: coach-scheduled sessions take attendance and have session plans.
- Seed data is consistent: one source per fact, and the demo stories match the derived records.
- Saved data is protected from early taps and temporary storage errors; new records use the demo date; Reset Demo Data restores every module.
- End-to-end browser checks for each cross-role chain in `scripts/e2e/`.
- Backend and production-service integration remain out of scope until Phase 2.

## [1.0.0-rc.2] - 2026-07-16

### Added

- Client-facing project, feature, flow, limitations, credential, and feedback documentation.
- Complete Player/Parent and Coach frontend MVP flows.
- Persistent local authentication, preferences, learning, update, attendance, assessment, and training state.
- Shared loading, empty, error, information, and success-state components.

### Changed

- Centralized the scripted academy timeline, primary training ground, player identity, credentials, and fee facts.
- Corrected weekday/date combinations across schedule, attendance, updates, and assessment records.
- Aligned Learn age suitability with the supported U10, U13, and U15 squads.
- Aligned Ayaan Mohammed’s Coach roster position and identity with the Player experience.
- Replaced demo-only support contact values with the centralized academy contact.
- Standardized the July 2026 fee record ID across Home, Profile, and shared academy data.

### Validated

- Strict TypeScript compilation
- Expo lint rules
- Expo project health checks
- Android Expo bundle and asset resolution

## [1.0.0-rc.1] - 2026-07-15

### Added

- Player Home, Progress, Learn, Updates, Profile, and supporting detail routes.
- Coach Dashboard, Players, Attendance, Assessment/Feedback, Training, and Profile flows.
- Role-protected routing, adaptive tab navigation, shared GCC design system, accessibility labels, and responsive Android layouts.
