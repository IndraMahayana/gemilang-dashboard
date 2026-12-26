import { useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, Ban, Boxes, CalendarDays, ChevronDown, CircleDollarSign, ClipboardList, FileBarChart2, FileText, Package, Plus, Settings2, ShoppingBag, Tag, Trash2, TrendingUp } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Category, InventoryReportRow, Product, SalesReportRow, Transaction } from '../types'
import ProductImage from './ProductImage'

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0)
const shortDate = (value: string) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T00:00:00`))

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><p className="eyebrow">{eyebrow || 'OVERVIEW'}</p><h1>{title}</h1><p className="page-description">{description}</p></div>
      {action && <div className="heading-actions">{action}</div>}
    </div>
  )
}

export function ProductsPage({
  products, allProducts, categories, transactions, categoryFilter, inventoryFilter,
  onCategoryFilter, onInventoryFilter, onAdd, onEdit, onDelete, onDetail,
}: {
  products: Product[]; allProducts: Product[]; categories: Category[]; transactions: Transaction[];
  categoryFilter: string; inventoryFilter: string;
  onCategoryFilter: (value: string) => void; onInventoryFilter: (value: string) => void;
  onAdd: () => void; onEdit: (product: Product) => void; onDelete: (product: Product) => void; onDetail: (product: Product) => void
}) {
  const transactionProductIds = new Set(transactions.flatMap((transaction) =>
    transaction.transaction_items.flatMap((item) => item.product_id ? [item.product_id] : []),
  ))

  return (
    <div>
      <PageHeading eyebrow="INVENTARIS" title="Kelola barang" description={`${allProducts.length} barang terdaftar dalam inventaris Anda.`} action={<button className="button button-primary" onClick={onAdd}><Plus size={17} /> Tambah barang</button>} />
      <div className="filter-toolbar">
        <div className="filter-select"><Settings2 size={16} /><select value={categoryFilter} onChange={(event) => onCategoryFilter(event.target.value)} aria-label="Filter kategori"><option value="all">Semua kategori</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select><ChevronDown size={14} /></div>
        <div className="filter-select"><Boxes size={16} /><select value={inventoryFilter} onChange={(event) => onInventoryFilter(event.target.value)} aria-label="Filter stok"><option value="all">Semua stok</option><option value="available">Tersedia (&gt; 10)</option><option value="low">Stok menipis (≤ 10)</option><option value="out">Stok habis</option></select><ChevronDown size={14} /></div>
        <span className="filter-result">Menampilkan <strong>{products.length}</strong> dari {allProducts.length} barang</span>
      </div>
      <div className="panel table-panel">
        {products.length ? <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Barang</th><th>Kode</th><th>Kategori</th><th>Harga pokok</th><th>Stok</th><th>Status</th><th><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>{products.map((product) => (
            <tr key={product.id}>
              <td><button className="table-product" onClick={() => onDetail(product)}><ProductImage className="product-thumb" src={product.image_url} alt={product.name} /><span><strong>{product.name}</strong><small>{product.description || '—'}</small></span></button></td>
              <td><span className="code-chip">{product.code}</span></td>
              <td><span className="category-chip">{product.categories?.name || 'Tanpa kategori'}</span></td>
              <td className="table-money">{money(product.price)}</td>
              <td><strong className="stock-number">{product.stock}</strong><span className="stock-unit"> unit</span></td>
              <td><StockBadge stock={product.stock} /></td>
              <td><RowActions
                onView={() => onDetail(product)}
                onEdit={() => onEdit(product)}
                onDelete={() => onDelete(product)}
                deleteDisabled={transactionProductIds.has(product.id)}
                deleteTitle="Barang yang sudah tercatat dalam transaksi tidak dapat dihapus"
              /></td>
            </tr>
          ))}</tbody>
        </table></div> : <EmptyState icon={<Package size={22} />} title={allProducts.length ? 'Barang tidak ditemukan' : 'Belum ada barang'} description={allProducts.length ? 'Coba ubah pencarian atau filter Anda.' : 'Tambahkan barang pertama untuk mulai mengelola inventaris.'} action={!allProducts.length && <button className="button button-primary button-small" onClick={onAdd}><Plus size={15} /> Tambah barang</button>} />}
      </div>
      <div className="table-footnote"><span><span className="green-dot" /> Data tersimpan dan tersinkron secara otomatis</span><span>Nilai stok berdasarkan data terbaru</span></div>
    </div>
  )
}

function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <span className="status-badge status-out"><i /> Habis</span>
  if (stock <= 10) return <span className="status-badge status-low"><i /> Menipis</span>
  return <span className="status-badge status-good"><i /> Tersedia</span>
}

function RowActions({ onView, onEdit, onDelete, deleteDisabled = false, deleteTitle = 'Hapus', deleteLabel = 'Hapus', deletionMeansCancellation = false, editDisabled = false, editTitle = 'Edit' }: {
  onView: () => void; onEdit: () => void; onDelete: () => void;
  deleteDisabled?: boolean; deleteTitle?: string; deleteLabel?: string; deletionMeansCancellation?: boolean;
  editDisabled?: boolean; editTitle?: string
}) {
  return <div className="row-actions"><button title="Lihat detail" aria-label="Lihat detail" onClick={onView}><FileText size={15} /></button><button title={editTitle} aria-label="Edit" onClick={onEdit} disabled={editDisabled}><Settings2 size={15} /></button><button title={deleteTitle} aria-label={deleteLabel} onClick={onDelete} disabled={deleteDisabled}>{deletionMeansCancellation ? <Ban size={15} /> : <Trash2 size={15} />}</button></div>
}

export function TransactionsPage({
  transactions, dateFrom, dateTo, canEditTransaction, onDateFrom, onDateTo, onAdd, onEdit, onDelete, onDetail,
}: {
  transactions: Transaction[]; dateFrom: string; dateTo: string; onDateFrom: (value: string) => void;
  canEditTransaction: (transaction: Transaction) => boolean;
  onDateTo: (value: string) => void; onAdd: () => void; onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void; onDetail: (transaction: Transaction) => void
}) {
  const [showCancelled, setShowCancelled] = useState(false)
  const displayedTransactions = transactions.filter((transaction) =>
    showCancelled ? transaction.status === 'cancelled' : transaction.status === 'completed',
  )

  return (
    <div>
      <PageHeading eyebrow="PENJUALAN" title="Transaksi" description="Catat transaksi penjualan dan pantau pergerakan stok barang." action={<button className="button button-primary" onClick={onAdd}><Plus size={17} /> Transaksi baru</button>} />
      <div className="report-tabs transaction-tabs">
        <button type="button" className={!showCancelled ? 'selected' : ''} onClick={() => setShowCancelled(false)}>
          Transaksi ({transactions.filter((transaction) => transaction.status === 'completed').length})
        </button>
        <button type="button" className={showCancelled ? 'selected' : ''} onClick={() => setShowCancelled(true)}>
          Transaksi dibatalkan ({transactions.filter((transaction) => transaction.status === 'cancelled').length})
        </button>
      </div>
      <div className="filter-toolbar">
        <label className="date-filter"><CalendarDays size={15} /><input aria-label="Tanggal awal" type="date" value={dateFrom} onChange={(event) => onDateFrom(event.target.value)} /></label>
        <span className="date-separator">sampai</span>
        <label className="date-filter"><CalendarDays size={15} /><input aria-label="Tanggal akhir" type="date" value={dateTo} onChange={(event) => onDateTo(event.target.value)} /></label>
        {(dateFrom || dateTo) && <button className="text-button" onClick={() => { onDateFrom(''); onDateTo('') }}>Reset tanggal</button>}
        <span className="filter-result"><strong>{displayedTransactions.length}</strong> transaksi</span>
      </div>
      <div className="panel table-panel">
        {displayedTransactions.length ? <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Kode transaksi</th><th>Tanggal</th><th>Barang</th><th>Jumlah item</th><th>Total</th><th>Status</th><th><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>{displayedTransactions.map((transaction) => (
            <tr key={transaction.id}>
              <td><button className="transaction-code" onClick={() => onDetail(transaction)}><span className="transaction-icon"><ShoppingBag size={16} /></span><strong>{transaction.code}</strong></button></td>
              <td>{shortDate(transaction.transaction_date)}</td>
              <td><div className="transaction-items-cell"><strong>{transaction.transaction_items[0]?.product_name || '—'}</strong>{transaction.transaction_items.length > 1 && <small>+{transaction.transaction_items.length - 1} barang lainnya</small>}</div></td>
              <td><span className="quantity-chip">{transaction.transaction_items.reduce((sum, item) => sum + item.quantity, 0)} unit</span></td>
              <td className="table-money">{money(Number(transaction.total))}</td>
              <td><span className={`status-badge ${transaction.status === 'cancelled' ? 'status-out' : 'status-good'}`}><i /> {transaction.status === 'cancelled' ? 'Dibatalkan' : 'Selesai'}</span></td>
              <td><RowActions
                onView={() => onDetail(transaction)}
                onEdit={() => onEdit(transaction)}
                onDelete={() => onDelete(transaction)}
                editDisabled={transaction.status === 'cancelled' || !canEditTransaction(transaction)}
                editTitle={transaction.status === 'cancelled' ? 'Transaksi sudah dibatalkan' : canEditTransaction(transaction) ? 'Edit transaksi' : 'Staff hanya dapat mengubah transaksi dalam 24 jam'}
                deleteDisabled={transaction.status === 'cancelled'}
                deleteTitle={transaction.status === 'cancelled' ? 'Transaksi sudah dibatalkan' : 'Batalkan transaksi'}
                deleteLabel="Batalkan transaksi"
                deletionMeansCancellation
              /></td>
            </tr>
          ))}</tbody>
        </table></div> : showCancelled
          ? <EmptyState icon={<ClipboardList size={22} />} title="Belum ada transaksi dibatalkan" description="Transaksi yang dibatalkan akan muncul di sini." />
          : <EmptyState icon={<ClipboardList size={22} />} title="Belum ada transaksi" description="Transaksi baru akan tercatat di sini." action={<button className="button button-primary button-small" onClick={onAdd}><Plus size={15} /> Buat transaksi</button>} />}
      </div>
      <div className="table-footnote"><span><span className="green-dot" /> {showCancelled ? 'Stok sudah dikembalikan untuk transaksi dibatalkan' : 'Stok diperbarui otomatis saat transaksi berhasil'}</span><span>{displayedTransactions.length} transaksi ditampilkan</span></div>
    </div>
  )
}

export function CategoriesPage({
  categories, products, onAdd, onEdit, onDelete,
}: {
  categories: Category[]; products: Product[]; onAdd: () => void;
  onEdit: (category: Category) => void; onDelete: (category: Category) => void
}) {
  return (
    <div>
      <PageHeading eyebrow="PENGATURAN INVENTARIS" title="Kategori barang" description="Kelompokkan barang agar inventaris lebih mudah dikelola." action={<button className="button button-primary" onClick={onAdd}><Plus size={17} /> Tambah kategori</button>} />
      {categories.length ? <div className="category-grid">{categories.map((category, index) => {
        const count = products.filter((product) => product.category_id === category.id).length
        return <article className="category-card" key={category.id}>
          <div className={`category-art category-art-${index % 4}`}><Tag size={20} /><span>{String(count).padStart(2, '0')}</span></div>
          <div className="category-card-body"><div className="category-card-title"><h2>{category.name}</h2><span className="category-product-count">{count} barang</span></div><p>{category.description || 'Belum ada deskripsi kategori.'}</p>
            <div className="category-card-actions"><button className="button button-outline button-small" onClick={() => onEdit(category)}><Settings2 size={14} /> Edit kategori</button><button className="icon-button danger-icon" aria-label={`Hapus ${category.name}`} title="Hapus kategori" onClick={() => onDelete(category)}><Trash2 size={16} /></button></div>
          </div>
        </article>
      })}</div> : <div className="panel category-empty-panel"><EmptyState icon={<Tag size={22} />} title="Belum ada kategori" description="Buat kategori untuk mengelompokkan barang inventaris." action={<button className="button button-primary button-small" onClick={onAdd}><Plus size={15} /> Tambah kategori</button>} /></div>}
      <div className="category-note"><AlertTriangle size={16} /><span>Kategori yang masih digunakan oleh barang tidak dapat dihapus.</span></div>
    </div>
  )
}

export function ReportsPage({
  type, onType, inventory, sales, total, loading, dateFrom, dateTo, onDateFrom, onDateTo,
  categoryFilter, onCategoryFilter, inventoryFilter, onInventoryFilter, categories,
}: {
  type: 'inventory' | 'sales'; onType: (type: 'inventory' | 'sales') => void;
  inventory: InventoryReportRow[]; sales: SalesReportRow[]; total: number; loading: boolean;
  dateFrom: string; dateTo: string; onDateFrom: (value: string) => void; onDateTo: (value: string) => void;
  categoryFilter: string; onCategoryFilter: (value: string) => void;
  inventoryFilter: string; onInventoryFilter: (value: string) => void; categories: Category[]
}) {
  const rows = type === 'inventory' ? inventory : sales
  const transactionCount = new Set(sales.map((row) => row.transaction_id)).size
  const salesChartData = useMemo(() => {
    const salesByDate = new Map<string, { revenue: number; quantity: number }>()
    sales.forEach((row) => {
      const date = row.transaction_date.slice(0, 10)
      const dailySales = salesByDate.get(date) || { revenue: 0, quantity: 0 }
      dailySales.revenue += Number(row.subtotal)
      dailySales.quantity += row.quantity
      salesByDate.set(date, dailySales)
    })
    return Array.from(salesByDate, ([date, values]) => ({
      date,
      revenue: values.revenue,
      quantity: values.quantity,
    })).sort((a, b) => a.date.localeCompare(b.date))
  }, [sales])
  const bestSellingChartData = useMemo(() => {
    const quantitiesByProduct = new Map<string, number>()
    sales.forEach((row) => {
      quantitiesByProduct.set(row.product_name, (quantitiesByProduct.get(row.product_name) || 0) + row.quantity)
    })
    return Array.from(quantitiesByProduct, ([name, quantity]) => ({ name, quantity }))
      .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
      .slice(0, 8)
  }, [sales])
  const inventoryChartData = useMemo(() => inventory
    .slice()
    .sort((a, b) => b.stock - a.stock)
    .slice(0, 8), [inventory])
  const hasInventoryStock = inventoryChartData.some((row) => row.stock > 0)
  return (
    <div className="reports-page">
      <div className="print-heading"><strong>GEMILANG</strong><span>{type === 'sales' ? 'Laporan Penjualan' : 'Laporan Barang'}</span></div>
      <PageHeading eyebrow="ANALISIS & EKSPOR" title="Laporan" description="Analisis inventaris dan penjualan berdasarkan data transaksi aktual." />
      <div className="report-tabs">
        <button className={type === 'sales' ? 'selected' : ''} onClick={() => onType('sales')}><TrendingUp size={16} /> Laporan penjualan</button>
        <button className={type === 'inventory' ? 'selected' : ''} onClick={() => onType('inventory')}><Boxes size={16} /> Laporan barang</button>
      </div>
      {type === 'sales' ? (
        <div className="report-metrics">
          <ReportMetric icon={<CircleDollarSign size={18} />} label="Total penjualan terfilter" value={money(total)} tone="purple" />
          <ReportMetric icon={<ClipboardList size={18} />} label="Jumlah transaksi" value={transactionCount.toLocaleString('id-ID')} tone="blue" />
          <ReportMetric icon={<ShoppingBag size={18} />} label="Item terjual" value={sales.reduce((sum, row) => sum + row.quantity, 0).toLocaleString('id-ID')} tone="pink" />
        </div>
      ) : (
        <div className="report-metrics">
          <ReportMetric icon={<Package size={18} />} label="Jumlah barang" value={inventory.length.toLocaleString('id-ID')} tone="purple" />
          <ReportMetric icon={<Tag size={18} />} label="Kategori terwakili" value={new Set(inventory.map((row) => row.category_name)).size.toLocaleString('id-ID')} tone="blue" />
          <ReportMetric icon={<Boxes size={18} />} label="Total unit stok" value={inventory.reduce((sum, row) => sum + row.stock, 0).toLocaleString('id-ID')} tone="pink" />
        </div>
      )}
      <div className="panel report-panel">
        <div className="report-filter-bar">
          {type === 'sales' && <>
            <label className="date-filter"><CalendarDays size={15} /><input aria-label="Tanggal mulai laporan" type="date" value={dateFrom} onChange={(event) => onDateFrom(event.target.value)} /></label>
            <span className="date-separator">sampai</span>
            <label className="date-filter"><CalendarDays size={15} /><input aria-label="Tanggal akhir laporan" type="date" value={dateTo} onChange={(event) => onDateTo(event.target.value)} /></label>
          </>}
          {type === 'inventory' && <>
            <div className="filter-select"><Settings2 size={15} /><select value={categoryFilter} onChange={(event) => onCategoryFilter(event.target.value)} aria-label="Filter kategori laporan"><option value="all">Semua kategori</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select><ChevronDown size={14} /></div>
            <div className="filter-select"><Boxes size={15} /><select value={inventoryFilter} onChange={(event) => onInventoryFilter(event.target.value)} aria-label="Filter stok laporan"><option value="all">Semua stok</option><option value="available">Tersedia (&gt; 10)</option><option value="low">Stok menipis (≤ 10)</option><option value="out">Stok habis</option></select><ChevronDown size={14} /></div>
          </>}
          <div className="report-data-count">{loading ? 'Memuat data...' : `${rows.length} baris data`}</div>
        </div>
        <section className="report-chart-section" aria-label={type === 'sales' ? 'Grafik penjualan harian' : 'Grafik stok barang'}>
          <div className="report-chart-heading">
            <div>
              <h2>{type === 'sales' ? 'Tren penjualan harian' : 'Barang dengan stok terbanyak'}</h2>
              <p>{type === 'sales' ? 'Total omzet per hari berdasarkan filter tanggal.' : 'Hingga 8 barang teratas berdasarkan stok saat ini.'}</p>
            </div>
            <span>{type === 'sales' ? `${salesChartData.length} hari` : `${inventoryChartData.length} barang`}</span>
          </div>
          <div className="report-chart">
            {loading ? <div className="report-chart-empty"><span className="loading-spinner" />Memuat grafik...</div>
              : type === 'sales' ? salesChartData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesChartData} margin={{ top: 10, right: 14, left: 8, bottom: 0 }}>
                    <defs><linearGradient id="reportSalesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4B49AC" stopOpacity={0.2} /><stop offset="96%" stopColor="#4B49AC" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke="#eef0f6" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#9da2b8', fontSize: 10 }} tickFormatter={(value: string) => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(new Date(`${value}T00:00:00`))} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9da2b8', fontSize: 10 }} tickFormatter={(value: number) => value >= 1000000 ? `Rp ${(value / 1000000).toFixed(1)}jt` : value >= 1000 ? `Rp ${Math.round(value / 1000)}rb` : `Rp ${value}`} width={72} />
                    <Tooltip labelFormatter={(value) => shortDate(String(value))} formatter={(value) => [money(Number(value)), 'Omzet']} contentStyle={{ border: '1px solid #eef0f6', borderRadius: 10, boxShadow: '0 8px 24px #17213d14', fontSize: 11 }} />
                    <Area type="monotone" dataKey="revenue" stroke="#4B49AC" strokeWidth={2.5} fill="url(#reportSalesFill)" activeDot={{ r: 5, fill: '#4B49AC', stroke: '#fff', strokeWidth: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : <div className="report-chart-empty"><FileBarChart2 size={22} /><strong>Belum ada data penjualan</strong><span>Ubah rentang tanggal atau catat transaksi terlebih dahulu.</span></div>
              : hasInventoryStock ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={inventoryChartData} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 4 }}>
                    <CartesianGrid stroke="#eef0f6" strokeDasharray="4 5" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#9da2b8', fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={125} axisLine={false} tickLine={false} tick={{ fill: '#70748a', fontSize: 10 }} tickFormatter={(value: string) => value.length > 20 ? `${value.slice(0, 18)}…` : value} />
                    <Tooltip formatter={(value) => [`${Number(value).toLocaleString('id-ID')} unit`, 'Stok']} contentStyle={{ border: '1px solid #eef0f6', borderRadius: 10, boxShadow: '0 8px 24px #17213d14', fontSize: 11 }} />
                    <Bar dataKey="stock" fill="#5c59bf" radius={[0, 5, 5, 0]} maxBarSize={25} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="report-chart-empty"><Boxes size={22} /><strong>{inventory.length ? 'Stok barang sedang habis' : 'Belum ada data barang'}</strong><span>{inventory.length ? 'Barang yang cocok dengan filter saat ini tidak memiliki stok.' : 'Ubah filter atau tambahkan barang terlebih dahulu.'}</span></div>}
          </div>
        </section>
        {type === 'sales' && <section className="report-chart-section" aria-label="Grafik barang terlaris">
          <div className="report-chart-heading">
            <div>
              <h2>Barang paling laris</h2>
              <p>Jumlah unit terjual per barang pada rentang tanggal terpilih.</p>
            </div>
            <span>{bestSellingChartData.length} barang</span>
          </div>
          <div className="report-chart">
            {loading ? <div className="report-chart-empty"><span className="loading-spinner" />Memuat grafik...</div>
              : bestSellingChartData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bestSellingChartData} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 4 }}>
                    <CartesianGrid stroke="#eef0f6" strokeDasharray="4 5" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#9da2b8', fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={125} axisLine={false} tickLine={false} tick={{ fill: '#70748a', fontSize: 10 }} tickFormatter={(value: string) => value.length > 20 ? `${value.slice(0, 18)}…` : value} />
                    <Tooltip formatter={(value) => [`${Number(value).toLocaleString('id-ID')} unit`, 'Terjual']} contentStyle={{ border: '1px solid #eef0f6', borderRadius: 10, boxShadow: '0 8px 24px #17213d14', fontSize: 11 }} />
                    <Bar dataKey="quantity" fill="#5c59bf" radius={[0, 5, 5, 0]} maxBarSize={25} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="report-chart-empty"><Boxes size={22} /><strong>Belum ada penjualan pada periode ini</strong><span>Ubah rentang tanggal atau catat transaksi terlebih dahulu.</span></div>}
          </div>
        </section>}
        {loading ? <div className="report-loading"><span className="loading-spinner" /> Memuat laporan dari database...</div> : type === 'sales' ? (
          sales.length ? <div className="table-scroll"><table className="data-table report-table"><thead><tr><th>Kode transaksi</th><th>Tanggal</th><th>Nama barang</th><th>Jumlah</th><th>Harga jual</th><th>Subtotal</th></tr></thead><tbody>{sales.map((row, index) => <tr key={`${row.transaction_id}-${row.product_name}-${index}`}><td><span className="code-chip">{row.transaction_code}</span></td><td>{shortDate(row.transaction_date)}</td><td><strong>{row.product_name}</strong></td><td>{row.quantity} unit</td><td>{money(Number(row.unit_price))}</td><td className="table-money">{money(Number(row.subtotal))}</td></tr>)}</tbody></table></div> : <EmptyState icon={<FileBarChart2 size={22} />} title="Belum ada data penjualan" description="Ubah rentang tanggal atau catat transaksi terlebih dahulu." />
        ) : inventory.length ? <div className="table-scroll"><table className="data-table report-table"><thead><tr><th>Kode</th><th>Nama barang</th><th>Kategori</th><th>Harga pokok</th><th>Stok</th><th>Nilai stok</th></tr></thead><tbody>{inventory.map((row) => <tr key={row.id}><td><span className="code-chip">{row.code}</span></td><td><strong>{row.name}</strong></td><td><span className="category-chip">{row.category_name}</span></td><td>{money(Number(row.price))}</td><td>{row.stock} unit</td><td className="table-money">{money(Number(row.price) * row.stock)}</td></tr>)}</tbody></table></div> : <EmptyState icon={<FileBarChart2 size={22} />} title="Belum ada data barang" description="Ubah filter atau tambahkan barang terlebih dahulu." />}
      </div>
      <div className="report-footer"><FileText size={15} /><span>Data laporan bersumber langsung dari database. Ekspor mengikuti filter yang sedang aktif.</span></div>
    </div>
  )
}

function ReportMetric({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) {
  return <div className="report-metric"><span className={`report-metric-icon stat-${tone}`}>{icon}</span><div><span>{label}</span><strong>{value}</strong></div></div>
}

function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><strong>{title}</strong><p>{description}</p>{action}</div>
}
