FROM node:20-alpine

RUN apk update && apk add --no-cache git
# Keep working directory at the root
WORKDIR /app

RUN chown -R node:node /app

EXPOSE 5173

# Keeps the container alive while VS Code connects
CMD ["sleep", "infinity"]