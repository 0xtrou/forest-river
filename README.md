# Forest River

[Play Forest River](https://opensource.solo.engineer/forest-river)

Pilot a fishing boat along a streaming river in a WebGL 2 browser. Use the on-screen Goozz UI controls to change the boat, camera and weather. The river features a waterfront district, mountain forests, wildlife, Zeus and Odin, a dragon, a Kraken and a river guardian.

## Development

Use Node.js 22.12+ and run `npm ci` followed by `npm run dev`. Run `npm run build` to produce static files in `dist`. Serve that directory at `/forest-river/`. The production host uses the included Vercel rewrite with the files staged under that prefix.

## Credits and reuse

The application code is MIT licensed. This adaptation of [Sierra Water by Rehan](https://patch.gg/rehan/sierra-water) adds endless navigation, changing weather, an interactive controller and new encounters. The upstream artwork and sound design use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep the [notice](sierra/NOTICE.md), [credits](sierra/CREDITS.md) and [audio attribution](sierra/WATER-AUDIO.md) with redistributions.

The GLB models in sierra/src/models and sierra/src/rainforest were generated with Tripo Studio from custom reference images or text prompts and optimized with glTF Transform. The MIT license covers code only.
