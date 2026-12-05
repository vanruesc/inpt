# Inpt multi-contact input plan

Extend the existing gesture and binding lifecycle with multi-contact taps, bounded pointer counts, and centroid positions on movement events.

## 1. Multi-contact taps

Add optional `pointers` to tap bindings. It defaults to one, accepts positive integers, and matches the exact number of simultaneous contacts. `count` continues to mean the number of consecutive taps. For example, `{ type: "trigger", event: "tap", pointers: 3, count: 2 }` matches two consecutive three-finger taps.

- Start the group on the primary touch and track it until all contacts lift. Accept additional contacts until the first release, so every member overlaps. A new contact during release invalidates the group.
- Reuse `tapMaxDuration` for the whole group and `tapMaxDistance` for each contact. A valid group emits one `trigger` after the final release, with held requirements evaluated at that point. A brief held gesture activation during the tap is acceptable.
- For repeated group taps, compare their contact count and release centroid using the existing time and distance limits. Exclusive matching waits for higher `count` values at the same pointer count. Preserve cancellation of pending single-contact taps when contacts overlap.
- Keep single-contact pen taps and treat mixed pen and touch contact as an interruption. Clear unfinished groups and pending tap timers through the existing cancellation, pointer-lock, and reset paths.

## 2. Bounded pointer counts

Add optional `maxPointers` to pinch and rotate bindings. `pointers` remains the inclusive minimum for held bindings, and `maxPointers` is the inclusive maximum. For example, `{ type: "pinch", pointers: 2, maxPointers: 2 }` matches exactly two eligible contacts.

Validate that a supplied maximum is an integer at least as large as the effective minimum. Check both bounds in the held matcher. Reuse the existing reconciliation and binding precedence when contacts join or leave. An omitted maximum allows any count at or above the minimum.

## 3. Centroid positions on movement

Add `centroidX`, `centroidY`, and `gesturePointerCount` to `MovementEvent`. Report the eligible contact count on every move. Populate centroid coordinates in viewport CSS pixels on each eligible non-mouse move, including single-contact movement. Mouse moves and moves during pointer lock leave the centroid coordinates undefined.

Use the existing pointer tracker to populate these fields. Apps can check for centroid coordinates and use the rebased `deltaX` and `deltaY` for multi-contact panning. This keeps panning smooth when a contact lands or lifts.

## Verification

- Cover exact contact counts, repeated multi-contact taps, and cancellation on motion, timeout, or reset. Verify that a multi-contact tap emits once and suppresses its component single taps.
- Verify that crossing a maximum ends the active binding and dropping back into range activates it again. Round-trip the new tap and held options through version 1 JSON.
- Verify centroid coordinates and eligible counts with one or more contacts, a concurrent mouse, contact changes, and pointer lock.
- Add the binding and movement examples to the README and run `pnpm test`.
