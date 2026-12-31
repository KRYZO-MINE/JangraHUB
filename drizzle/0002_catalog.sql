ALTER TABLE products ADD COLUMN part TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE products ADD COLUMN condition TEXT NOT NULL DEFAULT 'new' CHECK(condition IN ('new','pre-owned'));
--> statement-breakpoint
ALTER TABLE products ADD COLUMN warranty INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE products ADD COLUMN attributes TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN coupon TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN savings REAL NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN shippingLock INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE reviews (
 id TEXT PRIMARY KEY, product TEXT NOT NULL REFERENCES products(id), owner TEXT NOT NULL,
 author TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 body TEXT NOT NULL, created INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
 UNIQUE(product,owner)
);
--> statement-breakpoint
CREATE INDEX product_reviews ON reviews(product,state,created);
--> statement-breakpoint
CREATE TABLE community (
 id TEXT PRIMARY KEY, orderId TEXT UNIQUE NOT NULL REFERENCES orders(id), kind TEXT NOT NULL,
 name TEXT NOT NULL, link TEXT NOT NULL, created INTEGER NOT NULL, consentBy TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE brand_logos (brand TEXT PRIMARY KEY COLLATE NOCASE, image TEXT NOT NULL);
