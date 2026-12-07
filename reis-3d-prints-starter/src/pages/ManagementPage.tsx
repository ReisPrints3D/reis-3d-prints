const refreshData = async () => {
    if (!isSupabaseConfigured || !supabase) return
    const [
      { data: pData },
      { data: oData },
      { data: nData },
      { data: cData },
      { data: sData },
      { data: purData },
    ] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('news').select('*').order('created_at', { ascending: false }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('suppliers').select('*').order('created_at', { ascending: false }),
      supabase.from('purchases').select('*').order('created_at', { ascending: false }),
    ])

    if (pData && pData.length > 0) setProducts(pData as CatalogProduct[])
    if (oData && oData.length > 0) {
      setOrders(
        (oData as any[]).map((row) => ({
          ...row,
          attachments: Array.isArray(row.attachments) ? row.attachments : [],
          total_amount: Number(row.total_amount || 0),
          cost_amount: Number(row.cost_amount || 0),
        }))
      )
    }
    if (nData && nData.length > 0) setNewsList(nData as NewsItem[])
    if (cData && cData.length > 0) setCustomers(cData as CustomerItem[])
    if (sData && sData.length > 0) setSuppliers(sData as SupplierItem[])
    if (purData && purData.length > 0) {
      setPurchases(
        (purData as any[]).map((row) => ({
          id: row.id,
          supplierName: row.supplier_name || row.supplierName || 'Fornecedor',
          description: row.description,
          amount: Number(row.amount || 0),
          date: row.purchase_date || row.date || new Date().toISOString().slice(0, 10),
          status: row.status === 'Concluída' ? 'Concluída' : 'Pendente',
        }))
      )
    }
  }
