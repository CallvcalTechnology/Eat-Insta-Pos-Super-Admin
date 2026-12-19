# Eatinsta super admin: Next.js 16, served by its standalone server.
#
# ONE IMAGE BELONGS TO ONE ENVIRONMENT. `next build` compiles NEXT_PUBLIC_API_BASE and
# NEXT_PUBLIC_GOOGLE_CLIENT_ID into the browser bundle and into the Content-Security-Policy
# (next.config.ts -> src/lib/security-headers.ts), so .github/workflows/deploy.yml builds
# production and qa separately, each with its own --build-arg values, and tags each image with
# its environment's name. Changing either value means a new build: nothing on the server can.
#
#   docker build --build-arg NEXT_PUBLIC_API_BASE=https://qa.api.eatinsta.com \
#                --build-arg NEXT_PUBLIC_GOOGLE_CLIENT_ID=<web client id> -t eatinsta-admin .

FROM node:22-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM base AS build
ARG NEXT_PUBLIC_API_BASE
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
# The commit being built, shown at the foot of the sidebar with the version (next.config.ts).
ARG GIT_SHA=""
# An image that calls localhost, or has no Google button, cannot sign anyone in: refuse to build
# it rather than ship it. (src/lib/api/client.ts falls back to localhost:4210 when unset.)
RUN case "$NEXT_PUBLIC_API_BASE" in \
      https://*) ;; \
      *) echo "NEXT_PUBLIC_API_BASE must be an https:// URL, got '$NEXT_PUBLIC_API_BASE'" >&2; exit 1 ;; \
    esac; \
    if [ -z "$NEXT_PUBLIC_GOOGLE_CLIENT_ID" ]; then \
      echo "NEXT_PUBLIC_GOOGLE_CLIENT_ID is required: Google is the only way in (O2-R1)" >&2; exit 1; \
    fi
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# public/ is optional in Next; make sure it exists so the runtime stage's COPY cannot fail.
RUN mkdir -p public && npm run build

FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# standalone/ is server.js plus only the node_modules it loads. The static assets and public/
# are not part of it and are served from next to it. Owned by the user the server runs as, as
# in Next's own Docker example, so its caches under .next can be written.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
