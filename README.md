# SHREE BALA JI CHARITY — Setup Guide (sirf Android phone se)

## Folder structure
```
balaji-charity/
├── index.html            Website (home se contact tak)
├── style.css             Glass design + animations
├── script.js             QR, donation, wall, gallery, team, forms
├── common.js             Website aur admin dono ke shared functions
├── config.js             ⭐ Sirf isme Supabase URL + key daalni hai
├── admin.html / admin.css / admin.js     Admin panel
├── privacy.html, terms.html, donation-policy.html, refund-policy.html
├── 404.html, offline.html
├── manifest.json, sw.js  App jaisa install + offline page
├── robots.txt, sitemap.xml
├── assets/  logo.png, favicon.png, icon-192.png, icon-512.png, og.png, images/upi-qr.jpg
└── supabase/ schema.sql, policies.sql, seed.sql, telegram-notify.ts (optional)
```

## 1. ZIP kholiye
Files app me `balaji-charity.zip` extract kijiye. Acode → Open folder → `balaji-charity`. Files bani hui hain, dobara likhne ki zaroorat nahi.

## 2. Supabase project (database)
1. Chrome me supabase.com → GitHub se sign in → **New project** → naam `balaji-charity`, strong database password, region Mumbai → Create.
2. **SQL Editor → New query**: `supabase/schema.sql` ka poora text paste karke **Run**.
3. Phir New query me `policies.sql` → Run. Phir `seed.sql` → Run. **Order yahi rakhiye**, har file ek hi baar.
4. Storage aur security (RLS) isi SQL se ban jate hain. Check: Storage me `media` (public) aur `proofs` (**private**) dikhne chahiye. `proofs` ko kabhi public mat kijiye.

## 3. Pehla admin account
1. **Authentication → Users → Add user → Create new user**: apni email, strong password, **Auto Confirm User** on.
2. Authentication ki sign-in settings me **Allow new users to sign up = OFF**.
3. SQL Editor me run kijiye (apni email likhkar):
```sql
insert into public.admin_roles(user_id, role)
select id, 'owner' from public.profiles where email = 'APNI-EMAIL@example.com';
```

## 4. config.js
Supabase me **Connect** button ya **Project Settings → API Keys** se **Project URL** aur **anon / publishable key** copy karke `config.js` me quotes ke andar paste kijiye.
⚠️ `service_role` / `secret` key kabhi mat daaliye, kisi ko mat bhejiye.

## 5. GitHub par upload
1. github.com → **+ → New repository** → `balaji-charity` → **Add a README** tick → Create.
2. **Add file → Upload files** → saari main files (folder ke bahar wali) select → Commit.
3. Folder banane ke liye: **Add file → Create new file** → naam `assets/images/temp.txt` likhiye (`/` se folder banta hai) → Commit.
4. `assets` folder kholkar Upload files: logo, favicon, icon-192, icon-512, og. `assets/images` kholkar: `upi-qr.jpg`.
5. `supabase` folder GitHub par daalna zaroori nahi.
Agar button na dikhe to Chrome menu me **Desktop site** on kijiye.

## 6. Netlify par live
1. netlify.com → GitHub se sign in → **Add new project → Import an existing project** → GitHub → repo chuniye.
2. Build command **khali**, publish directory `.` → Deploy.
3. Site settings me naam badal sakte hain, jaise `balaji-charity.netlify.app`.

## 7. Website URL set karein
- Acode/GitHub me `YOUR-SITE.netlify.app` ko apne asli address se badliye: `index.html`, 4 policy pages, `robots.txt`, `sitemap.xml`.
- Supabase **Authentication → URL Configuration**: Site URL = aapki site; Redirect URL = `https://AAPKI-SITE.netlify.app/admin.html`
- Password reset: admin page par "Password bhool gaye?". Supabase ki free email service bahut limited hai; email na aaye to Supabase dashboard se account manage kijiye ya custom SMTP lagaiye.

## 8. Admin panel kaise use karein
Website par 🔒 button.
| Kaam | Kahan |
|---|---|
| Donation approve/reject, proof dekhna, CSV | Donations |
| Campaign | Campaigns |
| Madad ka record (people/animals helped, kharch, video) | Our Work |
| Proof photo/video (ek saath kai) | Proof Gallery |
| Members add/remove + unke social links | Team |
| UPI, QR, social links, logo, text, snowfall, maintenance | Settings |
| Private notes | Team Notes |
| Dusre admin | Admins (sirf owner) |

Roles: **owner** sab kuch · **admin** admins manage karne ke alawa sab (donation delete kisi screen se nahi hota) · **moderator** proof gallery, testimonials, FAQ, messages, notes, donation "under review/hide"; approve nahi kar sakta.

"Published" tick ke bina cheez website par nahi dikhti. Bade video YouTube par daalkar link lagaiye (free storage lagbhag 1 GB hai).

## 9. Test checklist
- [ ] Home khulta hai, menu aur bottom buttons chalte hain
- [ ] Telegram aur baaki social buttons sahi jagah khulte hain
- [ ] ₹1 chunkar QR 2-3 UPI apps se scan kijiye: naam aur amount sahi aaye
- [ ] Test donation submit → "Pending" → admin me proof dikhe
- [ ] Approve → wall, top line, total update → tracking code se PDF receipt
- [ ] Wahi UTR dobara daalne par error aaye
- [ ] Reject with reason → tracking code par reason dikhe
- [ ] Logout karke admin.html par koi data na dikhe
- [ ] Campaign, Gallery, Team add/edit/delete
- [ ] Contact aur Volunteer form → admin me dikhe
- [ ] Maintenance mode on (private/incognito tab me check) → off
- [ ] Baad me test donation hatana ho to Supabase Table Editor → donations → row delete

## 10. Zaroori baatein (padhiye)
- **UPI verification manual hai.** Screenshot fake ban sakta hai; approve se pehle bank statement me UTR aur amount match kijiye.
- **Amount wala QR:** personal UPI ID par kuch apps pehle se bhare amount wale payment ko rok sakti hain. Aisa ho to Settings me "Amount wala QR" off kijiye, aapka original QR dikhega.
- **Legal:** public se charity ke naam par paisa lene ke liye registration (Trust / Society / Section 8) aur alag bank account ke baare me kisi CA se baat kijiye. Abhi paisa personal account (Mrs SUMAN DEVI) me jata hai. 80G ke bina tax benefit ka dawa mat kijiye.
- Photos me logon (khaaskar bachchon) ki permission lijiye.
- Policy pages me `[CONFIRM before publishing]` wali lines Settings → Policies me bhariye.
- Supabase free project kuch din (lagbhag 1 hafta) use na ho to pause ho sakta hai; dashboard se Resume kijiye.
- WhatsApp/Telegram preview `index.html` ke tags se banta hai; admin ke SEO fields preview nahi badalte.
- Maintenance mode screen chhupata hai aur naye donation rokta hai; published data private nahi ban jata.
- Spam protection basic hai (honeypot + hourly limit). Koi bekaar screenshots upload kare to Storage → proofs saaf kijiye.

## 11. Optional: Telegram par admin alert
1. @BotFather se bot banaiye, apne bot ko `/start` bhejiye, apna chat ID nikaliye.
2. Supabase **Edge Functions → Deploy a new function** (editor) → naam `telegram-notify` → `telegram-notify.ts` paste → **Verify JWT off**.
3. Function Secrets: `BOT_TOKEN`, `CHAT_ID`, `HOOK_SECRET` (koi lamba random text).
4. **Database → Webhooks** → table `notifications`, event Insert → ye function; HTTP header `x-hook-secret` = wahi secret.
Bot token kabhi website files me mat likhiye.

## Update notes (latest upgrade)
Yeh update ZIP me hai. Pehle se chal rahi site par ye steps chalaiye:

1. **Naya SQL run kijiye:** Supabase SQL Editor me `supabase/migration_total_visibility.sql` paste karke **Run**. Ye SQL dobara run karne se bhi koi problem nahi hoti.
2. **GitHub / Netlify par updated files upload kijiye** (`index.html`, `script.js`, `common.js`, `music.js`, `admin.js`, `config.js`, `style.css`, `sw.js`).
3. **Settings → Donation display → "SHOW TOTAL DONATION AMOUNT ON WEBSITE"** ON ya OFF kijiye.

### Kya badla hai
- **UPI QR:** amount chune bina QR nahi dikhta. Amount chunte hi QR banta hai, amount QR ke upar dikhta hai, aur amount badalne par QR turant dobara banta hai. Static QR fallback me amount set nahi hota, isliye uske saath saaf note dikhta hai.
- **Amount buttons:** ₹51, ₹101, ₹251, ₹501, ₹1001 (pehle ₹1100 aur ₹2100 the).
- **Total amount:** OFF hone par public site par total chhupa rehta hai aur database bhi visitors ko nahi deta. Admin dashboard par total hamesha dikhta hai.
- **Snowfall button:** ab sahi ON/OFF state dikhata hai, admin ki settings ko maanta hai, aur reduced-motion setting ka aadar karta hai. Pehle ye admin ki band ki hui setting ke bawajood effect chalu dikha deta tha.
- **Music:** page khulte hi autoplay try karta hai. Browser block kare to panel khul jata hai aur "Sound on" dabane ka prompt dikhta hai. Floating button drag ho sakta hai aur position har visitor ke liye save hoti hai. Tab chhupne par music pause hota hai.
- **Admin music:** har track ke neeche audio preview player dikhta hai.

### Abhi nahi hua (agle round me)
- Multiple visual effects (sirf snowfall hai), effect intensity aur speed settings.
- Admin se music button ki position set karna (abhi sirf visitor drag kar sakta hai).
- Loading screen, glass UI redesign, admin ki social links ki editing (ye pehle se hai), SEO/maintenance ke naye panels.
- Live donation feed ka naya design (ticker aur wall pehle se Realtime par chalte hain).
