create or replace function public.save_transaction(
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
  v_unit_price numeric(14, 2);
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
    if jsonb_typeof(v_item -> 'unit_price') is distinct from 'number' then
      raise exception 'Harga jual wajib diisi dengan angka yang valid';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_unit_price := (v_item ->> 'unit_price')::numeric;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
    for update;
    if not found then
      raise exception 'Barang tidak ditemukan';
    end if;
    if v_unit_price < v_product.price then
      raise exception 'Harga jual barang % tidak boleh lebih rendah dari harga pokok %', v_product.name, v_product.price;
    end if;
    if v_product.stock < v_quantity then
      raise exception 'Stok % tidak mencukupi (tersedia %)', v_product.name, v_product.stock;
    end if;

    update public.products set stock = stock - v_quantity where id = v_product.id;
    insert into public.transaction_items (
      transaction_id, product_id, product_name, quantity, unit_price
    ) values (
      v_transaction_id, v_product.id, v_product.name, v_quantity, v_unit_price
    );
    v_total := v_total + (v_unit_price * v_quantity);
  end loop;

  update public.transactions set total = v_total where id = v_transaction_id;
  return v_transaction_id;
end;
$$;
