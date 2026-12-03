import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "../../components/ui/Wordmark";
import { RegisterSchoolForm } from "./RegisterSchoolForm";
import { RegistrationSuccess } from "./RegistrationSuccess";

/* Public self-serve onboarding: register → see the new School ID → land in the workspace. */
export function RegisterSchoolScreen({ registry, addSchool, onBack, onOpenWorkspace }) {
  const [result, setResult] = useState(null);

  const handleRegistered = async (res) => {
    await addSchool(res.school);
    setResult(res);
  };

  return (
    <div className="sm-login sm-login-wide">
      <div className="sm-login-head">
        <Wordmark className="sm-wordmark-lg" />
        <h1>{result ? "You're all set" : "Register a school or center"}</h1>
        <p>{result ? "Your workspace has been created." : "Create your SKYschool workspace in a minute — start with a free trial."}</p>
      </div>
      <div className="sm-auth-card">
        {result ? (
          <RegistrationSuccess result={result} continueLabel="Open my workspace" onContinue={() => onOpenWorkspace(result.session)} />
        ) : (
          <>
            <button className="sm-link-btn" type="button" onClick={onBack} style={{ marginBottom: 6 }}><ArrowLeft size={13} /> Back to sign in</button>
            <RegisterSchoolForm registry={registry} onRegistered={handleRegistered} />
          </>
        )}
      </div>
    </div>
  );
}
