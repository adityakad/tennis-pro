import { Link } from "react-router-dom";

/** The challenge review nobody wants to lose. */
export default function NotFound() {
  return (
    <section className="review">
      <svg viewBox="0 0 800 420" role="img" aria-label="A ball mark just outside the line">
        <rect width="800" height="420" className="review__out" />
        <path className="review__in" d="M0 420V0h430l-120 420z" />
        <path className="review__line" d="M430 0h34L344 420h-34z" />
        <path className="review__path" d="M800 10Q620 60 560 236" pathLength="1" />
        <ellipse className="review__mark" cx="548" cy="250" rx="46" ry="24" transform="rotate(-24 548 250)" />
      </svg>
      <div className="review__call"><b>Out</b><span>by 404 mm</span></div>
      <h1>That page missed the line.</h1>
      <Link to="/" className="btn btn--ball btn--big">Play it again from the start</Link>
    </section>
  );
}
