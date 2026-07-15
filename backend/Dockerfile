FROM node:18-alpine
WORKDIR /app/backend
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 5001
CMD ["node", "index.js"]
