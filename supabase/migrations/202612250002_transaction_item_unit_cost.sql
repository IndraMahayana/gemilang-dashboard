alter table public.transaction_items
  add column unit_cost numeric(14, 2) check (unit_cost is null or unit_cost >= 0);

update public.transaction_items as item
set unit_cost = product.price
from public.products as product
where item.product_id = product.id;

create function public.capture_transaction_item_unit_cost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.product_id is not null then
    select price into new.unit_cost
    from public.products
    where id = new.product_id;
  end if;
  return new;
end;
$$;

create trigger transaction_items_capture_unit_cost
before insert on public.transaction_items
for each row execute function public.capture_transaction_item_unit_cost();
