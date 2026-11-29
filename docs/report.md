# Assignment 3: Privacy Tracker Eye: Making Tracking Felt

**Group 7:** Benjamin Pfister, Phil Solenthaler · **Fork:** https://github.com/philethaler/privacy-tracker-eye (tag `submission`)

## Task 1: Trying it out

**Q1: What works?** The eye and the miners react clearly to the page: when tracking increases, the eye becomes more intense, so a change is noticeable at once. The miners complement it well: they run in when we start typing and leave when we stop, so we *feel* that our input is being watched and carried away.

**Q2: What does not work?**

- **It gets annoying.** The eye jumps to every field we type in. After a week we would notice it mainly because it gets in the way, and would probably switch it off. The miners are less intrusive but still distracting.
- **It is hard to understand without prior knowledge.** We understood it only because we knew the extension is about tracking. Our grandparents would feel watched, but would not know that companies are collecting their data.
- **There is nothing to do with the information.** Our reaction was: "Okay, they track me, but what now? Is that allowed?"
- **Smaller issues:** the *Mock tracker intensity* slider only updates on release; after reinstalling without reloading, the score dropped from 80 % to 15 %; the eye sometimes flew to an unselected field or needed a second click to return.

**Q3: Our two problems**

1. *"The eye jumps to every field I type in, which is so annoying that I would turn it off after a few days."*
2. *"The eye and the miners show that I am being tracked, but they do not explain what is happening or what I can do about it."*

## Task 2: Five ideas (sketches in the appendix)

1. **Whispers:** When you fill in a field, the companies tracking the page whisper in speech bubbles what they could do with that data, e.g. Google: *"An e-mail address, now I can link all your accounts."*
2. **Arrows:** Each time you type or click on a tracked page, an arrow (at most five per page) points to where you can act, such as privacy settings or an ad blocker, and shows a short tip when clicked.
3. **Speed bump:** Before you fill in a sensitive field (birthday, phone, payment) on a heavily tracked page, a card asks *"3 companies are watching. Do you really need to give your birthday here?"* with *Fill anyway* and *Skip this field*.
4. **Receipt:** When you leave a page, a shop-style receipt lists what you gave away and to whom: *"1× e-mail, 1× birthday, 2× interests. Paid to: Google, Amazon"*.
5. **Data price tag:** Each field you fill in shows roughly what that kind of data is worth to advertisers, and a running total adds it up.

**Chosen: idea 1 and idea 5.** Both use only what the extension really detects, and each fits into one folder in the time available.

- **Whispers** addresses problem 2: it shows *who* is watching (only companies detected on the page) and *what* they take (the field just filled in). To avoid problem 1, it appears once per field and only after the field is left, so it never gets in the way while typing.
- **Data price tag** makes the consequence concrete ("my data is worth money to someone") in a way our grandparents would understand. A short tip panel answers "what now?".

## Task 3: Our prototypes

Each has its own folder and its own switch in the panel. In our version, *Show the eye* hides only the eye, so each feature can be shown on its own.

**Paparazzi plane** (`src/content/paparazzi/`), our version of *Whispers*. Speech bubbles looked too much like ordinary pop-ups, so we made the idea more visual. When you leave a filled-in field, a private jet in the colours of the biggest tracker lands on it. One paparazzo per detected company gets out, photographs the field (it flashes white) and flies away. A Polaroid stays pinned to the field with a camera icon, the field's title and the companies; clicking it explains what such a company could do with the data and gives tips (alias e-mail, strict tracking protection, ad blocker).

**Data vault** (`src/content/vault/`), our version of the *Data price tag*. While you type, a safe appears beside the field, connected by a hose, and sucks in your input as generic data chips. Green "+$" signs rise above it, more for more valuable data (name 1, e-mail 3, payment 5). An LED display on the safe shows an estimated total in cents for the whole visit. A "Why $? · What can I do?" panel explains the values and gives tips. Passwords get no safe, because advertisers do not trade them.

<div class="shots"><figure><img src="screenshots/paparazzi-photo.png" alt="Paparazzi plane"><figcaption>Paparazzi plane: Google's jet has landed on the name field, the paparazzo takes the photo.</figcaption></figure><figure><img src="screenshots/vault-sucking.png" alt="Data vault"><figcaption>Data vault: the phone number is sucked into the safe; the total for the visit is 13¢.</figcaption></figure></div>

**Honesty and privacy (rules 3 and 4).**

- **Real:** the companies, the kind of field and the number of characters typed. If no tracker is detected, no plane comes.
- **Scripted:** the quotes in the Polaroid panel describe common ad-tech practice, not something observed on the page, and the panel says so.
- **Estimated:** the "+$" levels and cents, based on published figures (Meta earned about $57 per user in 2025; basic demographics sell for about $0.0005 per person, Financial Times 2013). The panel says these are not live prices.
- **Private:** neither feature reads, stores or sends what is typed. The safe's total is kept only as a number in the extension's local storage.

**Left out:** whispering speech bubbles (replaced by the plane) and exact per-item prices (replaced by estimated levels).

## Declaration of support and tools

- **Coding agent:** We used **Claude Code** (Anthropic, Claude Opus 5.5). It explained the code base, helped word our rough notes as five ideas, implemented both prototypes following the miners template, tested them automatically in Firefox and Edge, recorded the demo video and screenshots, and drafted this report from our answers.
- **Our own work:** the observations in Task 1, the ideas and their selection, and the design decisions taken while testing (plane instead of speech bubbles, a jet instead of a propeller plane, a real-looking safe, the cents counter, the Polaroid layout).
- **Reflection:** The agent made iterations very fast; our role shifted to testing, judging look and feel, and checking honesty (e.g. labelling estimates clearly). First versions rarely looked as we had imagined and needed several rounds of concrete feedback.
- **Other support:** [none / describe].
- **Sources:** Meta Platforms, *Q4 and Full Year 2025 Results* (2026); Statista, *Meta's average revenue per user* (2026); Financial Times, personal-data price calculator (2013); Anderson et al., *How Polymorphic Warnings Reduce Habituation in the Brain*, CHI 2015.

---

## Appendix: Sketches

| | |
|---|---|
| ![1 Whispers](sketches/1-whispers.jpg) **1 · Whispers** | ![2 Arrows](sketches/2-arrows.jpg) **2 · Arrows** |
| ![3 Speed bump](sketches/3-speed-bump.jpg) **3 · Speed bump** | ![4 Receipt](sketches/4-receipt.jpg) **4 · Receipt** |
| ![5 Data price tag](sketches/5-data-price-tag.jpg) **5 · Data price tag** | |
