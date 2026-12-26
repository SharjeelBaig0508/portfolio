# Portfolio

[![Sharjeel Baig, Senior Software Engineer. Backends, data apps and AI tools.](public/preview.png)](https://sharjeel-baig-2gv.pages.dev)

The source of my portfolio site: **[sharjeel-baig-2gv.pages.dev](https://sharjeel-baig-2gv.pages.dev)**

It's a static [Astro](https://astro.build) site with one serverless API, hosted on Cloudflare Pages. There is no UI framework, and the animated tree is drawn on a plain canvas.

## How it fits together

```mermaid
flowchart LR
    Browser -->|loads| Site[Static Astro pages]
    Browser -->|POST /api/rollup| Fn[Pages Function]
    Fn --> Logic[src/lib/rollup.js]
    Dev[Astro dev server] --> Logic
    Tests[Node test runner] --> Fn
```

The API logic lives in one file, which production, local development and the tests all use.

## The API

`POST /api/rollup` takes flat rows and returns a tree with rolled-up totals.

```bash
curl https://sharjeel-baig-2gv.pages.dev/api/rollup \
  -H "content-type: application/json" \
  -d '{"rows":[{"label":"Revenue","parent":null,"value":0},{"label":"Services","parent":"Revenue","value":31500}]}'
```

```json
{
  "total": 31500,
  "tree": [
    {
      "label": "Revenue", "value": 0, "total": 31500,
      "children": [{ "label": "Services", "value": 31500, "total": 31500, "children": [] }]
    }
  ]
}
```

| Status | When |
|---|---|
| `200` | The rows form a valid hierarchy |
| `400` | The body isn't valid JSON |
| `405` | The method isn't `POST` |
| `413` | The body is over 20 KB |
| `422` | The rows are invalid: loops, duplicate labels, missing parents, bad values, or more than 100 rows |

Errors include a code and a message. A `422` also names the rows at fault, where it can.

## Run it

You need Node 22.23.4 or later.

```bash
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Serves the site and the API locally |
| `npm test` | Runs the API tests |
| `npm run build` | Writes the static site to `dist/` |
| `npx wrangler@4 pages dev` | Runs the built site on Cloudflare's local runtime |

## Deploy

```bash
npm run build
npx wrangler@4 pages deploy --branch main
```

The first time, sign in with `npx wrangler@4 login`. To deploy your own copy, change `name` in `wrangler.jsonc` and `site` in `src/pages/index.astro`.

## Where things are

| Path | What's there |
|---|---|
| `src/pages/index.astro` | Page text and layout |
| `src/components/HeroTree.astro` | The animated tree |
| `src/components/Nav.astro` | The navigation bar and its scroll signal |
| `src/components/Demo.astro` | The hierarchy demo |
| `src/lib/rollup.js` | API logic and validation |
| `public/visuals/` | Project illustrations |
