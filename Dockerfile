# SecurityWatch Discord Bot - Dockerfile
FROM node:18-alpine

# Définir le répertoire de travail
WORKDIR /app

# Installer les dépendances système nécessaires
RUN apk add --no-cache python3 make g++

# Copier les fichiers de dépendances
COPY package*.json ./

# Installer les dépendances Node.js
RUN npm install --production

# Copier le code source
COPY . .

# Compiler le module SecurityWatch TypeScript
RUN cd security-watch-module && npm install && npx tsc

# Exécuter les migrations de base de données (sera fait au démarrage)
# Le démarrage réel est géré par docker-compose ou render.yaml

# Commande par défaut
CMD ["node", "index.js"]
