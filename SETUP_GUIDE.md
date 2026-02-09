# 🛠️ Guide d'Installation Complet (De A à Z)

Voici comment créer votre propre robot Discord et lancer le code que nous avons écrit.

## Étape 1 : Créer le Robot sur Discord

1.  Allez sur le **[Discord Developer Portal](https://discord.com/developers/applications)**.
2.  Connectez-vous avec votre compte Discord.
3.  Cliquez sur le bouton **"New Application"** (en haut à droite).
4.  Donnez un nom (ex: `TradingJournal`) et validez.
5.  Dans le menu de gauche, cliquez sur **"Bot"**.
6.  Cliquez sur **"Reset Token"** pour générer votre mot de passe secret.
    *   🚨 **Copiez ce Token** et gardez-le précieux ! (Ne le partagez jamais).
7.  Descendez un peu sur la page "Bot" et **cochez ces 3 cases** (Privileged Gateway Intents) :
    *   [x] Presence Intent
    *   [x] Server Members Intent
    *   [x] Message Content Intent
    *   *(C'est vital pour que le bot puisse lire les messages et créer les fichiers)*.
8.  Cliquez sur **"Save Changes"**.

## Étape 2 : Inviter le Bot sur votre Serveur

1.  Dans le menu de gauche, allez sur **"OAuth2"** -> **"URL Generator"**.
2.  Cochez la case : `bot`.
3.  Une liste de permissions apparaît en dessous. Cochez :
    *   **Administrator** (Le plus simple pour éviter les soucis de permission).
4.  Copiez l'URL générée en bas (`Generated URL`).
5.  Collez cette URL dans votre navigateur, choisissez votre serveur, et validez.
    *   🎉 Le bot est maintenant dans votre serveur (hors ligne pour l'instant).

## Étape 3 : Configurer le Code

1.  Revenez dans votre dossier projet (VS Code ou dossier).
2.  Ouvrez le fichier nommé `.env`.
3.  Remplacez le texte après `DISCORD_TOKEN=` par le Token que vous avez copié à l'étape 1.
    *   Exemple : `DISCORD_TOKEN=MTAyNDU... (votre token)`

## Étape 4 : Lancer le Moteur 🚀

1.  Ouvrez un terminal dans le dossier du projet.
2.  Installez les outils nécessaires (une seule fois) :
    ```bash
    npm install
    ```
3.  Démarrez le bot :
    ```bash
    npm start
    ```
4.  Si tout va bien, vous verrez : `✅ Ready! Logged in as TradingJournal#1234`.

## Étape 5 : Test Final

1.  Allez sur Discord.
2.  Glissez votre fichier Excel `.xlsx` dans un canal.
3.  Admirez le résultat !

---
*Besoin d'aide sur une étape précise ? Dites-le moi !*
