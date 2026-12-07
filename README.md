# GardenFit website

Static Astro site: Home, Zone Finder, Garden Calendar, Support, Privacy Policy.

- `npm run dev` / `npm run build` (output in `dist/`; host it at the domain root).
- `npm test`: zone lookup and exported data checks.
- `npm run data`: regenerate `public/data/zip/` and `src/data/regional.json` from
  `../GardenFit/Resources/catalog.sqlite`. Run after the catalog changes, then update the
  expected values in `tests/` if needed. The site build does not need the catalog.
