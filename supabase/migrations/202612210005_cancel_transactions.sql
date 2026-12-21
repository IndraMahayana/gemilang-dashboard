alter table public.transactions
  add column status text not null default 'completed'
    check (status in ('completed', 'cancelled'));

create or replace function public.enforce_transaction_edit_window()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role;
begin
  if old.status = 'cancelled' then
    raise exception 'Transaksi yang sudah dibatalkan tidak dapat diubah';
  end if;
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

create or replace function public.delete_transaction(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_status text;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'owner' then
    raise exception 'Pembatalan transaksi hanya dapat dilakukan oleh pemilik toko (owner)';
  end if;

  select status into v_status
  from public.transactions
  where id = p_transaction_id
  for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Transaksi sudah dibatalkan';
  end if;

  for v_item in
    select product_id, sum(quantity)::integer as quantity
    from public.transaction_items
    where transaction_id = p_transaction_id and product_id is not null
    group by product_id
  loop
    update public.products
    set stock = stock + v_item.quantity
    where id = v_item.product_id;
  end loop;

  update public.transactions
  set status = 'cancelled'
  where id = p_transaction_id;
end;
$$;

create or replace function public.owner_sales_report(p_from date default null, p_to date default null)
returns table (
  transaction_id uuid, transaction_code text, transaction_date date,
  product_name text, quantity integer, unit_price numeric, subtotal numeric, total numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or public.current_user_role() <> 'owner' then
    raise exception 'Laporan hanya dapat diakses pemilik';
  end if;
  if p_from is not null and p_to is not null and p_from > p_to then
    raise exception 'Rentang tanggal tidak valid';
  end if;
  return query
  select t.id, t.code, t.transaction_date, i.product_name, i.quantity,
         i.unit_price, i.subtotal, t.total
  from public.transactions t
  join public.transaction_items i on i.transaction_id = t.id
  where t.status = 'completed'
    and (p_from is null or t.transaction_date >= p_from)
    and (p_to is null or t.transaction_date <= p_to)
  order by t.transaction_date desc, t.created_at desc;
end;
$$;
