-- V25: allow only registered Pleziah admins to publish and end live room cards.
-- Existing row-level policy "Admins manage Pleziah live sessions" remains the authority.
grant insert, update, delete on public.pleziah_live_sessions to authenticated;
