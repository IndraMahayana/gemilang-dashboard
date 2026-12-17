create extension if not exists pgcrypto;

create type public.app_role as enum ('owner', 'staff');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role public.app_role not null default 'staff',
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  description text check (description is null or length(description) <= 500),
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) between 1 and 40),
  name text not null check (length(trim(name)) between 1 and 160),
  category_id uuid not null references public.categories (id) on delete restrict,
  price numeric(14, 2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  description text check (description is null or length(description) <= 2000),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) between 1 and 40),
  transaction_date date not null default current_date,
  total numeric(14, 2) not null default 0 check (total >= 0),
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14, 2) not null check (unit_price >= 0),
  subtotal numeric(14, 2) generated always as (quantity * unit_price) stored
);

create index products_category_id_idx on public.products (category_id);
create index products_name_search_idx on public.products using gin (to_tsvector('simple', name));
create index transactions_date_idx on public.transactions (transaction_date desc);
create index transaction_items_transaction_id_idx on public.transaction_items (transaction_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;

create policy "Users can read their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "Authenticated users can read categories"
on public.categories for select to authenticated
using (true);

create policy "Staff and owners can create categories"
on public.categories for insert to authenticated
with check ((select public.current_user_role()) in ('owner', 'staff'));

create policy "Staff and owners can update categories"
on public.categories for update to authenticated
using ((select public.current_user_role()) in ('owner', 'staff'))
with check ((select public.current_user_role()) in ('owner', 'staff'));

create policy "Staff and owners can delete categories"
on public.categories for delete to authenticated
using ((select public.current_user_role()) in ('owner', 'staff'));

create policy "Authenticated users can read products"
on public.products for select to authenticated
using (true);

create policy "Staff and owners can create products"
on public.products for insert to authenticated
with check ((select public.current_user_role()) in ('owner', 'staff'));

create policy "Staff and owners can update products"
on public.products for update to authenticated
using ((select public.current_user_role()) in ('owner', 'staff'))
with check ((select public.current_user_role()) in ('owner', 'staff'));

create policy "Staff and owners can delete products"
on public.products for delete to authenticated
using ((select public.current_user_role()) in ('owner', 'staff'));

create policy "Authenticated users can read transactions"
on public.transactions for select to authenticated
using (true);

create policy "Authenticated users can read transaction items"
on public.transaction_items for select to authenticated
using (true);

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.categories, public.products to authenticated;
grant select on public.transactions, public.transaction_items to authenticated;

create function public.save_transaction(
  p_transaction_id uuid,
  p_code text,
  p_transaction_date date,
  p_items jsonb,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_transaction_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_old_item record;
  v_total numeric(14, 2) := 0;
  v_quantity integer;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'staff') then
    raise exception 'Akses tidak diizinkan';
  end if;
  if p_code is null or length(trim(p_code)) not between 1 and 40 then
    raise exception 'Kode transaksi harus berisi 1 sampai 40 karakter';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Transaksi harus memiliki minimal satu barang';
  end if;
  if p_notes is not null and length(p_notes) > 1000 then
    raise exception 'Catatan maksimal 1000 karakter';
  end if;

  if p_transaction_id is null then
    insert into public.transactions (code, transaction_date, notes, created_by)
    values (trim(p_code), p_transaction_date, nullif(trim(p_notes), ''), auth.uid())
    returning id into v_transaction_id;
  else
    select id into v_transaction_id
    from public.transactions
    where id = p_transaction_id
    for update;
    if v_transaction_id is null then
      raise exception 'Transaksi tidak ditemukan';
    end if;
    update public.transactions
    set code = trim(p_code), transaction_date = p_transaction_date, notes = nullif(trim(p_notes), '')
    where id = v_transaction_id;

    for v_old_item in
      select product_id, sum(quantity)::integer as quantity
      from public.transaction_items
      where transaction_id = v_transaction_id and product_id is not null
      group by product_id
    loop
      update public.products
      set stock = stock + v_old_item.quantity
      where id = v_old_item.product_id;
    end loop;
    delete from public.transaction_items where transaction_id = v_transaction_id;
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if nullif(v_item ->> 'product_id', '') is null
       or coalesce((v_item ->> 'quantity')::integer, 0) <= 0 then
      raise exception 'Barang dan jumlah harus diisi dengan benar';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
    for update;
    if not found then
      raise exception 'Barang tidak ditemukan';
    end if;
    if v_product.stock < v_quantity then
      raise exception 'Stok % tidak mencukupi (tersedia %)', v_product.name, v_product.stock;
    end if;

    update public.products set stock = stock - v_quantity where id = v_product.id;
    insert into public.transaction_items (
      transaction_id, product_id, product_name, quantity, unit_price
    ) values (
      v_transaction_id, v_product.id, v_product.name, v_quantity, v_product.price
    );
    v_total := v_total + (v_product.price * v_quantity);
  end loop;

  update public.transactions set total = v_total where id = v_transaction_id;
  return v_transaction_id;
end;
$$;

create function public.delete_transaction(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'staff') then
    raise exception 'Akses tidak diizinkan';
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

create function public.owner_inventory_report()
returns table (
  id uuid, code text, name text, category_name text, price numeric, stock integer,
  description text, created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or public.current_user_role() <> 'owner' then
    raise exception 'Laporan hanya dapat diakses pemilik';
  end if;
  return query
  select p.id, p.code, p.name, c.name, p.price, p.stock, p.description, p.created_at
  from public.products p
  join public.categories c on c.id = p.category_id
  order by p.name;
end;
$$;

create function public.owner_sales_report(p_from date default null, p_to date default null)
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
  where (p_from is null or t.transaction_date >= p_from)
    and (p_to is null or t.transaction_date <= p_to)
  order by t.transaction_date desc, t.created_at desc;
end;
$$;

revoke all on function public.current_user_role() from public;
revoke all on function public.save_transaction(uuid, text, date, jsonb, text) from public;
revoke all on function public.delete_transaction(uuid) from public;
revoke all on function public.owner_inventory_report() from public;
revoke all on function public.owner_sales_report(date, date) from public;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.save_transaction(uuid, text, date, jsonb, text) to authenticated;
grant execute on function public.delete_transaction(uuid) to authenticated;
grant execute on function public.owner_inventory_report() to authenticated;
grant execute on function public.owner_sales_report(date, date) to authenticated;
