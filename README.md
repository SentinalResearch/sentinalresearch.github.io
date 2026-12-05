# Sentinal Research — Website

Static site for **Sentinal Research**, an open research project. Plain HTML and JS: no build step and no dependencies.

```
index.html               Home
research.html            Research (papers and notes)
knowing-or-luck.html     Paper: Separating knowing from luck in small code models
same-answer-twice.html   Note: Bit-reproducible greedy decoding
projects.html            Projects
sentinal.html            Sentinal
coder-0.html             Coder-0 (with the playground)
huginn.html              Huginn
about.html               About
404.html                 Not-found page
sentinal/index.html      Redirect from the old /sentinal/ address
assets/dc-lite.js        Small runtime that renders each page's template and animation
assets/                  Favicons and social images
```

Each page is generated from the design canvas: its markup lives in `<template id="dc-tpl">` and its animation logic in the
`Component` class at the bottom of the page. `assets/dc-lite.js` renders the template with the values that class returns,
so the site matches the design exactly. The light/dark choice is remembered across pages.

## Publish on GitHub Pages
Push to `main`; the workflow in `.github/workflows/static.yml` deploys the repository root.

## Local preview
```bash
npx serve .    # or: python3 -m http.server
```
