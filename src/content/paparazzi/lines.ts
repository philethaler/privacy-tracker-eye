// What the paparazzi's companies could do with your data, and what you can do.
// -----------------------------------------------------------------------------
// HONESTY NOTE: *who* is on the plane is real (an organisation whose trackers were
// detected on this page) and *what kind of field* it whispers about is real
// (classified from the field's type/label). The quotes on the Polaroid are
// scripted: they describe what ad-tech companies commonly do with that kind of
// data, not something the extension observed this company doing. Several lines
// per kind are picked at random so the same sentence does not repeat endlessly
// (cf. Anderson et al. 2015, polymorphic warnings reduce habituation).

import type { DisclosureKind } from "../../shared/types";

const LINES: Record<DisclosureKind, readonly string[]> = {
  email: [
    "An e-mail address! Now I can recognise you on every other site where you use it.",
    "Lovely. I'll hash that and match it with the shops you buy from.",
    "With this address I can link your accounts together. Thanks!",
  ],
  name: [
    "Nice to meet you. Now your profile has a name on it.",
    "A real name makes all my other notes about you much more valuable.",
    "Now I know who has been browsing all those pages.",
  ],
  phone: [
    "A phone number: that one rarely changes. I can follow you across apps with it.",
    "Your number links this visit to your phone. Very handy for me.",
  ],
  address: [
    "Your address tells me roughly how much you earn. Good for pricing.",
    "Now I know where you live. Local ads incoming.",
    "Street and postcode: I can link you to your household now.",
  ],
  birthday: [
    "Your birthday: now I know your exact age group for targeting.",
    "A date of birth is a great key to match you across databases.",
  ],
  gender: [
    "Noted. That changes which ads I show you.",
    "One more box ticked in your ad profile.",
  ],
  password: [
    "I can't read your password, but now I know you have an account here.",
    "Typing a password? So you're a customer now. Noted.",
  ],
  payment: [
    "A paying customer! Your shopping habits just got a lot more interesting.",
    "Payment details: now I know you actually buy things.",
  ],
  identifier: [
    "An official ID number. That is about as unique as it gets.",
    "With this number you are no longer anonymous anywhere.",
  ],
  "account-link": [
    "Connecting accounts? Now I can merge both profiles into one.",
    "Linked accounts mean I see you on both sides. Thank you!",
  ],
  preferences: [
    "Your interests are exactly what advertisers pay for.",
    "Hobbies noted. Expect ads for them on other sites soon.",
    "Thanks, now I know what to sell you.",
  ],
  other: [
    "Every little detail helps me complete your profile.",
    "I don't know exactly what that was, but I noted that you typed something.",
  ],
};

/** A kind-specific tip, shown above the general one. */
const TIPS: Partial<Record<DisclosureKind, string>> = {
  email:
    "Use an alias address (e.g. Firefox Relay or Hide My Email) so your accounts can't be linked through your e-mail.",
  phone: "Only give your phone number when it is really required. It is one of the hardest identifiers to change.",
  birthday: "If the field is optional, leave it empty. Often only your age (18+) matters, not the exact date.",
  address: "Only fill in your address when something actually has to be delivered.",
  gender: "If the field is optional, skip it. It's mostly used for ad targeting.",
  preferences: "Untick newsletters and interest boxes you don't need. They exist to build your ad profile.",
  "account-link": "Avoid \"Sign in with…\" and connected accounts unless you need them. They merge your profiles.",
  identifier: "Ask yourself whether this site really needs an official ID number.",
};

/** Always shown: something that works against every tracker on the page. */
export const GENERAL_TIP =
  "Block trackers: turn on Strict tracking protection in your browser settings, or install an open-source blocker such as uBlock Origin.";

export function pickLine(kind: DisclosureKind): string {
  const lines = LINES[kind] ?? LINES.other;
  return lines[Math.floor(Math.random() * lines.length)] ?? "";
}

export function tipFor(kind: DisclosureKind): string | null {
  return TIPS[kind] ?? null;
}
