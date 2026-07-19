---
name: BarcodeScanner robust pattern
description: How the BarcodeScanner is implemented to work reliably on Android Chrome — key decisions and pitfalls.
---

## Rule
Use `getUserMedia` FIRST (explicit permission request), then pass the stream to ZXing's `decodeFromStream` — not `decodeFromConstraints`. Use `scanFiredRef` to prevent double-fire. Add 80ms delay before starting so Dialog mounts video element.

**Why:** `decodeFromConstraints` on Android Chrome sometimes races with the Dialog portal mounting. Calling `getUserMedia` first gives a real stream reference needed for torch control, lets us enumerate device labels (only available after permission), and ensures the camera permission prompt fires before ZXing attaches.

**How to apply:**
- `streamRef.current` holds the raw MediaStream for torch `applyConstraints`
- `OverconstrainedError` → retry with `{ video: true }` (not `"default"` deviceId — that fails)
- `scanFiredRef.current` gate prevents the ZXing callback from firing `onScan` twice
- Torch detection: check `track.getCapabilities()` after `loadedmetadata` event + 800ms fallback timer
- `mountedRef.current` guards all async code paths after any `await`
- The `detectTorch` function should return the timer ID (not a cleanup fn) to avoid TS7030

## Key pitfall
`decodeFromStream` callback receives `(result, err)` — `err` is `NotFoundException` when no barcode found (normal, ignore it). Only process when `result` is truthy AND `err` is falsy.
