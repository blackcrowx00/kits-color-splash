# Family leaderboard and cloud backup: one-time setup

The game works fully without this. Setting it up switches on the **Family
leaderboard** button: everyone's level and daily results side by side, and an
automatic backup, so a new phone gets your progress back from your name and the
family code.

It uses a free Google Firebase database (the free "Spark" plan is far more than
a family needs). There are no accounts or logins: each phone types a display
name and the family code. Only phones that know the code can read or write.

**Keep the real family code out of this repository** (it is public). It goes
only into the Firebase rules (step 3) and into each phone.

## 1. Create the Firebase project (on a computer or phone browser)

1. Go to `console.firebase.google.com` and sign in with a Google account.
2. Tap **Create a project** (or **Get started**). Name it, for example `kits-color-splash`.
3. When asked about Google Analytics, switch it **off**. Tap **Create project**, then **Continue**.

## 2. Create the database

1. In the left menu, open **Build** → **Firestore Database**, then tap **Create database**.
2. If asked for an edition, choose **Standard**.
3. Location: pick one near you (for example `nam5 (United States)`). This can't be changed later.
4. Choose **Start in production mode**, then **Create**.

## 3. Paste the rules

1. In Firestore Database, open the **Rules** tab.
2. Delete everything there and paste the contents of [`docs/firestore.rules`](firestore.rules).
3. Replace both `FAMILY_CODE` with your family code (capital letters and digits only, 3-12 characters).
4. Tap **Publish**.

## 4. Connect the game

1. Tap the gear icon next to **Project Overview** → **Project settings**.
2. Copy the **Project ID** (for example `kits-color-splash-1a2b3`).
3. Put it in `web/cloud-config.js` as `projectId`, bump the version, and push
   (see "Releasing a new version" in the README). The Project ID is not secret.

## 5. Join on each phone

1. Update the game (open it online, tap **Update** when asked).
2. Tap **Family leaderboard** → type your name and the family code → **Join**.
3. On a new phone, join with the same name and tap **Use Level … from the family**.

## Good to know

- Progress is sent after each won or lost game and when the game opens, and
  saved for later when there's no internet.
- A name is one player: two phones that join as "Mom" share one record. Use
  different names for different people.
- **Leave family** in the popup stops syncing on that phone. To remove a player
  for good, delete their record in Firestore Database → Data →
  `families` → your code → `players`.
- To change the family code: edit both places in the rules, Publish, and join
  again on every phone with the new code.
