FROM node:22-alpine

WORKDIR /app

# Copy packages config files first to optimize layer caching
COPY package*.json ./
COPY tsconfig.json ./

RUN npm ci

# Copy server source code and shared folder
COPY src/ ./src
COPY ../shared/ ../shared

RUN npm run build

EXPOSE 5000

CMD ["npm", "start"]
