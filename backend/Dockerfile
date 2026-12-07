FROM node:24.22.1-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production
EXPOSE 5001
CMD ["npm", "start"]
