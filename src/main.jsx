import { createRoot } from "react-dom/client";
import "./styles/theme.css";
import "./styles/tenancy.css";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
