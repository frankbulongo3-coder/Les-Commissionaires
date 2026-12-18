# Déploiement sur Namecheap cPanel — `commissionaires243.store`

## 1. Créer la Base de Données MySQL dans cPanel
1. Dans votre **cPanel Namecheap**, ouvrez **MySQL® Databases** (ou **Manage My Databases**).
2. Créez une base de données (ex. `votreuser_commissionaires`).
3. Créez un utilisateur MySQL et attribuez-lui **ALL PRIVILEGES** sur cette base de données.
4. Notez : `MYSQL_HOST=localhost`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`.
   *(Aucune importation SQL manuelle n'est requise : l'application crée automatiquement la table `lc_app_state` et initialise les données au démarrage.)*

## 2. Téléverser le fichier ZIP dans File Manager
1. Ouvrez **File Manager** dans cPanel.
2. Créez le dossier `commissionaires243` à la racine (`/home/votreuser/commissionaires243`).
3. Téléversez **`les-commissionaires-cpanel.zip`** dans ce dossier et cliquez sur **Extract**.

## 3. Configurer Node.js App dans cPanel
1. Ouvrez **Setup Node.js App** &rarr; **Create Application** :
   - **Node.js version** : `18.x` ou `20.x`
   - **Application mode** : `Production`
   - **Application root** : `commissionaires243`
   - **Application URL** : `commissionaires243.store`
   - **Application startup file** : `app.js`
2. Cliquez sur **Create**.
3. Cliquez sur **Run NPM Install** pour installer `express`, `mysql2`, `pg`, `bcryptjs`, etc.
4. Dans **Environment Variables**, ajoutez :
   - `APP_DOMAIN` = `commissionaires243.store`
   - `CORS_ORIGIN` = `https://commissionaires243.store,https://www.commissionaires243.store`
   - `JWT_SECRET` = une clé secrète longue et aléatoire
   - `MYSQL_HOST` = `localhost`
   - `MYSQL_USER` = *(votre utilisateur MySQL cPanel)*
   - `MYSQL_PASSWORD` = *(votre mot de passe MySQL cPanel)*
   - `MYSQL_DATABASE` = *(votre base MySQL cPanel)*
5. Cliquez sur **Restart**.

## 4. Vérification & Accès
- **Santé & Connexion BDD** : `https://commissionaires243.store/api/health` (vérifiez `"database": { "mode": "mysql", "connected": true }`).
- **Site public** : `https://commissionaires243.store`
- **Portail Admin privé** (caché du public) : `https://commissionaires243.store/#/admin-access`
