/**
 * The food, turned — in front of the pass.
 *
 * The drum is unchanged: four real dishes on a CSS-3D square drum, turned by `--gal-a`,
 * captions inside each frame, a native photo strip on phones and a still grid without
 * motion. What changed is the wall behind it. The section used to be one radial green
 * gradient, so the drum floated in a void with nothing to say where it was.
 *
 * It is now hung where the kitchen hands food out: a dark tiled wall with a warm pass
 * aperture behind the tray, a brass ticket line with three order slips, a shelf of jars
 * on the left and a stack of plates and a bell on the right, and a counter edge with a
 * warm light pool under the drum. The paint loop writes `--gal-p` (0 → 1) beside `--gal-a`,
 * so the wall drifts by a different amount than the drum turns. All of it is decoration:
 * no layer takes a click or covers the photos, and none of it is built on phones.
 */

const DISHES = [
  {
    slug: 'chefs-special-thali',
    kicker: '01 · From the kitchen',
    title: 'A full plate',
    body: 'Curry, rice, bread and a bowl of dhal, sent from the kitchen while everything is still hot.',
    alt: 'A thali plate holding a folded dosa, a bowl of dhal, raita and a vegetable curry',
  },
  {
    slug: 'masala-dosa',
    kicker: '02 · Off the griddle',
    title: 'Straight off the griddle',
    body: 'Dosa folded at the pass, with sambar and two chutneys on the side.',
    alt: 'A long golden masala dosa on a white plate with two steel bowls of sambar and chutney',
  },
  {
    slug: 'cold-coffee',
    kicker: '03 · From the counter',
    title: 'Something cold',
    body: 'Cold coffee poured over ice at the counter, carried to your table.',
    alt: 'A glass of iced cold coffee seen from above, with ice cubes and a metal straw',
  },
  {
    slug: 'brownie-ice-cream',
    kicker: '04 · The sweet end',
    title: 'The sweet end',
    body: 'A dark chocolate brownie, cut thick and served in the same room it was baked in.',
    alt: 'A thick slice of dark chocolate brownie on a white plate',
  },
];

const FoodTurntable = () => (
  <section className="lwc-gallery" id="food" aria-labelledby="lwc-food-title" data-reveal>
    <div className="lwc-gallery-pin">
      <div className="lwc-gallery-stage">
        <div className="lwc-pass-wall" aria-hidden="true">
          <span className="lwc-pass-tiles" />
          <span className="lwc-pass-mark">Little Window</span>
          <span className="lwc-pass-aperture" />
          <span className="lwc-pass-line">
            <i /><i /><i />
          </span>
          <span className="lwc-pass-shelf is-left">
            <i /><i /><i />
          </span>
          <span className="lwc-pass-shelf is-right">
            <i /><i />
            <b />
          </span>
          <span className="lwc-pass-shaft" />
          <span className="lwc-pass-shadow" />
        </div>

        <header className="lwc-gallery-head">
          <div>
            <span className="lwc-kicker">From the kitchen</span>
            <h2 id="lwc-food-title">What comes out of the little window.</h2>
          </div>
          <p>Four plates, four hours of the day. Scroll, and the tray turns.</p>
        </header>

        <div className="lwc-gallery-drum" role="list" aria-label="Dishes from the kitchen">
          {DISHES.map((dish, index) => (
            <figure
              className="lwc-dish"
              style={{ '--face': index }}
              role="listitem"
              key={dish.slug}
            >
              <img
                src={`/images/menu/${dish.slug}.jpg`}
                alt={dish.alt}
                width="960"
                height="720"
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
              <figcaption className="lwc-dish-cap">
                <span>{dish.kicker}</span>
                <h3>{dish.title}</h3>
                <p>{dish.body}</p>
              </figcaption>
            </figure>
          ))}
        </div>

        <p className="lwc-gallery-note" aria-hidden="true">
          <span />
          Scroll to turn the tray
        </p>
        <span className="lwc-pass-floor" aria-hidden="true" />
      </div>
    </div>
  </section>
);

export default FoodTurntable;
