# Frontend update – December 2026

This lists the website and admin panel changes needed for the latest backend update and the client's latest requests. Part A depends on the new backend. Part B is frontend-only and can start now. Part C lists features that are coming later. Do not build those yet.

The base API URL is the same as before. All responses keep the `{ success, message, data }` shape.

---

## Part A – Changes that use the new backend

### A1. Residential address on checkout

Add a **Residential address** field to the "Your details" step, next to first name and last name. Make it required in the form.

Send it in `bookingPersonDetails`:

```json
"bookingPersonDetails": {
  "firstName": "John",
  "lastName": "Smith",
  "email": "john@example.com",
  "phoneNumber": "0412345678",
  "residentialAddress": "12 Example St, Launceston TAS 7250"
}
```

- One text field is enough. Maximum 300 characters.
- The backend accepts the booking without it so checkouts already in progress keep working. The form must still require it.
- The address is returned on the booking in `bookingPersonDetails[0].residentialAddress`. Show it on the booking confirmation screen and in the admin booking detail view.

### A2. Airport transfer

The admin can now change the airport transfer's name, price, description and hours, and switch it on or off. Nothing about it may be hard-coded.

Read it from `GET /api/bookings/extras` → `data.airportShuttle`, or from `GET /api/settings` → `data.airportTransfer`. Both return the same object:

```json
{
  "enabled": true,
  "name": "Launceston Airport Transfers",
  "price": 30,
  "type": "FLAT_FEE",
  "description": "Launceston Airport pickup and drop-off transfer",
  "availableFrom": "08:00",
  "availableUntil": "22:00"
}
```

Do this:

1. **Remove every hard-coded `$30`**, including the one in the reservation table/form. Show `price` from the API. If `price` is `0`, show **Free** instead of `$0.00`.
2. **If `enabled` is `false`**, hide the airport transfer option everywhere. Never send `airportShuttle: true`.
3. **Show `description`** under the option so customers know what the service is.
4. **Show the hours**, for example "Available for pickups between 08:00 and 22:00".
5. **If the chosen pickup time is outside `availableFrom`–`availableUntil`**, disable the option and show the hours. If the customer then changes the pickup time to one outside the hours, untick the option and run the estimate again.
6. The backend also checks this. If the transfer is switched off or the time is outside the hours, `POST /api/bookings/estimate` and `POST /api/bookings` return `400` with a message such as `Launceston Airport Transfers is only available for pickups between 08:00 and 22:00`. Show that message.
7. The estimate now also returns `pricing.airportShuttle` (`{ name, price }` or `null`). `pricing.airportShuttlePrice` is still returned. When the transfer is selected, the `pricing.summary` line appears even when it is free.

### A3. Cancellation policy (now editable)

The free cancellation window is no longer fixed at 24 hours.

Read it from `GET /api/bookings/extras` → `data.cancellation`, or from `GET /api/settings` → `data.cancellation`:

```json
{
  "freeCancellationHours": 24,
  "policy": "Free cancellation up to 24 hours before pickup."
}
```

- Replace every hard-coded "24 hours" / "free cancellation" text with `policy`, or build it from `freeCancellationHours`. That covers checkout, booking confirmation, the manage-booking page, FAQ and footer.
- Show `policy` with line breaks kept (CSS `white-space: pre-line`).
- The estimate's `pricing.freeCancellationHours` now uses the admin value.
- The cancel response now includes `data.cancellation.freeCancellationHours` with `isFreeCancellation` and `hoursUntilPickup`. The window is now counted from the pickup date **and time** in Tasmanian time.

### A4. Terms and conditions (now editable)

Read them from `GET /api/settings` → `data.terms`, or from `GET /api/bookings/extras` → `data.terms`:

```json
{
  "acknowledgement": "I acknowledge that I have read, understood and agree to the TasDrive Rentals Terms and Conditions",
  "content": "Full terms text…",
  "updatedAt": "2026-12-04T10:00:00.000Z"
}
```

- **Terms and Conditions page:** render `content` as plain text with line breaks kept (`white-space: pre-line`). Do not render it as raw HTML. If `content` is empty, show the current static terms as a fallback until the client enters their own.
- **Checkout tick box:** use `acknowledgement` as the label, and link "Terms and Conditions" to the terms page. Keep sending `acceptedTerms: true`.
- Optionally show "Last updated" from `updatedAt`.

### A5. Admin panel – new "Site Settings" page

Add one page to the admin panel where the client manages these settings.

- Load: `GET /api/admin/settings` (admin token). This returns every field below.
- Save: `PATCH /api/admin/settings` (admin token). Send only the fields that changed. At least one field is required.

| Section | Field | Input | Rules |
|---|---|---|---|
| Airport transfer | `airportTransferEnabled` | On/off switch | boolean |
| | `airportTransferName` | Text | 2–80 characters |
| | `airportTransferPrice` | Number (AUD) | 0 or more. 0 = free |
| | `airportTransferDescription` | Textarea | Up to 1000 characters |
| | `airportTransferStartTime` | Time picker | `HH:mm`, 24-hour |
| | `airportTransferEndTime` | Time picker | `HH:mm`. Must be after the start time |
| Cancellation | `freeCancellationHours` | Number | Whole number, 0–720 |
| | `cancellationPolicy` | Textarea | Up to 5000 characters. Leave empty to use the automatic sentence |
| Terms | `termsAcknowledgement` | Text | 10–500 characters |
| | `termsAndConditions` | Large textarea | Plain text. Line breaks are kept |

Validation errors come back as `400` with `errors: [{ field, message }]`. Show each message next to its field. Show a success toast on `200`.

Example save:

```json
PATCH /api/admin/settings
{
  "airportTransferPrice": 0,
  "airportTransferStartTime": "06:00",
  "airportTransferEndTime": "21:00",
  "freeCancellationHours": 48
}
```

A change applies to new estimates and bookings straight away. Existing bookings keep the airport transfer name and price they were booked with.

### A6. Cars without a driver can now be booked

- A car with no assigned driver is bookable. The "This car does not have an assigned driver" message is gone from the API. Remove any frontend copy of it.
- `driverInfo` is `null` on the estimate and booking when the car has no driver. Hide the driver section in that case, without showing an empty box.

### A7. Sold-out vehicles

The backend already keeps booked vehicles in the search results instead of removing them.

- When a car has `soldOut: true` (from `/api/cars`, `/api/cars/search` or the estimate), keep showing it in the vehicle table/fleet list with a clear **Sold Out** badge for those dates.
- Disable its **Select / Book** button.
- Do not filter sold-out cars out on the frontend.

### A8. Booking confirmation emails

No frontend work is needed. Customers now get a professional HTML email with the booking reference, vehicle photo and details, pick-up and return, price breakdown, payment status, driver details (including residential address) and the cancellation policy. Please check the **booking confirmation screen** shows the same information so the two match: reference, vehicle, pick-up/return, price summary, total, payment option/status, renter details and residential address, and cancellation policy.

---

## Part B – Frontend-only changes the client asked for

These don't need any backend change.

1. **Social links:** link the client's Facebook and Instagram pages in the header/footer (ask the client for the exact URLs). **Remove LinkedIn** everywhere.
2. **"Return at the same time" tick box:** add it under the return time picker on the reservation form.
   - When ticked, set the return time to the pickup time and hide or disable the return time list.
   - Keep it in sync if the pickup time changes while it is ticked.
   - Send the value as `returnTime` as usual, then run the estimate again.
3. **Fleet page:** remove the numbers before each vehicle category, so it shows just `Sedan`, `SUV`, `7 Seater`, and so on.
4. **Contact page:** change the heading "Talk to a real person" to **"Contact Us"**.
5. **Toyota Corolla photos (hatchback and sedan):** make them fit their image boxes like the other vehicles. Use the same fixed aspect-ratio container and `object-fit: cover` (or `contain` with a matching background, whichever the other cards use). If the source images are badly cropped, re-upload better images from the admin car edit page.

---

## Part C – Coming later (do not build yet)

The backend for these isn't ready yet. Separate instructions will follow.

- Per-kilometre charges and free included kilometres for commercial vehicles
- Vehicle quantities (booking more than one of the same vehicle type)
- Enquiry and accident replacement vehicle forms submitted through the website
- Assigning a driver to a booking from the admin bookings page

---

## QA checklist

- [ ] Checkout requires a residential address and it appears on the confirmation screen and admin booking view
- [ ] No hard-coded `$30` anywhere; price `0` shows as "Free"
- [ ] Airport transfer is hidden when switched off in admin settings
- [ ] Airport transfer is disabled for pickup times outside its hours, with the hours shown
- [ ] Airport transfer description is visible
- [ ] Cancellation text everywhere comes from the API and changes when the admin changes the hours
- [ ] Terms page shows the admin's text; checkout tick box uses the API sentence
- [ ] Admin Site Settings page loads, saves, and shows validation errors per field
- [ ] Cars without a driver can be booked; no empty driver section
- [ ] Sold-out cars stay visible with a "Sold Out" badge and cannot be selected
- [ ] Facebook and Instagram links work; LinkedIn is removed
- [ ] "Return at the same time" sets and keeps the return time equal to the pickup time
- [ ] Fleet categories show no numbers
- [ ] Contact page says "Contact Us"
- [ ] Corolla hatchback and sedan photos fit like the other vehicles
