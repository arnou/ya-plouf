FROM docker.io/library/node:24.24.0-bookworm-slim
LABEL org.opencontainers.image.title="Y'a plouf !" \
      org.opencontainers.image.source="https://github.com/arnou/ya-plouf"
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
COPY apps ./apps
COPY packages ./packages
RUN npm ci && npm run build && npm prune --omit=dev
COPY scripts ./scripts
COPY migrations ./migrations
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
CMD ["npm", "start"]
