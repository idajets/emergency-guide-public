# Content format

One Markdown file per topic, in a folder per area (`medical/`, `survival/`, `germany/`).
Start each file with front matter like this:

```
---
id: cpr                        # unique, lowercase, dashes; link to it with [CPR](cpr)
title: CPR (adult, child, baby)
title_de: Wiederbelebung       # optional, shown when the app is in German
category: medical              # medical, survival, germany (see categories.json)
lang: en                       # optional, defaults to en; use de for a German page
translationOf: cpr             # optional, on a German page: the English page it translates
summary: One line shown in lists and used by search
tags: [cpr, not breathing, wiederbelebung]
order: 1                       # optional position in its list
---
```

Body: plain Markdown (headings, lists, `- [ ]` checklists, **bold**, tables, `>` warning blocks).
The app makes no network calls, so web links show as text only. Link other pages with `[text](page-id)` and phone numbers with `[112](tel:112)`.
End with a `Sources: ...` line, then `In an emergency call 112.` as the very last line.

Which home-screen tile a page appears under is set in `categories.json` (a tile lists its page ids, or takes every page whose category matches its id).

After adding, renaming or editing a file, rebuild and fix any warnings:

    python3 /home/box/shared/emergency-app/scripts/build_index.py

That regenerates `index.json` and `bundle.js`, which is what the app actually reads.
