# hosting family: what the generator renders

`hostingSite(brand)` / `build(brand)` returns one ForgeNode tree. Every text, image, colour and link is a normal editable node (tap it in the editor).

## Pages
| route | page |
| --- | --- |
| home | promo bar (only if the brand has one), nav, hero (split / center / wide banner), department tiles, domain search strip, featured plans, the brand's own feature blocks |
| dept-N | one page per department: crumbs, title and blurb, department tabs, equal-height plan cards (badge row, name, price block, description, CTA, Details link, feature list), view cart bar |
| item-N | one page per plan: photo (if real), price, description, Add to cart / View cart (or Get started for unpriced items), specification rows that wrap, included list, related plans |
| domains | live filter over the real TLD price list, Add to cart per row (only when the brand publishes it) |
| regions | the brand's real locations |
| support | FAQ accordion (real questions) and contact form that ends on the done page |
| about | the brand's own about text |
| cart | lines with + and -, subtotal, checkout button, empty state |
| checkout | order lines, total, name/email/company fields, Pay now |
| signin | email and password, Sign in |
| done | confirmation after the support form |

## Flows
Nav and every card, tab, crumb and footer link opens its page. Add to cart updates the nav badge, cart lines, steppers and totals. Domain search box on home and the domains page share one text key. Accordion rows toggle. The support form submits to done.

## LOCKED (payment and sign-in only)
- Payment: `Pay now` on checkout reveals a note marked `enable="payment"`. Enable here: replace the note with a payment provider.
- Sign in: `Sign in` on the signin page reveals a note marked `enable="auth"`. Enable here: connect an account service.
Nothing else is faked.
