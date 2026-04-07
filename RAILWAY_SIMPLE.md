# 🚂 Déploiement Railway - Guide Simple

## 🎯 Méthode recommandée : Nixpacks (pas de Dockerfile)

---

## Étape 1 : Supprimer l'ancien projet (si besoin)

1. Va sur https://railway.app/dashboard
2. Supprime l'ancien projet qui bug

---

## Étape 2 : Créer un NOUVEAU projet

1. Clique **"New Project"**
2. Sélectionne **"Deploy from GitHub repo"**
3. Choisis : `Teach1070/TradingJournal-bot-for-discord-`
4. Clique **"Add"**

---

## Étape 3 : Ajouter PostgreSQL

1. Dans ton projet, clique le bouton **"New"** (ou le +)
2. Clique **"Database"**
3. Clique **"Add PostgreSQL"**
4. Attends 30 secondes que la DB soit prête

---

## Étape 4 : Configurer les Variables d'Environnement

Clique sur ton service (celui avec le nom de ton repo) :

Va dans l'onglet **"Variables"** puis **"Raw Editor"** et colle ça :

```env
NODE_ENV=production
DISCORD_TOKEN=TON_TOKEN_DISCORD_ICI
DATABASE_URL=${{Postgres.DATABASE_URL}}
```

Remplace `TON_TOKEN_DISCORD_ICI` par ton vrai token.

Pour `DATABASE_URL`, clique sur **"Add Reference"** et sélectionne ta base PostgreSQL.

---

## Étape 5 : Configuration du Build

Dans l'onglet **"Settings"** :

| Paramètre | Valeur |
|-----------|--------|
| **Root Directory** | `/` (laisse vide) |
| **Builder** | `Nixpacks` |
| **Build Command** | `cd security-watch-module && npm install && npx tsc` |
| **Start Command** | `node index.js` |

---

## Étape 6 : Deploy !

1. Retourne sur l'onglet **"Deployments"**
2. Clique sur les 3 points → **"Redeploy"**
3. Attends 2-3 minutes
4. Regarde les logs (doit afficher "Bot is online!")

---

## ✅ Vérification

Dans les logs, tu dois voir :
```
✅ Bot is online! Logged in as TradingJournal#5093
🐘 PostgreSQL initialized
🔒 SecurityWatch initialized - monitoring enabled
```

---

## 🎨 Pour le Dashboard (optionnel)

Si tu veux aussi le dashboard en ligne :

### Créer un 2ème service pour l'API :

1. **New** → **"Empty Service"**
2. Même repo GitHub
3. Variables :
   - `NODE_ENV=production`
   - `PORT=3001`
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `ADMIN_PASSWORD=ton_mot_de_passe`
   - `JWT_SECRET=une_chaine_aleatoire_longue`
4. Start Command : `node api/server.js`

Railway donnera une URL comme `https://securitywatch-api.up.railway.app`

### Créer un 3ème service pour le Dashboard :

1. **New** → **"Empty Service"**
2. Même repo
3. Root Directory : `security-watch-dashboard`
4. Build Command : `npm install && npm run build`
5. Start Command : `npx serve dist` (ou laisse vide si static site)

---

## 🆘 Si ça ne marche pas

### Erreur "canvas" ou "chart.js"
C'est normal, on a retiré ces dépendances. Le bot fonctionne sans.

### Erreur "Cannot find module"
Vérifie que le build command compile bien le module security-watch.

### Bot "offline" sur Discord
Vérifie que `DISCORD_TOKEN` est correct.

---

## 📞 Besoin d'aide ?

Envoie-moi :
1. Une capture des logs Railway (dernières lignes)
2. Ce que tu as mis dans les variables d'environnement (cache le token !)

Je t'aiderai à debug ! 🚀
