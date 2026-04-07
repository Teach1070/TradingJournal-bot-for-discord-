# Railway Deployment Guide

## 🚀 Architecture Unifiée

Le serveur unifié (`unified-server.js`) combine :
- **Bot Discord** - SecurityWatch avec détection en temps réel
- **API REST** - Endpoints pour les détections et statistiques
- **Dashboard** - Interface web React (buildée dans `security-watch-dashboard/dist`)

Tout tourne sur un seul port (PORT=3000 par défaut, ou Railway attribue un port dynamique).

```
┌─────────────────────────────────────────────────────────────┐
│                    Railway.app                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Unified Server (Node.js)                            │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌──────────────┐  │   │
│  │  │ Discord Bot │  │  REST API   │  │   Dashboard  │  │   │
│  │  │  (client)   │  │  (/api/*)   │  │   (static)   │  │   │
│  │  └─────────────┘  └─────────────┘  └──────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
│                         │                                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  PostgreSQL (Railway Managed)                        │   │
│  │  - Table: detections                                 │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 📋 Variables d'environnement REQUISES

### OBLIGATOIRES

| Variable | Description | Exemple |
|----------|-------------|---------|
| `DISCORD_TOKEN` | Token du bot Discord | `MTAwMTI3Nj...` |
| `DATABASE_URL` | URL PostgreSQL (Railway la crée auto) | `postgresql://...` |

### OPTIONNELLES

| Variable | Description | Défaut |
|----------|-------------|--------|
| `ADMIN_PASSWORD` | Mot de passe dashboard | `admin123` |
| `JWT_SECRET` | Secret pour les tokens JWT | `your-secret-key-change-this` |
| `SKIP_TRADING_COMMANDS` | Ignorer commandes trading | `true` |
| `PORT` | Port du serveur | `3000` (Railway override) |

## 🔧 Configuration Railway

### 1. Variables d'environnement

Dans Railway Dashboard → Variables :

```
DISCORD_TOKEN=MTAwMTI3NjU0MzIxMDEyNzY1NA.Gabc123.xyz789...
ADMIN_PASSWORD=votre_mot_de_passe_secure
JWT_SECRET=une_chaine_aleatoire_tres_longue
```

### 2. Build & Deploy

Le `railway.toml` configure tout automatiquement :

```toml
[build]
builder = "nixpacks"
buildCommand = "cd security-watch-module && npm install && npx tsc && cd ../security-watch-dashboard && npm install && npm run build"

[deploy]
startCommand = "node unified-server.js"
healthcheckPath = "/health"
```

## 🌐 Endpoints disponibles

| URL | Description |
|-----|-------------|
| `https://votre-app.railway.app` | Dashboard SecurityWatch |
| `https://votre-app.railway.app/health` | Health check (bot + DB) |
| `https://votre-app.railway.app/api/health` | Health check API |
| `https://votre-app.railway.app/api/auth/login` | Login dashboard |
| `https://votre-app.railway.app/api/detections` | Liste des détections |
| `https://votre-app.railway.app/api/stats` | Statistiques |

## 🐛 Dépannage

### Bot ne se connecte pas

**Symptôme**: Logs montrent `❌ DISCORD_TOKEN is not set!`

**Solution**:
```bash
# Vérifier que la variable est définie
railway variables

# Si non, l'ajouter
railway variables set DISCORD_TOKEN="MTAwMTI3Nj..."
```

### Dashboard inaccessible (404)

**Symptôme**: `⚠️ Dashboard not found at: ...`

**Solution**: Le build du dashboard a échoué. Vérifier les logs de build :
```bash
railway logs --build
```

### Erreur "Cannot find module 'sqlite3'"

**Solution**: Déjà fixé avec `NIXPACKS_PKGS = "python3 gnumake gcc"` dans railway.toml

### Base de données non connectée

**Symptôme**: `database: not configured` dans /health

**Solution**: 
1. Ajouter PostgreSQL addon dans Railway Dashboard
2. Redeployer pour que DATABASE_URL soit injectée

## 📝 Commandes utiles

```bash
# Voir les logs en temps réel
railway logs -f

# Redeployer
railway up

# Vérifier les variables
railway variables

# Connexion shell au container
railway shell

# Test local
npm run build
PORT=3000 npm start
```

## ✅ Checklist déploiement

- [ ] `DISCORD_TOKEN` configuré dans Railway
- [ ] PostgreSQL addon ajouté (pour `DATABASE_URL`)
- [ ] `ADMIN_PASSWORD` défini pour le dashboard
- [ ] Build réussi (pas d'erreur dans les logs)
- [ ] Health check répond `200 OK`
- [ ] Bot visible comme "Online" sur Discord
- [ ] Dashboard accessible via l'URL Railway

## 🔒 Sécurité

1. **Ne jamais** commiter le DISCORD_TOKEN dans le code
2. Changer le `ADMIN_PASSWORD` par défaut
3. Utiliser un `JWT_SECRET` aléatoire et long
4. Le dashboard utilise JWT avec expiration 24h

## 🔄 Migration depuis l'ancien setup

Si vous aviez déployé avant :
1. Remplacer `index.js` par `unified-server.js` comme point d'entrée
2. Ajouter les nouvelles variables d'environnement
3. Redeployer avec `railway up`
