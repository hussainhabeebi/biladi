# LiteAPI flights (sandbox) — setup and test cases

LiteAPI (Nuitée Connect) also supplies **flights**, with the same key as hotels. In **sandbox**
mode the customer pays with LiteAPI's payment form using a **test card** — no real ticket, no
money. Mark each case **Pass / Fail**; for a Fail add a screenshot of Admin → API Logs (supplier
**LITEAPI**). Never paste the API key anywhere.

## How it works

| Step | Website page | LiteAPI call |
|---|---|---|
| Search | Homepage Flights tab → `/search` (one way: LiteAPI fares mixed with TripJack) or `/search/journey` (round trip / multi-city: LiteAPI fares under "More fares") | `POST /flights/rates` |
| Price check | Select → `/air/checkout` | `POST /flights/verify` |
| Hold seats | Continue to payment | `POST /flights/prebooks` (opens the payment form) |
| Pay | LiteAPI / Stripe card form on the checkout page | — (Stripe) |
| Book | `/air/booking/<AF-…>?key=…` after payment | `POST /flights/bookings` with the payment's transaction id |
| Confirmation | same page, refreshes itself | `GET /flights/bookings/<id>` (PNR) |

**Price and profit:** the customer pays LiteAPI's price (taxes included). BILADI's profit on
flights is the **markup set in the LiteAPI dashboard** (flights settings). The Admin "Flight markup %"
only works if LiteAPI enables "margin editing" on the account; 0 = use the dashboard markup.
LiteAPI's own fee is 1% of the ticket (min 2 EUR, max 10 EUR).

**Safety:** with a **production** key (`prod_…`) the website **does not take flight payments**: the
money would go to LiteAPI's Stripe account, not BILADI's Saudi gateway. Customers see
"contact us on WhatsApp" instead.

## A. Setup

| # | Check | Where | Expected |
|---|---|---|---|
| A1 | Release API + Admin with this code | GitHub → Actions → Release - API + Admin from main | Workflow green |
| A2 | Turn flights on | Admin → Integrations → LiteAPI: key already saved (sandbox) → **Enable LiteAPI flight search** ON → Save | "Saved ✓"; note says "Flight checkout is ON in sandbox" |
| A3 | Website | Homepage → Flights → search | One way: LiteAPI fares ("taxes included") appear between TripJack fares and **Book Now** opens `/air/checkout`. Round trip / multi-city: a **More fares** section under the TripJack results; **Select** opens `/air/checkout` |

## B. Search

Sandbox has limited flights. LiteAPI recommends routes served by their test airline **"Nuitee Air"
(E2E)**; if a route returns nothing, try others (e.g. JFK → CDG, LHR → JFK, or the routes LiteAPI
lists in its dashboard) and dates 3–8 weeks ahead.

| # | Test | Expected |
|---|---|---|
| B1 | One way, 1 adult | List with airline, times, duration, stops, bags, refundable tag, price |
| B2 | Round trip | Each result shows Outbound and Return |
| B3 | Multi-city (2 flights) | Each result shows Flight 1 and Flight 2 |
| B4 | 2 adults + 1 child + 1 infant | Results; price covers everyone |
| B5 | Fare options | "N fare options" opens Saver / Flex etc. with different bags and price |
| B6 | Sort / Non-stop only | Order and list change |
| B7 | Logged | Admin → API Logs, supplier LITEAPI | `flights/rates (search)` listed |
| B8 | No flights | Route with no sandbox data | "No flights found…" message |

## C. Checkout and payment (sandbox)

| # | Test | Steps | Expected |
|---|---|---|---|
| C1 | Price check | Select a flight | Checkout with itinerary and total; yellow note if the airline changed the price |
| C2 | Validation | Leave fields empty / Arabic letters in name / child born too early | Can't continue; clear message |
| C3 | Passport | When the airline needs it | Passport number, expiry, issuing country required |
| C4 | Hold seats | Fill details → **Continue to payment** | Card form appears, reference **AF-…** shown |
| C5 | Pay | Card **4242 4242 4242 4242**, any future date, any 3 digits | Goes to "Your flight is booked" with airline PNR (may appear after a few seconds) |
| C6 | Admin | Admin → **LiteAPI flights** | Booking with SANDBOX tag, CONFIRMED, PNR, LiteAPI ref (FH-…) |
| C7 | LiteAPI dashboard | Sandbox → Bookings | Same booking |
| C8 | Booking link | Re-open the booking page link later | Same booking |
| C9 | Expired fare | Wait 30+ minutes on checkout, then continue | "This fare has expired" → search again |
| C10 | Not paid | Close the page on the card form | Admin shows it only with "Show unpaid checkouts"; no booking at LiteAPI |

## D. Safety

| # | Test | Expected |
|---|---|---|
| D1 | Production key (only if agreed) | Search works; checkout shows "Online payment for flights is coming soon" + WhatsApp — no payment possible |
| D2 | Turn off | Admin → LiteAPI flights OFF | Only TripJack fares are shown; no "More fares" section |

## Common errors

| What you see | Usual cause |
|---|---|
| "Flight booking is not available yet" | Flights not enabled in Admin, no key, or LiteAPI hasn't enabled flights (HTTP 403 in API Logs) |
| 401 in API Logs | Wrong key |
| No flights | Sandbox data is limited — try another route / date |
| "This fare has expired" | Offer older than its validity — search again |
| "We're confirming your flight" | Airline still confirming; the page checks again automatically |

## Not built yet

Cancellations / changes (do them in the LiteAPI dashboard for now), seat selection and extra bags,
Arabic text on these pages, and payment through BILADI's own Saudi gateway.
