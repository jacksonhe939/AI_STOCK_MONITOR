# StockPilot API
FROM node:20-alpine AS base

WORKDIR /app

# Install dependencies
COPY package*.json ./
COPY packages/types/package*.json ./packages/types/
COPY packages/api/package*.json ./packages/api/

RUN npm ci

# Copy source
COPY packages/types ./packages/types
COPY packages/api ./packages/api
COPY tsconfig.json ./

# Build
RUN npm run build -w @stockpilot/types
RUN npm run build -w @stockpilot/api

# Production image
FROM node:20-alpine AS production

WORKDIR /app

COPY --from=base /app/packages/types/dist ./packages/types/dist
COPY --from=base /app/packages/types/package.json ./packages/types/
COPY --from=base /app/packages/api/dist ./packages/api/dist
COPY --from=base /app/packages/api/package.json ./packages/api/
COPY --from=base /app/packages/api/prisma ./packages/api/prisma
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/package.json ./

ENV NODE_ENV=production

EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]
