/**
 * The guided tour, as data: six stops, each naming the part of the room it talks about.
 * Kept apart from the card so the page can ask "which view is stop 3?" without
 * importing a component — and so the card file only exports the card.
 *
 * The room is not an illustration of a café: it is a to-scale model of this one, and the
 * booking chart on the landing page is drawn from the same table coordinates. The copy
 * says that out loud rather than calling itself "a 3D plan", and it never splits the six
 * tables into a garden it does not have — all six are inside, in two rows of three.
 *
 * The card is 440px wide with a 72px drawing beside the copy, so every body is kept to
 * two sentences: the room is the thing being shown, and the card must never grow tall
 * enough to cover what it is pointing at.
 */

const TOUR_STOPS = [
  {
    key: 'room',
    title: 'This is our real room.',
    body: 'A to-scale model of the café you walk into: the same six tables, counter, pass and kitchen, in the same places. It is live, so what you see is the room right now.',
    view: { place: 'room' },
  },
  {
    key: 'tables',
    title: 'Six tables, two rows of three.',
    body: 'Numbered exactly as they sit here — the same numbers on the cards and on the plan you book from. Any table with nobody at it is free.',
    view: { place: 'table', tableId: 'TBL-005' },
  },
  {
    key: 'counter',
    title: 'The counter takes your order.',
    body: 'It stands at the end of the room, in the same place it does in the café. Scan the card on your table, order and pay once on your phone; the ticket starts here.',
    view: { place: 'counter' },
  },
  {
    key: 'kitchen',
    title: 'The kitchen cooks it fresh.',
    body: 'Behind the pass, where this room puts it. Your ticket reaches the cooks the moment payment clears, and nothing is cooked ahead.',
    view: { place: 'kitchen' },
  },
  {
    key: 'pass',
    title: 'The pass calls your table.',
    body: 'The ledge between kitchen and room, exactly where you just saw it. Finished plates wait here and are called by table; collect yours while it is still steaming.',
    view: { place: 'pass' },
  },
  {
    key: 'back',
    title: 'That is the whole room, at real scale.',
    body: 'The same plan you pick a table from on the home page. Book one from there and we hold it, or open the guest menu and order from the table you are in.',
    view: { place: 'room' },
  },
];

export default TOUR_STOPS;
