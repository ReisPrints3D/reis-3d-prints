import React from 'react'
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom'
import { PublicLayout } from './components/PublicLayout'
import { HomePage } from './pages/HomePage'
import { ProductsPage } from './pages/ProductsPage'
import { CustomOrderPage } from './pages/CustomOrderPage'
import { ContactsPage } from './pages/ContactsPage'
import { ManagementPage } from './pages/ManagementPage'

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/produtos" element={<ProductsPage />} />
          <Route path="/personalizados" element={<CustomOrderPage />} />
          <Route path="/contactos" element={<ContactsPage />} />
        </Route>
        <Route path="/gestao" element={<ManagementPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
