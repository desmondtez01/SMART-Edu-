/* Page chrome wrapper. Styles live in styles/theme.css (imported once in main.jsx),
   scoped under `.sm-root`. */
export function Shell({ children }) {
  return <div className="sm-root">{children}</div>;
}
