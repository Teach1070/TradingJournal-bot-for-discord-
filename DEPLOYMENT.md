# 🚀 Déploiement SecurityWatch Bot 24/7

Guide complet pour déployer le bot Discord SecurityWatch en production avec PostgreSQL.

---

## 📋 Architecture Cloud

```
┌─────────────────────────────────────────────────────────────┐
│                         RENDER.COM                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  1️⃣ Discord Bot (Worker)                                    │
│     Pas d'URL - Fonctionne en arrière-plan                  │
│     │                                                       │
│     ▼                                                       │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  2️⃣  PostgreSQL Database                            ││   │
│  │  Stockage persistant des détections                  ││   │
│  │  Plan: Gratuit (1GB)                                 ││   │
│  └─────────────────────────────────────────────────────┘   │
│     ▲                     ▲                                 │
│     │                     │                                 │
│  3️⃣ API Server            │                                 │
│     URL: https://securitywatch-api-xxx.onrender.com       │
│     │                     │                                 │
│     └─────────────────────┘                                 │
│                          │                                  │
│  4️⃣ Dashboard (Site Statique)                               │
│     URL: https://securitywatch-dashboard-xxx.onrender.com │
│     Configuration: URL de l'API demandée au 1er démarrage   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🚀 Option 1: Render.com (Recommandé - Gratuit)

### 1. Préparation

1. Crée un compte sur [render.com](https://render.com) (avec GitHub)
2. Push ton code sur GitHub :
   ```bash
   git add .
   git commit -m "Setup production deployment"
   git push
   ```

### 2. Déploiement avec Blueprint

1. Sur Render Dashboard, clique **"New +"** → **"Blueprint"**
2. Connecte ton repository GitHub
3. Render détecte automatiquement `render.yaml`
4. Clique **"Apply"**

### 3. Configuration des variables d'environnement

Rendez-vous dans chaque service sur le dashboard Render :

#### **securitywatch-bot** (Worker)
| Variable | Valeur | Où trouver |
|----------|--------|------------|
| `DISCORD_TOKEN` | Ton token | [Discord Developer Portal](https://discord.com/developers/applications) |

#### **securitywatch-api** (Web Service)
| Variable | Valeur | Description |
|----------|--------|-------------|
| `ADMIN_PASSWORD` | Mot de passe choisi | Pour se connecter au dashboard |

> ⚠️ **Important** : Le `JWT_SECRET` est généré automatiquement, ne le change pas sauf si nécessaire.

### 4. Accès aux services

Après déploiement, Render te donne les URLs :

| Service | URL Exemple | Utilisation |
|---------|-------------|-------------|
| **Dashboard** | `https://securitywatch-dashboard-xxx.onrender.com` | 🔗 Accès web |
| **API** | `https://securitywatch-api-xxx.onrender.com` | 🔌 Connexion données |

### 5. Première configuration du Dashboard

1. Ouvre l'URL du dashboard
2. Entre l'URL de l'API (copiée depuis Render)
   - Ex: `https://securitywatch-api-xxx.onrender.com`
3. Clique **"Continuer"**
4. Sur la page de login, entre ton `ADMIN_PASSWORD`
5. ✅ Le dashboard affiche les détections !

---

## 🐳 Option 2: Docker (VPS/Local)

### Prérequis
- Docker & Docker Compose
- Un serveur VPS (DigitalOcean, AWS, etc.)

### 1. Configuration

```bash
# Copier le fichier d'exemple
cp .env.example .env

# Éditer les variables
nano .env
```

Contenu de `.env` :
```env
DISCORD_TOKEN=ton_token_discord
DB_PASSWORD=mot_de_passe_db
JWT_SECRET=une_chaine_aleatoire_longue
ADMIN_PASSWORD=mot_de_passe_dashboard
```

### 2. Lancement

```bash
# Démarrer tous les services
docker-compose up -d

# Voir les logs
docker-compose logs -f bot
docker-compose logs -f api

# Arrêter
docker-compose down
```

### 3. Accès

| Service | URL |
|---------|-----|
| API | http://localhost:3001 |
| Dashboard | http://localhost:3000 |

---

## ☁️ Option 3: Railway.app (Alternative)

1. Va sur [railway.app](https://railway.app)
2. New Project → Deploy from GitHub
3. Ajoute PostgreSQL : New → Database → PostgreSQL
4. Déploie le bot et l'API comme services séparés

---

## 🔐 Sécurité

### Variables sensibles
Ces variables **ne doivent jamais** être commit dans Git :
- `DISCORD_TOKEN`
- `DATABASE_URL`
- `JWT_SECRET`
- `ADMIN_PASSWORD`

Elles sont déjà dans `.gitignore` ✅

### HTTPS
Sur Render, tout est en HTTPS par défaut. Sur VPS, utilisez Nginx + Let's Encrypt.

---

## 🔄 Mises à jour

### Render
Les déploiements sont **automatiques** à chaque push sur GitHub :
```bash
git add .
git commit -m "Nouvelle fonctionnalité"
git push
# Render redéploie automatiquement !
```

### Docker
```bash
# Pull des nouvelles images
docker-compose pull
docker-compose up -d

# Ou rebuild
docker-compose up -d --build
```

---

## 📊 Monitoring

### Logs Render
```bash
# Via le dashboard ou CLI
render logs --service securitywatch-bot
render logs --service securitywatch-api
```

### Health Check
```bash
curl https://votre-api.onrender.com/api/health
```

Réponse attendue :
```json
{
  "success": true,
  "status": "running",
  "database": "connected"
}
```

---

## 🆘 Dépannage

### Le bot ne démarre pas
```bash
# Vérifier les logs
render logs --service securitywatch-bot

# Vérifier le token
echo $DISCORD_TOKEN
```

### Dashboard ne se connecte pas à l'API
1. Vérifie que l'URL de l'API est correcte dans la config
2. Vérifie que l'API est bien déployée (health check)
3. Regarde les logs de l'API

### Base de données inaccessible
```bash
# Vérifier DATABASE_URL
# Format attendu: postgresql://user:pass@host:port/db
```

---

## 💡 Astuces Free Tier

### Render Free
- ✅ Bot tourne 24/7 (mais "s'endort" après 15min d'inactivité)
- ✅ Se réveille automatiquement aux événements Discord
- ⚠️ BDD limitée à 1GB
- ⚠️ Spin down après 15min sans requêtes (sauf Worker)

### Pour éviter le spin down
Le **Worker** (bot) ne s'endort jamais car il maintient une connexion WebSocket avec Discord.

L'**API** peut s'endormir, mais se réveille en ~30s à la première requête.

---

## 📞 Support

En cas de problème :
1. Vérifie les logs sur le dashboard Render
2. Vérifie que toutes les variables d'environnement sont définies
3. Assure-toi que le token Discord est valide
4. Vérifie la connexion base de données

---

**🎉 Ton bot SecurityWatch est maintenant en ligne 24/7 avec dashboard !**
