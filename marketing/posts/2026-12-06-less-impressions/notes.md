# Less impressions? (carousel, 6 Dec 2026)

- Topic: "how to get more impressions on website", hook B: "Less impressions? Your website might be invisible on Google." Keyword: SCAN.
- 5 slides (1080×1350): hook with a search-results example where yoursite.com is "Not shown" → 1 can't find (sitemap, indexing) → 2 blocking by mistake (noindex, robots.txt) → 3 titles don't match searches (before/after title; schema helps Google understand) → CTA.
- Accuracy: no promise of more impressions or rankings. Schema is worded as "helps Google understand", not as an impressions boost. Pagelyt's scan does check sitemap, noindex/robots and titles (web/lib/scan).
- Files: carousel.html → slide-1..5.png (Instagram), carousel-linkedin.pdf (LinkedIn document post), peerlist.html → peerlist-16x9.png.
- Render: `CHROME=/opt/pw-browsers/chromium node ../../../assets/instagram/tools/shoot.mjs shoot.json`, then rebuild the PDF from the PNGs (see the commit for the Pillow snippet, same as assets/linkedin/tools/make-pdf.py).
