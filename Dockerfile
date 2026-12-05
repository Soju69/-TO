FROM node:22.22.3-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_BUILD_STANDALONE=1
RUN npm run build && mkdir -p .next/standalone/.next/cache

FROM builder AS migrate
CMD ["npm", "run", "db:deploy"]

# Overlay the published Debian OpenSSL fix until the pinned distroless image includes it.
FROM node:22-trixie-slim@sha256:f0960f8dc047f358e3fb428f36ccba21732194fa5f0cac849f401e63e62fb9e6 AS ssl-update
RUN set -eu; \
    apt-get update --error-on=any; \
    mkdir -p /tmp/openssl /patched/var/lib/dpkg/status.d; \
    cd /tmp/openssl; \
    apt-get download libssl3t64 openssl-provider-legacy; \
    for package in *.deb; do \
      name="$(dpkg-deb -f "$package" Package)"; \
      dpkg --compare-versions "$(dpkg-deb -f "$package" Version)" ge '3.5.10-1~deb13u1'; \
      dpkg-deb -x "$package" /patched; \
      dpkg-deb -e "$package" control; \
      cp control/control "/patched/var/lib/dpkg/status.d/$name"; \
      cp control/md5sums "/patched/var/lib/dpkg/status.d/$name.md5sums"; \
      rm -r control; \
    done

FROM gcr.io/distroless/nodejs22-debian13:nonroot@sha256:c73ddeb03e1dc2d579aa111c83d6699c6b8b487e35c0c631d4a3a20229fc25ee AS runner
COPY --from=ssl-update /patched/ /
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=builder --chown=65532:65532 /app/.next/standalone ./
COPY --from=builder --chown=65532:65532 /app/.next/static ./.next/static
COPY --from=builder --chown=65532:65532 /app/public ./public
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["server.js"]
