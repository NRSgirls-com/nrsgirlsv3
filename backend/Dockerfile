# NRSgirls Backend Dockerfile
FROM node:20-alpine

# Install build dependencies for native modules
RUN apk add --no-cache python3 make g++ linux-headers

# Create app directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Create non-root user
RUN addgroup -g 1001 -S nrsgirls && \
    adduser -S -D -H -u 1001 -h /app -s /sbin/nologin -G nrsgirls -g nrsgirls nrsgirls && \
    chown -R nrsgirls:nrsgirls /app

USER nrsgirls

# Expose port
EXPOSE 3001

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => r.statusCode === 200 ? process.exit(0) : process.exit(1))"

# Start the application
CMD ["node", "src/index.js"]
