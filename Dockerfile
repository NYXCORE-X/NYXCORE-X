FROM node:22-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY src ./src
ENV DATA_DIR=/data PRINT_QR=true
VOLUME ["/data"]
CMD ["node", "--no-warnings", "src/index.js"]
