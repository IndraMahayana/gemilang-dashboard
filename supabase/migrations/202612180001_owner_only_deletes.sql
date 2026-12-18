drop policy if exists "Staff and owners can delete categories" on public.categories;
create policy "Owners can delete categories"
on public.categories for delete to authenticated
using ((select public.current_user_role()) = 'owner');

drop policy if exists "Staff and owners can delete products" on public.products;
create policy "Owners can delete products"
on public.products for delete to authenticated
using ((select public.current_user_role()) = 'owner');

create or replace function public.delete_transaction(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'owner' then
    raise exception 'Penghapusan transaksi hanya dapat dilakukan oleh pemilik toko (owner)';
  end if;

  perform 1 from public.transactions where id = p_transaction_id for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan';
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
  delete from public.transactions where id = p_transaction_id;
end;
$$;
