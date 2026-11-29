import sqlite3

paths = [
    r"C:\Users\ahsan\AppData\Roaming\com.aipos.desktop\tenants\badr-al-madinah\ai-pos.db",
    r"C:\Users\ahsan\AppData\Roaming\com.aipos.desktop\ai-pos.db",
]
for p in paths:
    print("====", p)
    c = sqlite3.connect(p)
    tables = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY 1")]
    print("TABLES", tables)
    for name in ("products", "customers", "sync_queue", "bootstrap_state", "local_meta"):
        if name in tables:
            print(name, "count", c.execute(f"select count(*) from {name}").fetchone()[0])
    if "local_meta" in tables:
        print("META")
        for row in c.execute("select key, substr(value,1,180) from local_meta"):
            print(row)
    if "bootstrap_state" in tables:
        cols = [r[1] for r in c.execute("pragma table_info(bootstrap_state)")]
        print("BOOT_COLS", cols)
        for row in c.execute("select * from bootstrap_state"):
            values = []
            for col, val in zip(cols, row):
                text = "" if val is None else str(val)
                if "cursor" in col or "token" in col:
                    text = f"len={len(text)}"
                values.append(f"{col}={text[:100]}")
            print(" | ".join(values))
    if "sync_queue" in tables:
        print("QUEUE")
        for row in c.execute("select status, entity_type, count(*) from sync_queue group by 1, 2"):
            print(row)
        cols = [r[1] for r in c.execute("pragma table_info(sync_queue)")]
        print("QUEUE_COLS", cols)
        error_col = "last_error" if "last_error" in cols else None
        if error_col:
            for row in c.execute(
                f"select substr(coalesce({error_col},''),1,200), count(*) from sync_queue where status != 'synced' group by 1 limit 12"
            ):
                print("ERR", row)
    if "products" in tables:
        cols = [r[1] for r in c.execute("pragma table_info(products)")]
        print("PRODUCT_COLS", cols)
        if "origin" in cols:
            print("origins", c.execute("select origin, count(*) from products group by 1").fetchall())
        print("names", c.execute("select name from products limit 8").fetchall())
