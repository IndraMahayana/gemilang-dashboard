create or replace function public.enforce_transaction_edit_window()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
begin
  if auth.uid() is null then
    return new;
  end if;

  v_role := public.current_user_role();
  if v_role = 'owner' then
    return new;
  end if;
  if v_role is distinct from 'staff' then
    raise exception 'Akses tidak diizinkan';
  end if;
  if old.created_at < now() - interval '1 day' then
    raise exception 'Staff hanya dapat mengubah transaksi dalam 24 jam sejak transaksi dibuat';
  end if;

  return new;
end;
$$;

create trigger transactions_enforce_edit_window
before update on public.transactions
for each row execute function public.enforce_transaction_edit_window();
