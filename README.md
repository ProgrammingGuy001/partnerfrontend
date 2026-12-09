# Partner app (installers)

The web app installers use on their phones: sign in with an SMS code, send an ID for
approval, then see today's jobs, check in and out with a site photo, send daily reports
and hand jobs over to the customer. PAN and bank details are added after approval, to
get paid.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
```

The API is the FastAPI app at the repository root. Without `VITE_API_BASE_URL`, dev
builds call `http://localhost:8000/api/v1`.

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API base URL, including `/api/v1`. Required for production builds. |
| `VITE_APP_NAME` | Name shown in the app. |

## Checks

```sh
npm run lint
node src/utils/jobDocuments.check.mjs
npm run build
```

## Conventions

- UI rules (design tokens, approved primitives, the four screen states) are in the
  repository's `CLAUDE.md`.
- Hindi is a DOM-level dictionary in `public/hi.json`. Keep each sentence in its own text
  node, and add the Hindi for every new English string.
