import { createRoot } from "react-dom/client";
import "./styles/theme.css";
import "./styles/tenancy.css";
import "./styles/reportcard.css";
import "./styles/timetable.css";
import "./styles/billing.css";
import "./styles/overview.css";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { bootstrapNative } from "./platform/bootstrap";

bootstrapNative();

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
