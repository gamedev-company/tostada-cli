#!/usr/bin/env bash
#
# Run the per-variant validation for all four variants in sequence.
# Each takes ~2-4 minutes on a warm machine, so budget ~15 minutes total.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

VARIANTS=(react-shadcn sveltekit sveltekit-threlte sveltekit-sv)
RESULTS=()

for variant in "${VARIANTS[@]}"; do
  printf '\n\033[1;36m=== %s ===\033[0m\n' "$variant"
  if bash "$SCRIPT_DIR/validate-variant.sh" "$variant"; then
    RESULTS+=("✓ $variant")
  else
    RESULTS+=("✗ $variant")
  fi
done

printf '\n\033[1;36m=== Summary ===\033[0m\n'
for r in "${RESULTS[@]}"; do
  printf '  %s\n' "$r"
done

if printf '%s\n' "${RESULTS[@]}" | grep -q '^✗'; then
  exit 1
fi
