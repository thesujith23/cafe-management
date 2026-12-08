# AGENTS.md — Little Window Café

Notes for anyone (human or AI) working on this project: what it does, what already exists, and the
things that will trip you up. It is written to be read top to bottom before you change anything.

## What this project is

Little Window Café is a café ordering system built around QR codes on tables. A guest sits down, scans the
QR code on the table, gets the menu on their phone, orders, pays online, and then watches the order move
through the kitchen on a live tracker. On the staff side there is a console where the owner can watch
orders, manage the menu, look at the tables and read reports.

There is also a fairly elaborate front-of-house layer on top of that: an animated landing page and a 3D
café room that doubles as the public order board. That part is presentation, not business logic, but it is
where most of the visual work in this repo lives.

The client is React 19 with Vite, Tailwind CSS 4, React Router 7 and socket.io-client. The server is
Express 5 with Mongoose 9, Socket.IO 4, JSON web tokens for staff login and Razorpay for payments. Data
lives in MongoDB, either a local instance or an Atlas cluster, and the schema is defined directly in
`server/src/models` with no migration layer.

One thing that is easy to get wrong: the 3D café does not use Three.js from npm. An old copy of Three.js is
checked into `client/public/vendor/three.min.js`, loaded by a plain script tag in `client/index.html`, and
the scene reads it from `window.THREE`. Do not try to `import` from `three`; it is not installed.

## What a guest can do

A guest opens the table menu by scanning the table's QR code, which carries a signed token for that
specific table. The server validates the token, so an order cannot be placed against a table it did not
come from. The menu has 24 Indian café dishes across six categories, a pure-veg filter, and keyword search.
Each dish can be customised — regular or large, paid add-ons like extra cheese or an extra shot, and a free
text note for the kitchen — and the cart shows the full bill breakdown including CGST, SGST and service
charge.

Payment goes through Razorpay. Prices are always recalculated on the server, so a tampered browser cannot
change what is charged, and the payment signature is verified with HMAC-SHA256 before an order is allowed
into the kitchen. When real Razorpay keys are not configured the server falls back to a sandbox mode so the
whole flow can still be demonstrated.

After paying, the guest is on the tracker page at `/track/:token`, which shows a four-step rail
(received, accepted, cooking, ready) with a progress bar, the current stage with a running clock, and an
estimated ready time that turns into an overdue note if the kitchen falls behind. The page updates itself
over the socket as staff move the order along, and re-checks every twenty seconds in case a message was
missed.

At the table, visitors can also reserve a table up to ninety days ahead, from the landing page. The server
checks capacity and availability, and an unclaimed reservation is released half an hour after the booking
time.

## What staff can do

Staff sign in at `/admin/login`, which offers one-click presets for the demo accounts. The console at
`/admin` has four areas: an overview with key numbers, a live orders table, the table floor plan with QR
codes, and the menu catalog, plus reports on sales and popular dishes.

The live orders table is the operational heart of it. Each row shows the order, its table, the items and
the money, and a progress cell with the current stage, a bar, a clock and either an estimated ready time or
an overdue flag. In the inspector, every dish on the ticket has a tick the kitchen can use as it cooks, and
a bumped ticket has a button to send it back to the kitchen. Where an order is waiting on a decision there is a button to send it to the kitchen or
start cooking. Clicking a row opens an inspector with the full order, the payment details and the timeline
of every status change with the time and any note attached. The list refreshes every fifteen seconds
because the progress percentage is based on time, so it moves even when nobody clicks anything.

Moving an order forward is the normal path: waiting for payment, then new, accepted, preparing, ready, and
finally completed, with cancelled as the alternative ending. A ready order can also be sent back to
preparing when it was bumped too early; that clears the ready time, restarts the cooking clock and gives
the order a fresh estimate. Each move stamps a timestamp on the order and adds a row to the order history,
which is what the timeline reads.

The tables area shows six tables and can generate and download the QR code for each one, clear a table
when guests leave, and open a simulation link that behaves like the guest's phone. There is also a
printable page at `/admin/print-tables` for producing physical QR standees.

The console is split into `client/src/components/admin/`, one file per job, so the page itself is only
data loading, socket wiring, handlers and layout:

- `OverviewTab` — the KPI cards, shortcuts and last five orders.
- `OrdersTab` and `OrderProgressCell` — the filter pills, the live table, and the per-row progress readout.
- `OrderInspectorDialog` — the order drawer with its timeline, dish ticks and actions.
- `TablesTab` — the floor: table QR codes, seating, freeing, standees.
- `MenuTab` — the catalog with stock toggles, edit and delete.
- `ReportsTab` — the sales numbers.
- `TableQrDialog`, `MenuItemDialog` and `ActionDialog` — the three modals.

New console work follows the same shape: a component in that folder, props in, no shared mutable state.

## What visitors see on the website

The landing page at `/` is the introduction to the brand. It has an arched café window with layered
parallax that follows the pointer, a light switch that changes the time of day between morning, golden
hour and dusk, the four-step order told as a rail that pans sideways as you scroll, a food carousel that
turns the same way, and a booking room you pick a table and a time in. At the end, the window itself opens
outward and the page travels into the café, handing over to `/cafe`.

The ordering section is **the docket**, not another drawing of the room. `GuestJourney.jsx` is a pinned
260vh wrapper (sticky 100vh stage on ≥1101px, 200vh on ≥901×860px) holding one paper receipt under a brass
clip on the counter:
four rows, pre-printed and blank so nothing jumps as it fills. The landing paint loop writes `--how-p` on
`.lwc-how-pin` the way it writes `--hero-p` and `--gal-a`, and marks each `.lwc-docket-row` as
`data-printed` as the scroll reaches it — at fixed points along the pin where the stage is held, and by the
row's own position where it is not; that attribute is what runs the row's print-in and its stamp (`Opened`,
`Paid`, `In the pan`, `Ready`), so each animation happens once instead of restarting. A pointer listener
writes `--mx` / `--my` on the same pin, and the tiled wall, the ghost numeral, the ticket line and the shelf
read it at different rates; a phone has no cursor, so there the same variables are written from the scroll. Flat fills, one ink line, hard shadows, `--pop` overshoot on the
stamps; the only gradients are the lamp glow and the counter's light pool. Copy stays at four labels and
four lines of six to eight words, the guest-menu link lives in row 04, and Finnegan looks over the docket's
bottom edge (removable). Phones do not hold the receipt (it is taller than the screen), so the pin is off
there and the rows print and stamp one after another as they climb the viewport; under
`prefers-reduced-motion` every row and stamp is shown already printed. The tiled wall, the hanging tickets
and the shelf are shown at every width, only smaller below 1100px — do not bring back a sideways track, a
per-station `--sp`, a ruler or four separate scene drawings.

The booking section is `FloorPlanner.jsx`, **the host's chart**: a framed plan with six brass `.lwc-plate`
buttons pinned at the room's own table positions. Those come from `TABLE_SPOTS` in
`components/cafe/CafeScene.jsx` — x −7.6 / 0 / 7.6, rows at z 1.2 and 6.3 — normalised to `SPOTS` in the
component (22 / 50 / 78 across, 45 / 73 down), so TBL-001–003 are the counter row and TBL-004–006 the back
row. The chart also marks the kitchen and pass along the top, the counter top-right, the courtyard windows
down the left and the garden outside the right edge. **If a table moves in the 3D room, move it here too**:
the chart and the walkthrough are the same café. Status lives on the plate: free (bright brass, green dot),
seated (plate turned flat, dark band), reserved (rust face, lit dot, a cream "Reserved" slip and the held
time under the number), out of service (plate lifted, empty pin hole, "Closed"), and `checking` when the
API is unreachable — a normal, pickable plate with a pulsing tag, so a dead socket never traps a guest.
**Reserved is never painted as free, and its time is never thrown away**: the landing page keeps
`table.reservation` from `/api/tables` and from the socket, the plate and the reserved chip both print it,
and a booking accepted in this tab is written into local state (`onBooked` → `applyBooking`) so the plate
turns reserved even with no socket. Picking lifts the plate, dims the rest and clips its number into
`.lwc-reserve-slot`; the reservation card then takes the time. A slot nobody could sit down for — the
picked table's own booking, or a room with no free table — stays on the chip row in the same rust with
`data-state="reserved"` instead of greying out. After a booking the card keeps that state (step 1 reads
"reserved", step 2 the time, the button `Reserved · 7:30 pm`) rather than resetting to "No table yet";
picking another plate restores the normal flow. Two steps sit above the chips from
`serviceSlots(profile.hours)`; the button opens `BookingModal` with both the table and the slot —
`openBooking(tableId, startsAt)` in the landing page, `initialStartsAt` in the modal — and `toLocalInput` in
`utils/formatters.js` is still the only place a `datetime-local` string is built. A pick that goes stale
releases during render and says why. The plan and the reservation card share one stretched grid row
(`align-items: stretch`), so on a desktop they end on the same line instead of leaving a ragged gap; the
chart holds a fixed 660px width and the card's table ticket (`.lwc-reserve-slot`, `flex: 1 1 auto`) is what
absorbs the spare height. **Never describe the room as "four inside, two in the garden"**: all
six tables are inside; the garden is outside the windows.

Below 720px the header's five links collapse into a 44px menu button that opens a paper sheet from the
right (section links with one-line descriptions, the book CTA, and the live floor line). It locks the
page, keeps Tab inside, closes on Escape or the scrim, and returns focus to the button.

The café room at `/cafe` is the 3D scene: a planted courtyard, a counter with staff, six tables in two rows
of three, a concealed kitchen and a live order board. Tables in the scene can be clicked, guests are
animated from the counter to their table as orders progress, and the whole room serves as the public display
for the dining area. **It is the real café, built to scale**: `TABLE_SPOTS` in `CafeScene.jsx` is the table
layout, and the booking chart on the landing page is drawn from those same numbers — treat that plan as the
source of truth in both places rather than inventing a second café.

A first-time visitor can take a **guided tour** of that room: six stops that glide the same orthographic
camera to the whole room, a table in the back row, the counter, the kitchen and the pass, and wait for Next
rather than advancing on their own. The copy states the premise out loud — stop 01 is "This is our real
room.", stop 02 is "Six tables, two rows of three." — so the room reads as the café rather than as a demo
scene. Keep that framing, and never split the six tables into a garden: all of them are inside. The stops are data in `client/src/config/cafeTourStops.js`; the card is
`CafeTour.jsx`; the camera work is the `tourView` branch in `CafeScene.jsx`, which outranks an order focus
and a click so the guide never fights the room. It opens automatically on every visit, a moment after the room's opening glide (later when arriving from
the landing window), and it yields if the visitor has already clicked a table, the counter or the kitchen.
There is no "seen" flag any more, and no separate first-visit card: the guide is the only arrival card.
A "Guided tour" quick action replays it.

The guide card is a cartoon field guide: Finnegan (`FoxGuide.jsx`, drawn flat with the same palette as
`common/fox/FoxFaceIcon`) stands in one prop per stop inside an 88px ticket stub with the stop number
stamped in its corner, and the copy sits in its own paper bubble with a tail joining the two. On a
desktop it docks bottom-left (460px, `--cafe-card-inset`) so the room's centre stays clear; between 621px
and 900px it centres, and at 620px and below it is a bottom sheet with a 64px stub. Everything that
moves — the rise, the hop, the stamp, the staggered copy, the drawn underline, the pips, the bob, the
blink, the ear twitch, the steam, the bell, the paw — is CSS and stands still under reduced motion. Keep
**one** arrival card: opening the guide at mount means no intro card may ever share the slot again. All
stops must stay about two sentences (~180 characters), or the card grows tall enough to cover what it
is pointing at. The card focuses its heading on arrival (not per stop), and Escape/Hide returns focus to
the room canvas.

**Art direction lives at the top of `styles/design-system.css`.** One palette, one card surface, three
typefaces: Bricolage Grotesque for display, Instrument Sans for reading, DM Mono for labels and numbers
only, and Newsreader italic for the single editorial line per screen. Fox orange (`--lw-guide`) means "the
guide is talking" and nothing else. The café page's headings use the display face too; the Georgia rules
left in `cafe-world.css` belong to staff screens that are no longer reachable.

Landing sections fade in through `[data-reveal]` plus `.is-in`, driven by one `IntersectionObserver` in
`ProjectLandingPage`. Those sections are hidden until the class lands, so only use `data-reveal` on
sections further down the page, never on the hero or on anything above the fold. The only variant is
`data-reveal="stagger"` (children rise in sequence). **Never put a clip-path or mask on the element that
carries `data-reveal`**: a clipped element reports 0% intersection, the observer never adds `.is-in`, and
it stays invisible forever. The cutaway's curtain is the pattern to copy — `.lwc-cut-wipe` is a child that
clips, and `.lwc-cut.is-in` opens it.

On a desktop (≥901px) the hero is pinned inside `.lwc-hero-pin` for 124vh of travel, and the existing
`--hero-p` variable drives the door leaf, the sill plate, the glass sheen and the three title lines as you
scroll. The paint loop measures travel as pin height minus one viewport, so `--hero-p` reaches 1 exactly
when the pin releases instead of leaving a held-but-empty tail. Phones do not pin: the loop reads whether
the hero is really `sticky` and, where it is not, takes `--hero-p` from the hero's own position as it leaves,
so the door still opens instead of snapping to 1 on the first pixel. The window's tilt comes from the cursor
on a desktop and from the scroll on touch. The `FoodTurntable` section between the intro and Visit is **the food, turned**: the four plated dishes
(thali, dosa, cold coffee, brownie) as the café's own menu photos on a CSS-3D drum of four faces, 90°
apart, inside a pinned wrapper. The paint loop writes `--gal-a` (0° → −270°) against the pin exactly as
it writes `--hero-p`, so the hero and the drum are the only scroll-scrubbed elements on the page. Each
face carries its own caption inside the frame and no caption is ever hover-only — the old gallery hid
the descriptions until hover, which left phones with titles over half-dark photos. There is no
click-to-zoom: the turn is the interaction, so nothing important sits behind a tap. Behind the drum is
`.lwc-pass-wall`, the kitchen it comes out of: tiled wall, warm aperture, a brass ticket line with three
hanging slips, shelves of jars and plates, a light shaft and a counter edge with a light pool and contact
shadow under the drum, all reading `--gal-p` (0 → 1, written beside `--gal-a`) so the wall drifts at a
different rate than the tray turns. It is decoration: `pointer-events: none`, never over the photos, and it
is shown at every width — only its jars, slips and shadow get smaller under 901px. Below 901px the drum is
still the same 3D drum, turning on a 170vh pin against `--gal-a`, with `svh`-sized cards so the head, the
tray and the wall fit one phone screen (44svh cards under 720px tall); under reduced motion it is a still
2×2 grid. The pass elevation
this replaced was a fourth drawing of a room the page already shows three times, so do not bring
another view of the room back into this slot.

The Visit map is drawn in the page too — no key, no embed, no cookies — and it is an aerial view rather
than a diagram: tarmac with seams and speckle, kerbs with a lit and a shaded edge, cars seen from above,
pitched tiled roofs with chimneys, skylights and AC units, the café under its own roof with the striped
awning spread over the pavement, and a garden with mown stripes, layered tree canopies, a stone-edged
pond and two parasols. Every shadow falls the same way, because the light does. A trace of film grain
sits over the drawing; a walking route with a two-minute chip, street names, compass and scale, and a
live "n FREE" dot fed by the same `floor` data as the hero finish the plan. It is also operable: parking, the green door and the garden gate are
`role="button"` hotspots (Enter/Space/Escape, focus ring on the drawn ring) that describe themselves in a
small note card, and the plan zooms ± with a reset through a transform on one group. The SVG is
`role="group"`, never `role="img"`, because `img` would flatten the hotspots out of the accessibility
tree. The figure is fed by `VisitSection`'s `floor` prop; keep the `<title>`/`<desc>` narration describing
the plan and the route. Do not put a "tap a marker for details" hint or a "not to scale" caption back:
the legend, the scale bar and the pulsing marker already say it, and the map is meant to be looked at
rather than read.

Both of these are cosmetic and can be changed freely, as long as the arrivals keep working: the mist that
clears on arrival is drawn with gradients and opacity rather than a full-screen blur filter, because the
filter version stuttered on modest hardware. Keep it that way. Reduced-motion preferences are already
respected in `landing-window.css` and `customer-order.css`, so put new animation inside those rules.

## How to run it

Install and seed the server once, then start both halves:

```
cd server
npm install
npm run seed
npm run dev
```

```
cd client
npm install
npm run dev
```

The server is supposed to listen on port 5000 and the client on 5173, with Vite proxying `/api`,
`/socket.io`, `/uploads` and `/qrcodes` across to the server.

There is a catch in `server/.env`: it sets `PORT=0`, which tells the server to pick a random free port.
Everything then looks broken because the client is talking to 5000 and nothing is there. Start the server
with the port set explicitly instead:

```
PORT=5000 node src/server.js
```

Because of the way the environment file is loaded, a port set in the shell wins over the one in the file,
so this override is enough and you do not need to edit the file.

Demo accounts are `admin@cafe.com` with `admin123` for the owner, `counter@cafe.com` with `counter123` for
counter staff, and `kitchen@cafe.com` with `kitchen123` for the kitchen.

There is no test suite. The usual check is to run `npm run build` and `npx oxlint <file>` in `client/`, and
then exercise the endpoint you touched against the running server.

## Which pages exist

The routes are declared in `client/src/App.jsx`.

The landing page at `/` is `ProjectLandingPage`, and `/cafe` is `CafePage` with the 3D scene.

The guest menu is `CustomerMenuPage`, and it answers to both `/table/:token` and `/order/:token`. The
tracker is `OrderStatusPage` at `/track/:token`.

`/kitchen` and `/display` used to be their own pages and are now plain redirects to `/cafe`, because the
café room absorbed both jobs.

Staff pages are `/admin/login` for `AdminLoginPage`, `/admin` for `AdminDashboardPage`, and
`/admin/print-tables` for the printable QR cards.

Three page files are no longer reachable and are not imported anywhere: `KitchenKDSPage.jsx`,
`PublicDisplayPage.jsx` and the old `LandingPage.jsx`. They still build, so nothing complains, but do not
add features there unless you first give them a route.

## Where the server keeps things

Controllers live in `server/src/controllers` and are named by area: authentication, menu, orders, payments,
settings and tables. The routes in `server/src/routes` are mounted under `/api` by `app.js`, with a health
check at `/api/health`.

The models in `server/src/models` cover users, dining tables, QR tokens, menu categories and items, orders,
order history, payments, refunds, café settings, notifications and an audit log.

Two pieces of middleware matter in day-to-day work. The auth middleware provides `protect` and
`authorize`, with roles for owner, counter, kitchen and display. The QR middleware validates a table token
and also accepts the demo tokens `demo-token-TBL-001` through `-006`, which is how the demo tables work
without real printed codes.

## How order progress is decided

Everything about "how far along is this order" comes from one function, `describeProgress` in
`server/src/services/progressService.js`. It takes an order and the current time and returns nine things: the stage, a human label, a percentage, an estimated ready time, whether it is
late and by how much, how many dishes are ticked off against how many there are, and how long it has been
in the current stage.

The percentage follows fixed slices of the timeline. A new order sits at zero to eight percent, an accepted
order at eight to sixteen, cooking runs from sixteen to ninety and is interpolated across the estimated
prep time, a ready order sits at ninety to ninety-six, and a completed one at one hundred.

Cooking is the interesting slice. Each dish on the order can be ticked off by the kitchen through
`PATCH /api/orders/:id/items/:itemId`, which takes `{ isDone }` and simply flips the dish when the body is
empty. Whichever is further along inside the cooking slice wins — the clock or the ticked dishes — so a
ticket that is genuinely half cooked reads half cooked, and an order nobody touches still creeps forward.
Un-ticking a dish pulls the bar back, which is correct: that dish is in the pan again. The endpoint
refuses once the order is closed. Orders still
waiting for payment show zero, and a cancelled order keeps the value it had reached so the bar does not jump
backwards.

That descriptor is attached to every order payload the API returns — the guest's orders, the admin list,
the kitchen list, the display list, and the responses to status changes and cancellations — and it travels
along on the socket messages too. This is deliberate: clients display what the server calculated and never
work out percentages or dates themselves.

The timeline behind the order inspector comes from `GET /api/orders/:id/timeline`, which reads the order
history and returns a list of entries, each with the stage it moved to, a label for that stage, the time,
and any note. Rows are labelled by the server so the admin page does not need its own copy of the stage
names.

## Live updates

The socket layer in `server/src/sockets/index.js` puts connections into rooms. There is a room each for the
kitchen, the admin console and the display, plus a room per order and a room per table token.

The events are `order:new` when an order is created, `order:paid` after payment, `order:statusUpdate` and
`order:status:changed` as staff move an order, `order:items:update` when a dish is ticked off or put back,
`order:cancelled`, `order:served` and `table:statusUpdate` when a table changes state.

Clients join rooms with `joinRoom` from `context/SocketContext`, which emits `join:room` to the server. The
guest tracker joins the room for each order it is showing, the admin console listens on the admin room, and
the kitchen listens on the kitchen room. The guest tracker also keeps a twenty-second poll and the admin
list a fifteen-second one, purely as a safety net for missed messages and to let time-based percentages
move.

## House rules

Add a numbered entry to `CHANGES.md` for every change, saying what changed, why, and which files were
touched. The file is the running history of the project and it is expected to stay current.

CSS is organised by prefix so styles do not leak between pages: `lwc-` is the landing page, `order-` is the
guest order pages, `cafe-` is the 3D world, and `pixel-` and `staff-` belong to the console. Design tokens
live in `styles/design-system.css`.

All API calls go through `client/src/api/apiServices.js`, which is grouped by area and built on
`api/axios.js`. The axios instance resolves to `response.data` and rejects with a plain `Error` carrying
the server's message, so callers can rely on that shape.

For formatting money and dates use `client/src/utils/formatters.js`, which already has rupees, date and
time formatting, elapsed minutes, a duration formatter and the status colour configuration. Please do not
add a fourth way to format a time.

One Tailwind quirk in this setup: `bg-gradient-to-r` compiles to no background image at all, while other
gradients work. For progress bar fills, use an inline `linear-gradient` in the style attribute.

Finally, `PATCH /api/orders/:id/status` is deliberately unauthenticated. The public café room changes
orders without anyone logged in, so adding `protect` to that route breaks the room. If it needs securing,
give the room a real session first.

Two smaller things worth knowing. The guest tracking endpoint only returns orders from the last twenty-four
hours, so older seeded orders will not appear on the tracker. And the overview numbers in the console come
from a period-filtered stats endpoint, which is independent of the live orders list, so the two can
legitimately disagree — for example zero revenue today while dozens of past orders are listed.

## Where the history lives

`CHANGES.md` is the full, numbered record of what has been built and why. The landing page plan is in
`docs/plans/2026-11-15-landing-window.md`. If you are unsure how something came to be the way it is, those
two files will usually tell you.
