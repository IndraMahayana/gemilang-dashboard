import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  AlertTriangle, Check, ChevronRight, ClipboardList, FileBarChart2,
  FileSpreadsheet, FileText, LayoutDashboard, LogOut, Menu, Package, Printer,
  Search, ShieldCheck, Tag, X,
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { exportXlsx } from './lib/excel'
import { isWithinLastDay, localDateKey } from './lib/date'
import { ConfigurationScreen, LoadingScreen, LoginScreen } from './components/AuthScreens'
import BrandLogo from './components/BrandLogo'
import type { Category, InventoryReportRow, Page, Product, Profile, SalesReportRow, Transaction } from './types'
import { useInventoryData } from './hooks/useInventoryData'

const DashboardPage = lazy(() => import('./components/DashboardPage'))
const ProductsPage = lazy(() => import('./components/ManagementPages').then((module) => ({ default: module.ProductsPage })))
const TransactionsPage = lazy(() => import('./components/ManagementPages').then((module) => ({ default: module.TransactionsPage })))
const CategoriesPage = lazy(() => import('./components/ManagementPages').then((module) => ({ default: module.CategoriesPage })))
const ReportsPage = lazy(() => import('./components/ManagementPages').then((module) => ({ default: module.ReportsPage })))
const ProductForm = lazy(() => import('./components/Dialogs').then((module) => ({ default: module.ProductForm })))
const CategoryForm = lazy(() => import('./components/Dialogs').then((module) => ({ default: module.CategoryForm })))
const TransactionForm = lazy(() => import('./components/Dialogs').then((module) => ({ default: module.TransactionForm })))
const DetailDialog = lazy(() => import('./components/Dialogs').then((module) => ({ default: module.DetailDialog })))
const DeleteConfirmDialog = lazy(() => import('./components/Dialogs').then((module) => ({ default: module.DeleteConfirmDialog })))

type Toast = { message: string; tone: 'success' | 'error' | 'info' }
type PendingDelete =
  | { type: 'product'; item: Product }
  | { type: 'transaction'; item: Transaction }
  | { type: 'category'; item: Category }
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Terjadi kesalahan. Silakan coba lagi.'

const navigation: { id: Page; label: string; icon: typeof LayoutDashboard; ownerOnly?: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Kelola Barang', icon: Package },
  { id: 'transactions', label: 'Transaksi', icon: ClipboardList },
  { id: 'categories', label: 'Kategori', icon: Tag },
  { id: 'reports', label: 'Laporan', icon: FileBarChart2, ownerOnly: true },
]

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [page, setPage] = useState<Page>('dashboard')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [search, setSearch] = useState('')
  const [productDialog, setProductDialog] = useState<Product | null | false>(false)
  const [categoryDialog, setCategoryDialog] = useState<Category | null | false>(false)
  const [transactionDialog, setTransactionDialog] = useState<Transaction | null | false>(false)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [detail, setDetail] = useState<{ type: 'product' | 'transaction'; id: string } | null>(null)
  const [inventoryFilter, setInventoryFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [reportType, setReportType] = useState<'inventory' | 'sales'>('sales')
  const [reportInventory, setReportInventory] = useState<InventoryReportRow[]>([])
  const [reportSales, setReportSales] = useState<SalesReportRow[]>([])
  const [reportLoading, setReportLoading] = useState(false)
  const isOwner = profile?.role === 'owner'
  const canEditTransaction = (transaction: Transaction) => isOwner || isWithinLastDay(transaction.created_at)

  const notify = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    setToast({ message, tone })
    window.setTimeout(() => setToast(null), 3600)
  }, [])
  const {
    products, categories, transactions, loadingData,
    saveProduct, deleteProduct, saveCategory, deleteCategory, saveTransaction, cancelTransaction,
  } = useInventoryData(user?.id ?? null, notify)

  const confirmDelete = async () => {
    if (!pendingDelete) return
    if (!isOwner) {
      if (pendingDelete.type === 'transaction') {
        notify('Kamu tidak dapat membatalkan transaksi ini karena hanya pemilik toko (owner) yang dapat melakukannya.', 'error')
      } else {
        const itemType = pendingDelete.type === 'product' ? 'barang' : 'kategori'
        notify(`Kamu tidak dapat menghapus data ini karena hanya pemilik toko (owner) yang dapat menghapus ${itemType}.`, 'error')
      }
      setPendingDelete(null)
      return
    }
    if (pendingDelete.type === 'product') await deleteProduct(pendingDelete.item)
    else if (pendingDelete.type === 'transaction') await cancelTransaction(pendingDelete.item)
    else await deleteCategory(pendingDelete.item)
    setPendingDelete(null)
  }

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false)
      return
    }
    const client = supabase
    let active = true
    const loadProfile = async (nextUser: User | null) => {
      if (!active) return
      setUser(nextUser)
      if (!nextUser) {
        setProfile(null)
        setAuthLoading(false)
        return
      }
      const { data, error } = await client.from('profiles')
        .select('id, full_name, role').eq('id', nextUser.id).single()
      if (!active) return
      if (error) {
        notify(`Profil tidak dapat dimuat: ${error.message}`, 'error')
        setProfile(null)
      } else {
        setProfile(data as Profile)
      }
      setAuthLoading(false)
    }
    client.auth.getSession().then(({ data, error }) => {
      if (error) notify(error.message, 'error')
      void loadProfile(data.session?.user ?? null)
    })
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      void loadProfile(session?.user ?? null)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [notify])

  useEffect(() => {
    if (!isOwner || page !== 'reports' || !supabase) return
    const client = supabase
    let active = true
    const loadReports = async () => {
      setReportLoading(true)
      setReportInventory([])
      setReportSales([])
      const [inventoryResult, salesResult] = await Promise.all([
        client.rpc('owner_inventory_report'),
        client.rpc('owner_sales_report', {
          p_from: dateFrom || null,
          p_to: dateTo || null,
        }),
      ])
      if (!active) return
      const reportError = inventoryResult.error || salesResult.error
      if (reportError) {
        setReportInventory([])
        setReportSales([])
        notify(errorMessage(reportError), 'error')
      }
      else {
        setReportInventory((inventoryResult.data || []) as InventoryReportRow[])
        setReportSales((salesResult.data || []) as SalesReportRow[])
      }
      setReportLoading(false)
    }
    void loadReports()
    return () => { active = false }
  }, [dateFrom, dateTo, isOwner, notify, page])

  const changePage = (nextPage: Page) => {
    setPage(nextPage)
    setSearch('')
    setMobileNavOpen(false)
  }

  const onSignOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) notify(error.message, 'error')
    else notify('Anda telah keluar.', 'info')
  }

  const visibleProducts = useMemo(() => products.filter((product) => {
    const term = search.trim().toLowerCase()
    const matchesText = !term || [product.code, product.name, product.categories?.name || '']
      .some((value) => value.toLowerCase().includes(term))
    const matchesCategory = categoryFilter === 'all' || product.category_id === categoryFilter
    const matchesStock = inventoryFilter === 'all'
      || (inventoryFilter === 'low' && product.stock > 0 && product.stock <= 10)
      || (inventoryFilter === 'out' && product.stock === 0)
      || (inventoryFilter === 'available' && product.stock > 10)
    return matchesText && matchesCategory && matchesStock
  }), [categoryFilter, inventoryFilter, products, search])

  const visibleTransactions = useMemo(() => transactions.filter((transaction) => {
    const term = search.trim().toLowerCase()
    const matchesText = !term || transaction.code.toLowerCase().includes(term)
      || transaction.transaction_items.some((item) => item.product_name.toLowerCase().includes(term))
    const day = transaction.transaction_date.slice(0, 10)
    return matchesText && (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo)
  }), [dateFrom, dateTo, search, transactions])

  const filteredInventoryReport = useMemo(() => reportInventory.filter((row) => {
    const term = search.trim().toLowerCase()
    const matchesText = !term || [row.code, row.name, row.category_name].some((value) => value.toLowerCase().includes(term))
    const matchesCategory = categoryFilter === 'all'
      || categories.find((category) => category.id === categoryFilter)?.name === row.category_name
    const matchesStock = inventoryFilter === 'all'
      || (inventoryFilter === 'low' && row.stock > 0 && row.stock <= 10)
      || (inventoryFilter === 'out' && row.stock === 0)
      || (inventoryFilter === 'available' && row.stock > 10)
    return matchesText && matchesCategory && matchesStock
  }), [categories, categoryFilter, inventoryFilter, reportInventory, search])
  const filteredSalesReport = useMemo(() => reportSales.filter((row) => {
    const term = search.trim().toLowerCase()
    return !term || row.transaction_code.toLowerCase().includes(term) || row.product_name.toLowerCase().includes(term)
  }), [reportSales, search])

  const reportTotal = filteredSalesReport.reduce((total, row) => total + Number(row.subtotal), 0)
  const stockValue = products.reduce((total, product) => total + product.price * product.stock, 0)
  const lowStockCount = products.filter((product) => product.stock <= 10).length
  const todaySales = transactions.filter((transaction) => transaction.status === 'completed' && transaction.transaction_date.slice(0, 10) === localDateKey())
    .reduce((total, transaction) => total + Number(transaction.total), 0)

  const exportRows = reportType === 'inventory'
    ? filteredInventoryReport.map((row) => ({
        'Kode Barang': row.code, 'Nama Barang': row.name, Kategori: row.category_name,
        'Harga Satuan': Number(row.price), Stok: row.stock, Deskripsi: row.description || '',
      }))
    : filteredSalesReport.map((row) => ({
        'Kode Transaksi': row.transaction_code, Tanggal: row.transaction_date,
        Barang: row.product_name, Jumlah: row.quantity,
        'Harga Satuan': Number(row.unit_price), Subtotal: Number(row.subtotal),
      }))

  const exportExcel = () => {
    if (reportLoading) {
      notify('Tunggu hingga data laporan selesai dimuat.', 'info')
      return
    }
    if (!exportRows.length) {
      notify('Tidak ada data untuk diekspor dengan filter yang dipilih.', 'info')
      return
    }
    exportXlsx(
      `laporan-${reportType}-${localDateKey()}.xlsx`,
      reportType === 'inventory' ? 'Laporan Barang' : 'Penjualan',
      exportRows,
    )
  }

  const exportPdf = async () => {
    if (reportLoading) {
      notify('Tunggu hingga data laporan selesai dimuat.', 'info')
      return
    }
    if (!exportRows.length) {
      notify('Tidak ada data untuk diekspor dengan filter yang dipilih.', 'info')
      return
    }
    const [{ default: JsPDF }, { autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ])
    const doc = new JsPDF({ orientation: 'landscape' })
    const title = reportType === 'inventory' ? 'Laporan Barang' : 'Laporan Penjualan'
    doc.setFontSize(18)
    doc.text('GEMILANG', 14, 17)
    doc.setFontSize(11)
    doc.text(title, 14, 25)
    doc.setFontSize(9)
    doc.text(`Dibuat ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date())}`, 14, 31)
    autoTable(doc, {
      startY: 37,
      head: [Object.keys(exportRows[0])],
      body: exportRows.map((row) => Object.values(row).map((value) => String(value))),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [75, 73, 172] },
      alternateRowStyles: { fillColor: [246, 247, 252] },
    })
    doc.save(`laporan-${reportType}-${localDateKey()}.pdf`)
  }

  if (!isSupabaseConfigured) return <ConfigurationScreen />
  if (authLoading) return <LoadingScreen label="Memeriksa sesi..." />
  if (!user || !profile) return <LoginScreen />

  const title = navigation.find((item) => item.id === page)?.label || 'Dashboard'
  const reportExportActions = isOwner && page === 'reports'

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-backdrop" onClick={() => setMobileNavOpen(false)} aria-label="Tutup navigasi" />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <BrandLogo />
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Tutup menu"><X size={18} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Navigasi utama">
          {navigation.filter((item) => !item.ownerOnly || isOwner).map((item) => (
            <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => changePage(item.id)}>
              <item.icon size={18} strokeWidth={1.9} />
              <span>{item.label}</span>
              {item.id === 'products' && <span className="nav-count">{products.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><ShieldCheck size={17} /></div>
            <strong>Data tersinkron</strong>
            <span>Seluruh informasi tersimpan aman di Supabase.</span>
          </div>
          <div className="profile-menu">
            <div className="avatar">{initials(profile.full_name || user.email || 'User')}</div>
            <div className="profile-info"><strong>{profile.full_name || 'Pengguna'}</strong><span>{isOwner ? 'Pemilik' : 'Karyawan'}</span></div>
            <div className="profile-menu-actions">
              <button className="icon-button logout-action" title="Keluar" aria-label="Keluar" onClick={onSignOut}><LogOut size={16} /></button>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Buka menu"><Menu size={21} /></button>
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{title}</strong></div>
          <div className="topbar-right">
            {page !== 'dashboard' && (
              <label className="top-search">
                <Search size={16} />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari data..." aria-label="Cari data" />
                {search && <button onClick={() => setSearch('')} aria-label="Hapus pencarian"><X size={14} /></button>}
              </label>
            )}
            {reportExportActions && (
              <div className="export-actions">
                <button className="button button-outline button-compact" onClick={exportExcel} disabled={reportLoading}><FileSpreadsheet size={16} /> Excel</button>
                <button className="button button-primary button-compact" onClick={exportPdf} disabled={reportLoading}><FileText size={16} /> PDF</button>
                <button className="icon-button print-button" onClick={() => window.print()} aria-label="Cetak laporan"><Printer size={17} /></button>
              </div>
            )}
            <div className="top-divider" />
            <div className="top-avatar" title={profile.full_name}>{initials(profile.full_name || user.email || 'User')}</div>
          </div>
        </header>

        <div className="page-content">
          {loadingData && <div className="sync-indicator"><span className="sync-dot" /> Memperbarui data...</div>}
          <Suspense fallback={<LoadingScreen label="Memuat halaman..." />}>
            {page === 'dashboard' && (
              <DashboardPage
                products={products} transactions={transactions} lowStockCount={lowStockCount}
                stockValue={stockValue} todaySales={todaySales} userName={profile.full_name}
                onNavigate={changePage}
                onOpenTransaction={(transaction) => setDetail({ type: 'transaction', id: transaction.id })}
              />
            )}
            {page === 'products' && (
              <ProductsPage
                products={visibleProducts} allProducts={products} categories={categories} transactions={transactions}
                categoryFilter={categoryFilter} inventoryFilter={inventoryFilter}
                onCategoryFilter={setCategoryFilter} onInventoryFilter={setInventoryFilter}
                onAdd={() => setProductDialog(null)} onEdit={(product) => setProductDialog(product)}
                onDelete={(product) => setPendingDelete({ type: 'product', item: product })} onDetail={(product) => setDetail({ type: 'product', id: product.id })}
              />
            )}
            {page === 'transactions' && (
              <TransactionsPage
                transactions={visibleTransactions} dateFrom={dateFrom} dateTo={dateTo}
                canEditTransaction={canEditTransaction}
                onDateFrom={setDateFrom} onDateTo={setDateTo}
                onAdd={() => setTransactionDialog(null)}
                onEdit={(transaction) => setTransactionDialog(transaction)}
                onDelete={(transaction) => setPendingDelete({ type: 'transaction', item: transaction })}
                onDetail={(transaction) => setDetail({ type: 'transaction', id: transaction.id })}
              />
            )}
            {page === 'categories' && (
              <CategoriesPage categories={categories} products={products}
                onAdd={() => setCategoryDialog(null)} onEdit={(category) => setCategoryDialog(category)}
                onDelete={(category) => setPendingDelete({ type: 'category', item: category })} />
            )}
            {page === 'reports' && isOwner && (
              <ReportsPage
                type={reportType} onType={setReportType}
                inventory={filteredInventoryReport} sales={filteredSalesReport}
                total={reportTotal} loading={reportLoading}
                dateFrom={dateFrom} dateTo={dateTo} onDateFrom={setDateFrom} onDateTo={setDateTo}
                categoryFilter={categoryFilter} onCategoryFilter={setCategoryFilter}
                inventoryFilter={inventoryFilter} onInventoryFilter={setInventoryFilter}
                categories={categories}
              />
            )}
          </Suspense>
        </div>
      </main>

      <Suspense fallback={null}>
        {productDialog !== false && (
          <ProductForm product={productDialog} categories={categories} onClose={() => setProductDialog(false)}
            onSave={saveProduct} />
        )}
        {categoryDialog !== false && (
          <CategoryForm category={categoryDialog} onClose={() => setCategoryDialog(false)} onSave={saveCategory} />
        )}
        {transactionDialog !== false && (
          <TransactionForm transaction={transactionDialog} products={products}
            onClose={() => setTransactionDialog(false)} onSave={saveTransaction} />
        )}
        {detail && (
          <DetailDialog
            type={detail.type}
            product={products.find((item) => item.id === detail.id)}
            transaction={transactions.find((item) => item.id === detail.id)}
            canEdit={detail.type === 'product' || Boolean(transactions.find((item) => item.id === detail.id && canEditTransaction(item)))}
            onClose={() => setDetail(null)}
            onEdit={() => {
              if (detail.type === 'product') {
                const product = products.find((item) => item.id === detail.id)
                if (product) setProductDialog(product)
              } else {
                const transaction = transactions.find((item) => item.id === detail.id)
                if (transaction) setTransactionDialog(transaction)
              }
              setDetail(null)
            }}
          />
        )}
        {pendingDelete && (
          <DeleteConfirmDialog
            itemName={pendingDelete.type === 'transaction' ? pendingDelete.item.code : pendingDelete.item.name}
            itemType={pendingDelete.type === 'product' ? 'barang' : pendingDelete.type === 'transaction' ? 'transaksi' : 'kategori'}
            onClose={() => setPendingDelete(null)}
            onConfirm={confirmDelete}
          />
        )}
      </Suspense>
      {toast && <div className={`toast toast-${toast.tone}`} role="status"><span>{toast.tone === 'error' ? <AlertTriangle size={17} /> : <Check size={17} />}</span>{toast.message}</div>}
    </div>
  )
}


export default App
