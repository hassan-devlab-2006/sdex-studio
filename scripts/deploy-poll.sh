#!/bin/bash
# Poll the newest production deployment for the project and print its state.
TOKEN=$(cat /home/sandbox/.vault/vercel-token-5d7db6/password)
curl -s -H "Authorization: Bearer $TOKEN" "https://api.vercel.com/v6/deployments?projectId=prj_mDCigDOuk0gZerPjCCoxL9MaegHE&limit=3" \
  | python3 -c "import sys,json; d=json.load(sys.stdin); [print(x.get('uid'), x.get('state'), x.get('url'), x.get('createdAt')) for x in d.get('deployments',[])]"
