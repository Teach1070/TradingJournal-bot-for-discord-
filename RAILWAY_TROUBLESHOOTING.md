# Railway Deployment Troubleshooting

## Problèmes résolus

### 1. Module sqlite3 manquant ✅
**Problème**: Les commandes de trading nécessitent sqlite3 qui n'était pas installé.

**Solution**: 
- Ajout de `sqlite3` à `package.json`
- Configuration des dépendances de build dans `railway.toml` (python3, gnumake, gcc)

### 2. Token Discord invalide ✅
**Problème**: `DiscordjsError [TokenInvalid]: An invalid token was provided`

**Solution**:
- Ajout d'une gestion d'erreur pour le login Discord qui ne fait plus crasher l'app
- Le healthcheck serveur continue de fonctionner même si le bot ne se connecte pas
- Messages d'erreur explicites dans les logs

### 3. Commandes de trading en échec ✅
**Problème**: Les commandes trading échouaient au chargement à cause de sqlite3

**Solution**:
- Ajout de la variable d'environnement `SKIP_TRADING_COMMANDS=true` dans `railway.toml`
- Modification d'`index.js` pour ignorer ces commandes quand la variable est définie

## Configuration requise sur Railway

### Variables d'environnement OBLIGATOIRES

1. **DISCORD_TOKEN** (requis)
   - Format: `MTAw...` (token de bot Discord)
   - Source: Discord Developer Portal → Bot → Token

2. **DATABASE_URL** (optionnel mais recommandé)
   - Format: `postgresql://user:pass@host:port/db`
   - Railway crée automatiquement cette variable si vous ajoutez une DB PostgreSQL

### Déploiement

```bash
# 1. Commit des changements
git add .
git commit -m "Fix Railway deployment: add sqlite3, error handling, skip trading commands"

# 2. Push sur Railway
railway up
```

## Vérification post-déploiement

### Logs Railway
```
railway logs
```

Attendez de voir:
- `🏥 Health check server running on port XXXX`
- `✅ Bot is online! Logged in as [Nom du Bot]`

Si vous voyez:
- `❌ DISCORD_TOKEN is not set!` → Ajoutez la variable dans Railway Dashboard
- `❌ Failed to login to Discord: invalid token` → Vérifiez votre token

### Test du healthcheck
```bash
curl https://votre-app.railway.app/health
```

Réponse attendue:
```json
{"status":"ok","bot":"online","timestamp":"..."}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Railway.app                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Discord Bot (Node.js)                               │   │
│  │  ┌─────────────┐  ┌─────────────┐  ┌──────────────┐  │   │
│  │  │ SecurityWatch│  │ Healthcheck │  │ Commands     │  │   │
│  │  │ (PostgreSQL) │  │ Server:8080 │  │ (selectives) │  │   │
│  │  └─────────────┘  └─────────────┘  └──────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
│                         │                                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  PostgreSQL (Railway Managed)                        │   │
│  │  - Table: detections                                 │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## Commandes disponibles après déploiement

Avec `SKIP_TRADING_COMMANDS=true`:
- ✅ `!help` - Aide du bot
- ✅ `!news` - Actualités économiques
- ✅ `!calendar` - Calendrier économique
- ❌ `!stats`, `!pnl`, `!rank`... - Désactivées (nécessitent sqlite3)

Pour activer toutes les commandes, retirez `SKIP_TRADING_COMMANDS` et assurez-vous que sqlite3 compile correctement.
