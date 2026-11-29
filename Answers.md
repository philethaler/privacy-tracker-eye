Q1: What works?

The eye and the miners respond clearly to what happens on the page. When the tracking changes, the eye grows bigger, so I could see right away that something had changed. The miners work well with the eye. When I start typing they run in, and when I stop they leave again. Because I already knew the extension was about tracking, this made it easy to feel that my input is being watched and carried away.

Q2: What does not work?

It gets annoying over time. The eye always jumps to the place where I am typing. I would definitely still notice it after a week, but mostly because it gets in the way. If I had it on for weeks, I think I would switch it off and maybe then i would blend it out completely. The miners are less annoying, but they are still a bit distracting.
t is hard to understand without prior knowledge. I only understood the eye and the miners because I knew beforehand that the extension is about tracking. Someone without that context, like my grandparents, would just see an eye and some little figures. They would probably feel watched, but they would not know that it is about companies collecting their data. A short explanation when the extension starts, or the first time the eye appears, would help a lot.
There is nothing I can do with the information. After seeing the eye, my reaction was. "Okay, they want to track me, but what now? Can they do that?" The extension shows that I am being tracked. It does not tell me whether that is allowed or what I can do about it.

I also noticed some smaller technical issues:

The Mock tracker intensity slider only updates the eye when I release it. It would be much clearer if the eye changed live while I move the slider.
After I reinstalled the extension without reloading the website, the tracking score dropped from 80% to 15%.
At first, the eye flew to the text I was typing even when that field was not selected. When I tried again later, it worked correctly.
After the first click, the eye sometimes did not align properly. It only moved to its corner after I clicked a button or something else.

Q3: The two most important problems

"The eye jumps to every field I type in, which is so annoying that I would turn it off after a few days."
"The eye and the miners show that I am being tracked, but they do not explain what is happening or what I can do about it."


Task 2: Five ideas

1. Whispers
When you fill in a field, the companies tracking the page "whisper" short comments as speech bubbles (optionally with sound) about the kind of data you are giving them, e.g. Google: "An e-mail address, perfect, now I can link all your accounts."
(The whispers only use what the extension really knows: which company tracks the page and what kind of field you are in, never the text you type.)
Sketch: see appendix

2. Arrows
Every time you type or click on a tracked page, an arrow appears pointing to where you can do something about it (e.g. browser privacy settings or an ad blocker), at most five per page; once all five are there they blink, and clicking one gives a short tip on what to do.
Sketch: see appendix

3. Speed bump
The first time you click into a very sensitive field (birthday, phone, payment) on a heavily tracked page, a small card asks "3 companies are watching this page. Do you really need to give your birthday here?" with the buttons "Fill anyway" and "Skip this field".
Sketch: see appendix

4. Receipt
When you leave a page (or click a button), a shop-style receipt slides out that lists what you gave away and to whom, e.g. "1x e-mail address, 1x birthday, 2x interests, paid to: Google, Amazon".
Sketch: see appendix

5. Data price tag
Next to every field you fill in, a small price tag shows roughly what that kind of data is worth to advertisers, and a running total in the corner adds up how much "value" you handed over on this page.
(The prices are estimates from published studies, not live market prices; we would say so in the report.)
Sketch: see appendix

Chosen ideas

Idea 1: Whispers (built as a "paparazzi plane")
This idea solves our second problem: instead of only showing that someone is watching, it shows who (the real companies tracking the page) and what they take (exactly the field I just filled in). While building it, we replaced the speech bubbles with something more visual: a small plane lands on the field, the companies climb out as paparazzi, take a photo of it and fly away. They leave a Polaroid behind; clicking it explains what the company could do with that data and what I can do about it. To avoid our first problem (annoyance), it only appears once per field, after I leave the field, and the Polaroid fades out by itself. It is honest because the companies and the kind of field are really detected; only the quote in the explanation is scripted, which we state in the report.

Idea 5: Data price tag (built as a "data vault")
We built the price tag as a little safe that is connected to the field with a hose: what I type is sucked in and green "+$" signs rise, more of them for more valuable data. This makes the consequence concrete (my data is worth money to someone) and is easy to understand even without prior knowledge, e.g. for our grandparents. Instead of exact prices (which are tiny and would make data look worthless) we use value levels based on published figures (Meta ~$57 per user in 2025, FT 2013 data prices) and say so in a small "Why $?" panel, which also shows what you can do.