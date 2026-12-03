import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

/* Shown after creating a teacher or parent. Both roles get a portal login the
   moment their record is created, and this is the only time the temporary
   password is ever visible — it's stored hashed, so it can't be looked up
   later, only reset. Hence the copy buttons. */
export function CredentialsPanel({ portal, username, tempPassword }) {
  const [copied, setCopied] = useState("");
  const copy = (what, text) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(what);
      setTimeout(() => setCopied(""), 1500);
    });
  };
  return (
    <>
      <div className="sm-portal-badge"><KeyRound size={13} /> {portal} access created</div>
      <div className="sm-cred-box">
        <div className="sm-cred-row">
          <div>
            <span className="sm-subtle">Username</span>
            <div className="sm-mono">{username}</div>
          </div>
          <button className="sm-icon-btn" onClick={() => copy("u", username)} title="Copy username">
            {copied === "u" ? <Check size={15} /> : <Copy size={15} />}
          </button>
        </div>
        <div className="sm-cred-row">
          <div>
            <span className="sm-subtle">Temporary password</span>
            <div className="sm-mono">{tempPassword}</div>
          </div>
          <button className="sm-icon-btn" onClick={() => copy("p", tempPassword)} title="Copy password">
            {copied === "p" ? <Check size={15} /> : <Copy size={15} />}
          </button>
        </div>
      </div>
      <button
        className="sm-btn-ghost sm-btn-block"
        onClick={() => copy("both", `${portal}\nUsername: ${username}\nTemporary password: ${tempPassword}`)}
      >
        {copied === "both" ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy both</>}
      </button>
      <p className="sm-subtle" style={{ fontSize: 12 }}>
        They'll be asked to choose their own password the first time they sign in.
      </p>
    </>
  );
}
