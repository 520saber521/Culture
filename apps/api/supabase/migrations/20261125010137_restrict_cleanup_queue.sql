-- pg_net holds authorization headers in its queue until dispatch.
revoke all privileges on all tables in schema net from public, anon, authenticated;
revoke all privileges on all sequences in schema net from public, anon, authenticated;
revoke execute on all functions in schema net from public, anon, authenticated;
revoke usage on schema net from public, anon, authenticated;
