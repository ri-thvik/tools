import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  IndianRupee,
  ExternalLink,
} from "lucide-react";

const PRESETS = [50, 100, 200];
const RAZORPAY_URL = "https://rzp.io/rzp/steeve";
const MIN = 1;
const MAX = 100000;
const money = (n) =>
  "₹" +
  Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number(n || 0) % 1 ? 2 : 0,
  });

export default function Support() {
  const [amount, setAmount] = useState(100);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(false);

  const raw = custom !== "" ? Number(custom) : amount;
  const twoDecimals = Math.abs(raw * 100 - Math.round(raw * 100)) < 1e-6;
  const valid =
    Number.isFinite(raw) && raw >= MIN && raw <= MAX && raw > 0 && twoDecimals;
  const value = valid ? Math.round(raw * 100) / 100 : null;

  function guard(e) {
    if (!valid) {
      e.preventDefault();
      setError(
        custom === ""
          ? "Choose a donation amount."
          : !Number.isFinite(raw) || raw <= 0
            ? "Enter a valid positive amount."
            : !twoDecimals
              ? "Use at most two decimal places."
              : `Enter an amount between ${money(MIN)} and ${money(MAX)}.`,
      );
      return;
    }
    setError("");
    setOpened(true);
  }

  return (
    <div className="support">
      <section className="support-hero panel">
        <span className="tile orange">
          <Heart />
        </span>
        <div>
          <h1>Support TOOLBOX</h1>
          <p>
            TOOLBOX is free, private and open for everyone. Voluntary donations
            help cover hosting and pay for the time spent building new tools.
            Donations unlock nothing: every tool stays completely free.
          </p>
        </div>
      </section>

      <div className="support-grid">
        <section className="panel donate-card">
          <h2>
            <IndianRupee /> Choose an amount
          </h2>
          <div className="amount-presets">
            {PRESETS.map((n) => (
              <button
                key={n}
                aria-pressed={custom === "" && amount === n}
                className={custom === "" && amount === n ? "primary" : ""}
                onClick={() => {
                  setAmount(n);
                  setCustom("");
                  setError("");
                  setOpened(false);
                }}
              >
                {money(n)}
              </button>
            ))}
          </div>
          <label className="custom-amount">
            Custom amount
            <div className="amount-input">
              <span>₹</span>
              <input
                type="number"
                inputMode="decimal"
                min={MIN}
                max={MAX}
                step="0.01"
                placeholder="Enter an amount"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  setAmount(null);
                  setError("");
                  setOpened(false);
                }}
              />
            </div>
          </label>
          <div className="donation-summary">
            <span>Your donation</span>
            <strong>{value ? money(value) : "—"}</strong>
          </div>

          <p className="notice">
            Razorpay opens a hosted payment page. The amount selected here is{" "}
            <strong>not sent automatically</strong> - enter or select{" "}
            {value ? money(value) : "your amount"} on the Razorpay page.
          </p>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          {valid && (
            <p className="confirm">
              You are supporting TOOLBOX. Continue to Razorpay to complete your
              voluntary contribution.
            </p>
          )}
          <a
            className="primary continue"
            href={RAZORPAY_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={!valid}
            onClick={guard}
          >
            Continue to payment <ArrowRight />
          </a>
          <small>
            Razorpay handles the entire payment. TOOLBOX never sees your card
            details, UPI PIN or bank password, and does not store donor
            information.
          </small>
          {opened && (
            <p className="opened-note" role="status">
              <ExternalLink size={16} />
              Razorpay opened in a new tab. Complete your contribution there.
              This page cannot confirm whether a payment was made.
            </p>
          )}
        </section>

        <aside className="panel support-notes">
          <h2>
            <Sparkles /> Where it goes
          </h2>
          <ul>
            <li>Hosting and bandwidth for the free tools.</li>
            <li>New tools and fixes for the existing ones.</li>
            <li>Testing on more browsers and devices.</li>
          </ul>
          <h2>
            <ShieldCheck /> Private by default
          </h2>
          <ul>
            <li>No account and no donor profile.</li>
            <li>No personal details are collected by TOOLBOX.</li>
            <li>Payment details are handled entirely by Razorpay.</li>
          </ul>
          <p className="muted">
            Donations are one-time and do not create a membership or change how
            any tool works. Read the <Link to="/privacy">privacy policy</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
