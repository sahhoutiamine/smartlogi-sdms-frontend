FROM node:22-bookworm-slim

WORKDIR /app

EXPOSE 5173

# Install the locked dependencies into the Docker volume, then start Vite.
CMD ["sh", "-c", "npm ci && exec npm run dev -- --host 0.0.0.0"]
