# 🎄 La Toupie de Noël — Jeu Multijoueur 3D

Jeu de soirée multijoueur festif jusqu'à **20 joueurs simultanés** :
- **Écran Principal (`/` — PC / TV)** : patinoire circulaire 3D (Three.js), décor de village d'hiver enneigé, poteau central en sucre d'orge, 2 barres rotatives (SAUTER / SE BAISSER) avec vitesse progressive et inversions annoncées, QR Code dynamique, classement des Survivants, bots démo, podium et musique/bruitages Web Audio API.
- **Écran Manette (`/play` — Mobile portrait verrouillé, sans Three.js)** : créateur d'avatar cartoon (6 personnages, couleurs chapeau/écharpe), synchronisation des 3 cœurs + vibration haptique, et 2 zones tactiles 50 % / 50 % (SAUTER 0,7 s fixe avec anti-spam, SE BAISSER maintien ou 0,8 s minimum).

---

## 🚀 Lancer en local (sans Firebase requis)

Si `.env` n'est pas configuré, l'application bascule automatiquement en **mode local multi-onglets** (`BroadcastChannel` + `localStorage`), idéal pour tester sur la même machine :

```bash
npm install
npm run dev
```

1. Ouvrez `http://localhost:5173/` sur votre écran principal.
2. Cliquez sur **« 📱 Ouvrir manette »** (ou ouvrez `http://localhost:5173/play?room=CODE` dans un ou plusieurs autres onglets), choisissez votre avatar et appuyez sur **« JE SUIS PRÊT ! »**.
3. Vous pouvez aussi ajouter des **bots démo** et cliquer sur **« 🚀 Forcer le départ »** directement sur l'écran principal.

---

## 🔥 Configuration Firebase (Plan gratuit Spark)

1. Créez un projet sur [Firebase Console](https://console.firebase.google.com/), activez **Realtime Database** et **Hosting**.
2. Copiez `.env.example` vers `.env` et renseignez vos clés `VITE_FIREBASE_*`.
3. Déployez les règles et le site :

```bash
npm run build
firebase deploy
```

### Structure Realtime Database (optimisée plan gratuit)

```text
/rooms/{roomId}
  /meta: { status, countdownStart, winnerId, winnerName, round, updatedAt }
  /players/{playerId}: { name, avatar: { character, hatColor, scarfColor }, ready, lives, action, timestamp }
```

- Chaque mobile `/play` ne s'abonne qu'à `/rooms/{roomId}/meta` et à son propre nœud `/rooms/{roomId}/players/{playerId}` pour minimiser la bande passante (jusqu'à 20 joueurs simultanés sur le plan Spark).
- `onDisconnect().remove()` nettoie automatiquement un joueur qui ferme son navigateur.

---

## 🧪 Scripts disponibles

- `npm run dev` — Serveur de développement Vite
- `npm run typecheck` — Vérification TypeScript stricte (`tsc --noEmit`)
- `npm test` — Tests unitaires Vitest (barres, machine à états manette, collisions)
- `npm run build` — Build de production dans `dist/`
- `npm run preview` — Prévisualisation locale du build `dist/`
