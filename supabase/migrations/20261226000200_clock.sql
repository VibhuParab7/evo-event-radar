-- The clock. Every 15 minutes the database asks EVO's website whether an alert is due. Safe to run again.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- The website's address and its pass phrase are kept in the database's own vault, never in this file.
create or replace function public.set_clock(url text, pass text) returns text language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  if url !~ '^https://[a-z0-9.-]+/' or length(pass) < 24 then raise exception 'needs a secure address and a long pass phrase'; end if;
  select id into k from vault.secrets where name = 'evo_url'; if k is null then perform vault.create_secret(url, 'evo_url'); else perform vault.update_secret(k, url); end if;
  select id into k from vault.secrets where name = 'evo_pass'; if k is null then perform vault.create_secret(pass, 'evo_pass'); else perform vault.update_secret(k, pass); end if;
  perform cron.schedule('evo-tick', '*/15 * * * *', $c$ select net.http_post(url := (select decrypted_secret from vault.decrypted_secrets where name = 'evo_url'), body := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'evo_pass')), timeout_milliseconds := 25000) $c$);
  perform cron.schedule('evo-tidy', '20 21 * * *', $c$ delete from cron.job_run_details where end_time < now() - interval '7 days'; delete from public.sent where at < now() - interval '200 days'; delete from public.mine where gone and seen < now() - interval '90 days' $c$);
  return 'on';
end $$;
revoke all on function public.set_clock(text, text) from public, anon, authenticated;
grant execute on function public.set_clock(text, text) to service_role;
