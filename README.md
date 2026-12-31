# ADHD Kids Pack
Standalone kill-test site. Parent-facing school meeting + assessment prep pack, $29 one time.
Free in-browser tools: IEP request letter (US), 504 accommodations list, IPRC request letter (Ontario).
No account, stores no child data, educational templates only, not medical or legal advice.
Hosting: GitHub Pages, custom domain adhdkidspack.com (Namecheap order 223802230, active to 2027-12-30). Support email support@adhdkidspack.com (forwarding to joeydeluca123@gmail.com pending Namecheap setup) until neutral mailbox exists.
Kill criteria (14 days): pass 500 targeted visitors / 50 emails / 10 paid orders. Kill <200 visitors, <5% signup, or 0-2 paid despite signups.

## QA gate (mandatory)
After every change: `node qa/visual-qa.mjs` before push, then `node qa/visual-qa.mjs https://adhdkidspack.com` after deploy. Green + eyeballed screenshots or it is not done. See qa/QA.md.
