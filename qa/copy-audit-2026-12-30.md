# Copy + path audit, 2026-12-30 evening

Joey: no internal language to parents, every path leads somewhere useful,
clear place warnings, nobody buys the wrong letter. Plain parent voice:
"Works anywhere. The letter adapts to your place."

## Internal language removed (every page)
- "No dead ends, no wrong-province trap" -> "Works anywhere. The letter adapts to your place."
- "letter insert / local insert / your insert" -> "the right letter for your place"
- "universal core / core pack / core tools / one core" -> "works in any school / the pack / free tools"
- "generic letter" -> "letter that works anywhere / for any school"
- "location-free" -> "works anywhere"
- "Want the whole system?" -> "Want everything in one folder?"
- "accommodation menu" -> "classroom support ideas"; 504 page now explains
  "classroom supports (schools call them accommodations)" before using the term
- "Ontario has no ADHD exceptionality category" -> plain explanation, IEP defined
- Sample/notify/checkout emails and suggestion chip rewritten in parent words
- Screener result next-steps dynamic copy fixed (QA now scans page source too)

## Path fixes
- Buy form asks "Where is your child's school?" with a live confirmation of
  exactly which letter the pack includes. Another place requires naming it.
  Wrong pick can be swapped free by email, stated before checkout.
  PayPal cancel returns to #buy, not the top of the page.
- US/Ontario letter pages show a "Quick check" banner when the saved place
  does not match the page, linking to the right letter and the anywhere letter.
- Footer links now say US IEP letter / US 504 checklist / Ontario IPRC letter
  on every page, so place is clear before the click.
- Thanks page no longer sells the pack again: header is support email, sticky
  CTA is the free letter, free tools are explicit buttons.
- Sample form asks where the school is, in plain words, synced with the
  place switcher and the buy form.

## QA gate additions (qa/visual-qa.mjs)
- Internal-language blocklist on visible text and page source/dynamic copy
- Every internal link and anchor fetched and verified, every run
- Buy place select + confirmation must exist and be filled
- Mismatch banner tested: Ontario on US page, US on Ontario page, US on US page
- 23 runs: 8 pages x mobile/desktop, landing in 4 places, 3 mismatch cases
