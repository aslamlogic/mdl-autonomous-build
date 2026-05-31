#!/usr/bin/env python3
import os, json, time, datetime, hashlib, requests
def now_ts():
    return datetime.datetime.utcnow().isoformat() + "Z"
endpoint = os.environ.get("PROBE_ENDPOINT")
key = os.environ.get("PROBE_ENDPOINT_KEY","unknown")
artifacts_dir = "/artifacts"
os.makedirs(artifacts_dir, exist_ok=True)
ts = now_ts()
res = {"key": key, "endpoint": endpoint, "timestamp": ts}
if not endpoint:
    res["error"] = "NO_ENDPOINT_SPECIFIED"
else:
    try:
        start = time.time()
        r = requests.get(endpoint, timeout=15)
        elapsed = time.time() - start
        res.update({
            "status_code": r.status_code,
            "elapsed_s": elapsed,
            "ok": r.ok,
            "body_sha256": hashlib.sha256(r.content).hexdigest()
        })
    except Exception as e:
        res["error"] = str(e)
fname = f"diagnostic_{key}_{int(time.time())}.json"
with open(os.path.join(artifacts_dir, fname), "w") as f:
    json.dump(res, f, indent=2)
print("WROTE:", fname)
