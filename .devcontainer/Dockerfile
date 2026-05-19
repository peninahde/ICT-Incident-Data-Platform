FROM node:20-alpine

# Keep working directory at the root
WORKDIR /app

RUN apk update && apk add --no-cache git

RUN chown -R node:node /app

EXPOSE 5173

# Keeps the container alive while VS Code connects
CMD ["sleep", "infinity"]