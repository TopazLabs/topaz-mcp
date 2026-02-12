# Decision Log

## 2026-02-11: Free utility MCP servers (Wave 1)

### Decisions Made

1. **Used `zod` directly** — The MCP SDK's `McpServer.tool()` accepts zod schemas for parameter validation. Added zod as an explicit dependency.

2. **Shared `fetchUrl` helper** — Each package has its own URL fetch helper using Node's built-in `http`/`https` modules (no axios/node-fetch dependency). Follows redirects. Could be extracted to a shared util package later if more packages need it.

3. **Noise estimation heuristic** — Used average standard deviation across channels from `sharp.stats()` as a proxy for noise level, normalized to 0-100. This is a rough heuristic, not a proper noise analysis algorithm. Good enough for a free utility.

4. **JPEG quality estimation** — Used bits-per-pixel ratio to bucket JPEG quality into ranges. Not precise but useful as a ballpark.

5. **EXIF parsing** — Sharp provides raw EXIF buffer but doesn't parse it into structured fields. Reported EXIF presence and size rather than adding an EXIF parsing dependency. Could add `exif-reader` later for full field extraction.

6. **Output naming convention** — Convert uses `{name}.{ext}`, resize uses `{name}_{preset|dimensions}{ext}` to avoid overwriting originals.

7. **Each package is fully standalone** — No shared workspace dependencies. Each has its own node_modules. Makes npx usage simple.

8. **Added .gitignore** — The repo had none; added `node_modules/` and `dist/` patterns.
