FROM node:24-alpine
WORKDIR /app
COPY . .
RUN yarn install --ignore-platform
RUN yarn build
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.ts"]
