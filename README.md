# 💧 CoinDrop — Guide de déploiement complet

## Stack
- **Frontend** : Next.js 14 (App Router)
- **Base de données** : Supabase (PostgreSQL + Auth + RLS)
- **Hébergement** : Vercel (gratuit)
- **Auth** : Google OAuth via Supabase

---

## 1. Créer le projet Supabase (gratuit)

1. Va sur [supabase.com](https://supabase.com) → New project
2. Note le **Project URL** et les deux clés API (anon key + service_role key)
3. Dans **SQL Editor**, exécute **dans cet ordre** :
   1. `supabase/schema.sql` (tables de base)
   2. `supabase/schema_modules.sql` (PTC, shortlinks, offerwalls + corrections de sécurité — **obligatoire**, sans lui n'importe quel utilisateur pourrait modifier son solde)
4. Dans **Authentication > Providers**, active **Google** :
   - Va sur [console.cloud.google.com](https://console.cloud.google.com)
   - Crée un projet → APIs & Services → Credentials → OAuth 2.0 Client ID
   - Type : Web application
   - Authorized redirect URIs : `https://VOTRE_PROJET.supabase.co/auth/v1/callback`
   - Copie le Client ID et Secret dans Supabase

---

## 2. Déployer sur Vercel (gratuit)

```bash
# Option A — Via CLI
npm i -g vercel
cd coindrop
vercel

# Option B — Via GitHub
# Push ce dossier sur GitHub → vercel.com → Import → choisir le repo
```

### Variables d'environnement dans Vercel
Dans ton projet Vercel > Settings > Environment Variables, ajoute :
```
NEXT_PUBLIC_SUPABASE_URL        = https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY   = eyJ...
SUPABASE_SERVICE_ROLE_KEY       = eyJ...
NEXT_PUBLIC_APP_URL             = https://ton-site.vercel.app
```

### Dans Supabase, ajouter l'URL de production
Authentication > URL Configuration :
- Site URL : `https://ton-site.vercel.app`
- Redirect URLs : `https://ton-site.vercel.app/auth/callback`

---

## 3. Domaine personnalisé gratuit

### Option A — Domaine Freenom (gratuit .tk/.ml)
1. Va sur [freenom.com](https://www.freenom.com)
2. Cherche un nom disponible en `.tk`, `.ml`, `.ga`, `.cf`, ou `.gq`
3. Enregistre-le gratuitement pour 12 mois (renouvelable)
4. Dans Vercel > Domains, ajoute ton domaine
5. Dans Freenom, configure les DNS vers Vercel

### Option B — Domaine payant recommandé (~$10/an)
- [Namecheap](https://namecheap.com) ou [Porkbun](https://porkbun.com) pour un `.com` à ~$10/an
- Ajoute-le dans Vercel > Domains (Vercel SSL automatique)

---

## 4. Intégrer les Offerwalls

### Monlix
1. Crée un compte sur [monlix.com](https://monlix.com)
2. Ajoute ton site, configure le postback URL :
   `https://ton-site.com/api/webhook/monlix?secret=TON_SECRET&user_id={userid}&amount={amount}`
3. Dans ton dashboard Monlix, récupère l'App ID pour l'embed iframe

### Adgate Media
1. Inscription sur [adgatemedia.com](https://adgatemedia.com)
2. Postback URL : `https://ton-site.com/api/webhook/adgate`

---

## 5. Intégrer FaucetPay (retraits)

1. Crée un compte sur [faucetpay.io](https://faucetpay.io)
2. Ajoute ta faucet, obtiens la clé API
3. Configure `FAUCETPAY_API_KEY` dans Vercel
4. Le module de retrait utilisera l'API FaucetPay pour envoyer directement aux wallets des users

---

## 6. hCaptcha (anti-bot faucet)

1. Crée un compte sur [hcaptcha.com](https://www.hcaptcha.com) (gratuit)
2. Crée un site, obtiens Site Key + Secret
3. Configure dans Vercel :
   ```
   NEXT_PUBLIC_HCAPTCHA_SITE_KEY = ...
   HCAPTCHA_SECRET = ...
   ```

---

## Structure des fichiers

```
coindrop/
├── supabase/
│   └── schema.sql          ← Toute la DB (tables, RLS, fonctions)
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── login/page.tsx   ← Page de connexion Google
│   │   ├── dashboard/       ← Dashboard principal
│   │   ├── auth/callback/   ← Callback OAuth
│   │   └── api/
│   │       ├── faucet/claim/    ← API claim faucet
│   │       ├── boost/purchase/  ← API achat boost
│   │       └── user/profile/    ← API profil + boosts + txs
│   ├── lib/
│   │   ├── supabase/client.ts
│   │   ├── supabase/server.ts
│   │   ├── boosts.ts         ← Moteur de calcul des boosts
│   │   └── store.ts          ← État global Zustand
│   ├── types/index.ts        ← Tous les types TypeScript
│   └── middleware.ts         ← Protection des routes
└── .env.example              ← Template variables d'env
```

---

## Modules à développer ensuite

| Module | Fichier à créer | Priorité |
|--------|----------------|----------|
| Page PTC | `app/ptc/page.tsx` + `api/ptc/` | 🔴 Haute |
| Offerwalls embed | `app/offers/page.tsx` | 🔴 Haute |
| Shortlinks | `app/shortlinks/page.tsx` + `api/shortlinks/` | 🟡 Moyenne |
| Boutique boosts | `app/shop/page.tsx` | 🟡 Moyenne |
| Retraits | `app/withdraw/page.tsx` + `api/withdraw/` | 🟡 Moyenne |
| Referrals | `app/referrals/page.tsx` | 🟢 Basse |
| Leaderboard | `app/leaderboard/page.tsx` | 🟢 Basse |
| Webhooks offerwalls | `api/webhook/monlix/` | 🔴 Haute |
| NFT connect wallet | `lib/nft.ts` + `api/nft/verify/` | ⚪ Futur |

---

## Économie des coins (à ajuster)

| Action | Coins | XP |
|--------|-------|----|
| Faucet (base) | 10–50 | 5–25 |
| PTC pub (5s) | 5–15 | 3–8 |
| PTC pub (30s) | 15–30 | 8–15 |
| Offer wall | 100–5000 | 50–2500 |
| Shortlink | 15–80 | 8–40 |
| Referral (parrainage) | 200 | 100 |
| Referral (commission) | 5% du filleul | — |

**Retrait minimum** : 5000 coins (~$0.50 selon taux)

Taux de change : 10 000 coins = $1 (exemple — à ajuster selon tes revenus publicitaires)
