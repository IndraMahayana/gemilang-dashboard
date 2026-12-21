alter table public.transaction_items
  drop constraint transaction_items_product_id_fkey,
  add constraint transaction_items_product_id_fkey
    foreign key (product_id)
    references public.products (id)
    on delete restrict;
