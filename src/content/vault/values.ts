// How valuable each kind of data is to the tracking industry — as "+$" signs.
// -----------------------------------------------------------------------------
// HONESTY NOTE: these are relative tiers (1 = cheap … 5 = very valuable), not
// prices. Exact per-person prices are tiny and vary wildly; showing "$0.0005"
// would suggest the data is worthless. What the tiers encode:
//
//   * Basic demographics (age, gender, location) are the cheapest data there
//     is: about $0.0005 per person in the Financial Times' 2013 analysis of
//     data-broker prices.
//   * Identifiers that link you ACROSS sites and apps (e-mail, phone, postal
//     address, connected accounts) are worth more, because they let separate
//     profiles be merged into one.
//   * Interests / purchase intentions are what advertisers bid on, so they rank
//     above plain demographics.
//   * Payment data and official ID numbers are the most valuable (and the most
//     dangerous in the wrong hands).
//   * Passwords score 0: they are not traded by advertisers, and the safe does
//     not pretend otherwise.
//
// The tier ordering is the authors' own judgement based on the sources above;
// it is not a measurement. The panel next to the safe says so.

import type { DisclosureKind } from "../../shared/types";

export const VALUE_TIER: Record<DisclosureKind, number> = {
  password: 0,
  other: 1,
  gender: 1,
  name: 1,
  birthday: 2,
  preferences: 2,
  email: 3,
  phone: 3,
  address: 3,
  "account-link": 4,
  payment: 5,
  identifier: 5,
};

/**
 * Rough value in US cents that a company might get out of one entry of each
 * kind, shown as the running total on top of the safe. OUR OWN ESTIMATE, scaled
 * from the tiers above so the numbers are visible (a real per-item price would
 * often be a fraction of a cent): it shows *relative* value, not a market price.
 */
export const CENTS: Record<DisclosureKind, number> = {
  password: 0,
  other: 1,
  gender: 1,
  name: 2,
  birthday: 3,
  preferences: 4,
  email: 6,
  phone: 6,
  address: 5,
  "account-link": 12,
  payment: 25,
  identifier: 25,
};

/** 7 -> "7¢", 123 -> "$1.23". */
export function formatCents(cents: number): string {
  const c = Math.round(cents);
  return c < 100 ? `${c}¢` : `$${(c / 100).toFixed(2)}`;
}

/** Shown in the "Why $?" panel. */
export const WHY_LINES: readonly string[] = [
  "Every \"+$\" is one unit of value: the more a kind of data helps to identify or target you, the more signs rise.",
  "Meta earned about $57 per user in 2025, almost all of it from ads (Meta FY2025 results / Statista).",
  "One fact on its own is cheap (age, gender and location: about $0.0005 per person, Financial Times 2013). The value comes from linking many facts to one person, which is why e-mail and phone numbers rank high.",
  "The number of signs and the cents per kind of data are our own estimate based on these sources, not a live price.",
];

export const ACTION_LINES: readonly string[] = [
  "Leave optional fields empty.",
  "Use an alias e-mail address (e.g. Firefox Relay) instead of your real one.",
  "Turn on Strict tracking protection in your browser, or install an open-source blocker such as uBlock Origin.",
];
