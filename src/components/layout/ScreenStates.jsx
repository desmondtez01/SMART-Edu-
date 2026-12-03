import { AlertCircle, Stamp, X } from "lucide-react";

export function LoadingScreen() {
  return (
    <div className="sm-loading">
      <Stamp size={28} strokeWidth={1.5} />
      <span>Opening the register…</span>
    </div>
  );
}

/* Shown when the dataset can't be loaded at all (storage unavailable or corrupt). */
export function ErrorScreen({ message = "We couldn't open the register.", onRetry }) {
  return (
    <div className="sm-loading" role="alert">
      <AlertCircle size={28} strokeWidth={1.5} style={{ color: "var(--rust)" }} />
      <span>{message}</span>
      {onRetry && (
        <button className="sm-btn" type="button" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}

/* Non-blocking notice: the UI updates optimistically, so a failed save needs to be visible. */
export function SaveErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="sm-auth-error" role="alert" style={{ margin: "10px 20px 0", justifyContent: "space-between" }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <AlertCircle size={14} /> {message}
      </span>
      <button className="sm-icon-btn" type="button" onClick={onDismiss} title="Dismiss">
        <X size={15} />
      </button>
    </div>
  );
}
