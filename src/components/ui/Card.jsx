export function Card({ title, eyebrow, right, children }) {
  return (
    <section className="sm-card">
      {(title || right) && (
        <div className="sm-card-head">
          <div>
            {eyebrow && <div className="sm-eyebrow">{eyebrow}</div>}
            {title && <h3>{title}</h3>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}
