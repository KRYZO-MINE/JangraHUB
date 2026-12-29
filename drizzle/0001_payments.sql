ALTER TABLE orders ADD COLUMN gateway TEXT NOT NULL DEFAULT 'cod';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN paymentRef TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN paymode TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE payment_sessions (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, requestId TEXT UNIQUE NOT NULL,
 gateway TEXT NOT NULL, mode TEXT NOT NULL, created INTEGER NOT NULL, amount INTEGER NOT NULL,
 payload TEXT NOT NULL, provider TEXT, token TEXT, state TEXT NOT NULL DEFAULT 'Pending',
 UNIQUE (gateway,mode,provider)
);
--> statement-breakpoint
CREATE INDEX payment_owner ON payment_sessions(owner, state, created);
--> statement-breakpoint
CREATE UNIQUE INDEX payment_once ON orders(gateway,paymode,paymentRef) WHERE paymentRef<>'';