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

## G. Later — needs the payment gateway

| # | Test | Expected |
|---|---|---|
| G1 | Pay and ticket | Payment → TripJack ticket → PNR + ticket numbers → e-ticket email/PDF |
| G2 | Pay a held fare | Pay link from E4 → ticket issued |
| G3 | Cancellation | My Trips → cancel → charges quote → refund |
| G4 | Hotels (TripJack Hotel API) | Admin → Integrations → "Sync hotel cities" first, then search → review → book |

## Common errors

| What you see | Usual cause |
|---|---|
| HTTP 530 / "error code: 1016" | `proxy.biladibookings.com` has no DNS record or the gateway isn't running |
| 401 from the gateway | `TRIPJACK_PROXY_KEY` ≠ `BILADI_GATEWAY_KEY` |
| 401 / 403 / "Access Denied" from TripJack | IP not whitelisted, IPv6 used, or wrong API key |
| 404 "UNSUPPORTED_TRIPJACK_ROUTE" | Gateway outdated — redeploy it from `main` |
| No TripJack call in API Logs | "Enable TripJack flight search" is off in Admin |
