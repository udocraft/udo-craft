# Telegram bots on Telegram Serverless

Telegram runs this code and delivers the bots' messages to it. The code passes each update to
the admin app, which stores it, answers and shows it in **Повідомлення**. If the admin app is
down, updates wait here and are sent again for about 13 hours.

Orders, chats and replies stay in the admin app and Supabase: Instagram and the website share
the same inbox, and nothing outside Telegram can call code on Telegram Serverless.

Both bots use the code in `tgcloud/`. `run.mjs` keeps a separate folder per bot in `bots/`
(ignored by Git), because the CLI stores each bot's token and deploy state there.

## Set up a bot

Do this once for `client` and once for `team`.

1. In @BotFather open the bot → **Serverless** → turn it on. Copy the token from **CLI Access**.
2. Install and sign in. The CLI asks for the token and hides what you paste.

   ```bash
   cd serverless/telegram && npm install
   ```

   ```bash
   node run.mjs client login
   ```

3. Deploy the code.

   ```bash
   node run.mjs client push
   ```

4. Set `TELEGRAM_SERVERLESS=true` in the admin app and redeploy it. Save the bot's token in
   Налаштування → Інтеграції: the card then shows its `INBOX_SECRET`.
   Tell the bot where the admin app is. Type the secret after this command; it is not
   shown or saved in the shell history.

   ```bash
   read -rs INBOX_SECRET && export INBOX_SECRET INBOX_URL=https://admin.u-do-craft.store
   ```

   ```bash
   node run.mjs client configure
   ```

5. Move the bot's webhook to Telegram Serverless.

   ```bash
   node run.mjs client webhook sync
   ```

6. Turn the bot on in Налаштування → Інтеграції.

`node run.mjs client tasks` shows updates that are waiting to be sent again.

## Go back to a normal webhook

Remove `TELEGRAM_SERVERLESS` from the admin app, redeploy, then press **Перевірити** on the
switched-on bot in Налаштування → Інтеграції. Nothing else changes.
