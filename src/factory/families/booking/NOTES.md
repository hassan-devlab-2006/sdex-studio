# booking family: what the generator renders

`bookingSite(brand)` returns one ForgeNode tree. Every page is a real route on export, every button
lands somewhere, and every text, image, colour and link is a normal editable node (tap it in the
editor: text, image source, colour swatch, or the `go` / `set` / `toggle` / `cartAdd` props).

## Pages (10)

| route | page | what is on it |
| --- | --- | --- |
| `home` | Home | promo bar, nav with basket badge, hero (headline, sub, two CTAs, photo), search panel (3 fields, place/night/guest chips, search button), three featured listings, three offers, brand story |
| `results` | Search results | result title and count, live search summary (place, nights, guests), filter chips, six listing cards with photo, rating, tags, price or rates action, per-card View |
| `detail` | One page per listing | gallery (1 large + 2 thumbs), name, area, rating, address, phone, check-in, check-out, about, policy, facilities, room cards with Select/Selected, extras with Add to basket |
| `book` | Booking form | guest fields, arrival chips, add-on rows, summary card (hotel, room, stay, arrival, basket lines with +/- steppers, add-ons total), confirm |
| `done` | Confirmation | booked state, back to hotels, back to the basket |
| `offers` | Offers | the brand's real offers as cards with a button each |
| `places` | Directory | every hotel/property with address and a View hotel button |
| `account` | Sign in | email and password fields, sign-in button, locked note |
| `help` | Help | question and answer accordion |
| `about` | About | brand story, points, two CTAs |

## Flows that work

- **Search**: place, night and guest chips write flags; the search button opens the results page, which
  shows the same choice in its summary line.
- **Filter**: each chip toggles a flag; listings that lack the feature carry `!flag` and really hide.
  Clear resets every filter.
- **Pick a listing**: a card or a directory row sets `hotel=<id>` and opens `detail`, so each listing has
  its own page (6 listings = 6 detail pages in one tree).
- **Pick a room**: Select sets `room=<id>`; the same card switches to Selected and the booking summary
  names the room.
- **Basket**: add-ons and extras use `cartAdd`, the nav badge uses `cartCount`, the summary uses
  `cartList` with working +/- steppers and `cartTotal` for the add-ons total. Confirm runs `cartClear`.
- **Empty states**: the basket line disappears and "Nothing added yet" appears when the basket is empty,
  including after confirming.
- **Accordion**: a question row toggles its answer.
- **Locked pages**: the sign-in button reveals the locked note instead of pretending to sign in.

## LOCKED

Only two things are locked, both marked in the tree so the integrator can find them:

- **Sign in**: `enable="auth"` on the locked note in `account` and on the note in `book`.
- **Payment**: `enable="payment"` on the locked row under the confirm button in `book`.

Nothing else is faked: no payment form, no card fields, no invented booking reference. No page carries
disclaimer or template wording: the confirmation page shows the booked state in the brand's own voice.

## Wiring

The integrator adds one entry per brand in the shared registry:

```ts
import { bookingSite } from "./families/booking/gen";
import type { BookingBrand } from "./families/booking/schema";
const booking = (list: BookingBrand[]) => list.map((b) => ({
  id: "brand_" + b.id,
  name: b.name,
  domain: "booking",
  domainLabel: "Booking",
  blurb: b.blurb,
  build: () => bookingSite(b),
}));
```

## Missing photos

A photo that has no real source is dropped from the layout: `photo()` renders the block only when the
data names a real image from the brand's own site. It never renders a letter tile, an icon in a box,
a neutral tile or another photo standing in for the missing one, and no photo is ever shared between
two brands. The same rule holds in the stripped variant: every image block is dropped, none is
replaced by a placeholder. A brand that cannot supply its own photos is replaced, not padded.

## Known codegen limits the generator works around

- `showIf` cannot sit on an `Icon` node: the exporter writes `hidden` onto the `<svg>` and TypeScript
  rejects it. Put the condition on a wrapping Row instead.
- Font stacks must use single-word families; quotes are stripped when Tailwind classes are generated.
- `go` only becomes a link for `^[a-z0-9-]+$` route ids that the tree actually defines, so every route
  name here is lowercase and reachable.
