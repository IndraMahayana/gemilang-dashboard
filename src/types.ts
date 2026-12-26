export type Role = 'owner' | 'staff'

export interface Profile {
  id: string
  full_name: string
  role: Role
}

export type InventoryReportRow = {
  id: string
  code: string
  name: string
  category_name: string
  price: number
  stock: number
  description: string | null
  created_at: string
}

export type SalesReportRow = {
  transaction_id: string
  transaction_code: string
  transaction_date: string
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
  total: number
}

export interface Category {
  id: string
  name: string
  description: string | null
  created_at: string
}

export interface Product {
  id: string
  code: string
  name: string
  category_id: string
  price: number
  stock: number
  description: string | null
  image_url: string | null
  created_at: string
  categories?: Pick<Category, 'name'> | null
}

export interface TransactionItem {
  id: string
  transaction_id: string
  product_id: string | null
  product_name: string
  quantity: number
  unit_price: number
  unit_cost: number | null
  subtotal: number
}

export interface Transaction {
  id: string
  code: string
  transaction_date: string
  status: 'completed' | 'cancelled'
  total: number
  notes: string | null
  created_at: string
  transaction_items: TransactionItem[]
}

export interface TransactionDraftItem {
  product_id: string
  quantity: number
  unit_price: number | null
}

export type Page = 'dashboard' | 'products' | 'transactions' | 'categories' | 'reports'
