# Configuration Base de Données (Sans Addon Railway)

## Option 1: Neon PostgreSQL (Recommandé - Gratuit)

### Étape 1: Créer un compte Neon (2 minutes)
1. Va sur https://neon.tech
2. Connecte-toi avec GitHub
3. Crée un nouveau projet (gratuit)

### Étape 2: Récupérer l'URL de connexion
1. Dans le dashboard Neon, clique sur **"Connect"**
2. Copie l'URL qui ressemble à :
   ```
   postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require
   ```

### Étape 3: Ajouter dans Railway
```bash
railway variables set DATABASE_URL="postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require"
```

Ou dans Railway Dashboard → Variables → Ajouter `DATABASE_URL`

### Étape 4: Redeploy
```bash
railway up
```

---

## Option 2: Supabase (Gratuit)

1. Va sur https://supabase.com
2. Crée un projet
3. Settings → Database → Connection String → URI
4. Copie l'URL et ajoute-la dans Railway comme ci-dessus

---

## Option 3: Railway CLI (1 commande)

Si tu préfères quand même Railway pour la DB :

```bash
# Créer la DB PostgreSQL via CLI (pas besoin de cliquer)
railway addon create postgresql

# Redeployer
railway up
```

La variable `DATABASE_URL` sera créée automatiquement.

---

## Vérification

Une fois configuré, vérifie dans les logs :
```
🐘 PostgreSQL initialized
```

Et l'endpoint health montre :
```json
{
  "database": "connected"
}
```

---

## Avantages Neon/Supabase vs Railway PostgreSQL

| Feature | Neon/Supabase | Railway PostgreSQL |
|---------|--------------|-------------------|
| Setup | URL copier/coller | Cliquer dans UI ou CLI |
| Dashboard SQL | ✅ Oui | ❌ Non |
| Backups auto | ✅ Oui | ✅ Oui |
| Scale | Serverless (auto) | Manuel |
| Prix | Gratuit généreux | $5/mois |

---

## Sans base de données (fonctionne quand même !)

Si tu ne configures pas de `DATABASE_URL`, le bot fonctionne quand même :
- Les détections sont stockées en mémoire (perdues au redémarrage)
- Le dashboard montre les données en temps réel mais pas d'historique
- Parfait pour tester rapidement

Pour activer la persistance, ajoute juste la variable `DATABASE_URL` et redéploie.
