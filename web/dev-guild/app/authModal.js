"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "./components";
import { PRODUCT_DOMAIN, PRODUCT_NAME } from "../lib/brand.js";

const PROVIDER_META = {
  github: {
    label: "Continue with GitHub",
    short: "GitHub",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.31.1-2.73 0 0 .84-.27 2.75 1.05a9.3 9.3 0 0 1 5 0c1.91-1.32 2.75-1.05 2.75-1.05.55 1.42.2 2.47.1 2.73.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.27 10.27 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z" />
      </svg>
    ),
  },
  apple: {
    label: "Continue with Apple",
    short: "Apple",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.37 12.62c-.02-2.05 1.68-3.04 1.75-3.09-.96-1.4-2.45-1.59-2.97-1.61-1.26-.13-2.47.74-3.11.74-.64 0-1.63-.72-2.69-.7-1.38.02-2.66.81-3.37 2.05-1.45 2.51-.37 6.22 1.03 8.26.69 1 1.51 2.12 2.59 2.08 1.04-.04 1.43-.67 2.69-.67 1.25 0 1.61.67 2.7.65 1.12-.02 1.83-1.01 2.51-2.01.79-1.15 1.12-2.27 1.14-2.33-.02-.01-2.17-.83-2.19-3.37h-.08ZM14.32 6.5c.57-.7.96-1.66.85-2.63-.82.03-1.83.55-2.42 1.24-.53.61-.99 1.6-.87 2.54.92.07 1.86-.46 2.44-1.15Z" />
      </svg>
    ),
  },
  google: {
    label: "Continue with Google",
    short: "Google",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M21.8 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.52Z" />
        <path fill="#34A853" d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.92-1.8-5.73-4.21H2.86v2.64A10.22 10.22 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.27 13.74A6.13 6.13 0 0 1 5.95 12c0-.6.11-1.19.32-1.74V7.62H2.86A10.22 10.22 0 0 0 1.78 12c0 1.65.4 3.21 1.08 4.38l3.41-2.64Z" />
        <path fill="#EA4335" d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.76 2 12 2a10.22 10.22 0 0 0-9.14 5.62l3.41 2.64c.81-2.41 3.07-4.21 5.73-4.21Z" />
      </svg>
    ),
  },
};

export function providerBadgeLabel(provider) {
  const map = { github: "GitHub", apple: "Apple", google: "Google", email: "Email", phone: "Phone" };
  return map[provider] || provider || "Account";
}

export function MultiProviderAuth({
  providers: initialProviders = [],
  demoMode = false,
  account = null,
  onSignedIn,
  onSignOut,
  returnTo = "/",
}) {
  const [providers, setProviders] = useState(initialProviders);
  const [channel, setChannel] = useState("email");
  const [destination, setDestination] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("input"); // input | verify
  const [maskedDest, setMaskedDest] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (initialProviders && initialProviders.length) {
      setProviders(initialProviders);
      return;
    }
    fetch("/api/auth/methods")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d.providers)) setProviders(d.providers); })
      .catch(() => {});
  }, [initialProviders]);

  const byId = Object.fromEntries((providers || []).map((p) => [p.id, p]));
  const otpProvider = byId[channel] || { configured: false, available: demoMode, demoFallback: demoMode, envVars: [] };

  function switchChannel(next) {
    setChannel(next);
    setStep("input");
    setDestination("");
    setCode("");
    setDemoCode("");
    setError("");
    setNotice("");
  }

  function startOAuth(providerId) {
    setError("");
    const info = byId[providerId];
    if (info && !info.available) {
      setError(`${PROVIDER_META[providerId]?.short || providerId} OAuth is not configured on this server (${(info.envVars || []).join(", ")}).`);
      return;
    }
    const url = `/api/auth/oauth/${providerId}?returnTo=${encodeURIComponent(returnTo || "/")}`;
    window.location.assign(url);
  }

  async function requestCode(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, destination }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send verification code.");
      setMaskedDest(data.maskedDestination || destination);
      setDemoCode(data.demoCode || "");
      setStep("verify");
      setNotice(
        data.demoCode
          ? `Demo mode: code generated for ${data.maskedDestination}.`
          : `6-digit code sent to ${data.maskedDestination}.`,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, destination, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Invalid verification code.");
      setStep("input");
      setCode("");
      setDemoCode("");
      setNotice(`Signed in via ${providerBadgeLabel(channel)}.`);
      if (onSignedIn) onSignedIn(data.account);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mp-auth">
      {account ? (
        <div className="mp-account-card">
          <div className="mp-account-head">
            <span className="mp-account-avatar" aria-hidden="true">{(account.name || "U")[0].toUpperCase()}</span>
            <div className="mp-account-meta">
              <strong>{account.name}</strong>
              <span>{account.email || account.phone || account.handle || account.id}</span>
            </div>
            <span className="mp-pill ok">{providerBadgeLabel(account.provider)}{account.demo ? " · Demo" : ""}</span>
          </div>
          {onSignOut ? (
            <button type="button" className="mp-btn-secondary" onClick={onSignOut}>
              Sign out account
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mp-oauth-stack" role="group" aria-label="OAuth sign-in providers">
        {["github", "apple", "google"].map((id) => {
          const meta = PROVIDER_META[id];
          const info = byId[id] || { configured: false, available: demoMode, demoFallback: demoMode };
          return (
            <button
              key={id}
              type="button"
              className={`mp-oauth-btn provider-${id}${!info.available ? " disabled" : ""}`}
              onClick={() => startOAuth(id)}
              aria-disabled={!info.available}
            >
              <span className="mp-oauth-icon">{meta.icon}</span>
              <span className="mp-oauth-label">{meta.label}</span>
              <span className={`mp-pill ${info.configured ? "ok" : info.demoFallback ? "demo" : "muted"}`}>
                {info.configured ? "Live" : info.demoFallback ? "Demo" : "Unconfigured"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mp-divider"><span>or sign in with a verification code</span></div>

      <div className="mp-otp-tabs" role="tablist" aria-label="Verification code method">
        <button
          type="button"
          role="tab"
          aria-selected={channel === "email"}
          className={channel === "email" ? "mp-tab active" : "mp-tab"}
          onClick={() => switchChannel("email")}
        >
          Email OTP
          {!byId.email?.configured && byId.email?.demoFallback ? <span className="mp-tab-tag">Demo</span> : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channel === "phone"}
          className={channel === "phone" ? "mp-tab active" : "mp-tab"}
          onClick={() => switchChannel("phone")}
        >
          Phone SMS
          {!byId.phone?.configured && byId.phone?.demoFallback ? <span className="mp-tab-tag">Demo</span> : null}
        </button>
      </div>

      {!otpProvider.available ? (
        <div className="mp-hint">
          {channel === "email" ? "Email OTP" : "Phone SMS OTP"} is not configured on this server.
          Set {(otpProvider.envVars || []).join(", ")} to enable it.
        </div>
      ) : step === "input" ? (
        <form className="mp-otp-form" onSubmit={requestCode}>
          <input
            type={channel === "email" ? "email" : "tel"}
            inputMode={channel === "email" ? "email" : "tel"}
            autoComplete={channel === "email" ? "email" : "tel"}
            placeholder={channel === "email" ? "you@example.com" : "+1 (415) 555-0199"}
            aria-label={channel === "email" ? "Email address" : "Phone number"}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            required
          />
          <button type="submit" className="mp-btn-primary" disabled={busy || !destination.trim()}>
            {busy ? "Sending…" : channel === "email" ? "Send Email Code" : "Send SMS Code"}
          </button>
        </form>
      ) : (
        <form className="mp-otp-form" onSubmit={verifyCode}>
          <div className="mp-otp-dest">
            <span>Code sent to <strong>{maskedDest}</strong></span>
            <button type="button" className="ios-text-btn" onClick={() => { setStep("input"); setCode(""); setDemoCode(""); }}>
              Change
            </button>
          </div>
          {demoCode ? (
            <div className="mp-demo-code">
              <span>Demo code: <strong>{demoCode}</strong></span>
              <button type="button" className="pill-btn primary" onClick={() => setCode(demoCode)}>
                Use code
              </button>
            </div>
          ) : null}
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="6-digit code"
            aria-label="6-digit verification code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          <button type="submit" className="mp-btn-primary" disabled={busy || code.length !== 6}>
            {busy ? "Verifying…" : "Verify & Sign In"}
          </button>
        </form>
      )}

      {notice ? <div className="mp-notice">{notice}</div> : null}
      {error ? <div className="err">{error}</div> : null}
    </div>
  );
}

export function AccountAuthModal({ open, onClose, providers, demoMode, account, onSignedIn, onSignOut }) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Sign in to ${PRODUCT_NAME}`}>
      <div className="sheet mp-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <button type="button" className="ios-text-btn" onClick={onClose}>Close</button>
          <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <BrandMark size={15} decorative dotColor="var(--outgoing)" />
            <span>{account ? `${PRODUCT_NAME} Account` : PRODUCT_NAME}</span>
          </strong>
          <span className="mp-head-spacer">{demoMode ? "Demo" : ""}</span>
        </div>
        <div className="sheet-body mp-sheet-body">
          <p className="mp-subtitle">
            {demoMode
              ? `Public ${PRODUCT_NAME} demo stays open — test all 5 sign-in methods interactively below.`
              : `Sign in to ${PRODUCT_NAME} (${PRODUCT_DOMAIN}) with GitHub, Apple, Google, Email OTP, or Phone SMS.`}
          </p>
          <MultiProviderAuth
            providers={providers}
            demoMode={demoMode}
            account={account}
            onSignedIn={(acct) => {
              if (onSignedIn) onSignedIn(acct);
            }}
            onSignOut={onSignOut}
          />
        </div>
      </div>
    </div>
  );
}
