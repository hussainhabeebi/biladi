# LiteAPI hotels (sandbox) — setup and test cases

LiteAPI (Nuitée Connect) supplies hotels and Umrah hotels. In **sandbox** mode bookings use
LiteAPI's hidden **test card**: no real reservation, no money. Mark each case **Pass / Fail**;
for a Fail add a screenshot of Admin → API Logs (supplier **LITEAPI**). Never paste the API key.

## How it works

| Step | Website page | LiteAPI call |
|---|---|---|
| Search | `/stays/results` (from the Hotels / Umrah tab) | `POST /hotels/rates` by city (net prices, margin 0) |
| Hotel & rooms | `/stays/hotel/<id>` | `GET /data/hotel` + `POST /hotels/rates` for that hotel |
| Price check | Select a room | `POST /rates/prebook` |
| Book | `/stays/checkout` → Confirm | `POST /rates/book` with `ACC_CREDIT_CARD` and our reference (HB-…) |
| Confirmation | `/stays/booking/<HB-…>?key=…` | `GET /bookings/<id>` |
| Cancel (Admin) | Admin → Hotel bookings | `PUT /bookings/<id>` |

Selling price = LiteAPI net price + **profit per booking** (Admin, default **SAR 30**), rounded up.
Gateway fees and VAT are not deducted yet (comes with the Saudi payment gateway).

**Safety:** with a **production** key (`prod_…`) the website **does not allow booking** — a
booking would charge the company card and the website does not take customer payment yet.

## A. Setup

| # | Check | Where | Expected |
|---|---|---|---|
| A1 | Release API + Admin with this code | GitHub → Actions → Release - API + Admin from main | Workflow green |
| A2 | Save the key | Admin → Integrations → LiteAPI: paste the **sandbox** key (`sand_…`), profit 30, currency SAR, nationality SA, **Enable** ON → Save | "Saved ✓", Mode: **Sandbox** |
| A3 | Website on | Homepage → **Umrah** tab | Hotel search form (not the quote form) |

## B. Search

| # | Test | Steps | Expected |
|---|---|---|---|
| B1 | Makkah | Umrah tab → Makkah, 2–4 weeks ahead, 3 nights, 2 adults → Search | Hotel list with photo, stars, price total, free-cancellation / non-refundable tag; sandbox notice |
| B2 | Madinah | Same with Madinah | Hotel list |
| B3 | Other city | Hotels tab → Dubai | Hotel list |
| B4 | Children | 2 adults + 1 child (age 8) | Results; price covers all guests |
| B5 | Two rooms | Add room → 2 rooms | Results for 2 rooms |
| B6 | Sorting | Sort by guest rating | Order changes |
| B7 | Profit | Compare a price with Admin → API Logs (LiteAPI search) | Website price = net + 30 (rounded up) |
| B8 | Logged | Admin → API Logs, supplier LITEAPI | `hotels/rates (search)` listed. "Mecca" may show an error first if LiteAPI uses "Makkah" — normal |

## C. Hotel page

| # | Test | Expected |
|---|---|---|
| C1 | Open a hotel | Photos, address, room list with board (meal plan), cancellation and price |
| C2 | Taxes at hotel | Where shown: "Pay at the hotel: …" |
| C3 | Description / check-in times | Shown when LiteAPI has them |

## D. Price check and booking (sandbox)

| # | Test | Steps | Expected |
|---|---|---|---|
| D1 | Select a room | Select | Checkout page with hotel, room, dates, total |
| D2 | Changes | If the hotel changed price / rules | Yellow "The hotel updated this offer" note |
| D3 | Validation | Leave names / email empty | Can't submit |
| D4 | Book | Fill details (test names) → **Confirm test booking** | Page "Your hotel is booked", reference **HB-…** |
| D5 | Admin | Admin → **Hotel bookings** | Booking with SANDBOX tag, status CONFIRMED, net / selling price / profit |
| D6 | LiteAPI dashboard | LiteAPI dashboard (Sandbox mode) → Bookings | Same booking |
| D7 | Booking link | Re-open the booking page link later | Same booking, hotel confirmation when available |
| D8 | Expired selection | Wait 30+ minutes on checkout, then confirm | "This room hold has expired" → choose again |

## E. Cancellation (Admin)

| # | Test | Expected |
|---|---|---|
| E1 | Cancel a refundable booking | Admin → Hotel bookings → Cancel → status CANCELLED, fee / refund shown |
| E2 | Cancel a non-refundable booking | Warning before cancelling; cancelled, refund 0 |

## F. Safety

| # | Test | Expected |
|---|---|---|
| F1 | Production key | (Only if agreed) save a `prod_…` key | Mode Production; checkout shows "Online payment for hotels is coming soon" — **no booking possible** |
| F2 | Turn off | Admin → LiteAPI Enable OFF | Umrah / Hotels tabs show the quote form again |

## Common errors

| What you see | Usual cause |
|---|---|
| "Hotel booking is not available yet" | LiteAPI not enabled or no key in Admin |
| 401 in API Logs | Wrong key |
| "No rooms are available" (2001) | Nothing for those dates — try other dates |
| "The hotel system is slow to answer" | LiteAPI timeout — try again |
| Booking page "We're confirming your booking" | Book answer was slow; the page checks again automatically |
