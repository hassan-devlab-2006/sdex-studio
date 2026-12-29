import json, time, urllib.request

URL = "https://sdex-studio.vercel.app/api/mcp"
BG, SURF, SURF2, BORD = "#08090A", "#101214", "#15181A", "#22262A"
TEXT, MUT, DIM, ACC, ACCT = "#F5F6F7", "#9BA3A9", "#6C757B", "#6EE7A8", "#06281A"

calls = 0
t0 = time.time()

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
    d = json.loads(line)
    txt = d["result"]["content"][0]["text"]
    try:
        return json.loads(txt)
    except Exception:
        return txt

def N(t, name, props=None, style=None, children=None):
    n = {"type": t, "name": name, "props": props or {}, "style": style or {}}
    if children:
        n["children"] = children
    return n

def text(name, value, size=14, color=MUT, weight=None, extra=None):
    st = {"fontSize": f"{size}px", "color": color, "lineHeight": "1.55"}
    if weight:
        st["fontWeight"] = str(weight)
    if extra:
        st.update(extra)
    return N("Text", name, {"text": value}, st)

def heading(name, value, size, color=TEXT, weight=600, extra=None, level="h2"):
    st = {"fontSize": f"{size}px", "color": color, "fontWeight": str(weight),
          "lineHeight": "1.12", "letterSpacing": "-0.8px"}
    if extra:
        st.update(extra)
    return N("Heading", name, {"text": value, "level": level}, st)

def button(name, label, primary=True, go=None):
    st = {"display": "inline-flex", "alignItems": "center", "justifyContent": "center",
          "paddingX": "16px", "paddingY": "10px", "borderRadius": "9px",
          "fontSize": "13px", "fontWeight": "600", "whiteSpace": "nowrap"}
    if primary:
        st.update({"background": ACC, "color": ACCT, "borderWidth": "0px"})
    else:
        st.update({"background": "transparent", "color": TEXT, "borderWidth": "1px", "borderColor": BORD})
    props = {"text": label}
    if go:
        props["go"] = go
    return N("Button", name, props, st)

def nav(prefix, current="home"):
    links = []
    for label, go in [("Product", "home"), ("Pricing", "pricing"), ("Docs", "docs"), ("Status", "status")]:
        color = TEXT if go == current else MUT
        links.append(text(f"{prefix} link {label}", label, 13.5, color, 500, {"whiteSpace": "nowrap"}))
        if go:
            links[-1]["props"]["go"] = go
    return N("Row", f"{prefix} nav", {}, {
        "display": "flex", "flexDirection": "row", "alignItems": "center",
        "justifyContent": "space-between", "width": "100%", "paddingX": "40px",
        "paddingY": "18px", "borderBottomWidth": "1px", "borderColor": BORD, "background": BG,
    }, [
        N("Row", f"{prefix} brand row", {}, {
            "display": "flex", "flexDirection": "row", "alignItems": "center", "gap": "34px"}, [
            text(f"{prefix} wordmark", "Marlin", 17, TEXT, 700, {"letterSpacing": "-0.3px"}),
            N("Row", f"{prefix} links", {}, {
                "display": "flex", "flexDirection": "row", "alignItems": "center", "gap": "22px"}, links),
        ]),
        N("Row", f"{prefix} actions", {}, {
            "display": "flex", "flexDirection": "row", "alignItems": "center", "gap": "14px"}, [
            text(f"{prefix} signin", "Sign in", 13.5, TEXT, 500),
            button(f"{prefix} start free", "Start free", True, "pricing"),
        ]),
    ])

def footer(prefix):
    links = []
    for label, go in [("Pricing", "pricing"), ("Docs", "docs"), ("Status", "status"), ("Privacy", "privacy")]:
        l = text(f"{prefix} foot {label}", label, 13, MUT)
        l["props"]["go"] = go
        links.append(l)
    return N("Row", f"{prefix} footer", {}, {
        "display": "flex", "flexDirection": "row", "alignItems": "center",
        "justifyContent": "space-between", "width": "100%", "paddingX": "40px",
        "paddingY": "26px", "borderTopWidth": "1px", "borderColor": BORD, "background": BG,
    }, [
        text(f"{prefix} foot mark", "Marlin — status pages for small teams", 13, DIM),
        N("Row", f"{prefix} foot links", {}, {
            "display": "flex", "flexDirection": "row", "alignItems": "center", "gap": "20px"}, links),
    ])

# ---------- build ----------
proj = call("create_project", {"name": "Marlin"})
pid, key = proj["projectId"], proj["projectKey"]
print("project", pid, f"{time.time()-t0:.2f}s")

def add(node, parent=None):
    args = {"node": node, "projectId": pid, "projectKey": key}
    if parent:
        args["parentId"] = parent
    r = call("add_node", args)
    return r

home = call("add_node", {"node": N("Box", "Home screen", {"view": "home"}, {
    "display": "flex", "flexDirection": "column", "width": "100%", "minHeight": "100vh", "background": BG}),
    "projectId": pid, "projectKey": key})
home_id = home["id"]
print("home", home_id, f"{time.time()-t0:.2f}s")

add(nav("home"), home_id)
add(N("Section", "Hero", {}, {
    "display": "flex", "flexDirection": "column", "alignItems": "center", "gap": "18px",
    "paddingX": "24px", "paddingTop": "104px", "paddingBottom": "88px", "width": "100%", "background": BG}, [
    N("Badge", "Hero badge", {"text": "Status pages, minus the overhead"}, {
        "display": "inline-flex", "alignItems": "center", "paddingX": "11px", "paddingY": "5px",
        "borderRadius": "999px", "borderWidth": "1px", "borderColor": BORD,
        "background": SURF, "color": MUT, "fontSize": "11.5px"}),
    heading("Hero title", "Know the moment something breaks.", 54, TEXT, 600,
            {"textAlign": "center", "maxWidth": "760px", "lineHeight": "1.05", "letterSpacing": "-1.8px"}, "h1"),
    text("Hero sub", "Marlin watches your endpoints, posts incidents the second they happen, and keeps a public status page your customers can actually read.", 17, MUT, None,
         {"textAlign": "center", "maxWidth": "560px", "lineHeight": "1.6"}),
    N("Row", "Hero actions", {}, {"display": "flex", "flexDirection": "row", "gap": "10px", "marginTop": "10px"}, [
        button("Hero primary", "Start free", True, "pricing"),
        button("Hero secondary", "See a live status page", False),
    ]),
    text("Hero note", "No credit card. Two-minute setup.", 12.5, DIM, None, {"marginTop": "6px"}),
]), home_id)

cards = []
for title, body in [
    ("Endpoint checks", "Ping every service on a thirty-second loop from three regions. A failure pages you before your customers notice."),
    ("Incident timeline", "Write an update once. It lands on the status page, in the RSS feed and in your Slack channel."),
    ("Subscriber email", "Customers subscribe in one click and get every update in their inbox. No account, no app."),
]:
    cards.append(N("Card", f"Feature {title}", {}, {
        "display": "flex", "flexDirection": "column", "gap": "9px", "padding": "22px",
        "background": SURF, "borderColor": BORD, "borderWidth": "1px", "borderRadius": "12px", "flex": "1"}, [
        heading(f"Feature {title} title", title, 15.5, TEXT, 600, {"letterSpacing": "-0.2px"}, "h3"),
        text(f"Feature {title} body", body, 13.5, MUT, None, {"lineHeight": "1.65"}),
    ]))

add(N("Section", "Features", {}, {
    "display": "flex", "flexDirection": "column", "gap": "26px", "width": "100%",
    "paddingX": "40px", "paddingTop": "26px", "paddingBottom": "76px", "background": BG,
    "maxWidth": "1120px", "marginLeft": "auto", "marginRight": "auto"}, [
    N("Row", "Features head", {}, {
        "display": "flex", "flexDirection": "row", "alignItems": "flex-end",
        "justifyContent": "space-between", "gap": "20px"}, [
        heading("Features title", "Built for teams of two to twenty", 27, TEXT, 600, {"letterSpacing": "-0.9px"}),
        text("Features note", "Everything you need. Nothing you have to configure.", 13.5, DIM),
    ]),
    N("Row", "Feature cards", {}, {
        "display": "flex", "flexDirection": "row", "gap": "16px", "width": "100%"}, cards),
]), home_id)

add(N("Section", "Cta", {}, {
    "display": "flex", "flexDirection": "column", "width": "100%", "paddingX": "40px",
    "paddingBottom": "84px", "background": BG, "maxWidth": "1120px",
    "marginLeft": "auto", "marginRight": "auto"}, [
    N("Card", "Cta card", {}, {
        "display": "flex", "flexDirection": "row", "alignItems": "center",
        "justifyContent": "space-between", "gap": "24px", "padding": "30px",
        "background": SURF2, "borderColor": BORD, "borderWidth": "1px", "borderRadius": "14px"}, [
        N("Stack", "Cta copy", {}, {"display": "flex", "flexDirection": "column", "gap": "6px"}, [
            heading("Cta title", "Ship a status page this afternoon.", 21, TEXT, 600, {"letterSpacing": "-0.6px"}),
            text("Cta sub", "Free for one page. Nineteen a month when you need more.", 13.5, MUT),
        ]),
        button("Cta button", "Create your page", True, "pricing"),
    ]),
]), home_id)

add(footer("home"), home_id)
print("home done", f"{time.time()-t0:.2f}s")

plans = []
for name, price, blurb, cta, primary, hi in [
    ("Free", "$0", "One status page, three services, email subscribers.", "Get started", False, False),
    ("Team", "$19", "Unlimited services, ten teammates, your own domain.", "Start 14-day trial", True, True),
    ("Business", "$49", "SAML SSO, audit log, 99.99% SLA, priority support.", "Talk to us", False, False),
]:
    plans.append(N("Card", f"Plan {name}", {}, {
        "display": "flex", "flexDirection": "column", "gap": "12px", "padding": "24px",
        "background": SURF2 if hi else SURF, "borderColor": ACC if hi else BORD,
        "borderWidth": "1px", "borderRadius": "13px", "flex": "1"}, [
        text(f"Plan {name} label", name, 13, MUT, 600, {"letterSpacing": "0.2px"}),
        N("Row", "Price row", {}, {"display": "flex", "flexDirection": "row", "alignItems": "flex-end", "gap": "6px"}, [
            heading(f"Plan {name} price", price, 34, TEXT, 600, {"letterSpacing": "-1px"}),
            text(f"Plan {name} per", "/month", 13, DIM, None, {"paddingBottom": "6px"}),
        ]),
        text(f"Plan {name} blurb", blurb, 13.5, MUT, None, {"lineHeight": "1.6"}),
        button(f"Plan {name} cta", cta, primary),
    ]))

pricing = call("add_node", {"node": N("Stack", "Pricing screen", {"view": "pricing"}, {
    "display": "flex", "flexDirection": "column", "alignItems": "center", "width": "100%",
    "minHeight": "100vh", "background": BG, "paddingX": "40px", "paddingTop": "84px",
    "paddingBottom": "96px", "gap": "10px"}, [
    heading("Pricing title", "Pricing", 44, TEXT, 600, {"textAlign": "center", "letterSpacing": "-1.4px"}, "h1"),
    text("Pricing sub", "Start free. Upgrade when the pager starts ringing.", 15, MUT, None,
         {"textAlign": "center", "maxWidth": "480px"}),
    N("Row", "Plan row", {}, {"display": "flex", "flexDirection": "row", "gap": "16px",
                             "width": "100%", "maxWidth": "1000px", "marginTop": "28px"}, plans),
    footer("pricing"),
]), "projectId": pid, "projectKey": key})
print("pricing", pricing.get("id"), f"{time.time()-t0:.2f}s")

# make pricing reachable from the page root
call("add_node", {"node": N("Box", "Spacer", {}, {"display": "block", "width": "0px", "height": "0px"}),
                  "projectId": pid, "projectKey": key, "parentId": None})

print("CALLS", calls, "SECONDS", round(time.time() - t0, 2))
print("PID", pid, "KEY", key)
open("/tmp/marlin.txt", "w").write(f"{pid}\n{key}\n")
