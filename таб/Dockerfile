FROM node:20-alpine

WORKDIR /app

# Копируем package файлы
COPY package.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/

# Устанавливаем зависимости
RUN npm install
RUN cd server && npm install
RUN cd client && npm install

# Копируем исходники
COPY server ./server
COPY client ./client

# Собираем
RUN cd client && npm run build
RUN cd server && npm run build

# Порт
EXPOSE 3001

# Запуск
CMD ["node", "server/dist/index.js"]
