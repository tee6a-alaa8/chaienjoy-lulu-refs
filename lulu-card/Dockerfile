FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
# البيانات بقرص دائم يتركّب على /data (بـ Railway: Volume بمسار /data، بـ docker run: -v lulu-data:/data).
# ما نكتب VOLUME هنا لأن Railway يرفض بناء أي Dockerfile بيه VOLUME.
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
