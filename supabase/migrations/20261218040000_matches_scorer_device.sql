-- Best of 3 / "Resume here": which phone is scoring a match.
-- scorer_user_id says which account scores it; scorer_device tells two phones
-- of the same account apart, so when one phone takes the match over the other
-- one's late log backups are refused and it stops scoring. A random id kept
-- in the phone's browser (src/lib/deviceId.js); not personal data.
alter table public.matches
  add column if not exists scorer_device text;
