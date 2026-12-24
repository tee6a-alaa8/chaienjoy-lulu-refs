# يبني كارت الوفاء (مجلد lulu-card) من أعلى الريبو، حتى يشتغل النشر على Railway
# بدون ما تحتاجون تحددون Root Directory. إذا حددتوا Root Directory = lulu-card،
# Railway يستخدم lulu-card/Dockerfile بداله (نفس الخطوات).
FROM node:22-alpine
WORKDIR /app
COPY lulu-card/package.json lulu-card/package-lock.json ./
RUN npm ci --omit=dev
COPY lulu-card/ ./
# المنيو الإلكتروني: يشتغل على نفس الرابط بـ /menu/ وطلباته توصل للكاشير
COPY menu/ ./menu/
# وقت البناء ورمز الـ commit: يطلعون بأسفل كل صفحة ويا رقم الإصدار (Railway يعطي RAILWAY_GIT_COMMIT_SHA)
ARG RAILWAY_GIT_COMMIT_SHA=""
RUN node -e "require('fs').writeFileSync('build-info.json', JSON.stringify({ builtAt: new Date().toISOString(), commit: process.env.RAILWAY_GIT_COMMIT_SHA || '' }))"
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
# البيانات بقرص دائم يتركّب على /data (بـ Railway: Volume بمسار /data).
# ما نكتب VOLUME هنا لأن Railway يرفض بناء أي Dockerfile بيه VOLUME.
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.js"]
