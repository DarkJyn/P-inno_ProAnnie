# ProAnnie web (Next.js standalone). Build from the repo root:  docker build -t proannie-web .
FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/edukit/package.json packages/edukit/
COPY packages/illustrator/package.json packages/illustrator/
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
# NEXT_PUBLIC_* are inlined into the client bundle at build time (never put secrets here).
ARG NEXT_PUBLIC_VOICE_MODE=tap
ARG NEXT_PUBLIC_APP_ORIGIN=
# 1 = Annie answers turn by turn from the topic packs (/api/turn) instead of Gemini Live.
ARG NEXT_PUBLIC_TURN=
ENV NEXT_PUBLIC_VOICE_MODE=$NEXT_PUBLIC_VOICE_MODE \
    NEXT_PUBLIC_APP_ORIGIN=$NEXT_PUBLIC_APP_ORIGIN \
    NEXT_PUBLIC_TURN=$NEXT_PUBLIC_TURN \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w apps/web

FROM node:22-alpine AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=root:root /repo/apps/web/.next/standalone ./
COPY --from=build --chown=root:root /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=root:root /repo/apps/web/public ./apps/web/public
# App files are root-owned and read-only to the runtime user.
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
