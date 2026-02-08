# Multi-stage Dockerfile for {{APP_HUMAN}}
# Build: docker build -t {{APP_NAME}} .
# Run:   docker run -p 4000:4000 --env-file server/.env {{APP_NAME}}

# ==============================================================================
# Stage 1: Client build (SvelteKit → static)
# ==============================================================================
FROM node:22-alpine AS client-build
WORKDIR /app/client

COPY client/package.json client/package-lock.json* ./
RUN npm ci

COPY client/ ./
RUN mkdir -p /app/server/priv/static/app && npm run build

# ==============================================================================
# Stage 2: Server build (Elixir release)
# ==============================================================================
FROM hexpm/elixir:1.17.3-erlang-27.1.2-alpine-3.20.3 AS server-build

RUN apk add --no-cache build-base git

WORKDIR /app
ENV MIX_ENV=prod

# Install hex + rebar
RUN mix local.hex --force && mix local.rebar --force

# Install Elixir deps
COPY server/mix.exs server/mix.lock ./server/
WORKDIR /app/server
RUN mix deps.get --only prod && mix deps.compile

# Copy server source
WORKDIR /app
COPY server/ ./server/

# Copy client build output into priv/static/app
COPY --from=client-build /app/server/priv/static/app/ ./server/priv/static/app/

# Compile and build assets
WORKDIR /app/server
RUN mix compile
RUN mix assets.deploy
RUN mix release {{APP_NAME}}

# ==============================================================================
# Stage 3: Runtime
# ==============================================================================
FROM alpine:3.20 AS runtime

RUN apk add --no-cache libstdc++ openssl ncurses-libs

WORKDIR /app
ENV MIX_ENV=prod

COPY --from=server-build /app/server/_build/prod/rel/{{APP_NAME}} ./

# Default port
EXPOSE 4000

CMD ["bin/{{APP_NAME}}", "start"]
