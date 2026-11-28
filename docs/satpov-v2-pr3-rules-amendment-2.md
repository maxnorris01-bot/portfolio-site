# SatPOV v2 PR 3 rules: amendment 2, the landing distance (locked)

**Made after seeing a result**: Max saw on the real page that focus on the larger planets fills too much of the view (PR 4d, `docs/satpov-v2-pr4d-rules.md`). `docs/satpov-v2-pr3-rules.md` is unchanged. This file is not edited after its commit.

- **F1, amended:** a flight to a body other than Earth lands at `landingDistance(w, h)` radii from the body's centre (`src/satpov2/camera.ts`): the disc fills 50% of the view height, never more than 80% of its width, at v2's 60 degree vertical field of view. Within 1e-9 radii, and looking at the centre. On the focus harness's 640 x 360 view that is 3.606 radii. Earth is unchanged (1.1 radii with the hand-off off, as the PR 3 harness runs). The Earth-to-Mars flight lands at Mars at the same rule. Returns, Back and 0 errors are unchanged.
- **F9's zoom check (gate maintenance, same commit series):** "never inside 1.05 radii" still holds. The wheel's minimum for a non-Earth body is now `zoomInLimit(w, h)` (the disc fills at most the view height and at most 80% of its width): 2.000 radii on the 640 x 360 harness. The gate expects that value instead of 1.05.
- F2, F3 and every other rule are unchanged; their poses are set by the harness.
