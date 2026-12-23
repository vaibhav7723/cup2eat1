FROM node:24-bookworm-slim AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci
COPY app app
COPY public public
COPY next.config.js tsconfig.json postcss.config.js tailwind.config.js ./
ARG API_ORIGIN=http://api:8042
ARG NEXT_PUBLIC_GA_ID
ARG NEXT_PUBLIC_META_PIXEL
ARG SITE_URL
RUN npm run build && npm prune --omit=dev
FROM node:24-bookworm-slim
WORKDIR /site
COPY --from=build --chown=node:node /site .
USER node
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm","start"]
