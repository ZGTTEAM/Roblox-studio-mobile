# ZGT Studio Companion

A mobile-first Roblox Studio companion with a standalone Three.js sandbox and an opt-in local Studio bridge.

## Requirements

- Node.js 20+
- npm
- Roblox Studio (only for the optional plugin bridge)

## Run locally

```bash
npm install
cp .env.example .env
```

Generate a long random bridge token and set it as `BRIDGE_TOKEN` in `.env`. Keep this secret out of Git. Start the server:

```bash
npm start
```

Open http://127.0.0.1:3000.

Run `npm run check` to validate the JavaScript syntax.

## Current MVP

- Responsive purple/black dashboard.
- Standalone Three.js scene: add cubes and spheres, orbit/zoom, inspect and edit positions, delete objects.
- Express health and Studio state endpoints.
- Authenticated local plugin polling endpoint with a strict command allowlist.
- Demo Game Checker report.
- Account connector safety notice; no password or cookie collection.

## Studio plugin bridge

The plugin source is in `plugin/ZGTCompanion.server.lua`. Enable HTTP requests in Studio settings, install the script as a local plugin, and configure its URL and token locally. The plugin and bridge must run on a trusted network. Do not expose the bridge directly to the public internet.

The current plugin is an early integration skeleton. It reports selection state and handles allowlisted selection/duplicate/delete/move commands. Test on a disposable place first. Studio object identifiers and plugin execution details may need adaptation during real Studio testing.

## Security notes

- Never enter a Roblox password or `.ROBLOSECURITY` cookie into this app.
- OAuth is not implemented yet; only add it through Roblox's official supported authorization flow.
- Do not commit `.env`, real tokens, or credentials.
- The bridge accepts named operations only; it does not execute arbitrary Luau, JavaScript, or shell commands.
- Bind the server to localhost by default. Review authentication and network exposure before using another host.

## Planned next steps

1. Test the sandbox on real Android browsers and improve touch controls.
2. Finish and validate the Studio plugin protocol.
3. Add structured diagnostics and report export.
4. Implement official OAuth only after confirming Roblox's current supported flow and requirements.
