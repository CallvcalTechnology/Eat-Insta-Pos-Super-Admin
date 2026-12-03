# Deploying the super admin

| Branch | Environment | URL | Server folder | Container | Port |
|---|---|---|---|---|---|
| `production` | production | https://admin.eatinsta.com | `/var/www/eatinsta_pos/admin` | `eatinsta-pos-admin` | 127.0.0.1:4130 |
| `qa` | qa | https://qa.admin.eatinsta.com | `/var/www/eatinsta_pos_qa/admin` | `eatinsta-pos-qa-admin` | 127.0.0.1:4131 |

Each folder sits beside pos-backend's (`/var/www/eatinsta_pos[_qa]/server`): one folder per
environment holds that environment's whole product. The scripts are the same in both; the
folder they are in decides which environment they act on (`config.sh`).

```bash
git push origin qa            # builds the qa image and deploys it to qa
git push origin production    # builds the production image and deploys it to production
```

No other branch deploys anything. A commit whose message contains `[skip ci]` starts no run at
all.

## One image per environment

`next build` compiles the API origin and the Google client ID into the browser bundle and into
the Content-Security-Policy, so production and qa are **different images**, built from their
own branch with their own values (`.github/workflows/deploy.yml`, `env:`). Their tags carry the
environment's name — `production-<git sha>` and `latest`, `qa-<git sha>` and `qa` — and
`config.sh` refuses to run the other environment's tag, which would point this console at the
other API. There is nothing to configure on the server: `.env` is optional and cannot change
either value (`.env.example` says why).

## Everyday

```bash
cd /var/www/eatinsta_pos/admin          # or /var/www/eatinsta_pos_qa/admin
./status.sh                             # container, memory, /healthz
./logs.sh                               # follow the log
./deploy.sh                             # redeploy the environment's latest build
IMAGE_TAG=production-<git sha> ./deploy.sh   # roll back to (or forward to) one build
./stop.sh && ./app.sh                   # restart on the image already pulled
```

`deploy.sh` pulls, restarts, waits for `/healthz`, and puts the previous image back if the new
one does not answer within 60 seconds. `prune.sh` (run by every deploy) removes this console's
old images; any build can still be brought back from ECR by its tag.

## First-time setup of an environment (done for both, 2026-12-03)

```bash
mkdir -p /var/www/eatinsta_pos/admin && cd /var/www/eatinsta_pos/admin
cp .env.example .env                    # optional; the first deploy copies the scripts in
sudo cp apache-vhost.conf.example /etc/apache2/sites-available/eatinsta-pos-admin.conf
sudo a2ensite eatinsta-pos-admin && sudo apache2ctl configtest && sudo systemctl reload apache2
sudo certbot --apache -d admin.eatinsta.com --redirect
```

The Google client's **Authorised JavaScript origins** must list the console's URL, or the
sign-in button refuses to load (Google Cloud console -> Credentials -> the web client).

## GitHub settings the workflow needs

Repository -> Settings -> Secrets and variables -> Actions, the same as pos-backend's:

| Kind | Name | What |
|---|---|---|
| secret | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | an IAM user that can push to ECR in ap-south-1 |
| secret | `SSH_PRIVATE_KEY` | the key for `ubuntu@` the server (the whole file) |
| variable | `SSH_HOST` | the server's hostname |
| variable | `SSH_KNOWN_HOSTS` (optional) | output of `ssh-keyscan <SSH_HOST>`; pins the host key |
| variable | `SSH_USER` (optional) | defaults to `ubuntu` |
