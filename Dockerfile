FROM node:20-alpine

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

RUN ls -la dist/

EXPOSE 8085

CMD ["node", "dist/main.js"]