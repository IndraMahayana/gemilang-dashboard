import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { AlertTriangle, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import type { Category, Product, Transaction, TransactionDraftItem } from '../types'
import { localDateKey } from '../lib/date'
import ProductImage from './ProductImage'

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0)
const shortDate = (value: string) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T00:00:00`))
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'
const lettersAndSpacesOnly = /^\p{L}+(?: +\p{L}+)*$/u
const digitsOnly = /^\d+$/

function Modal({ title, subtitle, onClose, children, wide = false, eyebrow = 'FORM DATA', showClose = true }: { title: string; subtitle: string; onClose: () => void; children: ReactNode; wide?: boolean; eyebrow?: string; showClose?: boolean }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={`modal-card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><p className="eyebrow">{eyebrow}</p><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div>{showClose && <button className="icon-button modal-close" onClick={onClose} aria-label="Tutup"><X size={18} /></button>}</div>{children}</section></div>
}

export function DeleteConfirmDialog({ itemName, itemType, onClose, onConfirm }: {
  itemName: string; itemType: 'barang' | 'transaksi' | 'kategori';
  onClose: () => void; onConfirm: () => Promise<void>
}) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const isTransaction = itemType === 'transaksi'
  const action = isTransaction ? 'Batalkan' : 'Hapus'
  const confirm = async () => {
    setDeleting(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (deleteError) {
      setError(errorMessage(deleteError))
      setDeleting(false)
    }
  }
  return <Modal eyebrow="KONFIRMASI" title={`${action} ${itemType}?`} subtitle={isTransaction
    ? `Apakah Anda yakin ingin membatalkan transaksi "${itemName}"? Stok barang akan dikembalikan dan data transaksi tetap tersimpan.`
    : `Apakah Anda yakin ingin menghapus ${itemType} "${itemName}"? Tindakan ini tidak dapat dibatalkan.`} onClose={onClose} showClose={false}>
    {error && <FormError message={error} />}
    <div className="modal-actions">
      <button type="button" className="button button-outline" onClick={onClose} disabled={deleting}>Batal</button>
      <button type="button" className="button button-danger" onClick={() => void confirm()} disabled={deleting}>{deleting ? (isTransaction ? 'Membatalkan...' : 'Menghapus...') : 'Ya'}</button>
    </div>
  </Modal>
}

export function ProductForm({ product, categories, onClose, onSave }: {
  product: Product | null; categories: Category[]; onClose: () => void;
  onSave: (values: Omit<Product, 'id' | 'created_at' | 'categories'>, id?: string) => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [imageUrl, setImageUrl] = useState(product?.image_url || '')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const code = String(form.get('code')).trim()
    const name = String(form.get('name')).trim()
    if (!code) {
      setError('Kode barang wajib diisi.')
      return
    }
    if (!digitsOnly.test(code)) {
      setError('Kode barang hanya boleh berisi angka.')
      return
    }
    if (!name) {
      setError('Nama barang wajib diisi.')
      return
    }
    if (!lettersAndSpacesOnly.test(name)) {
      setError('Nama barang hanya boleh berisi huruf dan spasi.')
      return
    }
    if (!form.get('category_id')) {
      setError('Kategori barang wajib dipilih.')
      return
    }
    const price = String(form.get('price') || '')
    if (!price || !Number.isFinite(Number(price)) || Number(price) < 0) {
      setError('Masukkan harga barang yang valid.')
      return
    }
    const stock = String(form.get('stock') || '')
    if (!stock || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
      setError('Stok barang harus berupa angka bulat minimal 0.')
      return
    }
    setSaving(true)
    const values = {
      code,
      name,
      category_id: String(form.get('category_id')),
      price: Number(form.get('price')),
      stock: Number(form.get('stock')),
      description: String(form.get('description')).trim() || null,
      image_url: imageUrl.trim() || null,
    }
    try { await onSave(values, product?.id); onClose() }
    catch (saveError) { setError(errorMessage(saveError)); setSaving(false) }
  }
  return <Modal title={product ? 'Edit barang' : 'Tambah barang'} subtitle="Lengkapi informasi barang pada formulir berikut." onClose={onClose}>
    {categories.length ? <form className="modal-form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <label className="field-label">Kode barang<input name="code" type="text" inputMode="numeric" defaultValue={product?.code} placeholder="Contoh: 001" required maxLength={40} /></label>
        <label className="field-label">Nama barang<input name="name" defaultValue={product?.name} placeholder="Masukkan nama barang" required maxLength={160} /></label>
        <label className="field-label">Kategori<select name="category_id" defaultValue={product?.category_id || ''} required><option value="" disabled>Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="field-label">Harga pokok (Rp)<input name="price" type="number" min="0" step="100" defaultValue={product?.price ?? ''} placeholder="0" required /></label>
        <label className="field-label">Stok awal<input name="stock" type="number" min="0" step="1" defaultValue={product?.stock ?? 0} required /></label>
        <label className="field-label">URL foto <span className="optional-label">Opsional</span><input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://drive.google.com/file/d/..." /></label>
        {imageUrl.trim() && <div className="image-preview-field form-full"><span>Preview foto</span><ProductImage className="product-image-preview" src={imageUrl} alt="Preview foto barang" /><small>Pastikan akses Google Drive diatur ke “Siapa saja yang memiliki link”.</small></div>}
        <label className="field-label form-full">Deskripsi <span className="optional-label">Opsional</span><textarea name="description" rows={3} defaultValue={product?.description || ''} maxLength={2000} placeholder="Tambahkan detail barang..." /></label>
      </div>
      {error && <FormError message={error} />}
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Batal</button><button className="button button-primary" disabled={saving}>{saving ? 'Menyimpan...' : product ? 'Simpan perubahan' : 'Simpan barang'}</button></div>
    </form> : <div className="no-category-warning"><AlertTriangle size={19} /><div><strong>Tambahkan kategori dahulu</strong><p>Barang harus terhubung dengan kategori. Buat kategori sebelum menambahkan barang.</p></div><button className="button button-outline button-small" onClick={onClose}>Mengerti</button></div>}
  </Modal>
}

export function CategoryForm({ category, onClose, onSave }: {
  category: Category | null; onClose: () => void;
  onSave: (values: Pick<Category, 'name' | 'description'>, id?: string) => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    if (!name) {
      setError('Nama kategori wajib diisi.')
      return
    }
    if (!lettersAndSpacesOnly.test(name)) {
      setError('Nama kategori hanya boleh berisi huruf dan spasi.')
      return
    }
    setSaving(true)
    try {
      await onSave({ name, description: String(form.get('description')).trim() || null }, category?.id)
      onClose()
    } catch (saveError) { setError(errorMessage(saveError)); setSaving(false) }
  }
  return <Modal title={category ? 'Edit kategori' : 'Kategori baru'} subtitle="Atur kategori agar barang lebih mudah dikelompokkan." onClose={onClose}>
    <form className="modal-form" onSubmit={submit} noValidate>
      <label className="field-label">Nama kategori<input name="name" defaultValue={category?.name} placeholder="Contoh: Elektronik" required minLength={1} maxLength={80} /></label>
      <label className="field-label">Deskripsi <span className="optional-label">Opsional</span><textarea name="description" rows={4} defaultValue={category?.description || ''} maxLength={500} placeholder="Deskripsi singkat kategori..." /></label>
      {error && <FormError message={error} />}
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Batal</button><button className="button button-primary" disabled={saving}>{saving ? 'Menyimpan...' : category ? 'Simpan perubahan' : 'Simpan kategori'}</button></div>
    </form>
  </Modal>
}

export function TransactionForm({ transaction, products, onClose, onSave }: {
  transaction: Transaction | null; products: Product[]; onClose: () => void;
  onSave: (code: string, transactionDate: string, notes: string, items: TransactionDraftItem[], id?: string) => Promise<void>
}) {
  const initialItems = transaction?.transaction_items.map((item) => ({
    product_id: item.product_id || '', quantity: item.quantity, unit_price: Number(item.unit_price),
  })) || [{ product_id: '', quantity: 1, unit_price: null }]
  const originalQuantities = new Map<string, number>()
  transaction?.transaction_items.forEach((item) => {
    if (item.product_id) {
      originalQuantities.set(item.product_id, (originalQuantities.get(item.product_id) || 0) + item.quantity)
    }
  })
  const [items, setItems] = useState<TransactionDraftItem[]>(initialItems)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const estimatedTotal = items.reduce((total, item) => total + (item.unit_price || 0) * item.quantity, 0)
  const totalAvailableStock = (productId: string) => (
    (products.find((product) => product.id === productId)?.stock || 0) + (originalQuantities.get(productId) || 0)
  )
  const availableStockForLine = (productId: string, lineIndex: number) => Math.max(0,
    totalAvailableStock(productId) - items.reduce((total, item, index) => (
      index !== lineIndex && item.product_id === productId ? total + item.quantity : total
    ), 0),
  )
  const setItem = (index: number, patch: Partial<TransactionDraftItem>) => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true); setError('')
    const form = new FormData(event.currentTarget)
    const code = String(form.get('code')).trim()
    const date = String(form.get('transaction_date'))
    const notes = String(form.get('notes')).trim()
    if (items.some((item) => !item.product_id || !Number.isInteger(item.quantity) || item.quantity < 1)) {
      setError('Pilih barang dan masukkan jumlah minimal satu untuk setiap baris.')
      setSaving(false)
      return
    }
    const requestedQuantities = new Map<string, number>()
    items.forEach((item) => {
      requestedQuantities.set(item.product_id, (requestedQuantities.get(item.product_id) || 0) + item.quantity)
    })
    for (const [productId, quantity] of requestedQuantities) {
      const available = totalAvailableStock(productId)
      if (quantity > available) {
        const productName = products.find((product) => product.id === productId)?.name || 'Barang'
        setError(`Stok ${productName} tidak mencukupi. Tersedia ${available} unit.`)
        setSaving(false)
        return
      }
    }
    if (items.some((item) => {
      const product = products.find((value) => value.id === item.product_id)
      return item.unit_price === null || !Number.isFinite(item.unit_price) || item.unit_price < (product?.price ?? 0)
    })) {
      setError('Harga jual wajib diisi dan tidak boleh lebih rendah dari harga pokok barang.')
      setSaving(false)
      return
    }
    try { await onSave(code, date, notes, items, transaction?.id); onClose() }
    catch (saveError) { setError(errorMessage(saveError)); setSaving(false) }
  }
  return <Modal title={transaction ? 'Edit transaksi' : 'Transaksi baru'} subtitle="Stok dan total akan diperbarui secara atomik saat disimpan." onClose={onClose} wide>
    {products.length ? <form className="modal-form" onSubmit={submit}>
      <div className="form-grid">
        <label className="field-label">Kode transaksi<input name="code" defaultValue={transaction?.code || `TRX-${localDateKey().replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`} required maxLength={40} /></label>
        <label className="field-label">Tanggal transaksi<input name="transaction_date" type="date" defaultValue={transaction?.transaction_date.slice(0, 10) || localDateKey()} required /></label>
      </div>
      <div className="transaction-lines-head"><strong>Barang transaksi</strong><button type="button" className="text-button" onClick={() => setItems((current) => [...current, { product_id: '', quantity: 1, unit_price: null }])}><Plus size={14} /> Tambah barang</button></div>
      <div className="transaction-lines">
        {items.map((item, index) => {
          const product = products.find((value) => value.id === item.product_id)
          return <div className="transaction-line" key={index}>
            <label className="field-label">Nama barang<select value={item.product_id} onChange={(event) => setItem(index, { product_id: event.target.value })} required><option value="">Pilih barang...</option>{products.filter((value) => availableStockForLine(value.id, index) > 0 || value.id === item.product_id).map((value) => <option value={value.id} key={value.id}>{value.name} — stok {totalAvailableStock(value.id)}</option>)}</select></label>
            <label className="field-label">Jumlah<input type="number" min="1" max={product ? availableStockForLine(product.id, index) : undefined} value={item.quantity} onChange={(event) => setItem(index, { quantity: Number(event.target.value) })} required /></label>
            <label className="field-label">Harga jual (Rp) <span className="optional-label">Minimal {money(product?.price ?? 0)}</span><input type="number" min={product?.price ?? 0} step="any" value={item.unit_price ?? ''} onChange={(event) => setItem(index, { unit_price: event.target.value === '' ? null : Number(event.target.value) })} required /></label>
            <div className="line-price"><span>Subtotal</span><strong>{money((item.unit_price || 0) * item.quantity)}</strong></div>
            <button type="button" className="icon-button danger-icon line-remove" aria-label="Hapus baris barang" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} /></button>
          </div>
        })}
      </div>
      <label className="field-label">Catatan <span className="optional-label">Opsional</span><textarea name="notes" rows={2} defaultValue={transaction?.notes || ''} maxLength={1000} placeholder="Catatan transaksi..." /></label>
      <div className="transaction-total"><span>Total transaksi</span><strong>{money(estimatedTotal)}</strong></div>
      {error && <FormError message={error} />}
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Batal</button><button className="button button-primary" disabled={saving}>{saving ? 'Menyimpan...' : transaction ? 'Simpan perubahan' : 'Simpan transaksi'}</button></div>
    </form> : <div className="no-category-warning"><AlertTriangle size={19} /><div><strong>Belum ada barang tersedia</strong><p>Tambahkan barang dengan stok sebelum mencatat transaksi.</p></div><button className="button button-outline button-small" onClick={onClose}>Mengerti</button></div>}
  </Modal>
}

function FormError({ message }: { message: string }) {
  return <div className="form-error"><AlertTriangle size={16} />{message}</div>
}

export function DetailDialog({ type, product, transaction, onClose }: {
  type: 'product' | 'transaction'; product?: Product; transaction?: Transaction;
  onClose: () => void
}) {
  if (type === 'product' && product) return <Modal title="Detail barang" subtitle="Informasi lengkap barang inventaris." onClose={onClose}>
    <div className="detail-content">
      <div className="detail-product-hero"><ProductImage className="detail-product-hero-image" src={product.image_url} alt={product.name} /><div><span className="code-chip">{product.code}</span><h3>{product.name}</h3><span>{product.categories?.name || 'Tanpa kategori'}</span></div></div>
      <div className="detail-grid"><DetailField label="Harga pokok" value={money(product.price)} /><DetailField label="Stok tersedia" value={`${product.stock} unit`} /><DetailField label="Nilai persediaan" value={money(product.price * product.stock)} /><DetailField label="Status stok" value={product.stock === 0 ? 'Habis' : product.stock <= 10 ? 'Menipis' : 'Tersedia'} /></div>
      <div className="detail-description"><span>Deskripsi</span><p>{product.description || 'Tidak ada deskripsi.'}</p></div>
      <div className="modal-actions"><button className="button button-outline" onClick={onClose}>Tutup</button></div>
    </div>
  </Modal>
  if (type === 'transaction' && transaction) return <Modal title="Detail transaksi" subtitle="Rincian barang dan nilai transaksi." onClose={onClose}>
    <div className="detail-content">
      <div className="detail-transaction-header"><div className="transaction-icon"><ShoppingBag size={18} /></div><div><strong>{transaction.code}</strong><span>{shortDate(transaction.transaction_date)}</span></div><span className={`status-badge ${transaction.status === 'cancelled' ? 'status-out' : 'status-good'}`}><i /> {transaction.status === 'cancelled' ? 'Dibatalkan' : 'Selesai'}</span></div>
      <div className="detail-items">{transaction.transaction_items.map((item) => <div className="detail-item-row" key={item.id}><div><strong>{item.product_name}</strong><span>Harga pokok {item.unit_cost === null ? 'tidak tersedia' : money(Number(item.unit_cost))} · harga jual {money(Number(item.unit_price))} × {item.quantity}</span></div><strong>{money(Number(item.subtotal))}</strong></div>)}</div>
      <div className="detail-total-row"><span>Total transaksi</span><strong>{money(Number(transaction.total))}</strong></div>
      {transaction.notes && <div className="detail-description"><span>Catatan</span><p>{transaction.notes}</p></div>}
      <div className="modal-actions"><button className="button button-outline" onClick={onClose}>Tutup</button></div>
    </div>
  </Modal>
  return null
}

function DetailField({ label, value }: { label: string; value: string }) {
  return <div className="detail-field"><span>{label}</span><strong>{value}</strong></div>
}
