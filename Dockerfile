FROM node:22-alpine

WORKDIR /app
COPY --chown=node:node mcp/orphestra-mcp.mjs ./mcp/orphestra-mcp.mjs
COPY --chown=node:node package.json ./package.json

USER node
CMD ["node", "mcp/orphestra-mcp.mjs"]
