# morfe.studio

Temporary "under construction" home for [Morfe Studio](https://morfe.studio) — branding, textile development, tech packs and websites for clothing brands.

A single static page served by GitHub Pages on the custom domain `morfe.studio`. It reuses the Bauhaus visual system from the [profile README](https://github.com/morfemartin): the MORFE logotype and the arched door cut from the Morfe seal, which opens onto "coming soon".

```bash
python3 -m http.server 8000   # preview locally at http://localhost:8000
```

Built by [Martin Alejandro Morfe Carballo](https://github.com/morfemartin).

## Client previews

| URL | Contents | Source |
| --- | --- | --- |
| [morfe.studio/arrivearuba/](https://morfe.studio/arrivearuba/) | Arrive Aruba storefront preview (video hero) | [arrive-aruba-store-preview](https://github.com/morfemartin/arrive-aruba-store-preview) |
| [morfe.studio/arrivearuba-3d/](https://morfe.studio/arrivearuba-3d/) | Arrive Aruba storefront with the 3D window Journey | [arrive-aruba-3d-journey](https://github.com/morfemartin/arrive-aruba-3d-journey) |

Both folders are generated. Don't edit them here: rebuild from the source repositories with `shopify-export/build.mjs`, using `--base /arrivearuba` or `--base /arrivearuba-3d --journey <3d repo> --journey-url /arrivearuba-3d/journey/`, then copy the output in. For the 3D build, also copy the Journey files (`figma-hero.css`, `journey-organic.css`, `vendor/gsap.min.js`, `vendor/ScrollTrigger.min.js` and `preview-assets/{figma-hero,journey-organic,fonts}`) into `arrivearuba-3d/journey/`. The build writes the Journey script itself (`journey-organic.storefront.js`) together with `journey-autoplay.js`.
