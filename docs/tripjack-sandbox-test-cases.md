# TripJack sandbox (UAT) — setup checks and test cases

Test account: TripJack UAT, user ID **11125003** (Demo ID 3). Test mode only: no real tickets,
no real payments. Mark each case **Pass / Fail**, and for a Fail add a screenshot of
Admin → API Logs (hide any API key).

## A. Setup checks (do these first)

| # | Check | Where | Expected |
|---|---|---|---|
| A1 | Gateway health | Browser: https://proxy.biladibookings.com/health | `{"status":"ok","service":"tripjack-gateway"}` |
| A2 | Server IP = whitelisted IP | Server terminal: `curl -4 https://api.ipify.org` | Same IP as TripJack portal → Manage User → API Configuration → Whitelisted IPs |
| A3 | Cloudflare settings | Cloudflare → Workers → `biladi-api` → Settings → Variables and Secrets | `TRIPJACK_API_BASE_URL` = `https://proxy.biladibookings.com`; `TRIPJACK_PROXY_KEY` present |
| A4 | Gateway key matches | Coolify `BILADI_GATEWAY_KEY` vs Cloudflare `TRIPJACK_PROXY_KEY` | Exactly the same value |
| A5 | Admin TripJack settings | Admin → Integrations → TripJack | Key "Configured", Environment UAT, "Enable TripJack flight search" ON |

## B. Flight search

Use Indian domestic routes first (TripJack's test data is mostly India), 2–4 weeks ahead.

| # | Test | Steps | Expected |
|---|---|---|---|
| B1 | One-way search | DEL → BOM, 1 adult, Economy | Flights listed with airline, times, stops, price, baggage |
| B2 | Round trip | DEL → BOM and back 3 days later | Outbound and return options; total price shown |
| B3 | Passengers | 2 adults + 1 child + 1 infant | Total price covers all travellers |
| B4 | Cabin | Business class | Business fares, or "no flights" without an error |
| B5 | International | BOM → DXB | Results or a clear "no flights" message |
| B6 | Filters and sorting | On B1 results: Nonstop, Cheapest, Fastest | List changes correctly |
| B7 | Currency | Switch header currency SAR ↔ INR | Prices convert; no error |
| B8 | Logged | Admin → API Logs, supplier TripJack | Search call listed; endpoint via the gateway; no error |

## C. Fare details

| # | Test | Steps | Expected |
|---|---|---|---|
| C1 | Fare rules | On a result, open fare rules | Cancellation / change rules shown |
| C2 | Baggage | Open baggage details | Cabin and check-in allowance, or "Allowance not confirmed" |
| C3 | Fare options | Open other fare options of one flight | Different fares with their own rules and prices |

## D. Booking page (price check)

| # | Test | Steps | Expected |
|---|---|---|---|
| D1 | Price check | Select a B1 fare → booking page | Live price check runs; final price shown |
| D2 | Price changed | (If TripJack returns a new price) | "Fare changed" message before continuing |
| D3 | Validation | Leave names empty / wrong email | Clear errors; can't continue |
| D4 | Passport fields | International fare (B5) | Passport number and expiry asked |
| D5 | Add-ons | Baggage / meal / seat, if offered | Price updates |

## E. Test booking without payment (hold)

The payment gateway is not connected yet, so test booking with **Hold fare, pay later**
(shown only for fares the airline lets us hold).

| # | Test | Steps | Expected |
|---|---|---|---|
| E1 | Hold a fare | Fill traveller details (test names) → **Hold fare, pay later** | Confirmation with booking reference and hold deadline |
| E2 | Booking saved | Admin → Bookings | Booking with status HELD, supplier TRIPJACK, TripJack booking ID |
| E3 | Customer view | Website → My Trips / Find my booking (PNR or reference + email) | Booking with "pay before …" |
| E4 | Notifications | Check the email used | Hold email with pay link (WhatsApp only if configured) |
| E5 | TripJack side | TripJack UAT portal → Manage Bookings | Same booking, ON HOLD |
| E6 | Hold expiry | Wait past the deadline (or release in TripJack portal) | Booking can't be paid; clear "hold expired" message |

## F. Errors (system must fail safely)

| # | Test | How | Expected |
|---|---|---|---|
| F1 | No flights | Rare route / far date | "No flights available" page, no crash |
| F2 | Wrong key | (Only if agreed) temporarily wrong key in Admin, then restore | Customer sees a friendly message; API Logs show 401/403 |
| F3 | Gateway down | (Only if agreed) stop the gateway in Coolify, then start it | Friendly message; logs show the connection error |

## G. Test payment and ticket (test wallet)

While Admin → Integrations → TripJack → Environment is **UAT (Sandbox)**, TripJack fares show a
**Test wallet (test mode only)** payment option. It takes no money: it marks the booking paid and the
normal flow books and tickets it on TripJack's test server. It disappears when the Environment is
switched to Production.

| # | Test | Steps | Expected |
|---|---|---|---|
| G1 | Pay and ticket | Select a TripJack fare (green label) → traveller details → Pay with **Test wallet** → PAYMENT | Payment result page → booking CONFIRMED/TICKETED with PNR (ticket numbers when TripJack issues them) |
| G2 | Pay a held fare | Open the pay link from E4 → **Pay with test wallet** | Same as G1 for the held booking |
| G3 | Admin view | Admin → Bookings → the booking | Supplier TRIPJACK, paid (MANUAL, test), PNR, booking events |
| G4 | E-ticket | Check the email used / My Trips | E-ticket with PNR |
| G5 | TripJack side | TripJack UAT portal → Manage Bookings | Same booking, ticketed |
| G6 | Not for others | A LiteAPI / Akbar / group fare | No test wallet option |
| G7 | Cancellation | My Trips → cancel a G1 booking | Charges quote → cancelled on TripJack (no real refund) |

Later, with the real payment gateway (Moyasar): card payment → ticket, and refunds.

## H. Booking accepted but ticket not issued yet (PENDING)

**Success on UAT looks like this:** status **CONFIRMED**, PNR **TESTPNR** (TripJack's dummy test
PNR) and **no ticket number** — real PNRs and ticket numbers only come from the production account.
Use CONFIRMED / TESTPNR bookings for the certification ZIPs; if a booking was PENDING when its ZIP
was downloaded, click "Fetch booking details from TripJack" and download the ZIP again once it is
CONFIRMED.

On TripJack's test server some bookings are ticketed at once and some stay **PENDING** (TripJack
is still waiting for the airline). This depends on the airline (low-cost carriers often stay
pending on UAT), on TripJack's test server and on the test account's credit. Use a new test
passenger name for every booking — the same name on the same flight and date is rejected as a
**duplicate booking** by TripJack / the airline.

| # | Test | Steps | Expected |
|---|---|---|---|
| H1 | Customer screen | Pay with Test wallet on a fare that stays PENDING | "Booking received — your ticket is being issued; the e-ticket with your airline PNR will be emailed once the airline confirms it" (no error, no second payment) |
| H2 | Admin view | Admin → Bookings → the booking → Booking error log | "Booking accepted by TripJack but no PNR yet"; booking-details checks show order status PENDING |
| H3 | Manual re-check | Booking error log → **Fetch booking details from TripJack** (after 5–10 min) | Still PENDING: warning logged, nothing breaks. Ticketed: PNR + ticket numbers saved, red message cleared |
| H4 | E-ticket after late ticketing | When H3 finds the PNR | Customer gets the e-ticket email (Admin → Settings → Email → Recent emails: type booking, sent) |
| H5 | My Trips while pending | Website → My Trips / Find my booking | Booking shown as being confirmed, without a PNR yet |
| H6 | Duplicate | Book the same route + date again and type the same passenger names | Red warning under "Traveller details" while typing ("… already has a booking on this route and date"); the booking can't continue; no payment, no TripJack call |
| H7 | Compare airlines | Book one full-service airline (e.g. Air India) and one low-cost airline (e.g. IndiGo) | Note which is ticketed at once and which stays PENDING; ask TripJack support about bookings pending for hours |

## Common errors

| What you see | Usual cause |
|---|---|
| HTTP 530 / "error code: 1016" | `proxy.biladibookings.com` has no DNS record or the gateway isn't running |
| 401 from the gateway | `TRIPJACK_PROXY_KEY` ≠ `BILADI_GATEWAY_KEY` |
| 401 / 403 / "Access Denied" from TripJack | IP not whitelisted, IPv6 used, or wrong API key |
| 404 "UNSUPPORTED_TRIPJACK_ROUTE" | Gateway outdated — redeploy it from `main` |
| No TripJack call in API Logs | "Enable TripJack flight search" is off in Admin |
| "Duplicate booking" | Same passenger name already booked on that flight and date — use new test names |
| Booked but PENDING for hours | TripJack UAT didn't ticket it (airline / test credit) — ask TripJack support with the TripJack booking ID |
