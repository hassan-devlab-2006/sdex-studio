cd ~/forge; pkill -f next-server; pkill -f "next start"; (timeout 100 npx next build 2>&1 | grep -E "rror|Compiled" | head -3); (setsid nohup npx next start -p 3100 >/tmp/next.log 2>&1 &); sleep 3
