# 🚂 Déploiement Railway.app

Guide pour déployer SecurityWatch sur Railway (alternative à Render).

---

## ✅ Avantages de Railway vs Render

| Feature | Railway | Render |
|---------|---------|--------|
| **Prix** | Gratuit (500h/mois) | Gratuit |
| **Base de données** | PostgreSQL inclus | PostgreSQL inclus |
| **Facilité** | ⭐ Plus simple | Bon |
| **Custom domain** | ✅ Gratuit | ✅ Payant |
| **Logs** | Temps réel | Temps réel |

---

## 🚀 Étape par Étape

### 1. Créer un compte Railway

1. Va sur [railway.app](https://railway.app)
2. Clique **"Start for Free"**
3. Connecte-toi avec **GitHub**

---

### 2. Créer un projet

1. Clique **"New Project"**
2. Sélectionne **"Deploy from GitHub repo"**
3. Choisis : `Teach1070/TradingJournal-bot-for-discord-`

---

### 3. Ajouter PostgreSQL

1. Dans ton projet, clique **"New"** → **"Database"** → **"Add PostgreSQL"**
2. Railway crée automatiquement la base
3. La variable `DATABASE_URL` est créée automatiquement !

---

### 4. Configurer les variables d'environnement

Clique sur le service du bot → onglet **"Variables"** → **"New Variable"** :

| Variable | Valeur | Description |
|----------|--------|-------------|
| `DISCORD_TOKEN` | Ton token | Token bot Discord |
| `NODE_ENV` | `production` | Mode production |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` | Copie depuis PostgreSQL |

Pour `DATABASE_URL`, clique sur **"Add Reference"** et sélectionne ta base PostgreSQL.

---

### 5. Modifier le Start Command

Dans les settings du service :

**Start Command** : `node index.js`

---

### 6. Deploy !

Railway déploie automatiquement à chaque push GitHub.

Clique sur **"Deploy"** si ce n'est pas automatique.

---

### 7. Vérifier les logs

Clique sur l'onglet **"Deployments"** puis **"View Logs"**

Tu dois voir :
```
✅ Bot is online! Logged in as TradingJournal#5093
🔒 SecurityWatch initialized - monitoring enabled
```

---

## 🎨 Dashboard sur Railway

### Option A : Même service (Simple)
Le dashboard peut être servi par le même service sur un port différent.

Modifie `index.js` pour aussi démarrer l'API (déjà fait).

### Option B : Service séparé (Recommandé)
Crée un nouveau service pour le dashboard :

1. **New** → **"Empty Service"**
2. Connecte le même repo
3. **Start Command** : `node api/server.js`
4. Ajoute les mêmes variables d'environnement
5. Railway donne une URL automatique (ex: `https://securitywatch-api.up.railway.app`)

---

## 🔗 URLs Railway

Après déploiement, Railway donne des URLs gratuites :
- **API** : `https://securitywatch-api.up.railway.app`
- **Dashboard** : `https://securitywatch-dashboard.up.railway.app` (si séparé)

---

## 🆘 Dépannage Railway

### Le bot ne démarre pas
```
# Vérifier les logs dans l'onglet "Deployments"
# Vérifier que DISCORD_TOKEN est bien défini
```

### Database connection error
```
# Vérifier que DATABASE_URL est bien référencée
# Format: ${{Postgres.DATABASE_URL}}
```

### Variables non prises en compte
```
# Redéploy après avoir ajouté les variables
# Click "Deploy" manuellement
```

---

## 📱 Commandes Railway CLI (Optionnel)

```bash
# Installer CLI
npm install -g @railway/cli

# Login
railway login

# Lier le projet
railway link

# Voir les logs en temps réel
railway logs

# Redéployer
railway up
```

---

## 💡 Astuce Railway

Pour éviter que le service s'arrête (free tier) :
- Railway free = 500h/mois (suffisant pour 1 service 24/7)
- Le bot reste allumé car c'est un worker (connexion Discord)

---

Tu veux que je te guide pour une étape spécifique sur Railway ?
