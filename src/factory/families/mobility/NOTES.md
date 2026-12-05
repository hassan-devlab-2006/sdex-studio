# mobility family: what the generator renders

`mobilitySite(brand)` (gen.ts, exported as `build`) turns one brand JSON into one ForgeNode tree. Every page is a real route on export, and every text, image, colour and link is a normal editable node (tap it in the editor: text, image source, colour, or the `go` / `set` / `toggle` / `cartAdd` props).

Domains: autos, homes, classifieds, trips (car rental and travel). Modes: buy, rent, classified, book (copy comes from the brand's own labels).

## Pages
| route | page | content |
| --- | --- | --- |
| home | Home | nav with saved count, hero (headline, sub, two CTAs, optional sharp hero image), search panel (department chips + button), one row of 4 cards per department with "See all", optional services, brand story |
| browse | Browse | department tabs, filter chips, one grid per department, "Review saved" |
| item-N | One detail page per item | gallery (main photo + thumbs that swap it), name, sub, price (only if the real site publishes one), Contact/Reserve button, Save, spec rows (wrap, 170px cells), description, "More in <department>" cards |
| saved | Saved list | cart runtime: lines with +/- steppers, total (only when items carry prices), Clear, Contact, Keep browsing |
| enquire | Form | the brand's real form fields, submit goes to done and clears the saved list |
| done | Confirmation | back to home, back to browse |
| places | Directory | only when the brand has real places/agents; each row has a contact button |
| help | Accordion | only when the brand has a real FAQ |
| about | About | brand copy, points, two CTAs |
| account | Sign in | email + password inputs, button reveals the LOCKED note |

## Flows that work (no dead controls)
- Department chip (home) sets the department; the search button opens browse on it. Nav entries with `cat` open the right department.
- Filter chips toggle a flag; cards whose tags lack the match really hide. Clear resets.
- Card photo, title and View open that item's page; thumbs swap the photo; Save adds to the cart runtime (nav count updates); saved page steppers change quantity and total; Clear empties it.
- Enquire form fields are editable inputs; submit lands on done and empties the saved list.
- Help rows toggle open/closed.

## LOCKED (only these)
- Sign in (account page): the button shows "Sign in is switched off in this build." Enable here: gen.ts, comment `LOCKED: sign in`.
- Sending the enquiry and any payment: the form says it is switched off in its note; nothing is sent. Enable here: the enquire screen's submit action in gen.ts.

## Rules the generator enforces
- No placeholder art: a missing photo drops the image node; builders drop items without a photo.
- Cards in a row have equal height; photo, title, price and buttons sit on one line (spacer pushes buttons to the bottom).
- Photos use object-fit contain by default (whole photo, no crop); hero image contain with no text baked in.
- Visible text is never hedged: the generator blanks any description containing hedging or URL words; the check script rejects them in data.
- Badges only exist when the data carries the real one (none of the first four brands has one).
