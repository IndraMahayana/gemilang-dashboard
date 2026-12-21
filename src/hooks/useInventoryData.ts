import { useCallback, useEffect, useState } from 'react'
import type { Category, Product, Transaction, TransactionDraftItem } from '../types'
import { supabase } from '../lib/supabase'

type Notify = (message: string, tone?: 'success' | 'error' | 'info') => void

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'

export function useInventoryData(userId: string | null, notify: Notify) {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loadingData, setLoadingData] = useState(false)

  const loadData = useCallback(async () => {
    if (!supabase || !userId) return
    const client = supabase
    setLoadingData(true)
    const [productResult, categoryResult, transactionResult] = await Promise.all([
      client.from('products').select('*, categories(name)').order('created_at', { ascending: false }),
      client.from('categories').select('*').order('name'),
      client.from('transactions').select('*, transaction_items(*)')
        .order('transaction_date', { ascending: false }).order('created_at', { ascending: false }),
    ])
    const firstError = productResult.error || categoryResult.error || transactionResult.error
    if (firstError) {
      notify(errorMessage(firstError), 'error')
    } else {
      setProducts((productResult.data || []) as Product[])
      setCategories((categoryResult.data || []) as Category[])
      setTransactions((transactionResult.data || []) as Transaction[])
    }
    setLoadingData(false)
  }, [notify, userId])

  useEffect(() => {
    if (userId) void loadData()
    else {
      setProducts([])
      setCategories([])
      setTransactions([])
    }
  }, [loadData, userId])

  const saveProduct = async (values: Omit<Product, 'id' | 'created_at' | 'categories'>, id?: string) => {
    if (!supabase) throw new Error('Supabase belum terhubung.')
    const result = id
      ? await supabase.from('products').update(values).eq('id', id)
      : await supabase.from('products').insert(values)
    if (result.error) throw result.error
    await loadData()
    notify(id ? 'Barang berhasil diperbarui.' : 'Barang berhasil ditambahkan.')
  }

  const deleteProduct = async (product: Product) => {
    if (!supabase) return
    if (transactions.some((transaction) => transaction.transaction_items.some((item) => item.product_id === product.id))) {
      notify('Barang yang sudah tercatat dalam transaksi tidak dapat dihapus.', 'error')
      return
    }
    const { error } = await supabase.from('products').delete().eq('id', product.id)
    if (error) notify(error.code === '23503' ? 'Barang yang sudah tercatat dalam transaksi tidak dapat dihapus.' : error.message, 'error')
    else {
      notify('Barang berhasil dihapus.')
      await loadData()
    }
  }

  const saveCategory = async (values: Pick<Category, 'name' | 'description'>, id?: string) => {
    if (!supabase) throw new Error('Supabase belum terhubung.')
    const result = id
      ? await supabase.from('categories').update(values).eq('id', id)
      : await supabase.from('categories').insert(values)
    if (result.error) throw result.error
    await loadData()
    notify(id ? 'Kategori berhasil diperbarui.' : 'Kategori berhasil ditambahkan.')
  }

  const deleteCategory = async (category: Category) => {
    if (!supabase) return
    if (products.some((product) => product.category_id === category.id)) {
      notify('Kategori tidak dapat dihapus karena masih digunakan oleh barang.', 'error')
      return
    }
    const { error } = await supabase.from('categories').delete().eq('id', category.id)
    if (error) notify(error.message.includes('foreign key') ? 'Kategori masih memiliki barang terkait.' : error.message, 'error')
    else {
      notify('Kategori berhasil dihapus.')
      await loadData()
    }
  }

  const saveTransaction = async (
    code: string, transactionDate: string, notes: string, items: TransactionDraftItem[], id?: string,
  ) => {
    if (!supabase) throw new Error('Supabase belum terhubung.')
    const { error } = await supabase.rpc('save_transaction', {
      p_transaction_id: id || null,
      p_code: code,
      p_transaction_date: transactionDate,
      p_items: items,
      p_notes: notes || null,
    })
    if (error) throw error
    await loadData()
    notify(id ? 'Transaksi berhasil diperbarui dan stok disesuaikan.' : 'Transaksi berhasil disimpan dan stok diperbarui.')
  }

  const cancelTransaction = async (transaction: Transaction) => {
    if (!supabase) return
    const { error } = await supabase.rpc('delete_transaction', { p_transaction_id: transaction.id })
    if (error) notify(error.message, 'error')
    else {
      notify('Transaksi dibatalkan dan stok dikembalikan.')
      await loadData()
    }
  }

  return {
    products, categories, transactions, loadingData, loadData,
    saveProduct, deleteProduct, saveCategory, deleteCategory, saveTransaction, cancelTransaction,
  }
}
