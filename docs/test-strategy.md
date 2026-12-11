# EventHub: Test Strategy for Booking Management

**Input**: `docs/test-scenarios.md`, which holds 94 scenarios: TC-001–016, TC-100–116, TC-200–212, TC-300–317, TC-400–416 and TC-500–512.
**Consumed by**: `/generate-tests`
**Sources scanned**: `backend/src/services/bookingService.js`, `backend/src/controllers/bookingController.js`, `backend/src/routes/bookingRoutes.js`, `backend/src/validators/bookingValidator.js`, `backend/src/repositories/bookingRepository.js`, `backend/src/services/eventService.js` (`withPersonalSeats`), `backend/src/middleware/authMiddleware.js`, `backend/src/middleware/errorHandler.js`, `frontend/app/events/[id]/page.tsx`, `frontend/app/bookings/page.tsx`, `frontend/app/bookings/[id]/page.tsx`, `frontend/app/admin/bookings/page.tsx`, `frontend/components/bookings/BookingCard.jsx`, `frontend/lib/hooks/useBookings.ts`, `frontend/lib/api/client.js`, `frontend/lib/api/bookingsApi.js`, `playwright.config.ts`, and the `eventhub-domain` skill.

> No `playwright-best-practices` skill exists in this repo. The E2E standards here come from `CLAUDE.md`: role- and text-based locators, pattern assertions against live data, and `expect.poll` for values that settle over time.

---

## 1. Constraints that shape this strategy

| # | Constraint | Consequence |
|---|---|---|
| C1 | `playwright.config.ts` sets `baseURL` to the hosted site `https://eventhub.rahulshettyacademy.com`. We don't control that backend or its database. | API and E2E tests run against a shared live environment, so they must create and clean up their own data. |
| C2 | The documented test accounts (`rahulshetty1@gmail.com` / `@yahoo.com`) are public and used by other people at the same time. | Any test that relies on booking counts (FIFO pruning, clear all, list contents) must **register a fresh user** through `POST /api/auth/register`. The shared accounts are only safe for read-only smoke tests. |
| C3 | No unit or component test runner is installed. There is no Jest, Vitest, Testing Library, Supertest or `@playwright/experimental-ct-*`. | The Unit layer needs Vitest added to `backend/` and `frontend/`. The Component layer is implemented as **network-mocked browser tests**: the real page with `page.route()` stubbing `/api/**`. See §5, decision D1. |
| C4 | Pure logic is not exported. `randomRef()` and `generateUniqueRef()` are private to the `bookingService.js` module. The refund decision (`quantity === 1`), form `validate()` and `fmt_price` are written inline inside React components. | Unit tests must either go through `bookingService` with mocked repositories (works today) or wait for small extractions (§7). Until then, the Component layer covers the frontend logic. |
| C5 | Unit tests run against **local** source, while API and E2E run against the **deployed** site. | If the deployed version differs from the local code, the layers will disagree. API tests are the source of truth for deployed behaviour, and unit tests guard the code we can change. |
| C6 | `tests/` is empty on disk. The 19 tracked spec files show as deleted in `git status`. | There is no existing EventHub coverage. §8 reviews the deleted specs at `HEAD`. |

---

## 2. Distribution

Each scenario is counted once, at its **primary** layer: the lowest layer that tests it adequately. Defense-in-depth coverage at other layers is listed in §4 and is not counted twice.

| Layer | Scenarios (primary) | Estimated test cases | Focus | Tooling | Est. runtime |
|---|---|---|---|---|---|
| **Unit** | 22 | ~70, because validators and the reference prefix are table-driven | Validator chain, reference generation and collision fallback, FIFO victim selection, price calculation, refund and pluralisation rules, client and server validation mismatches | Vitest, with `vi.mock` on repositories and `config/database` | < 5 s |
| **API** | 34 | ~50 | HTTP contract, status codes and error messages, per-user seats, FIFO against a real database, cascades, authorisation and isolation, concurrency | Playwright `request` fixture, in a `api` project with no browser | ~1.5–2 min |
| **Component** (network-mocked) | 24 | ~30 | Loading, empty and error states, the refund spinner (using `page.clock`), stepper limits, form validation with no POST sent, dialogs, formatting, colours, XSS rendering | Playwright with `page.route` stubs on the real pages | ~2 min |
| **E2E** (full stack) | 14 | **7 journey specs** | Critical multi-page flows against the real backend | Playwright with the `chromium` project | ~3–4 min with 2 workers |
| **Total** | **94** | ~157 | | | ~8 min total; the PR gate is about 4 min |

**Shape.** Counted by test cases, this is a pyramid: about 70 unit, 50 API, 30 component and 7 E2E specs. Counted by scenarios, the API layer is widest. That is deliberate. Most booking rules live in `bookingService` next to Prisma I/O, and the deployed backend is the only environment we can verify. As the extractions in §7 land, scenarios move from API down to Unit.

---

## 3. Shared test infrastructure for `/generate-tests`

| Item | Spec |
|---|---|
| `tests/fixtures/users.ts` | A `freshUser` fixture registers `eh_<workerIndex>_<timestamp>@test.dev` with password `Test@12345` through `POST /api/auth/register` and returns `{ token, user }`. Two fixtures, `userA` and `userB`, serve the isolation tests. |
| `tests/fixtures/api.ts` | An `api` fixture is an `APIRequestContext` with `Authorization: Bearer <token>`. It provides helpers `createBooking(overrides)`, `createEvent(overrides)`, `clearBookings()` and `staticEventByTitle(title)`. |
| `tests/fixtures/authedPage.ts` | An `authedPage` fixture sets `localStorage.eventhub_token` before the app loads, using `page.addInitScript`. This avoids the UI login, because the key comes from `lib/api/client.js`. |
| Cleanup | In `afterEach`: call `DELETE /api/bookings` and delete every event the test created. There is no delete-user endpoint, so fresh users stay in the sandbox. Keep the event and booking counts per user small. |
| Mock helpers | `tests/component/mocks.ts` provides builders `mockBooking({quantity, status, event})`, `mockEvent({availableSeats, totalSeats, price})` and `routeJson(page, glob, body, status)`. |
| Clock | For the refund spinner, call `page.clock.install()` and then `page.clock.fastForward(4000)` instead of waiting in real time. |
| Tags | Tag each test with its layer (`@unit`, `@api`, `@component` or `@e2e`), its priority (`@p0` to `@p3`), and `@known-defect` where it applies. |
| Projects | Add an `api` project with `testMatch: /api\/.*\.spec\.ts/` and no browser. The `chromium` project runs `component/` and `e2e/`. |
| Layout | `tests/api/bookings/*.spec.ts`, `tests/component/bookings/*.spec.ts`, `tests/e2e/bookings/*.spec.ts`, `backend/tests/unit/*.test.js`, `frontend/tests/unit/*.test.ts` |

**Known defects.** Each of these assertions follows the **documented rule** and is wrapped in `test.fail()` with a comment pointing to the discrepancy. The suite stays green, and the test flips to an unexpected pass once the defect is fixed. TC-508 is the exception: it uses `test.fixme()` because no product decision has been made yet.

---

## 4. Layer assignments

Key: **Primary** is where the scenario is fully specified and counted. **Also** lists the extra layers that cover it for defense-in-depth.

### 4.1 Unit (22)

| ID | Scenario | Target under test | Also |
|---|---|---|---|
| TC-007 | Single ticket is refund-eligible | Refund decision `quantity === 1` in `RefundEligibility` (`frontend/app/bookings/[id]/page.tsx`). Extract it (§7). | Component TC-503, E2E J1 |
| TC-008 | Group booking is not refund-eligible | Same decision function and its message text | E2E J2 |
| TC-100 | Reference prefix comes from the title's first letter | `bookingService.createBooking` with a mocked `eventRepository.findById` returning each of the 9 static titles, asserting `/^[TBIDHACMP]-[A-Z0-9]{6}$/`. After §7, test `randomRef` directly. | API, E2E J1 |
| TC-101 | Lowercase title gives an uppercase prefix | `randomRef('zumba night')` gives `Z-…` | |
| TC-102 | References are unique, including the collision fallback | `generateUniqueRef`: mock `findByRef` to return an existing booking 10 times, then assert the fallback format `/^X-[0-9A-Z]{1,8}$/` | API (9 distinct references) |
| TC-109 | FIFO prefers a booking on a different event | `createBooking` with `countUserBookings` mocked to 9: assert `findOldestUserBookingExcludingEvent` is called first and `delete` receives *its* ID | API |
| TC-110 | Same-event FIFO fallback burns a seat | Excluding-event lookup returns `null` and the oldest booking is on the same event: assert `eventRepository.decrementSeats(eventId, qty)` is called | API |
| TC-111 | `totalPrice = price × quantity` | `createBooking` with a mocked event price (including a `Decimal` string such as `"1499.00"`) and quantities 1, 5 and 10 | API (TC-003) |
| TC-116 | Customer email is normalised | Run `validateCreateBooking` against a mock request and assert `req.body.customerEmail === 'johndoe@gmail.com'` | |
| TC-301 | Invalid quantity values | `validateCreateBooking` fed 0, 11, -1, 2.5, "abc" and null | API (one representative case in TC-300) |
| TC-302 | Invalid customer name | Same validator chain: "", "   " and "A" | |
| TC-303 | Invalid customer email | Same validator chain | |
| TC-304 | Invalid customer phone | Same validator chain: length rule and regex rule | |
| TC-308 | **Known defect**: FIFO pruning runs before validation | Count of 9 with `eventRepository.findById` returning null: assert `bookingRepository.delete` is **not** called. This fails today, so wrap it in `test.fail()`. The unit test gives a deterministic reproduction. | API |
| TC-313 | Invalid `eventId` values | Validator chain: 0, -5, "abc" and 1.5 | |
| TC-400 | Quantity limits of 1 and 10 | Validator chain: 1 and 10 pass | API (one booking with quantity 10) |
| TC-405 | Booking count at 8, 9 and 10 | `createBooking` with counts 8, 9 and 10: `delete` is called only when the count is 9 or more | API (TC-108) |
| TC-406 | Name and phone boundary lengths | Validator chain: "Al" and " A ", "9876543210" and "987654321" | |
| TC-407 | **Known defect**: phone checked by characters, not digits | Backend: `"(12) 3-4 5"` passes the validator (`test.fail()` against the documented rule). Frontend: the extracted `validate()` rejects it. | API |
| TC-408 | Name validation differs between client and server | Frontend `validate()` accepts " A" while the backend trims it and rejects it | Component |
| TC-409 | Title starting with a digit or symbol | `randomRef('2026 Expo')` gives `2-…`. `randomRef('#Hackathon')` gives `#-…`. `randomRef('')` gives `E-…` (discovered fallback). | API (URL-encoded `#` lookup) |
| TC-414 | Refund pluralisation | Message builder for quantities 2 and 10 | Component |

### 4.2 API (34)

Every test here uses fresh users and the endpoints in `backend/src/routes/bookingRoutes.js`.

| ID | Scenario | Endpoint or function | Also |
|---|---|---|---|
| TC-003 | Create a booking | `POST /api/bookings` returns 201 with `message: "Booking confirmed!"` (`bookingController.createBooking`) | |
| TC-012 | Clear all bookings | `DELETE /api/bookings` returns `"N booking(s) cleared"` (`clearAllBookings`) | E2E J4 |
| TC-013 | Look up by reference | `GET /api/bookings/ref/:ref` (`getBookingByRef`) | |
| TC-103 | Booking lowers seats for that user | `GET /api/events/:id` after booking; `withPersonalSeats` in `eventService` | |
| TC-104 | Cancelling gives seats back | `DELETE /api/bookings/:id`, then `GET /api/events/:id` | E2E J3 |
| TC-105 | Clear all gives back seats on every event | `DELETE /api/bookings` and two events | |
| TC-106 | Same user books the same event twice | Two `POST` calls; distinct references; seats drop by the sum | |
| TC-107 | Seats are tracked per user | User A books, User B reads `GET /api/events/:id` | |
| TC-108 | FIFO limit of 9 bookings | 10 `POST` calls, then `GET /api/bookings` (total 9, oldest gone) and `GET /:oldestId` (404) | Unit TC-405 |
| TC-112 | Server ignores client-sent price, status and reference | `POST` with `totalPrice`, `status` and `bookingRef` in the body | |
| TC-113 | Status is always confirmed | `GET /api/bookings?status=cancelled` returns total 0 | |
| TC-114 | Deleting an event deletes its bookings | `DELETE /api/events/:id`, then the bookings endpoints | |
| TC-115 | Event FIFO deletes that event's bookings | 7 × `POST /api/events` (nightly only, because it is slow) | |
| TC-201 | Another user's booking by ID | `GET /api/bookings/:id` returns 403 (`getBookingById`) | E2E J5 |
| TC-202 | Another user's booking by reference | `GET /api/bookings/ref/:ref` returns 403 | |
| TC-203 | **Discrepancy**: cancelling another user's booking | `DELETE /api/bookings/:id` currently returns 404, because `findById` filters by `userId`. Assert `[403, 404]` **and** that User A's booking still exists. Log the 403 rule separately with `test.fail()`. | |
| TC-204 | Clear all only removes the caller's bookings | `DELETE /api/bookings` as User B | |
| TC-205 | List only includes the caller's bookings | `GET /api/bookings` and `?eventId=` | |
| TC-206 | Cannot book another user's dynamic event | `POST` returns 404 (the `eventRepository.findById` ownership filter) | |
| TC-207 | Endpoints require a token | All six routes without a token return 401 `"Unauthorized"` (`authMiddleware`) | |
| TC-208 | Bad tokens are rejected | Garbage, wrong secret and expired JWTs return 401 `"Invalid or expired token"`. A `Basic` scheme returns 401 `"Unauthorized"`. | |
| TC-210 | Server ignores a `userId` in the body | `POST` with someone else's `userId` | |
| TC-212 | ID enumeration leaks nothing | `GET /api/bookings/{1..50}`: assert only 200 (own bookings), 403 or 404, and no booking fields in error bodies | |
| TC-300 | Missing fields return 400 with all five details | `POST {}`. This one representative check confirms the validator is wired to the route. | Unit 301–304 |
| TC-306 | Not enough seats | `POST` returns 400 `/Only \d+ seat\(s\) available, but \d+ requested/` | |
| TC-307 | Event does not exist | `POST` returns 404 | |
| TC-309 | Cancel twice, or cancel a missing ID | `DELETE` returns 404 | |
| TC-310 | Missing ID or reference | `GET` returns 404 with the exact messages | |
| TC-312 | Non-numeric ID | `GET /api/bookings/abc` and `DELETE /api/bookings/abc`. Assert a 4xx status. If it returns 500, mark it `@known-defect`. | |
| TC-403 | Booking exactly the remaining seats sells out the event | Book every seat, then `POST` with quantity 1 returns 400 `"Only 0 seat(s)…"` | E2E J3 |
| TC-410 | Two bookings at once for the last seats | `Promise.all` of two `POST` calls with quantity 2 on 2 remaining seats. **Nightly only**, repeated 5 times; any double success is a defect. | |
| TC-412 | Free event | Event price 0 gives `totalPrice` 0 | |
| TC-413 | Pagination limits | `?limit=0`, `?limit=5&page=2`, `?page=99`, `?page=0`, `?limit=-1` | |
| TC-416 | Clear all with no bookings | `DELETE /api/bookings` returns `"0 booking(s) cleared"` | Component |

### 4.3 Component, network-mocked (24)

Each test opens the real page with `/api/**` stubbed, so it runs the same regardless of live data.

| ID | Scenario | Component or page | Mock |
|---|---|---|---|
| TC-005 | Booking card shows every field | `BookingCard.jsx` on `/bookings` | 3 bookings with mixed quantities, to check the "ticket"/"tickets" plural |
| TC-211 | XSS payload is shown as text | `BookingCard`, `/bookings/[id]` and the admin modal | `customerName: "<img src=x onerror=alert(1)>"`; assert no dialog opens |
| TC-305 | Form validation sends no POST | `BookingForm` in `events/[id]/page.tsx` | `page.route` counts POST requests to `/api/bookings` and asserts 0 |
| TC-311 | Deleted booking shows "Booking not found" | `bookings/[id]/page.tsx` | `GET /api/bookings/:id` returns 404 |
| TC-314 | Cancel fails | Detail-page `handleCancel` `onError` | `DELETE` returns 500 `{error:"Boom"}` |
| TC-315 | Create fails | `BookingForm` `onError` toast | `POST` returns 400 |
| TC-316 | Dismissing clear-all keeps everything | `bookings/page.tsx` `handleClearAll` | `page.on('dialog', d => d.dismiss())`; assert no DELETE is sent |
| TC-317 | Closing the cancel dialog keeps the booking | `ConfirmDialog` in `BookingCard` | Assert no DELETE is sent |
| TC-401 | Stepper limits of 1 and 10 | `BookingForm` `maxQty = min(10, availableSeats)` | Event with 500 seats |
| TC-402 | Stepper capped by available seats | Same | Event with `availableSeats: 3` |
| TC-411 | Large totals are formatted | `fmt_price`, which is copied in 4 files | Booking with `totalPrice: 24990`, shown as `"$24,990"` |
| TC-415 | Refund state resets on reload | `RefundEligibility` | |
| TC-500 | Empty state | `bookings/page.tsx` | `data: []` |
| TC-501 | Loading skeletons | `BookingCardSkeleton` × 5 | Delayed route |
| TC-502 | Error state and retry | `EmptyState` with a **Retry** button | 500 on the first call, then 200 |
| TC-503 | Refund spinner takes 4 seconds | `RefundEligibility` | `page.clock`: hidden at 3.9 s, visible at 4 s |
| TC-505 | Price summary updates live | `BookingForm` summary | Event price 999 |
| TC-506 | Seat-availability colours | `MetaItem` "Available" | Seats at 500, 10 and 0 |
| TC-507 | Cancel buttons only for confirmed bookings | `BookingCard`, the detail page and the admin row | A mock with `status: "cancelled"` |
| TC-508 | Bookings-page sandbox banner | `bookings/page.tsx` | **`test.fixme()`**: the banner is missing from the code and the expected behaviour needs a product decision |
| TC-509 | Events-page banner text | `events/page.tsx` (shown when `events.length > 5`) | 6 mocked events, plus a negative case with 5 events |
| TC-510 | Page size | `useBookings({limit: 10})` | Assert the request has `limit=10`, and 9 cards are shown |
| TC-511 | Admin status filter | `admin/bookings/page.tsx` | Assert `status=cancelled` is in the query and the empty state shows |
| TC-512 | Detail page without an event | `bookings/[id]/page.tsx` | `event: null`; the `h1` shows "Event Booking" |

### 4.4 E2E, full stack (14 scenarios in 7 journeys)

| Journey | Spec | Scenarios (primary) | Also checks | Gate |
|---|---|---|---|---|
| **J1** Book one ticket, view it, cancel it | `e2e/bookings/single-ticket-lifecycle.spec.ts` | TC-001, TC-004, TC-006, TC-009, TC-504 | Reference prefix for "Tech Conference…" is `T-` (TC-100), card visible (TC-005), refund eligible (TC-007) | **PR, P0** |
| **J2** Book several tickets and cancel from the list | `e2e/bookings/group-booking.spec.ts` | TC-002, TC-010 | Refund not eligible (TC-008), the UI total matches `price × 3` | PR |
| **J3** Seats on your own event | `e2e/bookings/dynamic-event-seats.spec.ts` | TC-014, TC-404 | Create a 5-seat event, book all 5, see SOLD OUT (TC-403), cancel, see "5 / 5 seats" (TC-104) | **PR, P0** |
| **J4** Clear all | `e2e/bookings/clear-all.spec.ts` | TC-011 | Empty state after clearing | PR |
| **J5** Cross-user access is denied | `e2e/bookings/cross-user-access.spec.ts` | TC-200 | | **PR, P0** |
| **J6** Expired session | `e2e/bookings/session-expiry.spec.ts` | TC-209 | | Nightly |
| **J7** Admin bookings | `e2e/bookings/admin-bookings.spec.ts` | TC-015, TC-016 | | Nightly |

---

## 5. Rationale for contested assignments

| # | Decision | Rationale |
|---|---|---|
| D1 | The **Component** layer uses network-mocked Playwright, not Playwright CT or React Testing Library. | The pages depend on `useParams`, `useRouter`, `next/link` and the React Query provider. Mounting them alone needs a Next.js-aware harness, and none is installed (C3). Stubbing `/api/**` on the real page isolates the UI from the backend, which is what the Component layer is for, with no new dependencies. Revisit once the frontend has Vitest and Testing Library. |
| D2 | TC-200 (cross-user access) is E2E as well as API (TC-201). | The API returns 403, but the **"Access Denied" screen** depends on a chain in the frontend: `client.js` copies `error.response.status` onto `err.status`, and `bookings/[id]/page.tsx` checks `is403`. A regression anywhere in that chain would show "Booking not found" instead and leak the existence of the ID. It is a P0 security rule, so both layers cover it. |
| D3 | TC-100 (reference prefix) is primarily Unit, with API and E2E as well. | The rule is a pure string transform in `randomRef`, so Unit covers all 9 titles and the edge cases (TC-101, TC-409) cheaply. It is also called "the key business rule to validate", so one API loop over static events and one E2E assertion in J1 protect the deployed behaviour. |
| D4 | The FIFO rules (TC-108, 109, 110, 405) are split between Unit and API, with no E2E. | Choosing which booking to delete is branching logic that Unit can test deterministically with mocks. The real ordering by `createdAt` and the real deletes need a database, so TC-108 is also API. A UI walkthrough of 10 bookings adds about 60 seconds and no extra confidence. |
| D5 | TC-308 (FIFO pruning before validation) is Unit and API, wrapped in `test.fail()`. | Unit gives a deterministic, millisecond reproduction of the order-of-operations defect in `bookingService.createBooking`. API confirms whether the deployed site has the same problem. `test.fail()` keeps CI green until the defect is fixed. |
| D6 | TC-007/008 (refund) are Unit, with timing at Component (TC-503). | The refund rule is a pure `quantity === 1` check. The 4-second delay is a separate UI concern, tested with `page.clock` so the suite doesn't wait 4 real seconds. Until the rule is extracted (§7), Component tests with mocked `quantity` 1 and 3 are the interim primary, and E2E J1/J2 touch it once. |
| D7 | TC-305 (form validation) is Component, not E2E. | It checks client-side `validate()` and that **no request is sent**. No backend is needed, so a stubbed route that counts POSTs proves it. The scenario doc suggested E2E here; this pushes it down. |
| D8 | Validation scenarios TC-301–304, 313, 406 are Unit, with one API wiring check (TC-300). | Testing every invalid value over HTTP against a shared host is slow and adds no value beyond the validator. One API test proves `validateCreateBooking` is mounted on `POST /` and returns the `{error, details[]}` shape from `handleValidationErrors`. |
| D9 | TC-203 asserts `[403, 404]` and that the booking survives. | The documented rule says 403, but the code returns 404 because `bookingRepository.findById(id, userId)` filters by owner before the 403 branch runs. The important security property is that **the booking is not deleted**, and that is asserted strictly. The status-code disagreement is tracked separately with `test.fail()`. |
| D10 | TC-110 and TC-410 are nightly only. | TC-110 permanently lowers `availableSeats` in the database, so it must run on a throwaway event that is deleted afterwards. TC-410 is a race test whose result isn't deterministic, so run it 5 times nightly and report any double booking. Neither belongs in a PR gate. |
| D11 | TC-509 (events banner) is Component and not tested against live data. | Live data decides whether `events.length > 5`. Mocking 5 and 6 events tests both sides of the threshold every time. |
| D12 | TC-504 (cache invalidation) is E2E. | It checks that `useCreateBooking.onSuccess` invalidates the `['bookings']` cache, so `/bookings` shows the new booking after navigating there without a reload. That only shows up across two pages backed by a real API. |
| D13 | `frontend/lib/api/bookings.ts` is **not tested**. | It is dead code: its `cancel` sends `PATCH /bookings/:id/cancel`, a route that doesn't exist. The hooks import `lib/api/bookingsApi.js` instead. Flag it for removal and don't let `/generate-tests` copy endpoints from it. |

---

## 6. CI execution plan

| Stage | Trigger | Runs | Target time |
|---|---|---|---|
| Unit | Every push | `backend` and `frontend` Vitest (new jobs in `.github/workflows/playwright.yml`) | < 30 s |
| PR gate | Pull requests to `main` | `npx playwright test --project=api --grep "@p0\|@p1"`, then `--project=chromium --grep "@component\|@e2e.*@p0"` (J1, J3, J5) | ~4 min |
| Nightly | Schedule | Everything, including TC-110, TC-115, TC-410, J6 and J7 | ~8 min |

The hosted site can be slow, so keep `retries: 2` on CI. Never retry inside TC-410.

---

## 7. Refactors that move tests down a layer

| Extract | From | Into | Moves |
|---|---|---|---|
| `randomRef`, `generateUniqueRef` (export them) | `backend/src/services/bookingService.js` | the same file's `module.exports`, or `backend/src/utils/bookingRef.js` | TC-100, 101, 102, 409 become plain unit tests that need no mocks |
| `selectFifoVictim(count, oldestOther, oldestAny, eventId)` | `bookingService.createBooking` | `backend/src/utils/fifo.js` | TC-109, 110, 405, and makes the TC-308 fix obvious |
| `refundDecision(quantity)` returning `{eligible, message}` | `frontend/app/bookings/[id]/page.tsx` | `frontend/lib/refund.ts` | TC-007, 008, 414 |
| `validateBookingForm(form, maxQty)` | `BookingForm` in `frontend/app/events/[id]/page.tsx` | `frontend/lib/validation.ts` | TC-305 logic, TC-407, TC-408 |
| `fmtPrice`, `fmtDate` | Copied in 4 files | `frontend/lib/format.ts` | TC-411, TC-505 maths |

---

## 8. Anti-patterns in existing tests

`tests/` is empty on disk (C6). This review covers the 19 spec files tracked at `HEAD`. **None of them test EventHub.** They target playwright.dev and Flipkart, so there is no booking coverage to reuse or migrate.

| Anti-pattern | Where (at `HEAD`) | Guidance for `/generate-tests` |
|---|---|---|
| Duplicate tests | `example.spec.ts`: 3 identical "Get started → Installation" tests under different names | One test per behaviour; use the TC ID in the title |
| Assertion that can never pass | `example.spec.ts`, "Modified this sutie…", expects the heading `'angayar'` | Assertions must trace back to a scenario's Expected Results |
| Fixed sleep | 1 × `waitForTimeout(5000)` | Use web-first `expect` or `expect.poll`. For the refund delay, use `page.clock` (D6). |
| CSS or `href` locators | 9 × `locator('a[href*="/p/"]')` and category `href^=` selectors | `getByRole`, `getByText` and `getByTestId`. EventHub provides `booking-card`, `book-now-btn`, `check-refund-btn`, `refund-spinner`, `refund-result`, `cancel-booking-btn` and `booking-id`. |
| Index locators | `.nth(1)` | Filter by text, for example `getByTestId('booking-card').filter({ hasText: ref })` |
| Input validation tested in E2E | `flipkart-search/invalid-input.spec.ts` | Acceptable for a third-party site with no API. For EventHub, validation goes to Unit and API (D8). |
| Every test is E2E (ice-cream cone) | The whole suite | This strategy has about 70 unit tests, 50 API, 30 component and 7 E2E specs |
| Login popup handled by swallowing a timeout | Flipkart specs `closeButton.waitFor(...).then(() => true, () => false)` | Not applicable here: authenticate through `addInitScript` with the token, never the UI |

### Layer changes from the scenario document's suggestions

The scenario doc suggested E2E for these, and this strategy moves them down:

| Moved to | Scenarios |
|---|---|
| Component | TC-005, 305, 311, 316, 317, 402, 411, 415, 503, 508, 509, 510, 511 |
| Unit | TC-007, 008, 100 (primary) |
| API | TC-403 (primary) |

Scenarios TC-200, 209 and 504 stay E2E (D2, D12).
