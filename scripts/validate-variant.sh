#!/usr/bin/env bash
#
# End-to-end validation for a single Tostada variant.
#
# Usage:
#   bash scripts/validate-variant.sh [variant]
#
# variant is one of:
#   react-shadcn         (default)
#   sveltekit
#   sveltekit-threlte
#   sveltekit-sv
#
# What this exercises:
#   1. CLI scaffolds a fresh project (for sveltekit-sv we drive sv create
#      non-interactively and apply the overlay manually since the CLI's
#      scaffold step is interactive)
#   2. Phoenix server boots cleanly on a private port
#   3. The client builds and is served from priv/static/app
#   4. The headless auth API works end-to-end:
#        register → cookie → /api/me → /api/socket-token → logout → login
#
# Requires:  postgres on localhost (postgres/postgres), asdf with the
#            Erlang/Elixir/Node versions installed, the CLI bundle built.
#
# Tunable via env:
#   PORT          (default 4567)        — Phoenix port for this run
#   TOSTADA_REPO  (default ../tostada)  — local boilerplate to splice in

set -euo pipefail

VARIANT="${1:-react-shadcn}"

case "$VARIANT" in
  react-shadcn)       APP_NAME="ReactValidate"        ;;
  sveltekit)          APP_NAME="SveltekitValidate"    ;;
  sveltekit-threlte)  APP_NAME="ThrelteValidate"      ;;
  sveltekit-sv)       APP_NAME="SvValidate"           ;;
  *)
    echo "unknown variant: $VARIANT" >&2
    echo "usage: $0 [react-shadcn|sveltekit|sveltekit-threlte|sveltekit-sv]" >&2
    exit 2
    ;;
esac

# CamelCase → snake_case the same way the CLI's deriveNames does it.
APP_SNAKE="$(echo "$APP_NAME" | sed -E 's/([a-z0-9])([A-Z])/\1_\2/g' | tr '[:upper:]' '[:lower:]')"
DB_NAME="${APP_SNAKE}_dev"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLI_REPO="$(cd "$SCRIPT_DIR/.." && pwd)"
TOSTADA_REPO="${TOSTADA_REPO:-$(cd "$CLI_REPO/../tostada" && pwd)}"
BIN_JS="$CLI_REPO/packages/tostada/dist/bin.js"
PORT="${PORT:-4567}"

WORKDIR="$(mktemp -d "${TMPDIR:-/tmp}/tostada-validate.XXXXXX")"
APP_DIR="$WORKDIR/$APP_SNAKE"

PHX_PID=""

# ── helpers ────────────────────────────────────────────────────────────

c_red()   { printf '\033[31m%s\033[0m' "$*"; }
c_green() { printf '\033[32m%s\033[0m' "$*"; }
c_dim()   { printf '\033[2m%s\033[0m' "$*"; }
heading() { printf '\n%s %s\n' "$(c_dim '═══')" "$*"; }
step()    { printf '\n%s %s\n' "$(c_dim '▶')" "$1"; }
pass()    { printf '  %s %s\n' "$(c_green '✓')" "$1"; }
fail()    { printf '  %s %s\n' "$(c_red '✗')" "$1"; exit 1; }

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "missing command: $1"
}

drop_db_if_exists() {
  PGPASSWORD=postgres psql -U postgres -h localhost -tc \
    "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" 2>/dev/null \
    | grep -q 1 \
    && PGPASSWORD=postgres psql -U postgres -h localhost -c "DROP DATABASE $DB_NAME" >/dev/null 2>&1 \
    || true
}

cleanup() {
  local code=$?
  set +e
  [ -n "$PHX_PID" ] && kill "$PHX_PID" 2>/dev/null
  [ -n "$PHX_PID" ] && wait "$PHX_PID" 2>/dev/null
  drop_db_if_exists
  if [ $code -eq 0 ]; then
    rm -rf "$WORKDIR"
  else
    printf '\n%s logs preserved at: %s\n' "$(c_dim '·')" "$WORKDIR"
  fi
  return $code
}
trap cleanup EXIT INT TERM

wait_for_port() {
  local port="$1" timeout="${2:-60}"
  local i=0
  while [ $i -lt "$timeout" ]; do
    local code
    code=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$port/app" 2>/dev/null || true)
    case "$code" in
      200|301|302|404) return 0 ;;
    esac
    sleep 1
    i=$((i + 1))
  done
  return 1
}

assert_status() {
  local desc="$1" expected="$2" url="$3"
  shift 3
  local actual
  actual=$(curl -s -o /dev/null -w "%{http_code}" "$url" "$@" 2>/dev/null || true)
  if [ "$actual" = "$expected" ]; then
    pass "$desc → $actual"
  else
    fail "$desc → expected $expected, got $actual (see $WORKDIR/phx.log)"
  fi
}

heading "Validating variant: $VARIANT"

# ── pre-flight ────────────────────────────────────────────────────────

step "Pre-flight"
require_cmd psql
require_cmd curl
require_cmd node
require_cmd mix
require_cmd npm
[ -f "$BIN_JS" ] || fail "CLI bundle not built: $BIN_JS — run \`pnpm build\` first"
[ -d "$TOSTADA_REPO/server" ] || fail "tostada boilerplate not found at $TOSTADA_REPO"
pg_isready -h localhost >/dev/null 2>&1 || fail "postgres not reachable on localhost"
pass "all prerequisites present"

drop_db_if_exists

# Inherit asdf tool versions in the workdir so subprocesses resolve
# the right binaries.
cat > "$WORKDIR/.tool-versions" <<EOF
nodejs 24.1.0
elixir 1.19.4-otp-28
erlang 28.2
EOF

# ── 1. Scaffold ────────────────────────────────────────────────────────

cd "$WORKDIR"

if [ "$VARIANT" = "sveltekit-sv" ]; then
  step "Scaffolding $APP_NAME manually (CLI's sv create is interactive)"
  mkdir -p "$APP_DIR"
  cp -a "$TOSTADA_REPO/server" "$TOSTADA_REPO/scripts" "$TOSTADA_REPO/Makefile" "$TOSTADA_REPO/README.md" "$APP_DIR/"
  cd "$APP_DIR"
  npx -y sv@latest create client \
    --template minimal --types ts --no-add-ons --no-install \
    > "$WORKDIR/scaffold.log" 2>&1 \
    || { tail -20 "$WORKDIR/scaffold.log"; fail "sv create"; }

  # Apply the same overlay the CLI would have
  cp -a "$CLI_REPO/packages/tostada/templates/clients/sveltekit-sv/." "$APP_DIR/client/"

  # Patch client/package.json with phoenix + adapter-static (mirrors the
  # CLI's post_overlay_deps step).
  node -e "
    const fs = require('fs');
    const path = 'client/package.json';
    const p = JSON.parse(fs.readFileSync(path, 'utf8'));
    p.dependencies = { ...(p.dependencies || {}), phoenix: '^1.8.3' };
    p.devDependencies = { ...(p.devDependencies || {}), '@sveltejs/adapter-static': '^3.0.10' };
    fs.writeFileSync(path, JSON.stringify(p, null, 2) + '\n');
  "

  # Apply codemod (rename Phoenix files + tostada → app_snake everywhere)
  node --experimental-strip-types -e "
    import('$CLI_REPO/packages/tostada/lib/core/codemod.ts').then(({ renameFiles, replaceText }) => {
      renameFiles('$APP_DIR', 'tostada', '$APP_SNAKE');
      replaceText('$APP_DIR', '$APP_SNAKE', '$APP_NAME');
    });
  "
  pass "scaffolded + overlay applied at $APP_DIR"
else
  step "Scaffolding $APP_NAME (variant: $VARIANT)"
  TOSTADA_LOCAL_TEMPLATE="$TOSTADA_REPO" node "$BIN_JS" create "$APP_NAME" \
    --variant "$VARIANT" --no-install --no-verify > "$WORKDIR/scaffold.log" 2>&1 \
    || { cat "$WORKDIR/scaffold.log"; fail "CLI scaffolding failed"; }
  pass "scaffolded into $APP_DIR"
fi

[ -d "$APP_DIR/server" ] || fail "scaffolded server dir missing"
[ -d "$APP_DIR/client" ] || fail "scaffolded client dir missing"

# ── 2. Phoenix deps + db ──────────────────────────────────────────────

step "Phoenix: deps.get + compile + ecto.setup"
cd "$APP_DIR/server"
mix deps.get > "$WORKDIR/deps.log" 2>&1 || { tail -20 "$WORKDIR/deps.log"; fail "mix deps.get"; }
mix compile > "$WORKDIR/compile.log" 2>&1 || { tail -20 "$WORKDIR/compile.log"; fail "mix compile"; }
mix ecto.create > "$WORKDIR/ecto.log" 2>&1 || { cat "$WORKDIR/ecto.log"; fail "mix ecto.create"; }
mix ecto.migrate >> "$WORKDIR/ecto.log" 2>&1 || { cat "$WORKDIR/ecto.log"; fail "mix ecto.migrate"; }
pass "Phoenix compiled, $DB_NAME created + migrated"

# ── 3. Client install + build ─────────────────────────────────────────

step "Client: npm install + npm run build"
cd "$APP_DIR/client"
npm install > "$WORKDIR/npm.log" 2>&1 || { tail -20 "$WORKDIR/npm.log"; fail "npm install"; }
npm run build > "$WORKDIR/build.log" 2>&1 || { tail -30 "$WORKDIR/build.log"; fail "npm run build"; }
[ -f "$APP_DIR/server/priv/static/app/index.html" ] || fail "client build did not produce server/priv/static/app/index.html"
pass "client built; SPA shell at server/priv/static/app/index.html"

# ── 4. Boot Phoenix ───────────────────────────────────────────────────

step "Boot Phoenix on :$PORT"
cd "$APP_DIR/server"
PORT="$PORT" mix phx.server > "$WORKDIR/phx.log" 2>&1 &
PHX_PID=$!
wait_for_port "$PORT" 30 || fail "Phoenix did not come up within 30s — check $WORKDIR/phx.log"
pass "Phoenix listening on :$PORT (pid $PHX_PID)"

BASE="http://localhost:$PORT"
JAR="$WORKDIR/cookies.txt"
rm -f "$JAR"

# ── 5. Static + unauth assertions ─────────────────────────────────────

step "Static + unauthenticated requests"
assert_status "GET /app serves SPA shell" 200 "$BASE/app"
assert_status "GET /api/me (unauth)" 401 "$BASE/api/me"
assert_status "GET /api/socket-token (unauth)" 401 "$BASE/api/socket-token"

# ── 6. Register + cookie ──────────────────────────────────────────────

step "Auth: register → cookie → /api/me"
EMAIL="${APP_SNAKE}_$(date +%s)@example.com"
PASSWORD="correcthorsebatterystaple"
DISPLAY="user_$(date +%s)"

REG_BODY="$WORKDIR/register.json"
REG_CODE=$(curl -s -o "$REG_BODY" -w "%{http_code}" \
  -c "$JAR" -b "$JAR" \
  -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"display_name\":\"$DISPLAY\"}")
if [ "$REG_CODE" != "200" ]; then
  cat "$REG_BODY"; fail "POST /api/auth/register → expected 200, got $REG_CODE"
fi
pass "POST /api/auth/register → 200"

grep -q "\"email\":\"$EMAIL\"" "$REG_BODY" || fail "register response did not echo email"
pass "register response includes email + user"

grep -q "_${APP_SNAKE}_key" "$JAR" || fail "session cookie _${APP_SNAKE}_key not set after register"
pass "session cookie _${APP_SNAKE}_key set"

# ── 7. Authenticated endpoints ────────────────────────────────────────

step "Authenticated endpoints"
ME_BODY="$WORKDIR/me.json"
ME_CODE=$(curl -s -o "$ME_BODY" -w "%{http_code}" -b "$JAR" "$BASE/api/me")
[ "$ME_CODE" = "200" ] || { cat "$ME_BODY"; fail "/api/me (authed) → $ME_CODE"; }
pass "GET /api/me (authed) → 200"

grep -q "\"email\":\"$EMAIL\"" "$ME_BODY" || fail "/api/me did not return the registered user"
pass "/api/me echoes registered user"

TOK_BODY="$WORKDIR/tok.json"
TOK_CODE=$(curl -s -o "$TOK_BODY" -w "%{http_code}" -b "$JAR" "$BASE/api/socket-token")
[ "$TOK_CODE" = "200" ] || { cat "$TOK_BODY"; fail "/api/socket-token → $TOK_CODE"; }
pass "GET /api/socket-token → 200"

grep -q '"token":' "$TOK_BODY" || fail "/api/socket-token response missing token"
pass "/api/socket-token returns a token"

# ── 8. Logout + re-login ──────────────────────────────────────────────

step "Logout + re-login"
LOGOUT_CODE=$(curl -s -o /dev/null -w "%{http_code}" \
  -c "$JAR" -b "$JAR" \
  -X POST "$BASE/api/auth/logout")
[ "$LOGOUT_CODE" = "200" ] || fail "POST /api/auth/logout → $LOGOUT_CODE"
pass "POST /api/auth/logout → 200"

AFTER_CODE=$(curl -s -o /dev/null -w "%{http_code}" -b "$JAR" "$BASE/api/me")
[ "$AFTER_CODE" = "401" ] || fail "GET /api/me after logout → expected 401, got $AFTER_CODE"
pass "GET /api/me after logout → 401"

rm -f "$JAR"
LOGIN_BODY="$WORKDIR/login.json"
LOGIN_CODE=$(curl -s -o "$LOGIN_BODY" -w "%{http_code}" \
  -c "$JAR" -b "$JAR" \
  -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
[ "$LOGIN_CODE" = "200" ] || { cat "$LOGIN_BODY"; fail "POST /api/auth/login → $LOGIN_CODE"; }
pass "POST /api/auth/login → 200"

ME2_CODE=$(curl -s -o /dev/null -w "%{http_code}" -b "$JAR" "$BASE/api/me")
[ "$ME2_CODE" = "200" ] || fail "GET /api/me after login → $ME2_CODE"
pass "GET /api/me after re-login → 200"

# ── 9. Negative cases ─────────────────────────────────────────────────

step "Negative cases"
BAD_CODE=$(curl -s -o /dev/null -w "%{http_code}" \
  -X POST "$BASE/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"wrong-password\"}")
[ "$BAD_CODE" = "401" ] || fail "login with wrong password → expected 401, got $BAD_CODE"
pass "login with wrong password → 401"

DUP_CODE=$(curl -s -o /dev/null -w "%{http_code}" \
  -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"display_name\":\"$DISPLAY\"}")
[ "$DUP_CODE" = "422" ] || fail "register with duplicate email → expected 422, got $DUP_CODE"
pass "register with duplicate email → 422"

# ── done ──────────────────────────────────────────────────────────────

printf '\n%s All assertions passed for variant %s.\n' "$(c_green '✓')" "$VARIANT"
