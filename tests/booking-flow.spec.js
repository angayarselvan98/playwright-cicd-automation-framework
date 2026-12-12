// Booking flow: E2E journeys J1–J3 from docs/test-strategy.md §4.4
//   J1 single-ticket lifecycle  -> TC-001, TC-004, TC-006, TC-009, TC-504 (+ TC-100, TC-005, TC-007)
//   J2 group booking            -> TC-002, TC-010 (+ TC-008)
//   J3 dynamic-event seats      -> TC-014, TC-404 (+ TC-403, TC-104)
//
// Runs against the hosted EventHub (baseURL in playwright.config.ts) with the shared
// documented account. Every test works only on the booking/event it created (filtered by
// booking ref / unique title) and removes it in `finally`, so parallel users are unaffected.

import { test, expect } from '@playwright/test';

const USER_EMAIL = 'rahulshetty1@gmail.com';
const USER_PASSWORD = 'Magiclife1!';

const CUSTOMER = {
  name: 'Priya Sharma',
  email: 'priya.sharma@email.com',
  phone: '+91 98765 43210',
};

const fmtPrice = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const refPatternFor = (title) => new RegExp(`^${escapeRegex(title[0].toUpperCase())}-[A-Z0-9]{6}$`);

// ── Helpers ──────────────────────────────────────────────────────────────────

async function login(page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(USER_EMAIL);
  await page.getByLabel('Password').fill(USER_PASSWORD);
  await page.locator('#login-btn').click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Opens the first event on /events that can be booked and returns its title. */
async function openFirstBookableEvent(page) {
  await page.goto('/events');
  const card = page.getByTestId('event-card').filter({ has: page.getByTestId('book-now-btn') }).first();
  await expect(card).toBeVisible();
  const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
  await card.getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(/\/events\/\d+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  return title;
}

async function fillCustomerDetails(page) {
  await page.getByLabel('Full Name').fill(CUSTOMER.name);
  await page.locator('#customer-email').fill(CUSTOMER.email);
  await page.getByPlaceholder('+91 98765 43210').fill(CUSTOMER.phone);
}

/** Submits the booking form; returns the created booking from the API response. */
async function confirmBooking(page) {
  const [response] = await Promise.all([
    page.waitForResponse((r) => /\/api\/bookings$/.test(r.url()) && r.request().method() === 'POST'),
    page.locator('.confirm-booking-btn').click(),
  ]);
  expect(response.status()).toBe(201);
  const { data } = await response.json();
  await expect(page.getByRole('heading', { name: /Booking Confirmed!/ })).toBeVisible();
  return { booking: data, apiBase: response.url().replace(/\/bookings$/, '') };
}

function bookingCard(page, ref) {
  return page.getByTestId('booking-card').filter({ has: page.locator('.booking-ref', { hasText: ref }) });
}

async function confirmCancelDialog(page, expectedDescription) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Cancel this booking?');
  await expect(dialog).toContainText(expectedDescription);
  await dialog.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('Booking cancelled successfully')).toBeVisible();
}

/** Best-effort API cleanup so a failed run never leaves data on the shared account. */
async function apiDelete(page, request, apiBase, path) {
  if (!apiBase) return;
  const token = await page.evaluate(() => localStorage.getItem('eventhub_token')).catch(() => null);
  if (!token) return;
  await request.delete(`${apiBase}${path}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
}

// ── Tests ────────────────────────────────────────────────────────────────────

test.describe('Booking flow (E2E)', () => {
  test('J1: book one ticket, view it in My Bookings, check refund, then cancel it @e2e @p0', async ({ page, request }) => {
    let created;
    try {
      // -- Step 1: Log in and open a bookable event --
      await login(page);
      const eventTitle = await openFirstBookableEvent(page);

      // -- Step 2: Book a single ticket (TC-001) --
      await expect(page.locator('#ticket-count')).toHaveText('1');
      await fillCustomerDetails(page);
      created = await confirmBooking(page);
      const ref = created.booking.bookingRef;
      console.log(`Booked "${eventTitle}" -> ${ref}`);

      // Ref prefix = first letter of the event title (TC-100, business rule §7)
      await expect(page.locator('.booking-ref')).toHaveText(refPatternFor(eventTitle));
      await expect(page.locator('.booking-ref')).toHaveText(ref);
      await expect(page.getByText('Your tickets are reserved.')).toBeVisible();

      // -- Step 3: Go to My Bookings; new booking appears without a reload (TC-004, TC-504) --
      await page.getByRole('link', { name: 'View My Bookings' }).click();
      await expect(page).toHaveURL(/\/bookings$/);
      await expect(page.getByRole('heading', { name: 'My Bookings' })).toBeVisible();
      const card = bookingCard(page, ref);
      await expect(card).toBeVisible();
      await expect(card).toContainText(eventTitle);
      await expect(card).toContainText('1000 ticket'); // intentionally not "1 ticket" to avoid false positives if the event title contains "1 ticket"
      await expect(card).toContainText('confirmed');

      // -- Step 4: View the detail page (TC-006) --
      await card.getByRole('link', { name: 'View Details' }).click();
      await expect(page).toHaveURL(new RegExp(`/bookings/${created.booking.id}$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(eventTitle);
      for (const section of ['Event Details', 'Customer Details', 'Payment Summary', 'Refund', 'Booking Information']) {
        await expect(page.getByRole('heading', { level: 2, name: section })).toBeVisible();
      }
      await expect(page.getByText(CUSTOMER.name)).toBeVisible();

      // -- Step 5: Single ticket is refund-eligible after the 4s check (TC-007, rule §8) --
      await page.locator('#check-refund-btn').click();
      await expect(page.locator('#refund-spinner')).toBeVisible();
      await expect(page.locator('#refund-result')).toContainText(
        'Single-ticket bookings qualify for a full refund',
        { timeout: 6000 },
      );
      await expect(page.locator('#refund-spinner')).toBeHidden();

      // -- Step 6: Cancel from the detail page -> redirected, booking gone (TC-009) --
      await page.getByRole('button', { name: 'Cancel Booking' }).click();
      await confirmCancelDialog(page, `Cancelling ${ref} will release 1 seat(s) back to the event.`);
      await expect(page).toHaveURL(/\/bookings$/);
      await expect(bookingCard(page, ref)).toHaveCount(0);
      created = null;
    } finally {
      if (created) await apiDelete(page, request, created.apiBase, `/bookings/${created.booking.id}`);
    }
  });

  test('J2: book three tickets, verify total and non-refundable, cancel from the list @e2e @p1', async ({ page, request }) => {
    let created;
    try {
      // -- Step 1: Log in and open a bookable event --
      await login(page);
      const eventTitle = await openFirstBookableEvent(page);

      // -- Step 2: Set quantity to 3; summary shows price x 3 (TC-002, rule §9) --
      const plus = page.getByRole('button', { name: '+' });
      await plus.click();
      await plus.click();
      await expect(page.locator('#ticket-count')).toHaveText('3');

      const summaryLine = page.getByText(/× 3 tickets/);
      await expect(summaryLine).toBeVisible();
      const unitPrice = Number((await summaryLine.innerText()).match(/\$([\d,]+)/)[1].replace(/,/g, ''));
      const expectedTotal = fmtPrice(unitPrice * 3);

      // -- Step 3: Confirm; confirmation and API agree on quantity and total --
      await fillCustomerDetails(page);
      created = await confirmBooking(page);
      const ref = created.booking.bookingRef;
      console.log(`Booked 3 x "${eventTitle}" @ ${fmtPrice(unitPrice)} -> ${ref}`);
      expect(created.booking.quantity).toBe(3);
      expect(Number(created.booking.totalPrice)).toBe(unitPrice * 3);
      await expect(page.locator('.booking-ref')).toHaveText(refPatternFor(eventTitle));
      await expect(page.getByText(expectedTotal)).toBeVisible();

      // -- Step 4: Group booking is not refundable (TC-008, rule §8) --
      await page.getByRole('link', { name: 'View My Bookings' }).click();
      const card = bookingCard(page, ref);
      await expect(card).toContainText('3 tickets');
      await expect(card).toContainText(expectedTotal);
      await card.getByRole('link', { name: 'View Details' }).click();
      await page.locator('#check-refund-btn').click();
      await expect(page.locator('#refund-result')).toContainText(
        'Group bookings (3 tickets) are non-refundable',
        { timeout: 6000 },
      );

      // -- Step 5: Cancel from the bookings list card (TC-010) --
      await page.goto('/bookings');
      await bookingCard(page, ref).getByTestId('cancel-booking-btn').click();
      await confirmCancelDialog(page, `This will cancel ${ref} and release 3 seat(s) back to the event.`);
      await expect(bookingCard(page, ref)).toHaveCount(0);
      created = null;
    } finally {
      if (created) await apiDelete(page, request, created.apiBase, `/bookings/${created.booking.id}`);
    }
  });

  test('J3: own 5-seat event sells out after booking all seats and frees them on cancel @e2e @p0', async ({ page, request }) => {
    const eventTitle = `Seats Test ${Date.now()}`;
    const eventDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const localDate = new Date(eventDate.getTime() - eventDate.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    let eventId;
    let apiBase;
    let created;

    try {
      // -- Step 1: Log in and create a 5-seat event in Admin (TC-014) --
      await login(page);
      await page.goto('/admin/events');
      await page.locator('#event-title-input').fill(eventTitle);
      await page.getByLabel('Category').selectOption('Workshop');
      await page.getByLabel('City').fill('Bangalore');
      await page.getByLabel('Venue').fill('Test Venue, MG Road');
      await page.getByLabel('Event Date & Time').fill(localDate);
      await page.getByLabel('Price ($)').fill('100');
      await page.getByLabel('Total Seats').fill('5');

      const [eventResponse] = await Promise.all([
        page.waitForResponse((r) => /\/api\/events$/.test(r.url()) && r.request().method() === 'POST'),
        page.getByTestId('add-event-btn').click(),
      ]);
      expect(eventResponse.status()).toBe(201);
      eventId = (await eventResponse.json()).data.id;
      apiBase = eventResponse.url().replace(/\/events$/, '');
      await expect(page.getByText('Event created!')).toBeVisible();
      console.log(`Created event "${eventTitle}" (#${eventId})`);

      // -- Step 2: Event page shows all 5 seats; stepper caps at 5 --
      await page.goto(`/events/${eventId}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(eventTitle);
      await expect(page.getByText('5 / 5 seats')).toBeVisible();
      const plus = page.getByRole('button', { name: '+' });
      for (let i = 0; i < 4; i++) await plus.click();
      await expect(page.locator('#ticket-count')).toHaveText('5');
      await expect(plus).toBeDisabled();
      await expect(page.getByText('(max 5)')).toBeVisible();

      // -- Step 3: Book all 5 seats; ref prefix "S" from the title (rule §7) --
      await fillCustomerDetails(page);
      created = await confirmBooking(page);
      const ref = created.booking.bookingRef;
      await expect(page.locator('.booking-ref')).toHaveText(/^S-[A-Z0-9]{6}$/);
      console.log(`Booked all 5 seats -> ${ref}`);

      // -- Step 4: Event is now sold out (TC-403, rule §6) --
      await page.goto(`/events/${eventId}`);
      await expect(page.getByText('SOLD OUT', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Sold Out' })).toBeDisabled();

      // -- Step 5: Cancel the booking -> seats restored, booking enabled again (TC-404, TC-104, rule §4) --
      await page.goto('/bookings');
      await bookingCard(page, ref).getByTestId('cancel-booking-btn').click();
      await confirmCancelDialog(page, `release 5 seat(s) back to the event`);
      await expect(bookingCard(page, ref)).toHaveCount(0);
      created = null;

      await page.goto(`/events/${eventId}`);
      await expect(page.getByText('5 / 5 seats')).toBeVisible();
      await expect(page.locator('.confirm-booking-btn')).toBeEnabled();
      await expect(page.locator('.confirm-booking-btn')).toHaveText('Confirm Booking');
    } finally {
      if (created) await apiDelete(page, request, apiBase, `/bookings/${created.booking.id}`);
      if (eventId) await apiDelete(page, request, apiBase, `/events/${eventId}`);
    }
  });
});
