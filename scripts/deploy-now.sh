#!/bin/bash
# Deploy the current tree to production with the project token. Writes the log to /tmp/deploy.log.
cd /home/sandbox/forge || exit 1
TOKEN=$(cat /home/sandbox/.vault/vercel-token-5d7db6/password)
NODE_OPTIONS=--max-old-space-size=900 npx --yes vercel deploy --prod --yes --archive=tgz --token "$TOKEN" > /tmp/deploy.log 2>&1
echo "exit:$?" >> /tmp/deploy.log
