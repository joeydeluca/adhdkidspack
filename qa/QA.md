# Visual QA gate — mandatory after every change

Joey, 2026-12-30: "I don't want to catch this again make sure you test after each change."
Cause that day: a late contrast rule forced navy text on every hero CTA, so the ghost
"See the $29 pack" button was navy-on-navy (1.00:1), and the meeting-folder list was
white-on-white. Both invisible, both shipped. This gate exists so that cannot recur.

## Run it

Before push (local files):

    node qa/visual-qa.mjs

After deploy (live, logged-out):

    node qa/visual-qa.mjs https://adhdkidspack.com

Exit code 1 = do not ship / fix and redeploy. Screenshots land in
`qa/screenshots/` (mobile + desktop, every page, landing in any/us/on/ca),
machine report in `qa/report.json`. Look at the home mobile + desktop
screenshots with your own eyes before reporting done — the script catches
contrast/empty/overflow, your eyes catch ugly.

## What it checks

- Every page: `/`, `/adhd-test/`, `/iep-request-letter-adhd/`,
  `/504-accommodations-adhd/`, `/iprc-request-letter-ontario/`,
  `/school-help-letter/`, `/meeting-prep-checklist/`, `/thanks/`
- Mobile 390x844 and desktop 1280x800, logged-out, fresh profile
- Landing additionally in each location: Everywhere / US / Ontario / Elsewhere
- Visible text contrast vs effective background, WCAG AA (4.5:1, large text 3:1)
- Empty or unlabelled buttons, links, inputs
- Horizontal overflow, elements past the right edge
- Location paths show only their own insert cards

## Manual checklist (script cannot judge these)

- [ ] Hero: both buttons readable, one clear primary action
- [ ] Plain English first, jargon explained after, journey obvious in 5 seconds
- [ ] Free sample prominent, $29 pack visible, sticky CTA not covering content
- [ ] Support email is support@adhdkidspack.com, no other brand anywhere
- [ ] GA tag G-J7N62H3L1K present, PayPal $29, custom carries location insert
- [ ] Screener/letters: "not a diagnosis / not legal advice" present
- [ ] Share links and OG tags point at the canonical https URL

## Rules

- No change ships without a green local run. No deploy is "done" without a
  green live run plus eyeballed screenshots.
- A new page gets added to PAGES in visual-qa.mjs in the same change.
- Never fix contrast by adding a broad `!important` color rule for a whole
  section — that is exactly what broke the ghost button. Scope it.

Note: in the Muse sandbox the egress proxy MITMs TLS, so live visual runs ignore cert errors there; verify the cert separately with curl/openssl (system CA) when reporting live.
