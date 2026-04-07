# SecurityWatch Discord Bot - Dockerfile
FROM node:18-slim

WORKDIR /app

# Copier le package.json allégé (sans canvas)
COPY package.railway.json ./package.json

# Installer les dépendances
RUN npm install --production

# Copier le code
COPY . .

# Compiler SecurityWatch module
RUN cd security-watch-module && npm install && npx tsc

# Exposer le port
EXPOSE 3001

# Commande de démarrage
CMD ["node", "index.js"]
