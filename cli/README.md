# ossvault CLI

[![npm version](https://img.shields.io/npm/v/ossvault.svg)](https://www.npmjs.com/package/ossvault)

Kill the SaaS tax from your terminal.

The CLI reads the live OssVault catalog from
[ossvault.xyz/api/cli/catalog](https://ossvault.xyz/api/cli/catalog), so new tools,
swaps and presets reach your terminal without a new npm release.

## Quick start

```bash
npx ossvault check
```

## Commands

| Command | What it does |
| --- | --- |
| `npx ossvault check` | Detect total/free RAM, CPU cores, OS and Docker. Show tools that fit your laptop. |
| `npx ossvault list` | Browse all open-source tools A-Z in a searchable picker; pick one to see details. Docker tools can generate stack files; desktop/CLI apps show their install command directly. Also accepts a search term, e.g. `list ai`. |
| `npx ossvault up` | Start the last generated stack. Creates `.env` if missing, opens Docker Desktop on macOS if needed, and waits until containers are healthy (prints logs if one fails). |
| `npx ossvault down` | Stop the running stack. |
| `npx ossvault swap <paid-tool>` | Show free open-source swaps with license, RAM need, stars and install command. |
| `npx ossvault init` | Interactive checklist of paid apps. Writes `docker-compose.yml`, `.env.example` and `README.md` for Docker swaps; native-only picks just show install commands. |
| `npx ossvault pull <slugs...>` | Generate stack files for Docker tool slugs; desktop/CLI-only slugs print native install commands without touching stack files. |
| `npx ossvault stack <preset>` | Generate a pre-wired preset and start it with `docker compose up -d`. |
| `npx ossvault stack --list` | List all presets. |
| `npx ossvault serve` | Start the Local Engine on `http://localhost:4545` for **Run in Browser** on ossvault.xyz. Prints a pairing link and token; keep the terminal open while you use the site. |

### Examples

```bash
npx ossvault check
npx ossvault list
npx ossvault list ai
npx ossvault up
npx ossvault down
npx ossvault swap cursor
npx ossvault swap postman
npx ossvault init
npx ossvault pull continue-dev hoppscotch glitchtip
npx ossvault stack ai-8gb
npx ossvault stack fullstack --no-up
npx ossvault init --paid cursor-pro,postman,linear --force
npx ossvault serve
```

### Local Engine (Run in Browser)

Run open-source tools from ossvault.xyz with one click on your own laptop:

```bash
npx ossvault serve
```

- Starts a private bridge on `http://localhost:4545` (binds to `127.0.0.1` only).
- Opens the pairing link in your browser, or paste the printed token into the
  **Local Engine** badge on ossvault.xyz. All open ossvault.xyz tabs pair
  automatically for that browser session.
- Docker-ready tools show **Run in Browser**: clicking it immediately opens a
  live streaming setup tab (download, container start and readiness progress),
  then renders the app at `localhost` in that tab automatically. The page also
  shows a live progress/log overlay, and **Stop** removes the container.
- Docker-ready tools include Excalidraw, draw.io, PairDrop, Hoppscotch, Element,
  LibreTranslate and LanguageTool — the open-source app is started locally and
  opened on `localhost`, never on a third-party hosted website. Tools without a
  one-click Docker image show **Open Website** with install/setup steps, and
  **Add to my stack** sits beside every action.
- Requests are validated (`127.0.0.1` only, allowed origins, pairing token,
  catalog-only snippets; host mounts, privileged mode and Docker socket mounts
  are blocked). The engine stops with `Ctrl+C`; running apps keep running until
  you stop them from the site or with `npx ossvault down`.
- Docker calls use a clean OssVault config with an anonymous local credential
  helper, so pulls do not trigger macOS Keychain / Docker Desktop password
  popups.
- Needs Node.js 18+. Docker Desktop is only needed for Docker tools.
- In Chrome/Edge, the first connection from `https://ossvault.xyz` to
  `http://localhost:4545` may ask for local network access. Click **Allow** (site
  controls icon in the address bar) once, then retry if needed. This is a browser
  permission for the HTTPS site to reach your loopback engine — the engine itself
  is never exposed to the internet.

> The website connects to the default port `4545`. Use `--port` with `--site`
> only for local development, e.g.
> `npx ossvault serve --site http://localhost:3000 --no-open`.

### Presets

| Preset | Tools |
| --- | --- |
| `ai-8gb` | Ollama, Qdrant, Open Notebook |
| `fullstack` | Hoppscotch, PocketBase, GlitchTip, Gitea |
| `automation` | n8n, Activepieces, Uptime Kuma |
| `selfhost-core` | Homepage, Uptime Kuma, Vaultwarden, Umami |
| `student-8gb` | Actual Budget, Wallos, Memos, Stirling PDF |

## Options

| Option | Use |
| --- | --- |
| `--offline` | Use the cached catalog in `~/.ossvault/catalog.json`; no network. |
| `--refresh` | Re-download the catalog before running. |
| `--force` | Overwrite existing stack files without asking. |
| `--up` | Start containers after `pull` or `init`. |
| `--no-up` | Generate files only (`stack`). |
| `--paid <slugs>` | Non-interactive `init` with comma-separated paid app slugs. |
| `--json` | `check`/`list`: print machine-readable JSON. |
| `--port <port>` | `serve`: Local Engine port (default `4545`; the site expects `4545`). |
| `--site <url>` | `serve`: pairing site (`https://ossvault.xyz` or `http://localhost:3000`). |
| `--no-open` | `serve`: do not open the pairing page automatically. |
| `-h, --help` | Show help. |
| `-v, --version` | Show version. |

## Environment

| Variable | Default | Use |
| --- | --- | --- |
| `OSSVAULT_API_URL` | `https://ossvault.xyz` | Point the CLI at a local or staging site. |

```bash
OSSVAULT_API_URL=http://localhost:3000 npx ossvault check
```

## Safety

- The CLI never edits files silently. It asks before it overwrites an existing
  `docker-compose.yml`, `.env.example` or `README.md`, and keeps a `.bak`
  backup of each overwritten file.
- Native desktop/CLI-only tools never write or overwrite Docker stack files.
- `stack` starts containers by default. Use `--no-up` to only write files.
- Read `.env.example` and replace placeholder secrets before you expose a self-hosted
  service to the internet.
- License strings come from the OssVault catalog. Self-hosting removes software fees,
  not electricity or VPS costs.

## Development

```bash
cd cli
npm install
npm run build
node dist/index.js --help
```

Data source: `https://ossvault.xyz/api/cli/catalog` (built from `src/data` in the main repo).
