-- How whoever opens a link sees the players named: 'initial' (the first name and the surname's initial, "Morag D."), 'full' or
-- 'initials'. Where none is said, the link's `initials` says it: by initials, or by the first name and an initial.
ALTER TABLE links ADD COLUMN names text;
