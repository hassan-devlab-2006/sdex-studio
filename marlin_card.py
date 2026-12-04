import json, os, urllib.request, time

URL = "https://sdex-studio.vercel.app/api/mcp"
PID = "p_dWEpmBfa6f8I"
KEY = os.environ.get("SDEX_PROJECT_KEY", "sdex_sk_YOUR_PROJECT_KEY")
t0 = time.time()

def call(name, args):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                       "params": {"name": name, "arguments": args}}).encode()
    req = urllib.request.Request(URL, data=body, headers={
        "content-type": "application/json", "accept": "application/json, text/event-stream"})
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read().decode().strip()
    if raw.startswith("data: "):
        raw = raw[6:]
    txt = json.loads(raw)["result"]["content"][0]["text"]
    try:
        return json.loads(txt)
    except Exception:
        return txt

def T(name, text, size, color, weight=None, extra=None):
    st = {"fontSize": f"{size}px", "color": color, "lineHeight": "1.5"}
    if weight:
        st["fontWeight"] = str(weight)
    if extra:
        st.update(extra)
    return {"type": "Text", "name": name, "props": {"text": text}, "style": st}

rows = []
for svc, uptime in [("API", "99.99%"), ("Dashboard", "99.97%"), ("Webhooks", "99.95%")]:
    rows.append({"type": "Row", "name": f"Row {svc}", "props": {}, "style": {
        "display": "flex", "flexDirection": "row", "alignItems": "center",
        "justifyContent": "space-between", "paddingY": "11px",
        "borderBottomWidth": "1px", "borderColor": "#1B2A24"}, "children": [
        T(f"{svc} name", svc, 13.5, "#F5F6F7", 500),
        {"type": "Row", "name": f"{svc} status", "props": {}, "style": {
            "display": "flex", "flexDirection": "row", "alignItems": "center", "gap": "8px"}, "children": [
            T(f"{svc} uptime", uptime, 12, "#6C757B"),
            T(f"{svc} dot", "Operational", 12, "#6EE7A8", 500, {"paddingX": "8px", "paddingY": "3px",
                                                              "background": "rgba(110,231,168,0.10)",
                                                              "borderRadius": "999px"}),
        ]},
    ]})

card = {"type": "Stack", "name": "Status card", "props": {}, "style": {
    "display": "flex", "flexDirection": "column", "gap": "4px", "width": "460px",
    "padding": "24px", "background": "#0D1412", "borderColor": "#1C2A25",
    "borderWidth": "1px", "borderRadius": "14px"}, "children": [
    {"type": "Row", "name": "Card head", "props": {}, "style": {
        "display": "flex", "flexDirection": "row", "alignItems": "center",
        "justifyContent": "space-between", "paddingBottom": "14px"}, "children": [
        T("Card title", "Marlin status", 14, "#F5F6F7", 600),
        T("Card badge", "All systems normal", 11.5, "#6EE7A8", 500, {
            "paddingX": "9px", "paddingY": "4px", "background": "rgba(110,231,168,0.10)",
            "borderRadius": "999px"}),
    ]},
    *rows,
    T("Card foot", "Uptime over the last 90 days. Updated every 30 seconds.", 11.5, "#6C757D", None,
      {"marginTop": "12px"}),
]}

r = call("add_node", {"node": card, "parentId": "n_mx8hkjzvd3sik", "index": 1,
                      "projectId": PID, "projectKey": KEY})
print("card", json.dumps(r)[:160])
d = call("remove_node", {"nodeId": "n_mx8hkjzvkd19q", "projectId": PID, "projectKey": KEY})
print("removed art", json.dumps(d)[:120])
print("SECONDS", round(time.time() - t0, 2))
