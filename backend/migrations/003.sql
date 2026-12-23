INSERT INTO website_settings(key,value) VALUES ('badges','') ON CONFLICT DO NOTHING;
CREATE INDEX attempt_expiry ON attempts(expires);
