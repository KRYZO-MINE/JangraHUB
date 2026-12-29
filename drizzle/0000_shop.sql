CREATE TABLE products (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, brand TEXT NOT NULL, category TEXT NOT NULL,
 image TEXT NOT NULL, description TEXT NOT NULL, specs TEXT NOT NULL,
 price INTEGER NOT NULL CHECK(price>0), mrp INTEGER NOT NULL, stock INTEGER NOT NULL CHECK(stock>=0),
 active INTEGER NOT NULL DEFAULT 1, revision INTEGER NOT NULL DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE orders (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, customer TEXT NOT NULL, email TEXT NOT NULL,
 phone TEXT NOT NULL, address TEXT NOT NULL, city TEXT NOT NULL, state TEXT NOT NULL, pin TEXT NOT NULL,
 lines TEXT NOT NULL, total INTEGER NOT NULL, created INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'Placed', tracking TEXT NOT NULL DEFAULT '',
 requestId TEXT UNIQUE NOT NULL
);
--> statement-breakpoint
CREATE INDEX user_history ON orders(owner,created);
--> statement-breakpoint
CREATE INDEX order_dates ON orders(created);
--> statement-breakpoint
CREATE TABLE events (
 created INTEGER NOT NULL, session TEXT NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL,
 device TEXT NOT NULL, source TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX event_dates ON events(created,kind);
--> statement-breakpoint
CREATE TABLE settings (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
