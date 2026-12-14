import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section className="hero">
      <p className="eyebrow">404</p>
      <h1>Out of bounds.</h1>
      <p className="hero__lead">That page doesn't exist.</p>
      <div className="hero__actions">
        <Link to="/" className="btn btn--primary">Back to home</Link>
      </div>
    </section>
  );
}
