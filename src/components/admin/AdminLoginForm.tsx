"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface AdminLoginFormProps {
  nextPath: string;
  initialError?: string | null;
}

export function AdminLoginForm({
  nextPath,
  initialError = null,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setError("Please enter both your administrator email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      if (response.status === 429) {
        setError(
          "Too many sign-in attempts. Please wait a minute before trying again.",
        );
        setSubmitting(false);
        return;
      }

      if (response.status === 403) {
        setError(
          "Sign-in request was rejected for this origin. Open the configured preview URL and try again.",
        );
        setSubmitting(false);
        return;
      }

      if (!response.ok) {
        setError("Invalid administrator credentials.");
        setSubmitting(false);
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Unable to reach authentication service. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <form className="admin-form" onSubmit={handleSubmit} noValidate>
      {error ? (
        <div className="admin-alert" role="alert">
          {error}
        </div>
      ) : null}

      <div className="admin-field">
        <label htmlFor="admin-email" className="admin-label">
          Email
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="admin-input"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
        />
      </div>

      <div className="admin-field">
        <label htmlFor="admin-password" className="admin-label">
          Password
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="admin-input"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={submitting}
        />
      </div>

      <button
        type="submit"
        className="button button-primary"
        disabled={submitting}
        style={{ marginTop: "0.35rem" }}
      >
        {submitting ? "Signing in..." : "Sign In"}
      </button>
    </form>
  );
}
