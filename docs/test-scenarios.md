# EventHub — Test Scenarios: Booking Management

**Scope**: Creating bookings, listing and viewing them, checking refund eligibility, cancelling one booking, clearing all bookings, the admin bookings view, FIFO pruning, per-user seat availability, and isolation between users.

**Sources**: `eventhub-domain` skill (`SKLL.md`, `business-rules.md`, `user-flows.md`, `api-reference.md`, `ui-selectors.md`), `backend/src/services/bookingService.js`, `backend/src/validators/bookingValidator.js`, `backend/src/repositories/bookingRepository.js`, `backend/src/middleware/authMiddleware.js`, `frontend/app/events/[id]/page.tsx`, `frontend/app/bookings/page.tsx`, `frontend/app/bookings/[id]/page.tsx`, `frontend/app/admin/bookings/page.tsx`, `frontend/components/bookings/BookingCard.jsx`, `frontend/lib/api/client.js`.

**Test accounts**: User A = `rahulshetty1@gmail.com`, User B = `rahulshetty1@yahoo.com` (password `Magiclife1!`).

> Places where the code and the domain docs disagree are marked **⚠ Discrepancy**. Each one needs a product decision before its expected result is final.

---

## Happy Path (TC-001 – TC-099)

### TC-001: Book a single ticket for a static event
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A is logged in, has no bookings, and the static event "Tech Conference Bangalore" exists.
**Steps**:
1. Go to `/events`.
2. On the "Tech Conference Bangalore" card, click **Book Now** (`getByTestId('book-now-btn')`).
3. Leave the ticket count at 1 (`#ticket-count`).
4. Fill Full Name "Priya Sharma", Email `priya.sharma@email.com`, Phone `+91 98765 43210`.
5. Click **Confirm Booking** (`.confirm-booking-btn`).
**Expected Results**:
- "Booking Confirmed! 🎉" appears with the text "Your tickets are reserved."
- `.booking-ref` matches `/^T-[A-Z0-9]{6}$/`.
- Customer is "Priya Sharma", Tickets is 1, Total is $1,499.
- The **View My Bookings** and **Browse More Events** buttons are visible.
**Business Rule**: User Journey §1; Booking Reference Format §7; Price Calculation §9
**Suggested Layer**: E2E

### TC-002: Book several tickets and check the total price
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A is logged in. "Bollywood Night Mumbai" costs $999.
**Steps**:
1. Open the event detail page.
2. Click **+** twice so `#ticket-count` shows 3.
3. Fill valid customer details and confirm.
**Expected Results**:
- Before submitting, the price summary shows "$999 × 3 tickets" and Total $2,997.
- The confirmation shows Tickets 3 and Total $2,997.
- The API response has `quantity: 3`, `totalPrice: 2997`, and `status: "confirmed"`.
**Business Rule**: Price Calculation §9 (`totalPrice = price × quantity`)
**Suggested Layer**: E2E

### TC-003: Create a booking through the API
**Category**: Happy Path
**Priority**: P0
**Preconditions**: You have a valid JWT for User A and the ID of a static event.
**Steps**: `POST /api/bookings` with `{ eventId, customerName, customerEmail, customerPhone, quantity: 2 }`.
**Expected Results**:
- Status 201 with `{ success: true, message: "Booking confirmed!" }`.
- `data` includes `id`, `bookingRef`, `totalPrice`, `status: "confirmed"`, `userId` of User A, and a nested `event` object.
**Business Rule**: API Reference — POST /api/bookings
**Suggested Layer**: API

### TC-004: Go from the confirmation to My Bookings
**Category**: Happy Path
**Priority**: P1
**Preconditions**: TC-001 is complete.
**Steps**: On the confirmation card, click **View My Bookings**.
**Expected Results**:
- The URL is `/bookings` and the heading "My Bookings" is visible.
- The new booking is the first `#booking-card`, because the list is sorted newest first, and it shows the same reference.
**Business Rule**: User Journey §1
**Suggested Layer**: E2E

### TC-005: List bookings shows each booking's details
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A has 3 bookings on different events.
**Steps**: Go to `/bookings`.
**Expected Results**:
- 3 `booking-card` elements are shown, newest first.
- Each card shows the reference, a "confirmed" badge, `#<id>` (`booking-id`), the event title, the event date, "N ticket(s)" with correct pluralisation, the city, "Booked <date>", and the total price.
- Each card has a **View Details** link and a **Cancel Booking** button.
**Business Rule**: Flow 4 step 2
**Suggested Layer**: E2E

### TC-006: View a booking's detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A has a booking.
**Steps**: On `/bookings`, click **View Details**.
**Expected Results**:
- The URL is `/bookings/<id>`.
- The breadcrumb reads "My Bookings / <ref>".
- The `h1` is the event title.
- These sections are visible: Event Details (event, category, date, venue, city), Customer Details (name, email, phone), Payment Summary (tickets, price per ticket, Total Paid), Refund, and Booking Information (booked on, `#id`).
**Business Rule**: Flow 4 steps 3–4
**Suggested Layer**: E2E

### TC-007: A single-ticket booking is eligible for a refund
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User A has a booking with quantity 1.
**Steps**: On the booking detail page, click `#check-refund-btn`.
**Expected Results**:
- `#refund-spinner` appears with "Checking your refund eligibility…".
- After about 4 seconds, `#refund-result` reads "Eligible for refund. Single-ticket bookings qualify for a full refund."
- The result box is green.
**Business Rule**: Refund Eligibility §8
**Suggested Layer**: E2E

### TC-008: A group booking is not eligible for a refund
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User A has a booking with quantity 3.
**Steps**: Click `#check-refund-btn` and wait.
**Expected Results**: `#refund-result` reads "Not eligible for refund. Group bookings (3 tickets) are non-refundable." and the box is red.
**Business Rule**: Refund Eligibility §8
**Suggested Layer**: E2E

### TC-009: Cancel a booking from its detail page
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A has a booking with quantity 2.
**Steps**:
1. Open `/bookings/<id>` and click **Cancel Booking**.
2. Check the dialog text.
3. Click **Yes, cancel it**.
**Expected Results**:
- The dialog title is "Cancel this booking?" and its description is "Cancelling <ref> will release 2 seat(s) back to the event. This cannot be undone."
- After confirming, a toast says "Booking cancelled successfully" and the app redirects to `/bookings`.
- The cancelled booking is no longer listed.
**Business Rule**: Flow 4 step 6; Booking Limits §4 (cancellation frees seats)
**Suggested Layer**: E2E

### TC-010: Cancel a booking from the bookings list
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A has 2 bookings.
**Steps**: On one card, click **Cancel Booking** (`cancel-booking-btn`), then **Yes, cancel it**.
**Expected Results**:
- A toast says "Booking cancelled successfully".
- The list refreshes to 1 card without a page reload.
- The other booking is unchanged.
**Business Rule**: Flow 4 step 6
**Suggested Layer**: E2E

### TC-011: Clear all bookings
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A has 4 bookings.
**Steps**:
1. On `/bookings`, click **Clear all bookings**.
2. Accept the browser `confirm()` dialog that says "Clear all your bookings? This cannot be undone."
**Expected Results**:
- While the request runs, the button reads "Clearing…" and is disabled.
- The empty state "No bookings yet" then appears with a **Browse Events** button.
- `GET /api/bookings` returns `total: 0`.
**Business Rule**: Booking Limits §4 ("Clear All Bookings" removes all in one go)
**Suggested Layer**: E2E

### TC-012: Clear all bookings through the API
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User A has 3 bookings.
**Steps**: `DELETE /api/bookings`
**Expected Results**: Status 200 with `{ success: true, message: "3 booking(s) cleared" }`.
**Business Rule**: API Reference — DELETE /api/bookings
**Suggested Layer**: API

### TC-013: Look up a booking by its reference
**Category**: Happy Path
**Priority**: P1
**Preconditions**: User A owns a booking with reference `T-ABC123`.
**Steps**: `GET /api/bookings/ref/T-ABC123`
**Expected Results**: Status 200, and `data.bookingRef` is `T-ABC123` with the event included.
**Business Rule**: API Reference — GET /api/bookings/ref/:ref
**Suggested Layer**: API

### TC-014: Book a dynamic (user-created) event
**Category**: Happy Path
**Priority**: P0
**Preconditions**: User A created the event "Workshop Alpha" with 20 seats from `/admin/events`.
**Steps**: Book 2 tickets for "Workshop Alpha" through the UI.
**Expected Results**:
- The reference starts with `W-`.
- When the detail page reloads, "Available" shows "18 / 20 seats".
**Business Rule**: Per-User Seat Availability §6
**Suggested Layer**: E2E

### TC-015: Admin bookings page lists bookings and shows a detail modal
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User A has 3 bookings.
**Steps**:
1. Open `/admin/bookings`.
2. Click **View** on a row.
**Expected Results**:
- The subtitle reads "3 total bookings".
- The table has the columns Ref, Customer, Event, Qty, Total, Status, Date, Actions.
- The modal is titled "Booking — <ref>" and shows the reference, status, event, customer, and totals.
**Business Rule**: Admin flow (discovered in `admin/bookings/page.tsx`)
**Suggested Layer**: E2E

### TC-016: Cancel a booking from the admin bookings page
**Category**: Happy Path
**Priority**: P2
**Preconditions**: User A has a booking.
**Steps**: On `/admin/bookings`, click **Cancel** on a row, then **Yes, cancel it**.
**Expected Results**:
- A toast says "Booking cancelled".
- The row disappears and the total count drops by 1.
**Business Rule**: Booking cancellation
**Suggested Layer**: E2E

---

## Business Rules (TC-100 – TC-199)

### TC-100: The reference's first letter matches the event title
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User A is logged in.
**Steps**: Book each of these static events: Tech Conference Bangalore, Bollywood Night Mumbai, IPL Cricket Finals, Digital Marketing Workshop, Holi Festival Delhi, AI Summit Hyderabad, Classical Music Evening, Marathon Chennai, and Photography Workshop.
**Expected Results**: Each reference matches `/^<FirstLetter>-[A-Z0-9]{6}$/`, where FirstLetter is the event title's first character in upper case (T, B, I, D, H, A, C, M, P).
**Business Rule**: Booking Reference Format §7 (key rule)
**Suggested Layer**: API (loop) and one E2E

### TC-101: A lowercase event title produces an uppercase reference prefix
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User A created the dynamic event "zumba night".
**Steps**: Book the event.
**Expected Results**: The reference starts with `Z-`.
**Business Rule**: §7 ("First letter … uppercase"); `randomRef()` calls `.toUpperCase()`
**Suggested Layer**: API

### TC-102: References are unique across bookings
**Category**: Business Rule
**Priority**: P1
**Preconditions**: None.
**Steps**: Create 9 bookings on the same event, then list them.
**Expected Results**: All 9 `bookingRef` values are distinct.
**Business Rule**: §7 (uniqueness is guaranteed by retrying on collision)
**Suggested Layer**: API

### TC-103: Booking a dynamic event lowers its seats for that user
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User A owns the dynamic event E with 50 seats and has no bookings on it.
**Steps**:
1. `GET /api/events/E` and read `availableSeats` (50).
2. Book 4 tickets.
3. `GET /api/events/E` again.
**Expected Results**: `availableSeats` is 46, which is `totalSeats` minus the user's booked quantity.
**Business Rule**: Per-User Seat Availability §6
**Suggested Layer**: API

### TC-104: Cancelling a booking gives the seats back
**Category**: Business Rule
**Priority**: P0
**Preconditions**: TC-103 is complete (46 seats are available).
**Steps**:
1. Cancel the booking for 4 tickets.
2. `GET /api/events/E`.
**Expected Results**:
- `availableSeats` is back to 50.
- On the UI event page, "Available" shows "50 / 50 seats".
**Business Rule**: §4 (cancellation immediately frees seats)
**Suggested Layer**: API and E2E

### TC-105: Clear all gives back the seats on every event
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User A has bookings on two dynamic events.
**Steps**: Clear all bookings, then fetch both events.
**Expected Results**: Both events show `availableSeats` equal to `totalSeats`.
**Business Rule**: §4 and §6
**Suggested Layer**: API

### TC-106: The same user can book the same event more than once
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User A is logged in.
**Steps**: Book event X with quantity 2, then book event X again with quantity 3.
**Expected Results**:
- Both bookings succeed and have different references.
- The available seats for X drop by 5 in total.
**Business Rule**: §6 ("allows the same user to book the same event multiple times")
**Suggested Layer**: API

### TC-107: Booking seats are tracked per user
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User A and User B are both logged in. Static event S has DB `availableSeats` = N.
**Steps**:
1. User A books 5 tickets for S.
2. User B runs `GET /api/events/S`.
**Expected Results**:
- User B still sees `availableSeats` = N.
- User A sees N − 5.
**Business Rule**: §6 (computed per user); Sandbox Isolation §2
**Suggested Layer**: API

### TC-108: At 9 bookings, a 10th booking removes the oldest (FIFO)
**Category**: Business Rule
**Priority**: P0
**Preconditions**: User A has exactly 9 bookings, B1 (oldest) through B9, each on a different event.
**Steps**:
1. Create a 10th booking on a new event.
2. `GET /api/bookings`.
**Expected Results**:
- `total` is 9.
- B1 is gone and B2–B9 plus the new booking remain.
- `GET /api/bookings/<B1.id>` returns 404.
**Business Rule**: Booking Limits §4 (FIFO pruning)
**Suggested Layer**: API (E2E smoke optional)

### TC-109: FIFO pruning skips the event being booked
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User A has 9 bookings. The oldest (B1) is on event X and the second oldest (B2) is on event Y.
**Steps**: Create a new booking on event X.
**Expected Results**:
- B2 is deleted, because it is the oldest booking on a different event.
- B1 is kept.
**Business Rule**: Discovered: `findOldestUserBookingExcludingEvent` in `bookingService.createBooking`
**Suggested Layer**: API

### TC-110: FIFO fallback when every booking is on the same event
**Category**: Business Rule
**Priority**: P2
**Preconditions**: All 9 of User A's bookings are on event X, a dynamic event with 100 seats and quantity 1 each, so 91 seats are available.
**Steps**:
1. Book 1 more ticket on X.
2. `GET /api/events/X`.
**Expected Results**:
- The oldest booking on X is deleted and the new booking is created.
- The visible available count still drops (91 → 90), because the service permanently decrements DB `availableSeats` by the quantity.
- Confirm that the burned seat is not given back after **Clear all**: available stays at `totalSeats − 1`.
**Business Rule**: Discovered: the `sameEventFallback` branch calls `eventRepository.decrementSeats`
**Suggested Layer**: API

### TC-111: Total price for every allowed quantity
**Category**: Business Rule
**Priority**: P1
**Preconditions**: You know the static event's price P.
**Steps**: Create bookings with quantity 1, 5, and 10.
**Expected Results**: `totalPrice` equals P × quantity in each case.
**Business Rule**: §9
**Suggested Layer**: API

### TC-112: The server computes the price and ignores one sent by the client
**Category**: Business Rule
**Priority**: P0
**Preconditions**: None.
**Steps**: `POST /api/bookings` with a valid body plus `totalPrice: 1`, `status: "cancelled"`, and `bookingRef: "X-HACKED"`.
**Expected Results**:
- Status 201.
- `totalPrice` is P × quantity.
- `status` is "confirmed".
- `bookingRef` is server-generated and does not equal `X-HACKED`.
**Business Rule**: §9; Booking model (`status` is always "confirmed")
**Suggested Layer**: API

### TC-113: A booking's status is always "confirmed"
**Category**: Business Rule
**Priority**: P2
**Preconditions**: User A has bookings.
**Steps**: `GET /api/bookings?status=cancelled`
**Expected Results**: `total` is 0. Cancelling deletes the booking and never sets a "cancelled" status.
**Business Rule**: Booking model ("Always confirmed")
**Suggested Layer**: API

### TC-114: Deleting an event deletes its bookings
**Category**: Business Rule
**Priority**: P1
**Preconditions**: User A has 2 bookings on their dynamic event E.
**Steps**:
1. Delete E from `/admin/events`.
2. `GET /api/bookings`.
**Expected Results**: Neither booking appears, and `GET /api/bookings/<id>` returns 404.
**Business Rule**: Booking model (`eventId` cascades on delete); Flow 5 step 6
**Suggested Layer**: API

### TC-115: Event FIFO pruning deletes that event's bookings
**Category**: Business Rule
**Priority**: P2
**Preconditions**: User A has 6 dynamic events. The oldest (E1) has a booking.
**Steps**:
1. Create a 7th event.
2. List the bookings.
**Expected Results**: E1 and its booking are gone.
**Business Rule**: Event Limits §3 combined with the cascade rule
**Suggested Layer**: API

### TC-116: The customer email is normalised before it is stored
**Category**: Business Rule
**Priority**: P3
**Preconditions**: None.
**Steps**: Create a booking with `customerEmail: "  John.Doe@GMAIL.com "`.
**Expected Results**: The stored email is normalised by `normalizeEmail()`: lowercased, trimmed, and with Gmail dots removed (`johndoe@gmail.com`). Record this behaviour, because it differs from what the user typed.
**Business Rule**: Discovered: `bookingValidator.normalizeEmail()`
**Suggested Layer**: API

---

## Security (TC-200 – TC-299)

### TC-200: Another user's booking detail page shows "Access Denied"
**Category**: Security
**Priority**: P0
**Preconditions**: User A created a booking and noted its ID.
**Steps**:
1. Log out (clear `localStorage`) and log in as User B.
2. Go to `/bookings/<A's booking id>`.
**Expected Results**:
- The page shows the title "Access Denied" and "You are not authorized to view this booking."
- A **View My Bookings** button is visible.
- None of User A's data appears.
**Business Rule**: Sandbox Isolation §2; Flow 6
**Suggested Layer**: E2E

### TC-201: Reading another user's booking by ID through the API is forbidden
**Category**: Security
**Priority**: P0
**Preconditions**: You have User A's booking ID and User B's token.
**Steps**: `GET /api/bookings/<id>` with User B's token.
**Expected Results**: Status 403 with `error: "You are not authorized to view this booking"`.
**Business Rule**: §2
**Suggested Layer**: API

### TC-202: Reading another user's booking by reference through the API is forbidden
**Category**: Security
**Priority**: P0
**Preconditions**: You have User A's booking reference and User B's token.
**Steps**: `GET /api/bookings/ref/<ref>`
**Expected Results**: Status 403 with "You do not own this booking".
**Business Rule**: §2
**Suggested Layer**: API

### TC-203: Cancelling another user's booking is blocked
**Category**: Security
**Priority**: P0
**Preconditions**: You have User A's booking ID and User B's token.
**Steps**: `DELETE /api/bookings/<id>`
**Expected Results**:
- The request is rejected and User A's booking still exists.
- **⚠ Discrepancy**: the code returns **404** "Booking with id N not found", because `findById` filters by `userId`. The docs say cross-user access returns 403. Assert "status is 403 or 404 and the booking is not deleted", and raise the inconsistency.
**Business Rule**: §2
**Suggested Layer**: API

### TC-204: Clear all only removes the caller's own bookings
**Category**: Security
**Priority**: P0
**Preconditions**: User A and User B each have 3 bookings.
**Steps**: User B calls `DELETE /api/bookings`.
**Expected Results**:
- The response says "3 booking(s) cleared".
- User A still has 3 bookings.
**Business Rule**: §2
**Suggested Layer**: API

### TC-205: The bookings list only includes the caller's bookings
**Category**: Security
**Priority**: P0
**Preconditions**: User A and User B both have bookings.
**Steps**: User B calls `GET /api/bookings` and `GET /api/bookings?eventId=<event A booked>`.
**Expected Results**: Every returned booking has `userId` equal to User B's ID, and none of User A's bookings appear.
**Business Rule**: §2
**Suggested Layer**: API

### TC-206: Users cannot book another user's dynamic event
**Category**: Security
**Priority**: P0
**Preconditions**: User A owns the dynamic event E.
**Steps**: User B calls `POST /api/bookings` with `eventId: E`.
**Expected Results**:
- Status 404 "Event with id E not found".
- No booking is created.
**Business Rule**: §2 (users only see their own dynamic events)
**Suggested Layer**: API

### TC-207: Booking endpoints require a token
**Category**: Security
**Priority**: P0
**Preconditions**: None.
**Steps**: Call GET `/api/bookings`, GET `/api/bookings/1`, GET `/api/bookings/ref/X-123456`, POST `/api/bookings`, DELETE `/api/bookings`, and DELETE `/api/bookings/1` with no `Authorization` header.
**Expected Results**: Every call returns 401 `{ error: "Unauthorized" }`.
**Business Rule**: API Reference (Bearer token required)
**Suggested Layer**: API

### TC-208: Invalid, tampered, or expired tokens are rejected
**Category**: Security
**Priority**: P0
**Preconditions**: None.
**Steps**: Call `GET /api/bookings` with `Bearer garbage`, with a JWT signed by the wrong secret, with an expired JWT, and with `Basic <token>`.
**Expected Results**:
- The first three return 401 "Invalid or expired token".
- The `Basic` scheme returns 401 "Unauthorized".
**Business Rule**: Auth (JWT, 7-day expiry); `authMiddleware`
**Suggested Layer**: API

### TC-209: An expired session in the UI redirects to login
**Category**: Security
**Priority**: P1
**Preconditions**: User A is logged in.
**Steps**:
1. Replace `localStorage.eventhub_token` with an invalid value.
2. Go to `/bookings`.
**Expected Results**:
- The app redirects to `/login`.
- The `eventhub_token` key is removed from `localStorage`.
**Business Rule**: Discovered: the 401 interceptor in `lib/api/client.js`
**Suggested Layer**: E2E

### TC-210: The server ignores a `userId` sent in the body
**Category**: Security
**Priority**: P1
**Preconditions**: None.
**Steps**: User A calls `POST /api/bookings` with a valid body plus `userId: <User B's id>`.
**Expected Results**:
- The booking is owned by User A.
- It does not appear in User B's list.
**Business Rule**: §2; `createBooking` takes `userId` from the JWT
**Suggested Layer**: API

### TC-211: Stored XSS in the customer name is not executed
**Category**: Security
**Priority**: P1
**Preconditions**: None.
**Steps**:
1. Book with `customerName: "<img src=x onerror=alert(1)>"`.
2. View the booking card, the detail page, and the admin modal.
**Expected Results**:
- The name is shown as literal text.
- No dialog opens and no script runs.
**Business Rule**: Security baseline
**Suggested Layer**: E2E

### TC-212: Enumerating booking IDs reveals no data
**Category**: Security
**Priority**: P2
**Preconditions**: You have User B's token.
**Steps**: Run `GET /api/bookings/{1..50}`.
**Expected Results**:
- Each ID returns 200 (User B's own booking), 403, or 404.
- No 403 or 404 response body includes booking fields.
**Business Rule**: §2
**Suggested Layer**: API

---

## Negative (TC-300 – TC-399)

### TC-300: Booking with required fields missing
**Category**: Negative
**Priority**: P0
**Preconditions**: None.
**Steps**: Call `POST /api/bookings` with `{}`.
**Expected Results**:
- Status 400 with `error: "Validation failed"`.
- `details` has entries for eventId, customerName, customerEmail, customerPhone, and quantity, each with a "… is required" message.
**Business Rule**: API Error Scenarios (missing required fields → 400)
**Suggested Layer**: API

### TC-301: Invalid quantity values
**Category**: Negative
**Priority**: P0
**Preconditions**: None.
**Steps**: Post bookings with `quantity` set to 0, 11, -1, 2.5, "abc", and null.
**Expected Results**: Each returns 400 with the details message "Quantity must be an integer between 1 and 10".
**Business Rule**: Booking model (quantity 1–10)
**Suggested Layer**: API

### TC-302: Invalid customer names
**Category**: Negative
**Priority**: P1
**Preconditions**: None.
**Steps**: Post bookings with `customerName` set to "", "   ", and "A".
**Expected Results**:
- An empty or whitespace-only name returns 400 "Customer name is required".
- "A" returns 400 "Customer name must be at least 2 characters".
**Business Rule**: Booking model (name at least 2 characters)
**Suggested Layer**: API

### TC-303: Invalid customer emails
**Category**: Negative
**Priority**: P1
**Preconditions**: None.
**Steps**: Post bookings with `customerEmail` set to "plain", "a@", "@b.com", and "a b@c.com".
**Expected Results**: Each returns 400 "Customer email must be a valid email address".
**Business Rule**: Booking model (valid email format)
**Suggested Layer**: API

### TC-304: Invalid customer phone numbers
**Category**: Negative
**Priority**: P1
**Preconditions**: None.
**Steps**: Post bookings with `customerPhone` set to "12345", "98765abcde", and "+91#9876543210".
**Expected Results**:
- "12345" returns 400 "Customer phone must be at least 10 digits".
- The other two return 400 "Customer phone must contain only digits and +, -, spaces, or parentheses".
**Business Rule**: Booking model (phone at least 10 digits)
**Suggested Layer**: API

### TC-305: Booking form validation messages in the UI
**Category**: Negative
**Priority**: P0
**Preconditions**: You are on an event's detail page.
**Steps**:
1. Click **Confirm Booking** with every field empty.
2. Fill Name "A", Email "bad", and Phone "123", then submit.
**Expected Results**:
- The inline errors "Name must be at least 2 chars", "Enter a valid email", and "Enter a valid 10-digit phone" appear.
- No `POST /api/bookings` request is sent.
**Business Rule**: Booking model validation (client side)
**Suggested Layer**: E2E

### TC-306: Booking more seats than are available
**Category**: Negative
**Priority**: P0
**Preconditions**: User A owns the dynamic event E with 3 seats.
**Steps**: Call `POST /api/bookings` with quantity 5.
**Expected Results**:
- Status 400 "Only 3 seat(s) available, but 5 requested".
- No booking is created.
**Business Rule**: API Error Scenarios (insufficient seats)
**Suggested Layer**: API

### TC-307: Booking an event that does not exist
**Category**: Negative
**Priority**: P1
**Preconditions**: None.
**Steps**: Call `POST /api/bookings` with `eventId: 999999`.
**Expected Results**: Status 404 "Event with id 999999 not found".
**Business Rule**: `createBooking` checks that the event exists
**Suggested Layer**: API

### TC-308: A failed booking at the limit still removes the oldest booking
**Category**: Negative
**Priority**: P0
**Preconditions**: User A has exactly 9 bookings.
**Steps**:
1. Call `POST /api/bookings` with `eventId: 999999`.
2. In a separate run, call `POST /api/bookings` with a quantity larger than the available seats.
3. After each, call `GET /api/bookings`.
**Expected Results**:
- **Expected (per the rules)**: a failed booking changes nothing, so `total` stays 9 and the oldest booking is kept.
- **⚠ Likely bug**: `createBooking` runs FIFO pruning *before* it validates the event and seats, so the oldest booking is deleted even though the request fails (`total` becomes 8). Flag this as a defect if it reproduces.
**Business Rule**: §4 (pruning happens "when [a new booking is] placed")
**Suggested Layer**: API

### TC-309: Cancelling a booking that does not exist or was already cancelled
**Category**: Negative
**Priority**: P1
**Preconditions**: User A cancelled booking X.
**Steps**: Call `DELETE /api/bookings/X` again, then `DELETE /api/bookings/999999`.
**Expected Results**: Both return 404 "Booking with id … not found".
**Business Rule**: API (cancel a single booking)
**Suggested Layer**: API

### TC-310: Looking up a booking ID or reference that does not exist
**Category**: Negative
**Priority**: P1
**Preconditions**: None.
**Steps**: Call `GET /api/bookings/999999` and `GET /api/bookings/ref/Z-NOPE00`.
**Expected Results**:
- The first returns 404 "Booking with id 999999 not found".
- The second returns 404 `Booking with reference "Z-NOPE00" not found`.
**Business Rule**: API Reference
**Suggested Layer**: API

### TC-311: The detail page of a deleted booking shows "Booking not found"
**Category**: Negative
**Priority**: P1
**Preconditions**: User A cancelled booking X.
**Steps**: Go to `/bookings/X`.
**Expected Results**: The page shows "Booking not found" and "This booking doesn't exist or may have been cancelled." with a **View My Bookings** button.
**Business Rule**: UI state for 404
**Suggested Layer**: E2E

### TC-312: Non-numeric booking IDs
**Category**: Negative
**Priority**: P2
**Preconditions**: None.
**Steps**: Call `GET /api/bookings/abc`, `DELETE /api/bookings/abc`, and open the UI at `/bookings/abc`.
**Expected Results**:
- The API returns a 4xx (400 or 404), not a 500 with a stack trace. `Number('abc')` gives NaN, which goes to Prisma, so a 500 is a probable defect.
- The UI shows the "Booking not found" state.
**Business Rule**: Robustness (discovered: there is no validator for `:id`)
**Suggested Layer**: API

### TC-313: Invalid event IDs in the booking body
**Category**: Negative
**Priority**: P2
**Preconditions**: None.
**Steps**: Post bookings with `eventId` set to 0, -5, "abc", and 1.5.
**Expected Results**: Each returns 400 "Event ID must be a positive integer".
**Business Rule**: `bookingValidator`
**Suggested Layer**: API

### TC-314: Cancelling a booking when the API fails
**Category**: Negative
**Priority**: P2
**Preconditions**: You are on a booking's detail page.
**Steps**:
1. Use `page.route` to make `DELETE /api/bookings/*` return 500 `{ error: "Boom" }`.
2. Click **Cancel Booking**, then **Yes, cancel it**.
**Expected Results**:
- An error toast says "Boom".
- The dialog closes and the user stays on the detail page.
- The booking is still shown.
**Business Rule**: UI error handling
**Suggested Layer**: E2E (mocked)

### TC-315: Creating a booking when the API returns an error
**Category**: Negative
**Priority**: P2
**Preconditions**: None.
**Steps**:
1. Use `page.route` to make `POST /api/bookings` return 400 `{ error: "Only 0 seat(s) available, but 1 requested" }`.
2. Submit a valid form.
**Expected Results**:
- An error toast shows the server message.
- The form stays filled in and no confirmation card appears.
**Business Rule**: UI error handling
**Suggested Layer**: E2E (mocked)

### TC-316: Dismissing the clear-all prompt keeps every booking
**Category**: Negative
**Priority**: P1
**Preconditions**: User A has 3 bookings.
**Steps**: Click **Clear all bookings** and dismiss the `confirm()` dialog.
**Expected Results**:
- No `DELETE /api/bookings` request is sent.
- All 3 cards remain.
**Business Rule**: Clear all requires confirmation
**Suggested Layer**: E2E

### TC-317: Closing the cancel dialog without confirming keeps the booking
**Category**: Negative
**Priority**: P1
**Preconditions**: User A has a booking.
**Steps**: Click **Cancel Booking**, then close the dialog (with the close or secondary button, or Esc).
**Expected Results**:
- No DELETE request is sent.
- The booking is still listed.
**Business Rule**: Cancellation requires confirmation
**Suggested Layer**: E2E

---

## Edge Cases (TC-400 – TC-499)

### TC-400: Quantity boundaries in the API (1 and 10)
**Category**: Edge Case
**Priority**: P0
**Preconditions**: The event has at least 10 seats available.
**Steps**: Create bookings with quantity 1 and quantity 10.
**Expected Results**: Both return 201. Together with TC-301, this covers 0 and 11 failing.
**Business Rule**: Quantity is 1–10
**Suggested Layer**: API

### TC-401: Quantity stepper boundaries in the UI
**Category**: Edge Case
**Priority**: P0
**Preconditions**: The event has at least 10 seats available.
**Steps**:
1. On a fresh form, check the **−** button.
2. Click **+** 12 times.
**Expected Results**:
- **−** is disabled at 1.
- The count stops at 10, after which **+** is disabled.
- The label reads "(max 10)".
**Business Rule**: Quantity is 1–10; UI `maxQty = min(10, availableSeats)`
**Suggested Layer**: Component or E2E

### TC-402: The stepper maximum is capped by the available seats
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User A owns the dynamic event E, which has 3 seats left for them.
**Steps**: Open E and click **+** repeatedly.
**Expected Results**:
- The count stops at 3 and the label reads "(max 3)".
- "Available" shows "3 / N seats" in the amber low-stock style (10 or fewer seats).
**Business Rule**: §6; discovered UI logic
**Suggested Layer**: E2E

### TC-403: Booking exactly the remaining seats leaves the event sold out
**Category**: Edge Case
**Priority**: P0
**Preconditions**: The dynamic event E has 5 seats.
**Steps**:
1. Book 5 tickets.
2. Reload E.
3. Try to book 1 more through the API.
**Expected Results**:
- The page shows "SOLD OUT" in red and the button reads "Sold Out" and is disabled.
- The API call returns 400 "Only 0 seat(s) available, but 1 requested".
**Business Rule**: §6; insufficient seats
**Suggested Layer**: E2E and API

### TC-404: Cancelling restores booking on a sold-out event
**Category**: Edge Case
**Priority**: P1
**Preconditions**: TC-403 is complete (E is sold out).
**Steps**: Cancel the 5-ticket booking, then reopen E.
**Expected Results**: "5 / 5 seats" is shown and **Confirm Booking** is enabled.
**Business Rule**: §4 (cancellation frees seats immediately)
**Suggested Layer**: E2E

### TC-405: Booking count at 8, 9, and 10
**Category**: Edge Case
**Priority**: P1
**Preconditions**: User A starts with 0 bookings.
**Steps**:
1. Create 8 bookings and check the count.
2. Create the 9th and check the count.
3. Create the 10th and check the count.
**Expected Results**:
- After 8 bookings: count 8 and nothing pruned.
- After the 9th: count 9 and nothing pruned.
- After the 10th: count 9 and the oldest booking pruned.
**Business Rule**: §4 (maximum 9 bookings)
**Suggested Layer**: API

### TC-406: Name and phone boundary lengths
**Category**: Edge Case
**Priority**: P1
**Preconditions**: None.
**Steps**: Post bookings with:
- `customerName` "Al" (2 characters, should pass) and " A " (trims to 1, should fail).
- `customerPhone` "9876543210" (exactly 10, should pass) and "987654321" (9, should fail).
**Expected Results**: Each input passes or fails as noted.
**Business Rule**: Name at least 2 characters; phone at least 10 digits
**Suggested Layer**: API

### TC-407: Phone validation differs between client and server
**Category**: Edge Case
**Priority**: P2
**Preconditions**: None.
**Steps**:
1. Call the API with `customerPhone: "(12) 3-4 5"`. It is 10 characters long but contains only 5 digits.
2. Enter the same value in the UI form.
**Expected Results**:
- The UI rejects it, because it counts digits (5 < 10).
- **⚠ Discrepancy**: the API accepts it, because `isLength({min:10})` counts characters, not digits. The domain doc says "Min 10 digits". Flag this as a server-side validation gap.
**Business Rule**: Booking model (phone at least 10 digits)
**Suggested Layer**: API

### TC-408: Name validation differs between client and server
**Category**: Edge Case
**Priority**: P3
**Preconditions**: None.
**Steps**: In the UI, enter the name " A" (a leading space and one letter), then submit.
**Expected Results**:
- Client validation passes, because the raw length is 2.
- The server trims the name and returns 400.
- The user sees an error toast, and should ideally see an inline error instead.
**Business Rule**: Name at least 2 characters (discovered mismatch)
**Suggested Layer**: E2E

### TC-409: Reference prefix when the title starts with a digit or a symbol
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User A created the events "2026 Expo" and "#Hackathon".
**Steps**: Book each event.
**Expected Results**:
- The references start with `2-` and `#-`, matching the rule that the prefix is the title's first character.
- Confirm that `GET /api/bookings/ref/%23-XXXXXX` still resolves when the `#` is URL-encoded.
**Business Rule**: §7
**Suggested Layer**: API

### TC-410: Two bookings at once for the last seats
**Category**: Edge Case
**Priority**: P2
**Preconditions**: The dynamic event E has 2 seats left.
**Steps**: Send two `POST /api/bookings` requests in parallel, each with quantity 2.
**Expected Results**:
- Exactly one succeeds and the other returns 400.
- If both succeed, the seat check is not atomic: log it as a race-condition defect.
**Business Rule**: §6 (seat count is enforced)
**Suggested Layer**: API

### TC-411: Large totals format correctly
**Category**: Edge Case
**Priority**: P2
**Preconditions**: "IPL Cricket Finals" costs $2,499.
**Steps**: Book 10 tickets.
**Expected Results**: The confirmation, card, and detail page all show "$24,990" with a thousands separator and no decimals.
**Business Rule**: §9
**Suggested Layer**: E2E

### TC-412: Free events (price 0)
**Category**: Edge Case
**Priority**: P2
**Preconditions**: User A created a dynamic event priced at $0.
**Steps**: Book 3 tickets.
**Expected Results**: `totalPrice` is 0 and the UI shows "$0".
**Business Rule**: Event price can be 0 or more; §9
**Suggested Layer**: API

### TC-413: Pagination parameter boundaries
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User A has 9 bookings.
**Steps**: Call `GET /api/bookings` with these query strings:
- `?limit=0`
- `?limit=5&page=2`
- `?page=99`
- `?page=0`
- `?limit=-1`
**Expected Results**:
- `limit=0` falls back to 10.
- `limit=5&page=2` returns 4 bookings with `totalPages` 2.
- `page=99` returns an empty `data` array.
- `page=0` and `limit=-1` return a 4xx or the defaults, not a 500.
**Business Rule**: Discovered: `getBookings` pagination
**Suggested Layer**: API

### TC-414: The refund result uses the right plural
**Category**: Edge Case
**Priority**: P3
**Preconditions**: You have bookings with quantity 2 and quantity 10.
**Steps**: Check the refund on each booking.
**Expected Results**: The results read "Group bookings (2 tickets) are non-refundable" and "Group bookings (10 tickets) are non-refundable".
**Business Rule**: §8
**Suggested Layer**: E2E

### TC-415: Refund eligibility does not change after a reload
**Category**: Edge Case
**Priority**: P3
**Preconditions**: You checked the refund on a booking.
**Steps**:
1. Reload the page.
2. Leave the page during the 4-second spinner, then come back.
**Expected Results**:
- After a reload the state is back to idle with the **Check eligibility for refund?** link. The result is not stored on the server.
- Leaving during the spinner causes no console errors.
**Business Rule**: §8 (client-side only)
**Suggested Layer**: E2E

### TC-416: Clear all when the user has no bookings
**Category**: Edge Case
**Priority**: P3
**Preconditions**: User A has 0 bookings.
**Steps**:
1. On `/bookings`, click **Clear all bookings** and accept.
2. Call `DELETE /api/bookings`.
**Expected Results**:
- The API returns 200 "0 booking(s) cleared".
- The UI still shows the empty state, with no error.
- **⚠ Discrepancy**: `ui-selectors.md` says the link is visible only "when bookings exist", but the code always renders it.
**Business Rule**: §4
**Suggested Layer**: API and E2E

---

## UI State (TC-500 – TC-599)

### TC-500: Empty state on the bookings page
**Category**: UI State
**Priority**: P1
**Preconditions**: User A has 0 bookings.
**Steps**: Go to `/bookings`.
**Expected Results**:
- "No bookings yet" and "You haven't booked any events yet…" are shown.
- The **Browse Events** button goes to `/events`.
- No `booking-card` elements are shown.
**Business Rule**: UI empty state
**Suggested Layer**: E2E

### TC-501: Loading skeletons on the bookings page
**Category**: UI State
**Priority**: P3
**Preconditions**: `GET /api/bookings` is delayed by 2 seconds with `page.route`.
**Steps**: Go to `/bookings`.
**Expected Results**: 5 pulsing skeleton cards appear, then the real cards replace them.
**Business Rule**: UI loading state
**Suggested Layer**: E2E (mocked)

### TC-502: Error state and retry on the bookings page
**Category**: UI State
**Priority**: P2
**Preconditions**: The first `GET /api/bookings` returns 500. Later calls succeed.
**Steps**:
1. Go to `/bookings`.
2. Click **Retry**.
**Expected Results**:
- The page first shows "Couldn't load bookings" and "Failed to connect to the server. Please try again."
- After **Retry**, the bookings load.
**Business Rule**: UI error state
**Suggested Layer**: E2E (mocked)

### TC-503: States of the refund widget
**Category**: UI State
**Priority**: P1
**Preconditions**: A booking exists.
**Steps**: Click `#check-refund-btn` and watch the timing.
**Expected Results**:
- The button disappears right away and `#refund-spinner` becomes visible.
- `#refund-result` is not shown for about 4 seconds; assert it is hidden at around 3 seconds and visible within 5 seconds.
- Once the result appears, the spinner is gone.
**Business Rule**: §8 (4-second spinner)
**Suggested Layer**: E2E

### TC-504: The booking form is replaced by the confirmation
**Category**: UI State
**Priority**: P1
**Preconditions**: You are on an event's detail page.
**Steps**: Submit a valid booking.
**Expected Results**:
- While the request runs, the Confirm button shows a loading state.
- Afterwards the form, including `#ticket-count` and the inputs, is gone and the confirmation card is shown.
- The event list and booking caches are invalidated, so going to `/bookings` shows the new booking without a reload.
**Business Rule**: Flow 3 steps 5–6
**Suggested Layer**: E2E

### TC-505: The live price summary updates with the quantity
**Category**: UI State
**Priority**: P2
**Preconditions**: You are on an event's detail page.
**Steps**: Change the quantity 1 → 2 → 1.
**Expected Results**:
- The summary reads "$P × 1 ticket", then "$P × 2 tickets", then "$P × 1 ticket", with the correct singular or plural.
- Total updates each time.
**Business Rule**: §9
**Suggested Layer**: Component

### TC-506: Seat-availability colours
**Category**: UI State
**Priority**: P3
**Preconditions**: You have events with more than 10 seats, 10 or fewer seats, and 0 seats available.
**Steps**: Open each event's detail page.
**Expected Results**:
- More than 10 seats: green text "N / T seats".
- 10 or fewer: amber.
- None: red "SOLD OUT", and the button reads "Sold Out" and is disabled.
**Business Rule**: Discovered UI logic; §6
**Suggested Layer**: Component

### TC-507: Cancel buttons only appear for confirmed bookings
**Category**: UI State
**Priority**: P3
**Preconditions**: A booking exists.
**Steps**: Inspect the booking card, the detail page, and the admin table row.
**Expected Results**:
- Each shows a green "confirmed" badge and a cancel button.
- With a mocked `status: "cancelled"` response, the badge is red and no cancel button is shown.
**Business Rule**: Booking status
**Suggested Layer**: Component

### TC-508: Bookings page sandbox banner
**Category**: UI State
**Priority**: P2
**Preconditions**: User A has 9 bookings (the limit).
**Steps**: Go to `/bookings`.
**Expected Results**:
- **Per the rules**: a conditional banner warns about the 9-booking limit.
- **⚠ Discrepancy**: `frontend/app/bookings/page.tsx` has no banner. The only "sandbox holds up to 9 bookings and … 6 custom events" banner is on `/events`, and it appears when more than 5 events are on the page. Confirm the intended behaviour. Until then, assert the banner on `/events` (TC-509).
**Business Rule**: Sandbox Warning Banners §5
**Suggested Layer**: E2E

### TC-509: The events page banner mentions the booking limit
**Category**: UI State
**Priority**: P2
**Preconditions**: More than 5 events are shown on `/events`. The 10 static events cover this.
**Steps**: Go to `/events`.
**Expected Results**: `getByText(/sandbox holds up to/i)` is visible and mentions "9 bookings" and "6 custom events".
**Business Rule**: §5
**Suggested Layer**: E2E

### TC-510: Bookings list page size
**Category**: UI State
**Priority**: P3
**Preconditions**: User A has 9 bookings.
**Steps**: Go to `/bookings`.
**Expected Results**:
- All 9 cards are shown on one page.
- **⚠ Note**: the UI requests `limit: 10`, not the documented 9. Pagination only matters if the 9-booking cap is ever raised.
**Business Rule**: §4 (the bookings page shows at most 9)
**Suggested Layer**: E2E

### TC-511: The admin status filter resets the page
**Category**: UI State
**Priority**: P3
**Preconditions**: You are on `/admin/bookings`.
**Steps**: Choose the "Cancelled" filter.
**Expected Results**:
- The empty state "No bookings found" and "There are no bookings matching your filters." is shown, because cancelled bookings are deleted.
- The page resets to 1.
- Switching back to "All Statuses" restores the list.
**Business Rule**: Booking status (always confirmed)
**Suggested Layer**: E2E

### TC-512: The booking detail page stays readable when the event is missing
**Category**: UI State
**Priority**: P3
**Preconditions**: `GET /api/bookings/:id` is mocked to return a booking with `event: null`.
**Steps**: Open the detail page.
**Expected Results**:
- The `h1` falls back to "Event Booking".
- Date and Price per ticket show "—".
- The page does not crash.
**Business Rule**: Defensive UI (discovered `?.` fallbacks)
**Suggested Layer**: Component

---

## Summary

| Category | Range | Count | P0 |
|---|---|---|---|
| Happy Path | TC-001 – TC-016 | 16 | 9 |
| Business Rule | TC-100 – TC-116 | 17 | 6 |
| Security | TC-200 – TC-212 | 13 | 9 |
| Negative | TC-300 – TC-317 | 18 | 5 |
| Edge Case | TC-400 – TC-416 | 17 | 3 |
| UI State | TC-500 – TC-512 | 13 | 0 |
| **Total** | | **94** | **32** |

### Discrepancies and suspected defects to triage
1. **TC-308**: FIFO pruning runs before the event and seat checks, so a failed booking at the limit still deletes the oldest booking.
2. **TC-203**: cancelling another user's booking returns 404, while the docs say cross-user access returns 403.
3. **TC-407**: the server checks the phone's character length, not its digit count.
4. **TC-110**: the same-event FIFO fallback permanently burns DB seats, so they are not restored by cancelling or clearing.
5. **TC-508**: the bookings page has no sandbox banner, contrary to §5.
6. **TC-416**: the "Clear all bookings" link is always rendered, contrary to `ui-selectors.md`.
7. **TC-312**: non-numeric booking IDs probably cause a 500.
8. **TC-410**: the seat check and the insert are not atomic, which risks overbooking.
