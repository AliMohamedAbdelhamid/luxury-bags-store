"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface AdminSignOutButtonProps {
  className?: string;
}

export function AdminSignOutButton({
  className = "admin-signout-btn",
}: AdminSignOutButtonProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSignOut = async () => {
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: "{}",
      });

      if (!response.ok) {
        setErrorMessage("Could not end session cleanly. Please try again.");
        setSubmitting(false);
        return;
      }

      router.replace("/admin/login");
      router.refresh();
    } catch {
      setErrorMessage("Network error while signing out. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        className={className}
        disabled={submitting}
        onClick={handleSignOut}
      >
        {submitting ? "Signing out..." : "Sign Out"}
      </button>
      {errorMessage ? (
        <p
          role="alert"
          style={{
            margin: "0.45rem 0 0",
            fontSize: "0.78rem",
            color: "var(--nude)",
          }}
        >
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
