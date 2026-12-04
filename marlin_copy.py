import json, time, urllib.request

URL = "https://sdex-studio.vercel.app/api/mcp"
PID = open("/tmp/m_pid.txt").read().strip()
KEY = open("/tmp/m_key.txt").read().strip()
t0 = time.time()
calls = 0

def call(name, args):
    global calls
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                       "params": {"name": name, "arguments": args}}).encode()
    req = urllib.request.Request(URL, data=body, headers={
        "content-type": "application/json", "accept": "application/json, text/event-stream"})
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read().decode()
    calls += 1
    line = raw.strip()
    if line.startswith("data: "):
        line = line[6:]
    txt = json.loads(line)["result"]["content"][0]["text"]
    try:
        return json.loads(txt)
    except Exception:
        return txt

pairs = [
    ("▙ Replit", "Marlin"),
    ("Product ▾", "Product"),
    ("Solutions ▾", "Changelog"),
    ("Resources ▾", "Resources"),
    ("Contact sales", "Contact"),
    ("Sign up", "Start free"),
    ("Your AI. Your rules.", "Know the moment something breaks."),
    ("North by Cohere is a complete agentic enterprise AI platform that you control and deploy on your terms.",
     "Marlin watches your endpoints, posts incidents the moment they happen, and keeps a public status page your customers can actually read."),
    ("Explore North", "Start free"),
    ("See deployment options", "See a live status page"),
    ("Put frontier AI to work.", "Uptime checks, without the overhead."),
    ("Brief Vibe and move on.", "Watch every endpoint."),
    ("Think through, draft, and deliver finished work you can trust from a single conversation. Describe the outcome you need and Vibe gets you there.",
     "Marlin pings your services on a thirty-second loop from three regions. Two failed checks in a row and the pager goes off before a customer ever notices."),
    ("Ship code before the standup.", "Incidents that write themselves."),
    ("Vibe writes, tests, and deploys across your codebase, while your developers stay on architecture and business logic.",
     "Post one update and it lands everywhere at once: the status page, the RSS feed and your Slack channel. No copy-paste, no stale banner."),
    ("Automate what repeats.", "Subscribers, handled."),
    ("Build and deploy AI agents that route, resolve, and complete work across your systems. Grounded in the knowledge and tools your teams already use.",
     "Customers subscribe in a click and get every update by email. No account, no app, no support ticket asking what is going on."),
    ("Intelligence you own, not rent.", "A history you can point at."),
    ("Customize every layer: models fine-tuned on your data, agents that sharpen with use, and full data residency in any cloud or datacenter. Your intelligence stays yours.",
     "Every incident, update and resolution time is kept. Show the last quarter to a customer, or use it to argue for the on-call rota you actually need."),
    ("Catch up across sources.", "Private by default."),
    ("Delegate the overnight coding.", "Set up in two minutes."),
    ("Async agents write, test, and open PRs while your team is offline.",
     "Paste your endpoints, pick a subdomain, and your page is live. No agents to install, no YAML to learn."),
    ("Grok Chat, search, reason, and create — in one place. Free to try on the web, iOS and Android.",
     "Marlin keeps a public status page your customers trust, and an incident log your team can actually keep up."),
    ("https://grok.com/", "marlin.status"),
    ("←  LangSmith", "←  Marlin"),
    ("Compare plans.", "Start free. Upgrade when the pager starts ringing."),
    ("Developer", "Free"),
    ("/seat", "/month"),
    ("For solo builders", "One status page, three services."),
    ("✓  5k traces per month", "✓  3 services monitored"),
    ("✓  Tracing and evals", "✓  Email subscribers"),
    ("Plus", "Team"),
    ("$39", "$19"),
    ("/seat/month", "/month"),
    ("For teams", "Unlimited services, ten teammates."),
    ("Start free trial", "Start 14-day trial"),
    ("✓  10k traces per month", "✓  Custom domain"),
    ("✓  Deployments", "✓  Slack and webhook alerts"),
    ("Custom", "$49"),
    ("Scale and security", "SSO, audit log and SLA."),
    ("✓  SSO", "✓  SAML SSO"),
    ("✓  Self-hosted option", "✓  99.99% uptime SLA"),
]

ops = [{"op": "retheme", "bg": "#08090A", "text": "#F5F6F7", "accent": "#6EE7A8"}]
for find, rep in pairs:
    ops.append({"op": "replace_text", "find": find, "replace": rep})

print("ops", len(ops))
r = call("apply_ops", {"ops": ops, "projectId": PID, "projectKey": KEY})
print(json.dumps(r)[:600])

# the two strings that need different values in different places
call("update_node", {"nodeId": "n_mx8hkjom7gcna", "props": {"text": "Docs"}, "projectId": PID, "projectKey": KEY})
call("update_node", {"nodeId": "n_mx8hkky928rrsw", "props": {"text": "Business"}, "projectId": PID, "projectKey": KEY})
call("update_node", {"nodeId": "n_mx8hkjomcg8kh", "props": {"text": "Start free"}, "projectId": PID, "projectKey": KEY})

print("CALLS", calls, "SECONDS", round(time.time() - t0, 2))
