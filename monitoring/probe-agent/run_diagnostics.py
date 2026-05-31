import requests, json, os
def main():
    try:
        r = requests.post("http://127.0.0.1:5000/darl/sync", timeout=10, json={})
        print(json.dumps({"status": r.status_code, "body": r.text[:100]}))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
if __name__ == "__main__": main()
